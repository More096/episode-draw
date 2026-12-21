/* Local, private rehearsal engine: mirrors the room without contacting it. */
(() => {
function lobby() { return { players: [], battle: null, picks: [] }; }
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
function current(room, now) {
    const b = room.battle;
    if (b && b.end && now >= b.end && b.next.length)
        room.battle = bout(b.number + 1, b.next, b.order);
    return room;
}
function stage(room, now) {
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
function decide(room, b, now) {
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
function cleanName(n) {
    return n.normalize("NFKC").replace(/[\p{Cc}\p{Cf}]/gu, "").trim().replace(/\s+/g, " ");
}
function apply(room, id, body, now, canReset) {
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
    const episodes = notes.slice(group * 11, group * 11 + 11).map(([score, memo], i) => ({ num: start + i, score, memo }));
    return {
        score: (episodes.reduce((n, e) => n + e.score, 0) / episodes.length).toFixed(1),
        key: "第 " + episodes.filter(e => e.score === 5).map(e => e.num).join("、") + " 集",
        focus: tips[group][0], handover: tips[group][1], episodes
    };
}

function view(room, id, row, online, canReset, error) {
    const now = Date.now();
    current(room, now);
    const phase = stage(room, now);
    const b = room.battle;
    const mine = room.players.findIndex(p => p.id === id);
    const picks = room.picks;
    const visible = phase === "reveal" || phase === "draw" || phase === "spinning" || phase === "finished";
    const order = visible ? b.order : b?.order.map(n => b?.contenders.includes(n) ? -1 : n) ?? [-1, -1, -1];
    const results = phase === "finished" ? picks.map((p, i) => ({ group: p.group, name: room.players[order[i]].name, assessment: assess(p.group) })) : [];
    return { revision: row.revision, round: row.round, now, online, phase, mine, canReset, players: room.players.map(p => p.name),
        bout: b?.number ?? 0, contenders: b?.contenders ?? [], order, locked: b?.moves.map(x => x !== null) ?? [],
        moves: b?.moves.map((m, i) => phase === "reveal" || i === mine ? m : null) ?? [], message: phase === "reveal" ? b?.message : "",
        step: picks.length - (phase === "spinning" ? 1 : 0), results,
        until: phase === "shaking" ? b.flip : phase === "reveal" ? b.end : phase === "spinning" ? picks[picks.length - 1].until : 0, error };
}


  const SIMULATED_ORIGIN = 'https://rehearsal.invalid';
  window.startScriptRehearsal = function startScriptRehearsal(name) {
    if (name !== 'shyhs') return false;
    const human = 'rehearsal-local-player';
    const bots = [
      {id:'rehearsal-bot-a', name:'测试成员 A'},
      {id:'rehearsal-bot-b', name:'测试成员 B'}
    ];
    const ticket = 'local-rehearsal-seat';
    let room, round = 1, revision = 0;
    let joinAt = 0, moveBout = 0, moveAt = 0, drawKey = '', drawAt = 0;
    function reinitialize(now) {
      room = lobby();
      apply(room, human, {action:'join', name}, now, true);
      revision++;
      joinAt = now;
      moveBout = 0;
      moveAt = 0;
      drawKey = '';
      drawAt = 0;
    }
    reinitialize(Date.now());

    // Bots play only in simulated state. Polls advance time; no network or
    // production credentials are used. Each action goes through the same game
    // engine, including invalid actions, ties, animation durations, and picks.
    function update(now) {
      const priorBout = room.battle?.number;
      current(room, now);
      if (priorBout !== room.battle?.number) revision++;
      if (stage(room, now) === 'lobby') {
        if (room.players[0]?.id !== human) return;
        bots.forEach((bot, i) => {
          if (!room.players.some(p => p.id === bot.id) &&
              now >= joinAt + 700 + 850 * i) {
            if (!apply(room, bot.id, {action:'join', name:bot.name}, now, false)) revision++;
          }
        });
      }
      const b = room.battle;
      if (b && stage(room, now) === 'rps') {
        if (moveBout !== b.number) {
          moveBout = b.number;
          moveAt = now;
        }
        bots.forEach((bot, i) => {
          const seat = room.players.findIndex(p => p.id === bot.id);
          if (b.contenders.includes(seat) && b.moves[seat] === null &&
              now >= moveAt + 650 + 780 * i) {
            const move = randomGroup([0,1,2]);
            if (!apply(room, bot.id, {action:'move', bout:b.number, move}, now, false)) revision++;
          }
        });
      }
      if (stage(room, now) === 'draw') {
        const step = room.picks.length;
        const drawer = room.players[b.order[step]];
        if (!drawer || drawer.id === human) return;
        const key = round + ':' + step;
        if (drawKey !== key) {
          drawKey = key;
          drawAt = now + 900;
        }
        if (now >= drawAt && !apply(room, drawer.id, {action:'draw', step}, now, false)) revision++;
      }
    }

    function reply(body, status=200) {
      // Copy on the response boundary, so future actions cannot change the
      // earlier view held by React. No private game state leaks via the view.
      const snapshot = JSON.parse(JSON.stringify(body));
      return {status, json: async () => snapshot};
    }

    window.EPISODE_API_ORIGIN = SIMULATED_ORIGIN;
    window.episodeRoomFetch = async function mockRoomFetch(url, init) {
      if (init?.signal?.aborted) throw new Error('Cancelled');
      if (url !== SIMULATED_ORIGIN + '/api/room') throw new Error('Unknown rehearsal room');
      const body = JSON.parse(init.body);
      if (body.action === 'enter') return reply({ticket});
      const now = Date.now();
      update(now);
      let error = '';
      if (body.action !== 'sync') {
        if (body.round !== undefined && body.round !== round) {
          error = '房间已更新，请重新确认。';
        } else if (body.action === 'reset') {
          if (['shaking','reveal','spinning'].includes(stage(room, now))) {
            error = '现在不能执行这项操作，已同步最新进度。';
          } else {
            round++;
            reinitialize(now);
          }
        } else if (body.action === 'leave' && stage(room, now) === 'lobby') {
          // A user may try the lobby controls. Remove simulated members
          // alongside the leaving human, and wait for a new local join.
          room = lobby();
          revision++;
        } else {
          const actionBody = body.action === 'join' ? {...body, name} : body;
          error = apply(room, human, actionBody, now, true);
          if (!error) {
            revision++;
            if (body.action === 'join') joinAt = now;
          }
        }
      }
      return reply(view(room, human, {revision, round}, 3, true, error), error ? 409 : 200);
    };
    return true;
  };
})();
