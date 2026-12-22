import { assess } from "./assessment.mjs";
import { apply, current, lobby, stage } from "./game.mjs";
const send = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
function view(room, id, row, online, canReset, canClearSeats, error) {
    const now = Date.now();
    current(room, now);
    const phase = stage(room, now);
    const b = room.battle;
    const mine = room.players.findIndex(p => p.id === id);
    const picks = room.picks;
    const visible = phase === "reveal" || phase === "draw" || phase === "spinning" || phase === "finished";
    const order = visible ? b.order : b?.order.map(n => b?.contenders.includes(n) ? -1 : n) ?? [-1, -1, -1];
    const results = phase === "finished" ? picks.map((p, i) => ({ group: p.group, name: room.players[order[i]].name, assessment: assess(p.group) })) : [];
    return { revision: row.revision, round: row.round, now, online, phase, mine, canReset, canClearSeats, players: room.players.map(p => p.name),
        bout: b?.number ?? 0, contenders: b?.contenders ?? [], order, locked: b?.moves.map(x => x !== null) ?? [],
        moves: b?.moves.map((m, i) => phase === "reveal" || i === mine ? m : null) ?? [], message: phase === "reveal" ? b?.message : "",
        step: picks.length - (phase === "spinning" ? 1 : 0), results,
        until: phase === "shaking" ? b.flip : phase === "reveal" ? b.end : phase === "spinning" ? picks[picks.length - 1].until : 0, error };
}
export async function POST(request, db) {
    if (!request.headers.get("content-type")?.startsWith("application/json"))
        return send({ error: "请在房间内操作" }, 403);
    if (Number(request.headers.get("content-length")) > 2048)
        return send({ error: "请求过长" }, 413);
    const raw = await request.text();
    if (raw.length > 2048)
        return send({ error: "请求过长" }, 413);
    let body;
    try {
        body = JSON.parse(raw);
    }
    catch {
        return send({ error: "请求格式有误" }, 400);
    }
    if (!db || !body)
        return send({ error: "暂时无法同步" }, 503);
    const now = Date.now();
    const action = body.action;
    // A new browser receives a private, opaque seat credential. It is never included in the shared link.
    if (action === "enter") {
        const ticket = crypto.randomUUID() + crypto.randomUUID();
        await db.prepare("INSERT INTO presence(client,seen) VALUES(?,?)").bind(ticket, now).run();
        return send({ ticket });
    }
    const id = request.headers.get("x-seat") ?? "";
    if (!/^[a-f0-9-]{72}$/.test(id))
        return send({ expired: true }, 401);
    const read = async () => await db.prepare("SELECT * FROM room WHERE id=1").first() ?? { revision: 0, round: 1, draws: JSON.stringify(lobby()) };
    let row = await read();
    const prior = JSON.parse(row.draws);
    if (body.heartbeat === true || action !== "sync") {
        const seen = await db.prepare("SELECT seen FROM presence WHERE client=?").bind(id).first("seen");
        if (!seen && !prior.players.some(p => p.id === id))
            return send({ expired: true }, 401);
        if (!seen || now - seen > 5500) {
            await db.batch([
                db.prepare("DELETE FROM presence WHERE seen < ?").bind(now - 86400000),
                db.prepare("INSERT INTO presence(client,seen) VALUES(?,?) ON CONFLICT(client) DO UPDATE SET seen=excluded.seen").bind(id, now)
            ]);
        }
    }
    const online = await db.prepare("SELECT count(*) AS n FROM presence WHERE seen>?").bind(now - 30000).first("n") ?? 0;
    const resetRight = async (room) => {
        const mine = room.players.findIndex(p => p.id === id);
        if (mine <= 0)
            return mine === 0;
        const host = room.players[0]?.id;
        const seen = await db.prepare("SELECT seen FROM presence WHERE client=?").bind(host).first("seen");
        return !seen || now - seen > 120000;
    };
    const canClearSeats = async (room, time) => {
        // A full room enters RPS immediately. The first committed pick ends seat cleanup.
        if (room.players.length !== 3 || room.picks.length || !["rps", "draw"].includes(stage(room, time)))
            return false;
        if (room.players.some(p => p.id === id))
            return true;
        const last = await db.prepare("SELECT MAX(seen) AS last FROM presence WHERE client IN (?,?,?)")
            .bind(...room.players.map(p => p.id)).first("last");
        return !last || time - last > 120000;
    };
    const newRound = action === "reset" || action === "clearSeats";
    let error = "";
    if (action !== "sync") {
        // Compare-and-swap serializes commands. Concurrent independent moves merge after re-reading.
        for (let attempt = 0; attempt < 6; attempt++) {
            const time = Date.now();
            const room = current(JSON.parse(row.draws), time);
            if (row.round !== body.round || (newRound && row.revision !== body.revision)) {
                error = "房间已更新，请重新确认。";
                break;
            }
            if (action === "clearSeats") {
                if (!await canClearSeats(room, time)) {
                    error = "现在不能重置席位，请查看最新进度。";
                    break;
                }
                Object.assign(room, lobby());
            } else {
                error = apply(room, id, body, time, action === "reset" && await resetRight(room));
            }
            if (error)
                break;
            const data = JSON.stringify(room);
            const round = row.round + (newRound ? 1 : 0);
            const commit = row.revision === 0 ?
                await db.prepare("INSERT OR IGNORE INTO room(id,revision,round,draws) VALUES(1,1,?,?)").bind(round, data).run() :
                await db.prepare("UPDATE room SET revision=revision+1,round=?,draws=? WHERE id=1 AND revision=?").bind(round, data, row.revision).run();
            row = await read();
            if (commit.meta.changes)
                break;
            if (attempt === 5)
                error = "操作较多，请再试一次。";
        }
    }
    const room = current(JSON.parse(row.draws), Date.now());
    return send(view(room, id, row, online, await resetRight(room), await canClearSeats(room, Date.now()), error), error ? 409 : 200);
}
