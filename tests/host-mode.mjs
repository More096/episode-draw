import assert from 'node:assert/strict';
import {createLotteryEngine} from '../docs/engine.js';
import {handleLottery} from '../custom-api.mjs';
import {openDatabase} from '../backend/sqlite.mjs';
import {remember,readRecent} from '../docs/history.js';
import {groupsFor,autoEnds} from '../docs/plan.js';

const engine=createLotteryEngine();
const db=openDatabase(':memory:');
const origin='https://draw.example.org';
const host='f'.repeat(32), viewer='e'.repeat(32);
const member=i=>(i+1).toString(16).padStart(32,'0');
const names=i=>'成员'+(i+1);
const options={name:'主持人',hostOnly:true,seats:2,mode:'single',ordering:'rps',items:['甲','乙','丙','丁']};
const stamp=v=>({round:v.round,revision:v.revision});
const savedNow=Date.now;
let now=1000000;
Date.now=()=>now;
function room(n){
  const code=n.toString(16).padStart(32,'a');
  return async (id,action='sync',args={},status=200)=>{
    const request=new Request(origin+'/api/room?room='+code,{method:'POST',
      headers:{'Content-Type':'application/json',Origin:origin,'X-Seat':id},
      body:JSON.stringify({action,...args})});
    const res=await handleLottery(request,db,origin,'',engine);
    const v=await res.json();
    assert.equal(res.status,status,action+' '+(v.error||''));
    assert.ok(!JSON.stringify(v).includes(host));
    assert.ok(!JSON.stringify(v).includes(member(0)));
    assert.ok(!('organizer' in v));
    if(status===200){
      assert.equal(v.host,id===host);
      assert.equal(v.hostOnly,true);
      assert.equal(v.hostName,options.name);
      assert.ok(!v.players.includes(options.name));
      if(id===host)assert.equal(v.mine,-1);
      if(v.phase!=='finished')assert.deepEqual(v.results,[]);
    }
    return v;
  };
}
async function draw(call,bySeat){
  let v=await call(host);
  assert.deepEqual([...v.order].sort((a,b)=>a-b),Array.from({length:v.seats},(_,i)=>i));
  for(let step=0;step<v.seats;step++){
    assert.equal(v.phase,'draw');
    assert.equal(v.step,step);
    await call(host,'draw',{round:v.round,step},409);
    const spin=await call(bySeat[v.order[step]],'draw',{round:v.round,step});
    assert.equal(spin.phase,'spinning');
    assert.equal((await call(host)).canClearSeats,false);
    await call(host,'clearSeats',stamp(spin),409);
    now=spin.until+1;
    v=await call(host);
  }
  assert.equal(v.phase,'finished');
  assert.deepEqual(v.results.map(r=>r.name),v.order.map(i=>v.players[i]));
  assert.deepEqual((await call(viewer)).results,v.results);
  return v;
}
try{
  // The explicit host stays out of the player array for all supported seat counts.
  for(let seats=1;seats<=30;seats++){
    for(const mode of ['split','single']){
      const items=Array.from({length:seats*2+1},(_,i)=>'签'+i);
      const s=engine.create(host,{...options,seats,items,mode,ordering:'random'},now);
      for(let i=0;i<seats;i++){
        assert.equal(engine.view(s,host,now).phase,'lobby');
        engine.apply(s,member(i),{action:'join',round:1,name:names(i)},now);
        assert.equal(engine.view(s,member(i),now).host,false);
      }
      assert.equal(new Set(s.order).size,seats);
      for(let step=0;step<seats;step++){
        engine.apply(s,member(s.order[step]),{action:'draw',round:1,step},now);
        now=s.until+1;
      }
      const v=engine.view(JSON.parse(JSON.stringify(s)),host,now);
      assert.equal(v.host,true);
      assert.equal(v.mine,-1);
      assert.equal(v.results.length,seats);
      assert.equal(v.results.flatMap(r=>r.items).length,mode==='split'?items.length:seats);
      assert.ok(v.results.every(r=>r.name!==options.name));
    }
  }
  assert.throws(()=>engine.create(host,{...options,hostOnly:'false'},now));
  assert.throws(()=>engine.create(host,{...options,name:' '},now));
  const old=engine.create(host,{...options,hostOnly:false},now);
  assert.equal(engine.view(old,host,now).mine,0);
  assert.equal(engine.view(old,host,now).host,true);
  assert.ok(!old.organizer);

  const call=room(1),a=member(0),b=member(1);
  let v=await call(host,'create',{config:options});
  assert.deepEqual(v.players,[]);
  assert.equal(v.canClearSeats,false);
  await call(host,'join',{round:1,name:'另一个昵称'},409);
  await call(a,'join',{round:1,name:' 主持人 '},409);
  v=await call(a,'join',{round:1,name:names(0)});
  assert.equal(v.mine,0);
  assert.equal((await call(host)).canClearSeats,true);
  await call(a,'reset',stamp(v),409);
  await call(a,'clearSeats',stamp(v),409);
  await call(host,'leave',stamp(v),409);
  assert.deepEqual((await call(a,'leave',stamp(v))).players,[]);
  await call(host,'clearSeats',stamp(v),409);
  v=await call(a,'join',{round:1,name:names(0)});
  v=await call(host,'clearSeats',stamp(v));
  assert.deepEqual(v.players,[]);
  await Promise.all([a,b].map((id,i)=>call(id,'join',{round:v.round,name:names(i)})));
  v=await call(host);
  assert.equal(v.phase,'rps');
  await call(a,'clearSeats',stamp(v),409);
  await call(viewer,'reset',stamp(v),409);
  const move={round:v.round,bout:1,move:0};
  await call(host,'move',move,409);
  await call(a,'move',move);
  assert.deepEqual((await call(host)).moves,[null,null]);
  await call(b,'move',{...move,move:1});
  assert.deepEqual((await call(host)).moves,[null,null]);
  now+=5000;
  const seatIds=(await call(host)).players.map(name=>name===names(0)?a:b);
  const finished=await draw(call,seatIds);
  for(const action of ['again','continue','reset'])await call(seatIds[0],action,stamp(finished),409);
  v=await call(host,'continue',stamp(finished));
  assert.deepEqual(v.players,finished.players);
  v=await call(host,'clearSeats',stamp(v));
  assert.equal(v.left,2);
  assert.deepEqual(v.players,[]);
  await call(a,'join',{round:v.round,name:names(0)});
  v=await call(b,'join',{round:v.round,name:names(1)});
  now+=90000;await call(host);now+=31000;
  assert.equal((await call(a)).canClearSeats,false);
  now+=90000;
  v=await call(a,'clearSeats',stamp(v));
  assert.equal(v.left,2);
  assert.equal(v.host,false);
  assert.deepEqual((await call(host)).players,[]);

  for(const seats of [1,3]){
    const api=room(10+seats);
    const plan={id:'new',first:8,last:40,total:40,method:'equal',ends:autoEnds('new',40,8,40,seats,'equal')};
    const config={name:options.name,title:'试分配',seats,hostOnly:true,ordering:'random',script:plan};
    v=await api(host,'create',{config});
    assert.equal(v.phase,'lobby');
    const ids=Array.from({length:seats},(_,i)=>member(i));
    for(const [i,id] of ids.entries())v=await api(id,'join',{name:names(i),round:1});
    await api(ids[0],'clearSeats',stamp(v),409);
    assert.equal((await api(host)).canClearSeats,true);
    v=await draw(api,ids);
    assert.deepEqual(v.results.flatMap(r=>r.items).sort(),groupsFor(plan).map(g=>g.label).sort());
    v=await api(host,'again',stamp(v));
    assert.equal(v.phase,'draw');
    assert.deepEqual(v.players,ids.map((_,i)=>names(i)));
    v=await api(host,'reset',stamp(v));
    assert.deepEqual(v.players,[]);
    assert.equal(v.phase,'lobby');
    assert.deepEqual(v.script,plan);
    assert.equal((await api(ids[0],'join',{round:v.round,name:'接替者'})).host,false);
  }
  const storage=new Map();
  globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,value)=>storage.set(k,value)};
  remember('a'.repeat(32),await call(host));
  remember('b'.repeat(32),await call(viewer));
  assert.equal(readRecent().length,1);
  assert.equal(readRecent()[0].hostOnly,true);
  assert.ok(!JSON.stringify(readRecent()).includes(options.name));
  console.log('Passed dedicated hosting: 1–30 seats, RPS, participation, permissions, reveal, guest turnover, reopening, remaining pool, history and script plans.');
}finally{
  db.close();
  Date.now=savedNow;
}
