import assert from 'node:assert/strict';
import {openDatabase} from '../backend/sqlite.mjs';
import {handleLottery} from '../custom-api.mjs';
import {catalog} from '../docs/catalog.js';
import {createLotteryEngine} from '../docs/engine.js';
import {autoEnds,groupsFor,validatedPlan,materialize,randomQuota,randomGroup} from '../docs/plan.js';
import {changeProjects} from '../docs/projects.js';

const engine=createLotteryEngine();
const spec=(first,last,total=40,id='new')=>({id,total,first,last,method:'random',ends:[]});
const numbers=p=>Array.from({length:p.last-p.first+1},(_,i)=>p.first+i);
const config=(script,seats,hostOnly)=>({name:'创建者',title:'单集分配',script,seats,hostOnly,
  ordering:'random',mode:'single',items:['忽略自填签池']});
const example=spec(8,40,40,'52');
assert.deepEqual(autoEnds('52',40,8,40,3,'random'),[]);
assert.deepEqual(groupsFor(example),[]);
assert.equal(randomQuota(example,3).label,'每人抽 11 集');
assert.equal(randomQuota(example,4).label,'第一位抽 9 集，其余每人抽 8 集');
assert.equal(randomQuota(spec(1,5),3).label,'前 2 人各抽 2 集，最后一位抽 1 集');
assert.equal(materialize(config(example,3,true)).mode,'split');
assert.deepEqual(materialize(config(example,3,true)).items,numbers(example).map(n=>'第 '+n+' 集'));
for(const bad of [{first:0},{first:39},{last:41},{last:7},{ends:[18,29,40]},{id:'bogus'},{first:1.5}]){
  assert.throws(()=>engine.create('h',config({...example,...bad},3,true),0));
}
const project=changeProjects([],{action:'save',title:'随机分配',plan:spec(8,38),total:40,seats:3,order:'random'}).project;
assert.deepEqual(project.plan,spec(8,38));
assert.equal(project.order,'random');
const verify=(v,plan)=>{
  assert.equal(v.phase,'finished');
  assert.equal(v.left,0);
  assert.equal(v.results.length,v.seats);
  assert.deepEqual(v.results.flatMap(r=>r.episodes).sort((a,b)=>a-b),numbers(plan));
  const {base,extra}=randomQuota(plan,v.seats);
  for(const [index,r] of v.results.entries()){
    assert.equal(r.name,v.players[v.order[index]]);
    assert.equal(r.episodes.length,base+Number(index<extra));
    assert.deepEqual(r.episodes,[...r.episodes].sort((a,b)=>a-b));
    assert.deepEqual(r.items,r.episodes.map(n=>'第 '+n+' 集'));
    const g=randomGroup(plan,r.episodes);
    assert.equal(g.label,'第 '+r.episodes.join('、')+' 集');
    if(plan.id!=='new'){
      const stats=r.episodes.map(n=>catalog[plan.id].stats[n-1]);
      assert.equal(g.scenes,stats.reduce((sum,row)=>sum+row[0],0));
      assert.equal(g.cues,stats.reduce((sum,row)=>sum+row[1],0));
    }else assert.equal(g.scenes,undefined);
  }
};
let runs=0;
for(const plan of [example,spec(8,35,40,'56'),spec(1,1,1),spec(500,500,500),spec(1,500,500),spec(98,445,500)]){
  for(let seats=1;seats<=Math.min(30,numbers(plan).length);seats++){
    for(const hostOnly of [false,true]){
      let time=100;
      const state=engine.create('host',config(plan,seats,hostOnly),time);
      for(let i=state.players.length;i<seats;i++){
        engine.apply(state,'p'+i,{action:'join',round:1,name:'成员'+i},time);
      }
      for(const round of [1,2]){
        if(round===2)engine.apply(state,'host',{action:'again',round:1},time);
        assert.equal(state.pool.length,numbers(plan).length);
        for(let step=0;step<seats;step++){
          const v=engine.view(state,'host',time);
          assert.deepEqual(v.results,[]);
          assert.equal(v.phase,'draw');
          const active=state.players[v.order[step]].id;
          engine.apply(state,active,{action:'draw',round,step},time);
          assert.deepEqual(engine.view(state,active,time).results,[]);
          time=state.until+1;
        }
        const v=engine.view(state,'host',time);
        if(hostOnly)assert.ok(v.results.every(r=>r.name!=='创建者'));
        verify(v,plan);
        runs++;
      }
    }
  }
}

// A room roundtrip through SQLite verifies cross-device results, retries and reset.
const db=openDatabase(':memory:'),origin='https://draw.example.org';
const host='a'.repeat(32),ids=['b','c','d'].map(c=>c.repeat(32));
const realNow=Date.now;
let now=1000;
Date.now=()=>now;
async function call(id,action='sync',params={},expected=200){
  const req=new Request(origin+'/api/room?room='+'f'.repeat(32),{method:'POST',
    headers:{Origin:origin,'Content-Type':'application/json','X-Seat':id},
    body:JSON.stringify({action,round:1,...params})});
  const res=await handleLottery(req,db,origin,'',engine);
  const v=await res.json();
  assert.equal(res.status,expected,v.error);
  if(v.phase&&v.phase!=='finished')assert.deepEqual(v.results,[]);
  return v;
}
try{
  let v=await call(host,'create',{config:config(example,3,true)});
  assert.equal(v.itemsCount,33);
  assert.equal(v.title,catalog['52'].title);
  for(const [i,id] of ids.entries())v=await call(id,'join',{name:'成员'+i});
  for(let step=0;step<3;step++){
    const id=ids[v.order[step]];
    v=await call(id,'draw',{step});
    await call(id,'draw',{step},409);
    assert.equal(v.left,33-(step+1)*11);
    now=v.until+1;
    v=await call(host);
  }
  verify(v,example);
  for(const id of ids)assert.deepEqual((await call(id)).results,v.results);
  v=await call(host,'reset',{revision:v.revision});
  assert.deepEqual(v.players,[]);
  assert.equal(v.left,33);
  assert.deepEqual(v.script,example);
}finally{
  Date.now=realNow;
  db.close();
}
console.log('Passed '+runs+' random episode rounds, reserved ranges, sorted per-person allocations, stats, persisted settings and shared results.');
