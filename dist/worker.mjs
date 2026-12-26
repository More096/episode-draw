import { DurableObject } from "cloudflare:workers";
//#region backend/schema.mjs
const schema = ["CREATE TABLE IF NOT EXISTS `presence` (\n	`client` text PRIMARY KEY NOT NULL,\n	`seen` integer NOT NULL\n);", "CREATE TABLE IF NOT EXISTS `room` (\n	`id` integer PRIMARY KEY NOT NULL,\n	`revision` integer NOT NULL,\n	`round` integer NOT NULL,\n	`draws` text NOT NULL\n);"];
//#endregion
//#region backend/adapter.mjs
function storage(exec, transaction) {
	for (const sql of schema) exec(sql, []);
	function prepare(sql, params = []) {
		return {
			bind(...values) {
				return prepare(sql, values);
			},
			first(key) {
				const row = exec(sql, params).rows[0];
				return key ? row?.[key] ?? null : row ?? null;
			},
			run() {
				return { meta: { changes: exec(sql, params).changes } };
			}
		};
	}
	return {
		prepare,
		batch: (queries) => transaction(() => queries.map((q) => q.run()))
	};
}
//#endregion
//#region backend/assessment.mjs
const notes = [
	[5, "卧室从夜到晨，双人近距离动作与电话对白交替，需保持姿态和光线连贯。"],
	[4, "从卧室翻窗离开，再到旧厂办公室。镜面动作、照片与碎杯都需单独处理。"],
	[5, "废液槽上方的悬吊戏，锁链高度、液面距离和人物脚踝变化要逐镜对应。"],
	[5, "接续废液车间救援，跟踪多人位置、伤妆和转场后的包扎状态。"],
	[3, "主卧场景可复用。核对账单和手机照片，注意手腕动作的前后衔接。"],
	[4, "董事会群戏转到两间办公室，多人视线、换装和冲突动作要衔接。"],
	[3, "制药公司、车内和主卧三处切换，U 盘、监控和扫描件需保持一致。"],
	[3, "档案室、护士家和车内以问话为主，注意文件特写与新增配角。"],
	[2, "本家对话为主，照片、访客簿与指纹是需要看清的细节。"],
	[4, "董事会表决涉及多人反应，举手、签字和文件位置需对应。"],
	[4, "雨夜争执和行李箱动作，交接时留存衣服湿度、发型及雨势参考。"],
	[3, "雨夜进入医院，延续湿衣湿发，兼顾 ICU 设备和楼梯间的视线。"],
	[5, "医院门口车辆碰撞、人物摔落与救护车内戏，需统一运动方向和伤妆。"],
	[2, "医院走廊对话为主，确认陈述书、录音笔和旁观者的位置。"],
	[5, "旧事闪回与车辆撞击交替，撞车前后车身、安全气囊和人物状态必须一致。"],
	[4, "董事会群像、照顾病人和梦境闪回切换，注意区分时间层次。"],
	[3, "浴室旧疤特写，转阁楼后有开锁、取木盒和磁带的手部动作。"],
	[4, "从播放磁带转入多人对峙，楼上楼下的行动路线要衔接。"],
	[5, "多人打斗接夜间逃离，车内外空间、受伤位置和追逐轨迹需连续。"],
	[4, "童年闪回需要不同年龄的人物造型，切回现实时需延续伤妆。"],
	[3, "双人情绪戏转入潜入取证，注意保险柜、照片和遮挡关系。"],
	[3, "办公室躲避与取证，核对照片内容、碎杯前后状态和人物视线。"],
	[3, "医院、都宅和回家段落连续切换，注意病床设备、药品与纸质证物。"],
	[2, "卧室双人对话为主，药盒、手机和近距离动作需保持连续。"],
	[3, "护士家访谈接车内戏，注意录音证物和场景转移。"],
	[3, "客厅证词与 ICU 病床戏，袖扣特写、病床站位和电话反应需对应。"],
	[5, "记者会群演、争抢和停车场劫持连续发生，需提前确定人物出入口和车辆方向。"],
	[4, "旧厂多人对峙，注意铁笼、伤妆、束缚状态和人物站位。"],
	[5, "打斗、火烟、横梁坠落与救援连在一起，火势和伤妆需要分阶段控制。"],
	[3, "灾后转入医院及检方门口，核对轮椅、绷带和伤妆的变化。"],
	[4, "车辆拦截、搀扶追赶和法警阻拦，台阶动作与画面方向需连贯。"],
	[4, "病房多人冲突，兼顾医疗管线、道具交接及警察制服嫌疑人的动作。"],
	[5, "记者会、雪夜求婚、车内和婚礼跨多套造型与布景，需单独准备雪景和婚礼资产。"]
];
const tips = [
	["悬吊救援、双人动作、董事会群戏", "第 10–11 集共用车间机位图和伤妆参考。第 18 集收尾时，给下一组留一张雨夜定妆照。"],
	["车辆碰撞、多人追逐、童年闪回", "接收第 18 集雨夜造型，先确定两次车祸的运动方向。第 25–27 集统一打斗后的伤妆。"],
	["记者会群戏、旧厂火灾、雪夜求婚与婚礼", "第 34–37 集连续记录衣物破损、火势和伤妆。第 40 集把雪夜求婚与婚礼分开准备。"]
];
function assess(group) {
	const start = 8 + group * 11;
	const episodes = notes.slice(group * 11, group * 11 + 11).map(([score, memo], i) => ({
		num: start + i,
		score,
		memo
	}));
	return {
		score: (episodes.reduce((n, e) => n + e.score, 0) / episodes.length).toFixed(1),
		key: "第 " + episodes.filter((e) => e.score === 5).map((e) => e.num).join("、") + " 集",
		focus: tips[group][0],
		handover: tips[group][1],
		episodes
	};
}
//#endregion
//#region backend/game.mjs
function lobby() {
	return {
		players: [],
		battle: null,
		picks: []
	};
}
function bout(number, contenders, order) {
	return {
		number,
		contenders,
		order,
		moves: [
			null,
			null,
			null
		],
		flip: 0,
		end: 0,
		message: "",
		next: []
	};
}
function randomGroup(pool) {
	const limit = 2 ** 32 - 2 ** 32 % pool.length;
	let x = 0;
	do
		x = crypto.getRandomValues(new Uint32Array(1))[0];
	while (x >= limit);
	return pool[x % pool.length];
}
function current(room, now) {
	const b = room.battle;
	if (b && b.end && now >= b.end && b.next.length) room.battle = bout(b.number + 1, b.next, b.order);
	return room;
}
function stage(room, now) {
	const b = room.battle;
	if (!b) return "lobby";
	if (!b.end) return "rps";
	if (now < b.flip) return "shaking";
	if (now < b.end) return "reveal";
	const picks = room.picks;
	if (picks.length && picks[picks.length - 1].until > now) return "spinning";
	return picks.length < 3 ? "draw" : "finished";
}
function decide(room, b, now) {
	const chars = [
		"石头",
		"剪刀",
		"布"
	];
	const types = [...new Set(b.contenders.map((i) => b.moves[i]))];
	b.flip = now + 2100;
	b.end = b.flip + 4100;
	if (types.length !== 2) {
		b.message = "平局，原班人马再来一轮";
		b.next = [...b.contenders];
		return;
	}
	const winner = types.find((n) => types.includes((n + 1) % 3));
	const win = b.contenders.filter((i) => b.moves[i] === winner);
	const lose = b.contenders.filter((i) => b.moves[i] !== winner);
	const slots = b.order.map((p, i) => p === -1 ? i : -1).filter((i) => i >= 0);
	if (win.length === 1) b.order[slots[0]] = win[0];
	if (lose.length === 1) b.order[slots[slots.length - 1]] = lose[0];
	b.next = win.length > 1 ? win : lose.length > 1 ? lose : [];
	b.message = chars[winner] + "胜" + chars[(winner + 1) % 3] + " · " + (b.next.length ? win.length === 1 ? room.players[win[0]].name + " 第一位抽签" : room.players[lose[0]].name + " 第三位抽签" : "抽签顺序已确定");
}
function cleanName(n) {
	return n.normalize("NFKC").replace(/[\p{Cc}\p{Cf}]/gu, "").trim().replace(/\s+/g, " ");
}
function apply(room, id, body, now, canReset) {
	const mine = room.players.findIndex((p) => p.id === id);
	const phase = stage(room, now);
	const b = room.battle;
	if (body.action === "join") {
		if (phase !== "lobby" || room.players.length >= 3) return "三个席位已满，你可以继续围观。";
		if (mine >= 0) return "你已经加入抽签。";
		const name = cleanName(typeof body.name === "string" ? body.name : "");
		if (!name || Array.from(name).length > 12) return "请填写 1 至 12 个字符的昵称。";
		if (room.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) return "昵称已被使用，请换一个昵称。";
		room.players.push({
			name,
			id
		});
		if (room.players.length === 3) room.battle = bout(1, [
			0,
			1,
			2
		], [
			-1,
			-1,
			-1
		]);
		return "";
	}
	if (mine < 0) return "围观者不能执行这项操作。";
	if (body.action === "leave" && phase === "lobby") {
		room.players.splice(mine, 1);
		return "";
	}
	if (body.action === "move" && b && phase === "rps" && body.bout === b.number && b.contenders.includes(mine)) {
		if (b.moves[mine] !== null) return "本局已锁定出拳。";
		if (body.move !== 0 && body.move !== 1 && body.move !== 2) return "请选择有效的手势。";
		b.moves[mine] = body.move;
		if (b.contenders.every((i) => b.moves[i] !== null)) decide(room, b, now);
		return "";
	}
	if (body.action === "draw" && phase === "draw" && b && b.order[room.picks.length] === mine && body.step === room.picks.length) {
		const pool = [
			0,
			1,
			2
		].filter((i) => !room.picks.some((p) => p.group === i));
		room.picks.push({
			group: randomGroup(pool),
			until: now + 3700
		});
		return "";
	}
	if (body.action === "reset" && canReset && ![
		"shaking",
		"reveal",
		"spinning"
	].includes(phase)) {
		Object.assign(room, lobby());
		return "";
	}
	return "现在不能执行这项操作，已同步最新进度。";
}
//#endregion
//#region backend/room.mjs
const send = (data, status = 200) => Response.json(data, {
	status,
	headers: {
		"Cache-Control": "private, no-store",
		"Referrer-Policy": "no-referrer"
	}
});
function view(room, id, row, online, canReset, canClearSeats, error) {
	const now = Date.now();
	current(room, now);
	const phase = stage(room, now);
	const b = room.battle;
	const mine = room.players.findIndex((p) => p.id === id);
	const picks = room.picks;
	const order = phase === "reveal" || phase === "draw" || phase === "spinning" || phase === "finished" ? b.order : b?.order.map((n) => b?.contenders.includes(n) ? -1 : n) ?? [
		-1,
		-1,
		-1
	];
	const results = phase === "finished" ? picks.map((p, i) => ({
		group: p.group,
		name: room.players[order[i]].name,
		assessment: assess(p.group)
	})) : [];
	return {
		revision: row.revision,
		round: row.round,
		now,
		online,
		phase,
		mine,
		canReset,
		canClearSeats,
		players: room.players.map((p) => p.name),
		bout: b?.number ?? 0,
		contenders: b?.contenders ?? [],
		order,
		locked: b?.moves.map((x) => x !== null) ?? [],
		moves: b?.moves.map((m, i) => phase === "reveal" || i === mine ? m : null) ?? [],
		message: phase === "reveal" ? b?.message : "",
		step: picks.length - (phase === "spinning" ? 1 : 0),
		results,
		until: phase === "shaking" ? b.flip : phase === "reveal" ? b.end : phase === "spinning" ? picks[picks.length - 1].until : 0,
		error
	};
}
async function POST(request, db) {
	if (!request.headers.get("content-type")?.startsWith("application/json")) return send({ error: "请在房间内操作" }, 403);
	if (Number(request.headers.get("content-length")) > 2048) return send({ error: "请求过长" }, 413);
	const raw = await request.text();
	if (raw.length > 2048) return send({ error: "请求过长" }, 413);
	let body;
	try {
		body = JSON.parse(raw);
	} catch {
		return send({ error: "请求格式有误" }, 400);
	}
	if (!db || !body) return send({ error: "暂时无法同步" }, 503);
	const now = Date.now();
	const action = body.action;
	if (action === "enter") {
		const ticket = crypto.randomUUID() + crypto.randomUUID();
		await db.prepare("INSERT INTO presence(client,seen) VALUES(?,?)").bind(ticket, now).run();
		return send({ ticket });
	}
	const id = request.headers.get("x-seat") ?? "";
	if (!/^[a-f0-9-]{72}$/.test(id)) return send({ expired: true }, 401);
	const read = async () => await db.prepare("SELECT * FROM room WHERE id=1").first() ?? {
		revision: 0,
		round: 1,
		draws: JSON.stringify(lobby())
	};
	let row = await read();
	const prior = JSON.parse(row.draws);
	if (body.heartbeat === true || action !== "sync") {
		const seen = await db.prepare("SELECT seen FROM presence WHERE client=?").bind(id).first("seen");
		if (!seen && !prior.players.some((p) => p.id === id)) return send({ expired: true }, 401);
		if (!seen || now - seen > 5500) await db.batch([db.prepare("DELETE FROM presence WHERE seen < ?").bind(now - 864e5), db.prepare("INSERT INTO presence(client,seen) VALUES(?,?) ON CONFLICT(client) DO UPDATE SET seen=excluded.seen").bind(id, now)]);
	}
	const online = await db.prepare("SELECT count(*) AS n FROM presence WHERE seen>?").bind(now - 3e4).first("n") ?? 0;
	const resetRight = async (room) => {
		const mine = room.players.findIndex((p) => p.id === id);
		if (mine <= 0) return mine === 0;
		const host = room.players[0]?.id;
		const seen = await db.prepare("SELECT seen FROM presence WHERE client=?").bind(host).first("seen");
		return !seen || now - seen > 12e4;
	};
	const canClearSeats = async (room, time) => {
		if (room.players.length !== 3 || room.picks.length || !["rps", "draw"].includes(stage(room, time))) return false;
		if (room.players.some((p) => p.id === id)) return true;
		const last = await db.prepare("SELECT MAX(seen) AS last FROM presence WHERE client IN (?,?,?)").bind(...room.players.map((p) => p.id)).first("last");
		return !last || time - last > 12e4;
	};
	const newRound = action === "reset" || action === "clearSeats";
	let error = "";
	if (action !== "sync") for (let attempt = 0; attempt < 6; attempt++) {
		const time = Date.now();
		const room = current(JSON.parse(row.draws), time);
		if (row.round !== body.round || newRound && row.revision !== body.revision) {
			error = "房间已更新，请重新确认。";
			break;
		}
		if (action === "clearSeats") {
			if (!await canClearSeats(room, time)) {
				error = "现在不能重置席位，请查看最新进度。";
				break;
			}
			Object.assign(room, lobby());
		} else error = apply(room, id, body, time, action === "reset" && await resetRight(room));
		if (error) break;
		const data = JSON.stringify(room);
		const round = row.round + (newRound ? 1 : 0);
		const commit = row.revision === 0 ? await db.prepare("INSERT OR IGNORE INTO room(id,revision,round,draws) VALUES(1,1,?,?)").bind(round, data).run() : await db.prepare("UPDATE room SET revision=revision+1,round=?,draws=? WHERE id=1 AND revision=?").bind(round, data, row.revision).run();
		row = await read();
		if (commit.meta.changes) break;
		if (attempt === 5) error = "操作较多，请再试一次。";
	}
	const room = current(JSON.parse(row.draws), Date.now());
	return send(view(room, id, row, online, await resetRight(room), await canClearSeats(room, Date.now()), error), error ? 409 : 200);
}
//#endregion
//#region backend/http.mjs
async function route(request, db, publicOrigin, pagesOrigin = "") {
	const origin = request.headers.get("Origin");
	const headers = new Headers({
		"Vary": "Origin",
		"Cache-Control": "private, no-store",
		"Referrer-Policy": "no-referrer",
		"X-Content-Type-Options": "nosniff"
	});
	if (new URL(request.url).pathname !== "/api/room") return new Response("Not Found", {
		status: 404,
		headers
	});
	if (origin) {
		if (origin === "null" || origin !== publicOrigin && origin !== pagesOrigin) return new Response("Origin denied", {
			status: 403,
			headers
		});
		headers.set("Access-Control-Allow-Origin", origin);
	} else if (request.headers.get("sec-fetch-site") === "cross-site") return new Response("Origin required", {
		status: 403,
		headers
	});
	if (request.method === "OPTIONS") {
		headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
		headers.set("Access-Control-Allow-Headers", "Content-Type, X-Seat");
		headers.set("Access-Control-Max-Age", "600");
		return new Response(null, {
			status: 204,
			headers
		});
	}
	if (request.method !== "POST") return new Response("Method not allowed", {
		status: 405,
		headers
	});
	try {
		const result = await POST(request, db);
		result.headers.forEach((value, key) => headers.set(key, value));
		return new Response(result.body, {
			status: result.status,
			headers
		});
	} catch {
		return Response.json({ error: "房间暂时无法同步，请稍后重试。" }, {
			status: 503,
			headers
		});
	}
}
//#endregion
//#region docs/catalog.js
const catalog = {
	"52": {
		"id": "52",
		"title": "Claimed by the Mountain King",
		"total": 40,
		"stats": [
			[3, 46],
			[1, 41],
			[3, 45],
			[1, 30],
			[2, 68],
			[2, 23],
			[2, 31],
			[1, 17],
			[2, 37],
			[1, 19],
			[2, 35],
			[1, 11],
			[2, 30],
			[1, 18],
			[2, 31],
			[2, 34],
			[2, 29],
			[2, 31],
			[2, 32],
			[2, 30],
			[1, 19],
			[1, 17],
			[2, 36],
			[2, 21],
			[2, 33],
			[1, 32],
			[1, 24],
			[2, 30],
			[2, 32],
			[2, 36],
			[2, 22],
			[1, 12],
			[2, 38],
			[2, 33],
			[2, 31],
			[2, 37],
			[2, 34],
			[2, 32],
			[2, 29],
			[2, 32]
		]
	},
	"56": {
		"id": "56",
		"title": "Bound by His Grip",
		"total": 40,
		"stats": [
			[3, 62],
			[3, 50],
			[2, 50],
			[1, 60],
			[4, 65],
			[3, 29],
			[2, 20],
			[2, 28],
			[2, 26],
			[2, 25],
			[3, 40],
			[3, 29],
			[3, 44],
			[1, 12],
			[3, 36],
			[3, 22],
			[2, 26],
			[2, 30],
			[2, 23],
			[2, 20],
			[2, 31],
			[3, 39],
			[3, 36],
			[1, 13],
			[3, 38],
			[2, 24],
			[3, 34],
			[2, 29],
			[3, 38],
			[2, 27],
			[2, 28],
			[2, 25],
			[3, 34],
			[2, 23],
			[3, 39],
			[2, 31],
			[3, 30],
			[2, 29],
			[1, 19],
			[3, 28]
		]
	}
};
//#endregion
//#region docs/plan.js
const valid = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;
const ensure = (condition, reason) => {
	if (!condition) throw new Error(reason);
};
function checkRange(total, first, last, seats) {
	ensure(valid(total, 1, 500), "全剧集数应为 1 至 500 的整数。");
	ensure(valid(first, 1, total), "请检查预留集数，至少留出 1 集参与分配。");
	ensure(valid(last, first, total), "结束集应在第 " + first + " 至 " + total + " 集之间。");
	ensure(valid(seats, 1, 30), "分配人数应为 1 至 30 的整数。");
	ensure(seats <= last - first + 1, "参与分配的集数少于人数，请减少人数或扩大范围。");
}
function autoEnds(id, total, first, last, seats, method) {
	checkRange(total, first, last, seats);
	if (method === "random") return [];
	const count = last - first + 1;
	if (method === "equal") {
		const size = Math.floor(count / seats);
		return Array.from({ length: seats }, (_, i) => first - 1 + (i + 1) * size + Math.min(i + 1, count % seats));
	}
	const info = catalog[id];
	ensure(method === "cues" && info?.stats && info.total === total, "该剧本没有可用的分集统计。");
	const sum = [0];
	for (const [, n] of info.stats.slice(first - 1, last)) sum.push(sum.at(-1) + n);
	const mean = sum[count] / seats;
	let costs = Array(count + 1).fill(Infinity);
	costs[0] = 0;
	const previous = [[]];
	for (let k = 1; k <= seats; k++) {
		const next = Array(count + 1).fill(Infinity);
		previous[k] = [];
		for (let stop = k; stop <= count - (seats - k); stop++) for (let j = k - 1; j < stop; j++) {
			const score = costs[j] + (sum[stop] - sum[j] - mean) ** 2;
			if (score < next[stop]) {
				next[stop] = score;
				previous[k][stop] = j;
			}
		}
		costs = next;
	}
	const ends = [];
	for (let k = seats, stop = count; k > 0; k--) {
		ends.unshift(first - 1 + stop);
		stop = previous[k][stop];
	}
	return ends;
}
const groupName = (i) => (i < 26 ? "" : "A") + String.fromCharCode(65 + i % 26) + " 组";
const episodeRange = (a, b) => "第 " + a + (a === b ? "" : "–" + b) + " 集";
function groupsFor({ id, first, ends }) {
	const stats = catalog[id]?.stats;
	return ends.map((end, i) => {
		const start = i === 0 ? first : ends[i - 1] + 1;
		const rows = stats?.slice(start - 1, end);
		const name = groupName(i);
		const range = episodeRange(start, end);
		return {
			start,
			end,
			name,
			range,
			label: name + " · " + range,
			size: end - start + 1,
			scenes: rows?.reduce((s, row) => s + row[0], 0),
			cues: rows?.reduce((s, row) => s + row[1], 0)
		};
	});
}
function validatedPlan(raw, seats) {
	ensure(raw && typeof raw === "object" && !Array.isArray(raw), "请重新选择剧本。");
	const { id, total, first, last, ends, method } = raw;
	checkRange(total, first, last, seats);
	ensure(typeof id === "string" && (id === "new" || Object.hasOwn(catalog, id) && catalog[id].total === total), "剧本与集数不匹配。");
	if (method === "random") {
		ensure(ends === void 0 || Array.isArray(ends) && !ends.length, "随机抽集无需预先分段。");
		return {
			id,
			total,
			first,
			last,
			method,
			ends: []
		};
	}
	ensure([
		"manual",
		"equal",
		"cues"
	].includes(method), "请选择分组方式。");
	ensure(Array.isArray(ends) && ends.length === seats && ends.at(-1) === last, "每人一组，最后一组需分到第 " + last + " 集。");
	const expected = method === "manual" ? null : autoEnds(id, total, first, last, seats, method);
	for (let i = 0; i < seats; i++) {
		const min = i ? ends[i - 1] + 1 : first;
		const max = last - seats + i + 1;
		ensure(valid(ends[i], min, max), groupName(i) + "的结束集应在第 " + min + " 至 " + max + " 集之间。");
		ensure(!expected || ends[i] === expected[i], "自动分组有变化，请重新核对。");
	}
	return {
		id,
		total,
		first,
		last,
		method,
		ends: [...ends]
	};
}
function materialize(config) {
	const script = validatedPlan(config.script, config.seats);
	const title = catalog[script.id]?.title ?? config.title;
	ensure(typeof title === "string" && title.trim(), "请填写剧名。");
	if (script.method === "random") {
		const items = Array.from({ length: script.last - script.first + 1 }, (_, i) => episodeRange(script.first + i, script.first + i));
		return {
			...config,
			script,
			title,
			mode: "split",
			items
		};
	}
	return {
		...config,
		script,
		title,
		mode: "single",
		items: groupsFor(script).map((g) => g.label)
	};
}
//#endregion
//#region docs/engine.js
function createLotteryEngine() {
	function check(ok, message) {
		if (!ok) throw new Error(message);
	}
	function line(value, label, max) {
		check(typeof value === "string" && !/[\r\n\u2028\u2029]/u.test(value), label + "须为单行文字。");
		const s = value.normalize("NFC").trim();
		check(s.replace(/[\p{Cf}\s]/gu, "") && !/\p{Cc}/u.test(s) && [...s].length <= max, label + "长度应为 1 至 " + max + " 个字符。");
		return s;
	}
	function name(value) {
		return line(typeof value === "string" ? value.normalize("NFKC").replace(/\p{Cf}/gu, "").replace(/ +/g, " ") : value, "昵称", 12);
	}
	function sample(n) {
		const max = 2 ** 32, word = new Uint32Array(1);
		do
			crypto.getRandomValues(word);
		while (word[0] >= max - max % n);
		return word[0] % n;
	}
	function take(pool) {
		const idx = sample(pool.length);
		const value = pool[idx];
		pool[idx] = pool[pool.length - 1];
		pool.pop();
		return value;
	}
	function battle(bout, contenders, seats) {
		return {
			bout,
			contenders,
			moves: Array(seats).fill(null),
			flip: 0,
			end: 0,
			message: "",
			next: []
		};
	}
	function start(s, now) {
		s.order = Array(s.seats).fill(-1);
		s.picks = [];
		s.until = 0;
		s.battle = null;
		if (s.players.length !== s.seats) return;
		s.hostSeen = s.memberSeen = now;
		const all = s.players.map((_, i) => i);
		if (s.ordering === "rps") s.battle = battle(1, all, s.seats);
		else s.order = Array.from({ length: s.seats }, () => take(all));
	}
	function create(id, config, now) {
		check(typeof id === "string" && id && config, "无法创建房间，请重新进入。");
		if (Object.hasOwn(config, "script")) config = materialize(config);
		check(config.hostOnly === void 0 || typeof config.hostOnly === "boolean", "请重新选择房主模式。");
		const { items, seats, mode, ordering } = config;
		check(Array.isArray(items) && items.length > 0 && items.length <= 500, "请填写 1 至 500 个签项。");
		const list = Array.from(items, (item, i) => line(item, "第 " + (i + 1) + " 个签项", 80));
		check(new Set(list).size === list.length, "签项不能重复。");
		check(Number.isInteger(seats) && seats >= 1 && seats <= 30 && seats <= list.length, "席位应为 1 至 30 人，且不能超过签项数。");
		check(mode === "split" || mode === "single", "请选择抽签模式。");
		const kind = seats === 2 || seats === 3 ? ordering ?? "random" : "random";
		check(kind === "random" || kind === "rps", "请选择定序方式。");
		const creator = {
			id,
			name: name(config.name)
		};
		const s = {
			title: line(config.title ?? "随机抽签", "标题", 80),
			items: list,
			seats,
			mode,
			ordering: kind,
			players: config.hostOnly ? [] : [creator],
			round: 1,
			revision: 1,
			pool: list.map((_, i) => i)
		};
		if (config.hostOnly) s.organizer = creator;
		if (config.script) s.script = config.script;
		start(s, now);
		return s;
	}
	function isHost(s, id) {
		return s.organizer ? s.organizer.id === id : !!s.players.length && s.players[0].id === id;
	}
	function current(s, now) {
		const b = s.battle;
		if (b && b.next.length && now >= b.end) return battle(b.bout + 1, b.next, s.seats);
		return b;
	}
	function phaseOf(s, b, now) {
		if (s.players.length < s.seats) return "lobby";
		if (b && !b.end) return "rps";
		if (b && now < b.flip) return "shaking";
		if (b && now < b.end) return "reveal";
		if (now < s.until) return "spinning";
		return s.picks.length < s.seats ? "draw" : "finished";
	}
	function touch(s, id, now) {
		if (!s.organizer && s.seats < 2 || s.players.length !== s.seats || s.picks.length) return false;
		const mine = s.players.findIndex((p) => p.id === id);
		let changed = false;
		if (s.hostSeen == null || isHost(s, id) && now - s.hostSeen >= 1e4) {
			s.hostSeen = now;
			changed = true;
		}
		if (s.memberSeen == null || mine >= 0 && now - s.memberSeen >= 1e4) {
			s.memberSeen = now;
			changed = true;
		}
		return changed;
	}
	function canClearSeats(s, host, mine, phase, now) {
		if (s.organizer && phase === "lobby") return host && s.players.length > 0;
		if (!s.organizer && s.seats < 2 || s.players.length !== s.seats || s.picks.length || phase !== "rps" && phase !== "draw") return false;
		if (host || !s.organizer && s.script && mine >= 0) return true;
		return now - (mine >= 0 ? s.hostSeen : Math.max(s.hostSeen, s.memberSeen)) > 12e4;
	}
	function decide(s, b, now) {
		const kinds = [...new Set(b.contenders.map((i) => b.moves[i]))];
		b.flip = now + 1600;
		b.end = b.flip + 3e3;
		if (kinds.length !== 2) {
			b.next = b.contenders.slice();
			b.message = "平局，请重新出拳";
			return;
		}
		const winner = kinds.find((k) => kinds.includes((k + 1) % 3));
		const win = b.contenders.filter((i) => b.moves[i] === winner);
		const lose = b.contenders.filter((i) => b.moves[i] !== winner);
		if (win.length === 1) s.order[s.order.indexOf(-1)] = win[0];
		else b.next = win;
		if (lose.length === 1) s.order[s.order.lastIndexOf(-1)] = lose[0];
		else b.next = lose;
		b.message = b.next.length ? win.length === 1 ? s.players[win[0]].name + " 先抽，另外两人加赛" : s.players[lose[0]].name + " 最后抽，另外两人加赛" : "抽签顺序已确定";
	}
	function apply(s, id, body, now) {
		check(typeof id === "string" && id && body && body.round === s.round, "轮次已更新，请同步后再试。");
		const { action } = body;
		const mine = s.players.findIndex((p) => p.id === id);
		const host = isHost(s, id);
		const b = current(s, now), phase = phaseOf(s, b, now);
		if (action === "join") {
			check(!s.organizer || !host, "你是本场房主，不参与抽签。");
			check(phase === "lobby" && mine < 0, "席位已满或你已经入座。");
			const nick = name(body.name);
			check(s.organizer?.name.toLowerCase() !== nick.toLowerCase(), "这个昵称已由房主使用。");
			check(!s.players.some((p) => p.name.toLowerCase() === nick.toLowerCase()), "这个昵称已有人使用。");
			s.players.push({
				id,
				name: nick
			});
			if (s.players.length === s.seats) start(s, now);
		} else if (action === "leave") {
			check(mine >= 0 && phase === "lobby", "当前不能退出席位。");
			check(s.organizer || s.players.length > 1, "你是唯一的房主，请等待其他人加入。");
			s.players.splice(mine, 1);
		} else if (action === "move") {
			check(phase === "rps" && body.bout === b.bout && b.contenders.includes(mine), "当前不需要你出拳。");
			check(b.moves[mine] === null && [
				0,
				1,
				2
			].includes(body.move), "手势无效或已经锁定。");
			b.moves[mine] = body.move;
			if (b.contenders.every((i) => b.moves[i] !== null)) decide(s, b, now);
			s.battle = b;
			touch(s, id, now);
		} else if (action === "draw") {
			const step = s.picks.length;
			check(phase === "draw" && mine >= 0 && mine === s.order[step] && body.step === step, "当前不能抽签，请核对顺序。");
			const count = s.mode === "single" ? 1 : Math.ceil(s.pool.length / (s.seats - step));
			const picked = Array.from({ length: count }, () => take(s.pool));
			if (s.script?.method === "random") picked.sort((a, b) => a - b);
			s.picks.push(picked);
			s.until = now + 1600;
		} else if (action === "clearSeats") {
			check(body.revision === s.revision, "进度已更新，请重新确认。");
			check(canClearSeats(s, host, mine, phase, now), "现在不能重置席位，请查看最新进度。");
			s.players = !s.organizer && host && !s.script ? s.players.slice(0, 1) : [];
			s.round++;
			start(s, now);
		} else {
			check(host, "只有房主可以执行此操作。");
			if (action === "reset") {
				check(body.revision === s.revision, "进度已更新，请重新确认。");
				s.players = s.organizer || s.script && s.seats > 1 ? [] : s.players.slice(0, 1);
			} else {
				check(phase === "finished" && (action === "again" || action === "continue"), "请等待本轮结束。");
				if (action === "continue") check(s.mode === "single" && s.pool.length >= s.seats, "剩余签项不足以再抽一轮。");
			}
			if (action !== "continue") s.pool = s.items.map((_, i) => i);
			s.round++;
			start(s, now);
		}
		s.revision++;
		return s;
	}
	function view(s, id, now) {
		const mine = s.players.findIndex((p) => p.id === id);
		const host = isHost(s, id);
		const b = current(s, now), phase = phaseOf(s, b, now);
		const show = phase === "reveal";
		const hidden = phase === "shaking";
		const step = s.picks.length - Number(phase === "spinning");
		const moves = b ? b.moves : Array(s.seats).fill(null);
		return {
			...s.script ? { script: s.script } : {},
			title: s.title,
			itemsCount: s.items.length,
			seats: s.seats,
			mode: s.mode,
			ordering: s.ordering,
			players: s.players.map((p) => p.name),
			mine,
			host,
			...s.organizer ? {
				hostOnly: true,
				hostName: s.organizer.name
			} : {},
			canClearSeats: canClearSeats(s, host, mine, phase, now),
			round: s.round,
			revision: s.revision,
			phase,
			order: s.order.map((i) => hidden && b.contenders.includes(i) ? -1 : i),
			contenders: b ? b.contenders.slice() : [],
			locked: moves.map((m) => m !== null),
			moves: moves.map((m, i) => show || i === mine ? m : null),
			message: show ? b.message : "",
			bout: b?.bout ?? 0,
			step,
			results: phase === "finished" ? s.picks.map((ids, i) => ({
				name: s.players[s.order[i]].name,
				items: ids.map((n) => s.items[n]),
				...s.script?.method === "random" ? { episodes: ids.map((n) => s.script.first + n) } : {}
			})) : [],
			left: s.pool.length,
			now,
			until: hidden ? b.flip : show ? b.end : phase === "spinning" ? s.until : 0
		};
	}
	return {
		create,
		apply,
		view,
		touch
	};
}
//#endregion
//#region custom-api.mjs
const lotterySchemas = /* @__PURE__ */ new WeakSet();
const lotteryBodyLimit = 200 * 1024;
async function readLotteryBody(request) {
	if (Number(request.headers.get("Content-Length")) > lotteryBodyLimit) return null;
	if (!request.body) throw new Error("Empty body");
	const reader = request.body.getReader();
	const decoder = new TextDecoder("utf-8", { fatal: true });
	let length = 0, text = "";
	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			length += value.byteLength;
			if (length > lotteryBodyLimit) {
				await reader.cancel().catch(() => {});
				return null;
			}
			text += decoder.decode(value, { stream: true });
		}
	} finally {
		reader.releaseLock();
	}
	const body = JSON.parse(text + decoder.decode());
	if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid body");
	return body;
}
async function handleLottery(request, db, publicOrigin, pagesOrigin, engine, saveScriptRoom) {
	const headers = new Headers({
		"Vary": "Origin",
		"Cache-Control": "private, no-store",
		"Referrer-Policy": "no-referrer",
		"X-Content-Type-Options": "nosniff"
	});
	const fail = (status, error) => Response.json({ error }, {
		status,
		headers
	});
	const origin = request.headers.get("Origin");
	if (origin) {
		if (origin === "null" || origin !== publicOrigin && origin !== pagesOrigin) return fail(403, "请使用房间分享链接进入。");
		headers.set("Access-Control-Allow-Origin", origin);
	} else if (request.headers.get("Sec-Fetch-Site") === "cross-site") return fail(403, "请使用房间分享链接进入。");
	const url = new URL(request.url);
	if (url.pathname !== "/api/room") return fail(404, "找不到此接口。");
	if (request.method === "OPTIONS") {
		headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
		headers.set("Access-Control-Allow-Headers", "Content-Type, X-Seat");
		headers.set("Access-Control-Max-Age", "600");
		return new Response(null, {
			status: 204,
			headers
		});
	}
	if (request.method !== "POST") return fail(405, "请在抽签页内操作。");
	const code = url.searchParams.get("room") || "";
	if (!/^[0-9a-f]{32}$/.test(code) || url.searchParams.getAll("room").length !== 1) return fail(400, "房间链接不完整，请重新打开分享链接。");
	const id = request.headers.get("X-Seat") || "";
	if (!/^[0-9a-f]{32}$/.test(id)) return fail(401, "浏览器身份无效，请刷新页面。");
	if ((request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase() !== "application/json") return fail(415, "请在抽签页内操作。");
	let body;
	try {
		body = await readLotteryBody(request);
	} catch {
		return fail(400, "无法读取请求，请使用 UTF-8 格式重试。");
	}
	if (!body) return fail(413, "内容超过 200 KB，请缩短签文后重试。");
	const action = body.action;
	if (typeof action !== "string" || !action) return fail(409, "请先选择操作。");
	const rejected = (error) => {
		const message = error instanceof Error ? error.message : "";
		return fail(409, /[\u4e00-\u9fff]/.test(message) && message.length <= 160 && !/[a-fA-F0-9]{32}|[\r\n]/.test(message) ? message : "操作未完成，请同步最新房间状态后再试。");
	};
	try {
		if (!lotterySchemas.has(db)) {
			await db.prepare("CREATE TABLE IF NOT EXISTS lottery_rooms (code TEXT PRIMARY KEY, version INTEGER NOT NULL, payload TEXT NOT NULL)").run();
			lotterySchemas.add(db);
		}
		if (action === "create") {
			if (!body.config || typeof body.config !== "object" || Array.isArray(body.config)) return fail(409, "请填写房间设置和签文。");
			const now = Date.now();
			let state;
			try {
				state = engine.create(id, body.config, now);
			} catch (error) {
				return rejected(error);
			}
			const insert = db.prepare("INSERT OR IGNORE INTO lottery_rooms(code, version, payload) VALUES (?, 1, ?)").bind(code, JSON.stringify(state));
			const inserted = saveScriptRoom && state.script?.id === "new" ? await saveScriptRoom(db, insert, state, body.config.cover) : await insert.run();
			if (!inserted.meta.changes) return fail(409, "房间已创建，请打开原房间链接或重新创建。");
			const view = engine.view(state, id, now);
			if (inserted.projectNo) view.projectNo = inserted.projectNo;
			return Response.json(view, { headers });
		}
		for (let attempt = 0; attempt < 32; attempt++) {
			const row = await db.prepare("SELECT version,payload FROM lottery_rooms WHERE code=?").bind(code).first();
			if (!row) return fail(404, "找不到房间，请核对邀请链接。");
			const state = JSON.parse(row.payload);
			const now = Date.now();
			if (action === "sync") {
				if (!engine.touch?.(state, id, now)) return Response.json(engine.view(state, id, now), { headers });
			} else try {
				engine.apply(state, id, body, now);
			} catch (error) {
				return rejected(error);
			}
			const reply = Response.json(engine.view(state, id, now), { headers });
			if ((await db.prepare("UPDATE lottery_rooms SET payload=?, version=version+1 WHERE code=? AND version=?").bind(JSON.stringify(state), code, row.version).run()).meta.changes) return reply;
		}
		return fail(409, "多人正在操作，请等待进度更新后再试。");
	} catch {
		return fail(503, "暂时无法同步房间，请稍后重试。");
	}
}
//#endregion
//#region worker.mjs
const lotteryEngine = createLotteryEngine();
var DrawRoom = class extends DurableObject {
	constructor(ctx, env) {
		super(ctx, env);
		this.pagesOrigin = (env.PAGES_ORIGIN || "").trim().replace(/\/+$/, "");
		this.db = storage((sql, values) => {
			const cursor = ctx.storage.sql.exec(sql, ...values);
			return {
				rows: cursor.toArray(),
				changes: cursor.rowsWritten
			};
		}, (fn) => ctx.storage.transactionSync(fn));
	}
	async fetch(request) {
		const url = new URL(request.url);
		if (url.searchParams.has("room")) return handleLottery(request, this.db, url.origin, this.pagesOrigin, lotteryEngine);
		return route(request, this.db, new URL(request.url).origin, this.pagesOrigin);
	}
};
var worker_default = { fetch(request, env) {
	const url = new URL(request.url);
	if (url.pathname !== "/api/room") return env.ASSETS.fetch(request);
	const code = url.searchParams.get("room");
	if (code !== null && !/^[a-f0-9]{32}$/.test(code)) return new Response("Invalid room", { status: 400 });
	return env.DRAW_ROOM.get(env.DRAW_ROOM.idFromName(code ? "lottery:" + code : "episode-draw-v1")).fetch(request);
} };
//#endregion
export { DrawRoom, worker_default as default };
