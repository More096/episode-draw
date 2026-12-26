import {materialize} from './plan.js';

export function createLotteryEngine() {
  function check(ok, message) {
    if (!ok) throw new Error(message);
  }
  function line(value, label, max) {
    check(typeof value === 'string' && !/[\r\n\u2028\u2029]/u.test(value), label + '须为单行文字。');
    const s = value.normalize('NFC').trim();
    check(s.replace(/[\p{Cf}\s]/gu, '') && !/\p{Cc}/u.test(s) && [...s].length <= max,
      label + '长度应为 1 至 ' + max + ' 个字符。');
    return s;
  }
  function name(value) {
    return line(typeof value === 'string' ?
      value.normalize('NFKC').replace(/\p{Cf}/gu, '').replace(/ +/g, ' ') : value, '昵称', 12);
  }
  function sample(n) {
    const max = 2 ** 32, word = new Uint32Array(1);
    do { crypto.getRandomValues(word); } while (word[0] >= max - max % n);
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
    return {bout, contenders, moves:Array(seats).fill(null), flip:0, end:0, message:'', next:[]};
  }
  function start(s, now) {
    s.order = Array(s.seats).fill(-1);
    s.picks = [];
    s.until = 0;
    s.battle = null;
    if (s.players.length !== s.seats) return;
    s.hostSeen = s.memberSeen = now;
    const all = s.players.map((_, i) => i);
    if (s.ordering === 'rps') s.battle = battle(1, all, s.seats);
    else s.order = Array.from({length:s.seats}, () => take(all));
  }
  function create(id, config, now) {
    check(typeof id === 'string' && id && config, '无法创建房间，请重新进入。');
    if (Object.hasOwn(config,'script')) config=materialize(config);
    check(config.hostOnly === undefined || typeof config.hostOnly === 'boolean', '请重新选择房主模式。');
    const {items, seats, mode, ordering} = config;
    check(Array.isArray(items) && items.length > 0 && items.length <= 500, '请填写 1 至 500 个签项。');
    const list = Array.from(items, (item, i) => line(item, '第 ' + (i+1) + ' 个签项', 80));
    check(new Set(list).size === list.length, '签项不能重复。');
    check(Number.isInteger(seats) && seats >= 1 && seats <= 30 && seats <= list.length,
      '席位应为 1 至 30 人，且不能超过签项数。');
    check(mode === 'split' || mode === 'single', '请选择抽签模式。');
    const kind = seats === 2 || seats === 3 ? ordering ?? 'random' : 'random';
    check(kind === 'random' || kind === 'rps', '请选择定序方式。');
    const creator = {id, name:name(config.name)};
    const s = {title:line(config.title ?? '随机抽签', '标题', 80), items:list,
      seats, mode, ordering:kind, players:config.hostOnly ? [] : [creator], round:1,
      revision:1, pool:list.map((_, i)=>i)};
    // A dedicated host never gets a player index, even after a round or seat reset.
    if (config.hostOnly) s.organizer = creator;
    if (config.script) s.script=config.script;
    start(s, now);
    return s;
  }
  function isHost(s, id) {
    return s.organizer ? s.organizer.id === id : !!s.players.length && s.players[0].id === id;
  }
  // Derive a rematch on demand, including when all clients were disconnected at transition time.
  function current(s, now) {
    const b = s.battle;
    if (b && b.next.length && now >= b.end) return battle(b.bout + 1, b.next, s.seats);
    return b;
  }
  function phaseOf(s, b, now) {
    if (s.players.length < s.seats) return 'lobby';
    if (b && !b.end) return 'rps';
    if (b && now < b.flip) return 'shaking';
    if (b && now < b.end) return 'reveal';
    if (now < s.until) return 'spinning';
    return s.picks.length < s.seats ? 'draw' : 'finished';
  }
  // Only two timestamps are needed per full room. Old rooms get a grace period
  // on first sync. Presence writes do not change the confirmation revision.
  function touch(s, id, now) {
    if ((!s.organizer && s.seats < 2) || s.players.length !== s.seats || s.picks.length) return false;
    const mine = s.players.findIndex(p => p.id === id);
    let changed = false;
    if (s.hostSeen == null || (isHost(s,id) && now - s.hostSeen >= 10000)) {
      s.hostSeen = now;
      changed = true;
    }
    if (s.memberSeen == null || (mine >= 0 && now - s.memberSeen >= 10000)) {
      s.memberSeen = now;
      changed = true;
    }
    return changed;
  }
  function canClearSeats(s, host, mine, phase, now) {
    if (s.organizer && phase === 'lobby') return host && s.players.length > 0;
    if ((!s.organizer && s.seats < 2) || s.players.length !== s.seats || s.picks.length ||
        (phase !== 'rps' && phase !== 'draw')) return false;
    if (host || (!s.organizer && s.script && mine >= 0)) return true;
    const last = mine >= 0 ? s.hostSeen : Math.max(s.hostSeen, s.memberSeen);
    return now - last > 120000;
  }
  function decide(s, b, now) {
    const kinds = [...new Set(b.contenders.map(i => b.moves[i]))];
    b.flip = now + 1600;
    b.end = b.flip + 3000;
    if (kinds.length !== 2) {
      b.next = b.contenders.slice();
      b.message = '平局，请重新出拳';
      return;
    }
    // Rock = 0, scissors = 1, paper = 2. A single winner leads, a single loser goes last.
    const winner = kinds.find(k => kinds.includes((k + 1) % 3));
    const win = b.contenders.filter(i => b.moves[i] === winner);
    const lose = b.contenders.filter(i => b.moves[i] !== winner);
    if (win.length === 1) s.order[s.order.indexOf(-1)] = win[0];
    else b.next = win;
    if (lose.length === 1) s.order[s.order.lastIndexOf(-1)] = lose[0];
    else b.next = lose;
    b.message = b.next.length ? (win.length === 1 ? s.players[win[0]].name + ' 先抽，另外两人加赛'
      : s.players[lose[0]].name + ' 最后抽，另外两人加赛') : '抽签顺序已确定';
  }
  function apply(s, id, body, now) {
    check(typeof id === 'string' && id && body && body.round === s.round, '轮次已更新，请同步后再试。');
    const {action} = body;
    const mine = s.players.findIndex(p => p.id === id);
    const host = isHost(s, id);
    const b = current(s, now), phase = phaseOf(s, b, now);
    if (action === 'join') {
      check(!s.organizer || !host, '你是本场房主，不参与抽签。');
      check(phase === 'lobby' && mine < 0, '席位已满或你已经入座。');
      const nick = name(body.name);
      check(s.organizer?.name.toLowerCase() !== nick.toLowerCase(), '这个昵称已由房主使用。');
      check(!s.players.some(p => p.name.toLowerCase() === nick.toLowerCase()), '这个昵称已有人使用。');
      s.players.push({id, name:nick});
      if (s.players.length === s.seats) start(s, now);
    } else if (action === 'leave') {
      check(mine >= 0 && phase === 'lobby', '当前不能退出席位。');
      check(s.organizer || s.players.length > 1, '你是唯一的房主，请等待其他人加入。');
      s.players.splice(mine, 1);
    } else if (action === 'move') {
      check(phase === 'rps' && body.bout === b.bout && b.contenders.includes(mine), '当前不需要你出拳。');
      check(b.moves[mine] === null && [0,1,2].includes(body.move), '手势无效或已经锁定。');
      b.moves[mine] = body.move;
      if (b.contenders.every(i => b.moves[i] !== null)) decide(s, b, now);
      s.battle = b;
      touch(s, id, now);
    } else if (action === 'draw') {
      const step = s.picks.length;
      check(phase === 'draw' && mine >= 0 && mine === s.order[step] && body.step === step, '当前不能抽签，请核对顺序。');
      const count = s.mode === 'single' ? 1 : Math.ceil(s.pool.length / (s.seats - step));
      const picked=Array.from({length:count}, () => take(s.pool));
      if(s.script?.method==='random')picked.sort((a,b)=>a-b);
      s.picks.push(picked);
      s.until = now + 1600;
    } else if (action === 'clearSeats') {
      check(body.revision === s.revision, '进度已更新，请重新确认。');
      check(canClearSeats(s, host, mine, phase, now), '现在不能重置席位，请查看最新进度。');
      s.players = !s.organizer && host && !s.script ? s.players.slice(0,1) : [];
      s.round++;
      start(s, now);
    } else {
      check(host, '只有房主可以执行此操作。');
      if (action === 'reset') {
        check(body.revision === s.revision, '进度已更新，请重新确认。');
        s.players = s.organizer || (s.script && s.seats>1) ? [] : s.players.slice(0,1);
      } else {
        check(phase === 'finished' && (action === 'again' || action === 'continue'), '请等待本轮结束。');
        if (action === 'continue') check(s.mode === 'single' && s.pool.length >= s.seats, '剩余签项不足以再抽一轮。');
      }
      if (action !== 'continue') s.pool = s.items.map((_, i) => i);
      s.round++;
      start(s, now);
    }
    s.revision++;
    return s;
  }
  function view(s, id, now) {
    const mine = s.players.findIndex(p => p.id === id);
    const host = isHost(s, id);
    const b = current(s, now), phase = phaseOf(s, b, now);
    const show = phase === 'reveal';
    const hidden = phase === 'shaking';
    const step = s.picks.length - Number(phase === 'spinning');
    const moves = b ? b.moves : Array(s.seats).fill(null);
    return {
      ...(s.script ? {script:s.script} : {}),
      title:s.title, itemsCount:s.items.length, seats:s.seats, mode:s.mode, ordering:s.ordering,
      players:s.players.map(p => p.name), mine, host,
      ...(s.organizer ? {hostOnly:true, hostName:s.organizer.name} : {}),
      canClearSeats:canClearSeats(s, host, mine, phase, now),
      round:s.round, revision:s.revision, phase,
      order:s.order.map(i => hidden && b.contenders.includes(i) ? -1 : i),
      contenders:b ? b.contenders.slice() : [], locked:moves.map(m => m !== null),
      moves:moves.map((m,i) => show || i === mine ? m : null), message:show ? b.message : '',
      bout:b?.bout ?? 0, step,
      results:phase === 'finished' ? s.picks.map((ids,i) =>
        ({name:s.players[s.order[i]].name, items:ids.map(n => s.items[n]),
          ...(s.script?.method==='random'?{episodes:ids.map(n=>s.script.first+n)}:{})})) : [],
      left:s.pool.length, now,
      until:hidden ? b.flip : show ? b.end : phase === 'spinning' ? s.until : 0
    };
  }
  return {create, apply, view, touch};
}
