import assert from 'node:assert/strict';
import {openDatabase} from '../backend/sqlite.mjs';
import {route} from '../backend/http.mjs';
import {handleLottery} from '../custom-api.mjs';
import {createLotteryEngine} from '../docs/engine.js';

const db=openDatabase(':memory:'), engine=createLotteryEngine(), origin='https://draw.example.org';
let now=Date.now();
Date.now=()=>now;
const endpoint=code=>async(id,action='sync',params={},status=200)=>{
  const req=new Request(origin+'/api/room'+(code?'?room='+code:''),{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Seat':id},
    body:JSON.stringify({action,heartbeat:true,...params})
  });
  const res=code?await handleLottery(req,db,origin,'',engine):await route(req,db,origin);
  const data=await res.json();
  assert.equal(res.status,status,action+' '+(data.error||''));
  return data;
};
const stamp=({round,revision})=>({round,revision});
// The first spinning ticket is already committed even though the UI still shows zero.
async function protectFirst(call,host,spin){
  assert.equal(spin.phase,'spinning');
  assert.equal(spin.step,0);
  assert.equal(spin.canClearSeats,false);
  await call(host,'clearSeats',stamp(spin),409);
  now=spin.until+1;
  const next=await call(host);
  assert.equal(next.step,1);
  assert.equal(next.canClearSeats,false);
  await call(host,'clearSeats',stamp(next),409);
  assert.equal((await call(host)).revision,spin.revision);
}

const script=endpoint();
const ids=await Promise.all([0,1,2,3].map(async()=> (await script('','enter')).ticket));
const [a,b,c,viewer]=ids;
async function fill(round){
  for(let i=0;i<3;i++)await script(ids[i],'join',{name:'成员'+i,round});
  return script(b);
}
let v=await fill(1);
assert.equal(v.phase,'rps');
assert.equal(v.canClearSeats,true);
assert.equal(v.canReset,false);
assert.equal((await script(viewer)).canClearSeats,false);
await script(viewer,'clearSeats',stamp(v),409);
await script(b,'reset',stamp(v),409);
await script(a,'move',{round:1,bout:1,move:0});
await script(b,'clearSeats',stamp(v),409);
v=await script(b,'clearSeats',stamp(await script(b)));
assert.equal(v.phase,'lobby');
assert.deepEqual(v.players,[]);
assert.equal(v.round,2);
await script(c,'move',{round:1,bout:1,move:1},409);

await fill(2);
now+=90000;
await script(c);
now+=31000;
assert.equal((await script(viewer)).canClearSeats,false);
now+=90000;
v=await script(viewer);
assert.equal(v.canClearSeats,true);
await script(viewer,'reset',stamp(v),409);
await script(c); // A returning player must invalidate the spectator's open dialog.
await script(viewer,'clearSeats',stamp(v),409);
now+=120001;
v=await script(viewer,'clearSeats',stamp(await script(viewer)));
assert.deepEqual(v.players,[]);
assert.equal(v.round,3);

await fill(3);
for(const [i,move] of [0,1,1].entries())await script(ids[i],'move',{round:3,bout:1,move});
now+=6500;
await script(b,'move',{round:3,bout:2,move:0});
await script(c,'move',{round:3,bout:2,move:1});
now+=6500;
assert.equal((await script(c)).canClearSeats,true);
await protectFirst(script,a,await script(a,'draw',{round:3,step:0}));

const custom=endpoint('1'.repeat(32)), seats=['a'.repeat(32),'b'.repeat(32)];
const [host,guest]=seats;
const config={name:'房主',items:['甲','乙','丙','丁'],seats:2,mode:'single',ordering:'random'};
await custom(host,'create',{config});
v=await custom(guest,'join',{round:1,name:'成员'});
assert.equal(v.canClearSeats,false);
await custom(guest,'clearSeats',stamp(v),409);
await custom(guest,'reset',stamp(v),409);
assert.equal((await custom(host)).canClearSeats,true);
async function drawTwo(v){
  for(let step=0;step<2;step++){
    const spin=await custom(seats[v.order[step]],'draw',{round:v.round,step});
    if(step===0)await protectFirst(custom,host,spin);
    now=spin.until+1;
  }
  return (await custom(host)).results.flatMap(r=>r.items);
}
const first=await drawTwo(v);
v=await custom(host,'continue',{round:1});
assert.equal(v.canClearSeats,true);
await custom(host,'clearSeats',{...stamp(v),revision:v.revision-1},409);
await custom(host,'clearSeats',{...stamp(v),round:1},409);
v=await custom(host,'clearSeats',stamp(v));
assert.equal(v.phase,'lobby');
assert.deepEqual(v.players,['房主']);
assert.equal(v.left,2);
assert.equal((await custom(guest)).mine,-1);
v=await custom(guest,'join',{round:v.round,name:'新成员'});
assert.deepEqual([...first,...await drawTwo(v)].sort(),config.items.sort());

// Before this feature, stored custom rooms had no presence timestamps.
const old=engine.create(host,{...config,ordering:'rps'},now);
engine.apply(old,guest,{action:'join',name:'成员',round:1},now);
delete old.hostSeen;
delete old.memberSeen;
const code='2'.repeat(32), spectator='c'.repeat(32), legacy=endpoint(code);
db.prepare('INSERT INTO lottery_rooms VALUES (?, 1, ?)').bind(code,JSON.stringify(old)).run();
assert.equal((await legacy(spectator)).canClearSeats,false);
now+=120001;
v=await legacy(spectator);
assert.equal(v.canClearSeats,true);
assert.equal((await legacy(guest)).canClearSeats,true);
await legacy(spectator,'clearSeats',stamp(v),409);
await legacy(host);
await legacy(guest,'clearSeats',stamp(v),409);
now+=120001;
const cleared=await legacy(guest,'clearSeats',stamp(v));
assert.deepEqual(cleared.players,[]);
assert.equal((await legacy(guest,'join',{round:cleared.round,name:'新房主'})).host,true);
db.close();
console.log('Passed seat clearing, live and abandoned rooms, stale confirmations, first-ticket protection and remaining pool.');
