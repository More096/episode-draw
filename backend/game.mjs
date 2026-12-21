export function lobby() { return { players: [], battle: null, picks: [] }; }
function bout(number, contenders, order) {
    return { number, contenders, order, moves: [null, null, null], flip: 0, end: 0, message: "", next: [] };
}
function randomGroup(pool) {
    const limit = 2 ** 32 - (2 ** 32 % pool.length);
    let x = 0;
    do {
        x = crypto.getRandomValues(new Uint32Array(1))[0];
    } while (x >= limit);
    return pool[x % pool.length];
}
export function current(room, now) {
    const b = room.battle;
    if (b && b.end && now >= b.end && b.next.length)
        room.battle = bout(b.number + 1, b.next, b.order);
    return room;
}
export function stage(room, now) {
    const b = room.battle;
    if (!b)
        return "lobby";
    if (!b.end)
        return "rps";
    if (now < b.flip)
        return "shaking";
    if (now < b.end)
        return "reveal";
    const picks = room.picks;
    if (picks.length && picks[picks.length - 1].until > now)
        return "spinning";
    return picks.length < 3 ? "draw" : "finished";
}
export function decide(room, b, now) {
    const chars = ["石头", "剪刀", "布"];
    const types = [...new Set(b.contenders.map(i => b.moves[i]))];
    b.flip = now + 2100;
    b.end = b.flip + 4100;
    if (types.length !== 2) {
        b.message = "平局，原班人马再来一轮";
        b.next = [...b.contenders];
        return;
    }
    const winner = types.find(n => types.includes((n + 1) % 3));
    const win = b.contenders.filter(i => b.moves[i] === winner);
    const lose = b.contenders.filter(i => b.moves[i] !== winner);
    const slots = b.order.map((p, i) => p === -1 ? i : -1).filter(i => i >= 0);
    if (win.length === 1)
        b.order[slots[0]] = win[0];
    if (lose.length === 1)
        b.order[slots[slots.length - 1]] = lose[0];
    b.next = win.length > 1 ? win : lose.length > 1 ? lose : [];
    const reason = chars[winner] + "胜" + chars[(winner + 1) % 3];
    b.message = reason + " · " + (b.next.length ? (win.length === 1 ? room.players[win[0]].name + " 第一位抽签" : room.players[lose[0]].name + " 第三位抽签") : "抽签顺序已确定");
}
export function cleanName(n) {
    return n.normalize("NFKC").replace(/[\p{Cc}\p{Cf}]/gu, "").trim().replace(/\s+/g, " ");
}
export function apply(room, id, body, now, canReset) {
    const mine = room.players.findIndex(p => p.id === id);
    const phase = stage(room, now);
    const b = room.battle;
    if (body.action === "join") {
        if (phase !== "lobby" || room.players.length >= 3)
            return "三个席位已满，你可以继续围观。";
        if (mine >= 0)
            return "你已经加入抽签。";
        const name = cleanName(typeof body.name === "string" ? body.name : "");
        if (!name || Array.from(name).length > 12)
            return "请填写 1 至 12 个字符的昵称。";
        if (room.players.some(p => p.name.toLowerCase() === name.toLowerCase()))
            return "昵称已被使用，请换一个昵称。";
        room.players.push({ name, id });
        if (room.players.length === 3)
            room.battle = bout(1, [0, 1, 2], [-1, -1, -1]);
        return "";
    }
    if (mine < 0)
        return "围观者不能执行这项操作。";
    if (body.action === "leave" && phase === "lobby") {
        room.players.splice(mine, 1);
        return "";
    }
    if (body.action === "move" && b && phase === "rps" && body.bout === b.number && b.contenders.includes(mine)) {
        if (b.moves[mine] !== null)
            return "本局已锁定出拳。";
        if (body.move !== 0 && body.move !== 1 && body.move !== 2)
            return "请选择有效的手势。";
        b.moves[mine] = body.move;
        if (b.contenders.every(i => b.moves[i] !== null))
            decide(room, b, now);
        return "";
    }
    if (body.action === "draw" && phase === "draw" && b && b.order[room.picks.length] === mine && body.step === room.picks.length) {
        const pool = [0, 1, 2].filter(i => !room.picks.some(p => p.group === i));
        room.picks.push({ group: randomGroup(pool), until: now + 3700 });
        return "";
    }
    if (body.action === "reset" && canReset && !["shaking", "reveal", "spinning"].includes(phase)) {
        Object.assign(room, lobby());
        return "";
    }
    return "现在不能执行这项操作，已同步最新进度。";
}
