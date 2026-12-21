import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const cfg=readFileSync(new URL('../docs/config.js',import.meta.url),'utf8');
const endpoint='https://episode-draw.shyhs666.workers.dev/api/room';
const alt='https://episode-draw-more096.pages.dev/api/room';
function testBrowser(mode,host='more096.github.io') {
  const window={},calls=[];
  runInNewContext(cfg,{window,location:{hostname:host},AbortController,setTimeout:(fn,ms)=>setTimeout(fn,ms===3100?35:100),clearTimeout,
    fetch:async (url,options)=>{
      calls.push([url,JSON.parse(options.body).action,options.headers['x-seat']]);
      return mode(url,options,calls.length);
    }});
  const act=(action,signal=new AbortController().signal)=>window.episodeRoomFetch(endpoint,
    {signal,method:'POST',headers:{'x-seat':'demo'},body:JSON.stringify({action})});
  return {window,calls,act};
}
const ok=(data={phase:'lobby'},status=200)=>new Response(JSON.stringify(data),{status});
const a=testBrowser(()=>ok());
assert.equal(a.window.EPISODE_API_ORIGIN+'/api/room',endpoint);
await a.act('sync');
assert.deepEqual(a.calls,[[alt,'sync','demo']]);
for (const failure of [()=>{throw Error('offline')},()=>new Response('Unavailable',{status:503}),()=>new Response('<html>'),(url,opts)=>new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('timeout'))))]) {
  const b=testBrowser((u,o,i)=>i===1?failure(u,o):ok());
  assert.equal((await (await b.act('sync')).json()).phase,'lobby');
  await b.act('sync');
  assert.deepEqual(b.calls.map(r=>r[0]),[alt,endpoint,endpoint]);
}
for (const action of ['enter','join','leave','move','draw','reset']) {
  const c=testBrowser((u,o,i)=>i===1?Promise.reject(Error('offline')):ok());
  await assert.rejects(c.act(action));
  assert.equal(c.calls.length,1);
  await c.act('sync');
  assert.equal(c.calls[1][0],endpoint);
}
const d=testBrowser(()=>ok({expired:true},401));assert.equal((await d.act('sync')).status,401);assert.equal(d.calls.length,1);
const s=testBrowser(()=>ok({error:'Conflict',phase:'lobby'},409));assert.equal((await s.act('draw')).status,409);assert.equal(s.calls.length,1);
const e=testBrowser(()=>ok({ticket:'test'}));assert.equal((await(await e.act('enter')).json()).ticket,'test');
const z=new AbortController();z.abort();await assert.rejects(e.act('sync',z.signal));assert.equal(e.calls.length,1);
const f=testBrowser(()=>ok(),'episode-draw-more096.pages.dev');assert.equal(f.window.EPISODE_API_ORIGIN,'');assert.equal(f.window.episodeRoomFetch,undefined);
console.log('OK: sticky failover, abort, no repeated draws, session, same origin, 401/409');
