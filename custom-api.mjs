// One schema per connection, one independently versioned record per custom room.
const lotterySchemas = new WeakSet();
const lotteryBodyLimit = 200 * 1024;

async function readLotteryBody(request) {
  if (Number(request.headers.get('Content-Length')) > lotteryBodyLimit) return null;
  if (!request.body) throw new Error('Empty body');
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', {fatal:true});
  let length = 0, text = '';
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > lotteryBodyLimit) {
        await reader.cancel().catch(() => {});
        return null;
      }
      text += decoder.decode(value,{stream:true});
    }
  } finally { reader.releaseLock(); }
  const body = JSON.parse(text + decoder.decode());
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Invalid body');
  return body;
}

export async function handleLottery(request,db,publicOrigin,pagesOrigin,engine,saveScriptRoom) {
  const headers = new Headers({
    'Vary':'Origin', 'Cache-Control':'private, no-store',
    'Referrer-Policy':'no-referrer', 'X-Content-Type-Options':'nosniff'
  });
  const fail = (status,error) => Response.json({error},{status,headers});
  const origin = request.headers.get('Origin');
  if (origin) {
    if (origin === 'null' || (origin !== publicOrigin && origin !== pagesOrigin))
      return fail(403,'请使用房间分享链接进入。');
    headers.set('Access-Control-Allow-Origin',origin);
  } else if (request.headers.get('Sec-Fetch-Site') === 'cross-site') {
    return fail(403,'请使用房间分享链接进入。');
  }
  const url = new URL(request.url);
  if (url.pathname !== '/api/room') return fail(404,'找不到此接口。');
  if (request.method === 'OPTIONS') {
    headers.set('Access-Control-Allow-Methods','POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers','Content-Type, X-Seat');
    headers.set('Access-Control-Max-Age','600');
    return new Response(null,{status:204,headers});
  }
  if (request.method !== 'POST') return fail(405,'请在抽签页内操作。');
  const code = url.searchParams.get('room') || '';
  if (!/^[0-9a-f]{32}$/.test(code) || url.searchParams.getAll('room').length !== 1)
    return fail(400,'房间链接不完整，请重新打开分享链接。');
  const id = request.headers.get('X-Seat') || '';
  if (!/^[0-9a-f]{32}$/.test(id)) return fail(401,'浏览器身份无效，请刷新页面。');
  const type = request.headers.get('Content-Type') || '';
  if (type.split(';')[0].trim().toLowerCase() !== 'application/json')
    return fail(415,'请在抽签页内操作。');
  let body;
  try { body = await readLotteryBody(request); }
  catch { return fail(400,'无法读取请求，请使用 UTF-8 格式重试。'); }
  if (!body) return fail(413,'内容超过 200 KB，请缩短签文后重试。');
  const action = body.action;
  if (typeof action !== 'string' || !action) return fail(409,'请先选择操作。');
  const rejected = (error) => {
    const message = error instanceof Error ? error.message : '';
    const safe = /[\u4e00-\u9fff]/.test(message) && message.length <= 160 &&
      !/[a-fA-F0-9]{32}|[\r\n]/.test(message);
    return fail(409,safe ? message : '操作未完成，请同步最新房间状态后再试。');
  };
  try {
    if (!lotterySchemas.has(db)) {
      await db.prepare('CREATE TABLE IF NOT EXISTS lottery_rooms (code TEXT PRIMARY KEY, version INTEGER NOT NULL, payload TEXT NOT NULL)').run();
      lotterySchemas.add(db);
    }
    if (action === 'create') {
      if (!body.config || typeof body.config !== 'object' || Array.isArray(body.config))
        return fail(409,'请填写房间设置和签文。');
      const now = Date.now();
      let state;
      try { state = engine.create(id,body.config,now); }
      catch (error) { return rejected(error); }
      const insert = db.prepare('INSERT OR IGNORE INTO lottery_rooms(code, version, payload) VALUES (?, 1, ?)')
        .bind(code,JSON.stringify(state));
      const inserted = saveScriptRoom && state.script?.id==='new'
        ? await saveScriptRoom(db,insert,state,body.config.cover)
        : await insert.run();
      if(!inserted.meta.changes)return fail(409,'房间已创建，请打开原房间链接或重新创建。');
      const view=engine.view(state,id,now);
      if(inserted.projectNo)view.projectNo=inserted.projectNo;
      return Response.json(view,{headers});
    }
    // A concurrent command may have won. Reapply to fresh state so engine checks
    // the original round, bout, step and actor before any further write.
    for (let attempt = 0; attempt < 32; attempt++) {
      const row = await db.prepare('SELECT version,payload FROM lottery_rooms WHERE code=?').bind(code).first();
      if (!row) return fail(404,'找不到房间，请核对邀请链接。');
      const state = JSON.parse(row.payload);
      const now = Date.now();
      if (action === 'sync') {
        if (!engine.touch?.(state,id,now)) return Response.json(engine.view(state,id,now),{headers});
      } else {
        try { engine.apply(state,id,body,now); }
        catch (error) { return rejected(error); }
      }
      const reply = Response.json(engine.view(state,id,now),{headers});
      const updated = await db.prepare('UPDATE lottery_rooms SET payload=?, version=version+1 WHERE code=? AND version=?')
        .bind(JSON.stringify(state),code,row.version).run();
      if (updated.meta.changes) return reply;
    }
    return fail(409,'多人正在操作，请等待进度更新后再试。');
  } catch {
    return fail(503,'暂时无法同步房间，请稍后重试。');
  }
}
