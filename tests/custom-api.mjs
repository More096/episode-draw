import assert from 'node:assert/strict';
import {openDatabase} from '../backend/sqlite.mjs';
import {handleLottery} from '../custom-api.mjs';

const app='https://draw.example.org', pages='https://team.github.io';
const room='1'.repeat(32), room2='2'.repeat(32), owner='a'.repeat(32), member='b'.repeat(32);
const db = openDatabase(':memory:');
const engine = {
  create(id,config,now) {
    if (!config.title) throw new Error('请填写标题。');
    return {title:config.title,items:config.items,owner:id,round:1,revision:1,step:0,members:[],created:now};
  },
  apply(state,id,body) {
    if (body.round !== state.round) throw new Error('本轮已结束。');
    if (body.action === 'join') state.members.push(id);
    else if (body.action === 'draw' && body.step===state.step && id===state.owner) state.step++;
    else if (body.action === 'reject') throw new Error('不可泄露身份 '+state.owner);
    else throw new Error('无法执行此次操作。');
    state.revision++;
  },
  view(s,id,now) {
    return {phase:'lobby',round:s.round,revision:s.revision,title:s.title,step:s.step,
      itemCount:s.items.length,owner:s.owner===id,members:s.members.length,now};
  }
};
async function call(action,options={}) {
  const {code=room,id=owner,origin=pages,method='POST',args={},extra={},data}=options;
  const req = new Request(app+'/api/room?room='+code,{
    method,headers:{'Content-Type':'application/json; charset=utf-8','X-Seat':id,...(origin?{Origin:origin}:{}),...extra},
    body:method==='POST'?data??JSON.stringify({action,round:1,...args}):undefined
  });
  return handleLottery(req,db,app,pages,engine);
}
async function error(status,response){
  const r=await response;
  assert.equal(r.status,status);
  const value=await r.json();
  assert.deepEqual(Object.keys(value),['error']);
  assert.match(value.error,/[\u4e00-\u9fff]/);
  assert.ok(!value.error.includes(owner));
  return r;
}
let r=await call('',{method:'OPTIONS',id:''});
assert.equal(r.status,204);
assert.equal(r.headers.get('Access-Control-Allow-Origin'),pages);
assert.match(r.headers.get('Access-Control-Allow-Headers'),/X-Seat/i);
assert.equal(r.headers.get('Vary'),'Origin');
for (const origin of ['null','https://team.github.io.example.org','https://other.github.io']) {
  r=await error(403,call('sync',{origin}));
  assert.equal(r.headers.get('Access-Control-Allow-Origin'),null);
}
await error(403,call('sync',{origin:'',extra:{'Sec-Fetch-Site':'cross-site'}}));
await error(405,call('sync',{method:'GET'}));
await error(400,call('sync',{code:'A'.repeat(32)}));
await error(400,call('sync',{code:room+'&room='+room2}));
await error(401,call('sync',{id:'no-seat'}));
await error(415,call('sync',{extra:{'Content-Type':'text/plain'}}));
await error(400,call('sync',{data:new Uint8Array([255,254])}));
await error(400,call('sync',{data:'x'}));
await error(404,call('sync'));
await error(409,call('create',{args:{config:{}}}));
await error(413,call('create',{args:{config:{title:'字'.repeat(69000)}}}));
const title='第1幕 · 风与月', items=['张三','李四','特殊字符 " ? \u0027 < >'];
const args={config:{title,items}};
const creates=await Promise.all([call('create',{args}),call('create',{args})]);
assert.deepEqual(creates.map(q=>q.status).sort(),[200,409]);
const initial=await creates.find(q=>q.ok).json();
assert.equal(initial.title,title);
assert.equal(initial.itemCount,3);
assert.equal(initial.revision,1);
assert.equal(initial.owner,true);
assert.ok(!JSON.stringify(initial).includes(owner));
const raw=JSON.stringify({action:'create',config:{title:'长标题',items:['字'.repeat(65000)]}});
const body=raw.padEnd(raw.length+204800-Buffer.byteLength(raw));
assert.equal(Buffer.byteLength(body),204800);
await error(413,call('create',{code:room2,data:body+' '}));
assert.equal((await call('create',{code:room2,data:body})).status,200);
const joins=await Promise.all(Array.from({length:29},(_,i)=>call('join',{id:(i+1).toString(16).padStart(32,'0')})));
assert.ok(joins.every(q=>q.ok));
const viewer=await (await call('sync',{origin:app,id:member})).json();
assert.equal(viewer.owner,false);
assert.equal(viewer.members,29);
assert.equal(viewer.revision,30);
const second=await (await call('sync',{code:room2})).json();
assert.equal(second.revision,1);
assert.equal(second.members,0);
assert.equal(second.title,'长标题');
const draws=await Promise.all(Array.from({length:6},()=>call('draw',{args:{step:0}})));
assert.equal(draws.filter(q=>q.ok).length,1);
assert.equal(draws.filter(q=>q.status===409).length,5);
r=await error(409,call('draw',{id:member,args:{step:1}}));
assert.equal(r.headers.get('Access-Control-Allow-Origin'),pages);
await error(409,call('reject'));
await error(409,call('join',{args:{round:0}}));
const after=await (await call('sync')).json();
assert.equal(after.revision,31);
assert.equal(after.step,1);
db.close();
console.log('Passed custom API: CORS, UTF-8 200 KiB boundary, two-room isolation, atomic joins and draws, state privacy, stale actions.');
