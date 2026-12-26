import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalog} from '../docs/catalog.js';
import {autoEnds,groupsFor,validatedPlan,materialize,groupName} from '../docs/plan.js';
import {roomDestination} from '../docs/history.js';
import {createLotteryEngine} from '../docs/engine.js';
import {openDatabase} from '../backend/sqlite.mjs';
import {handleLottery} from '../custom-api.mjs';

assert.doesNotMatch(readFileSync('docs/index.html','utf8'),/困于继兄|stage.webp/);
for(const id of ['52','56']){
  const p=catalog[id];
  assert.equal(p.total,40);assert.equal(p.stats.length,40);
  assert.deepEqual([0,1].map(j=>p.stats.reduce((t,d)=>t+d[j],0)),id==='52'?[71,1218]:[95,1292]);
  assert.ok(p.stats.every(row=>row.every(n=>Number.isInteger(n)&&n>0)));
  assert.deepEqual(autoEnds(id,40,1,40,3,'equal'),[14,27,40]);
  assert.deepEqual(autoEnds(id,40,8,40,3,'equal'),[18,29,40]);
}
assert.equal(groupName(29),'AD 组');
const make=(id,first,last,seats,method='equal')=>({id,first,last,total:40,method,ends:autoEnds(id,40,first,last,seats,method)});
let tested=0;
for(const id of ['52','56']){
  for(let first=1;first<=40;first++){
    for(let last=first;last<=40;last++){
      for(let n=1;n<=Math.min(30,last-first+1);n++){
        const weights=[];
        for(const method of ['equal','cues']){
          const p=make(id,first,last,n,method);
          const groups=groupsFor(validatedPlan(p,n));
          assert.equal(groups.length,n);assert.equal(groups[0].start,first);assert.equal(groups.at(-1).end,last);
          assert.equal(groups.reduce((s,g)=>s+g.size,0),last-first+1);
          assert.ok(groups.every((g,i)=>g.size>0&&(!i||g.start===groups[i-1].end+1)));
          assert.equal(groups.reduce((s,g)=>s+g.cues,0),catalog[id].stats.slice(first-1,last).reduce((s,[,c])=>s+c,0));
          if(method==='equal'){
            const counts=groups.map(g=>g.size);
            assert.ok(Math.max(...counts)-Math.min(...counts)<=1);
          }
          weights.push(groups.reduce((s,g)=>s+g.cues**2,0));tested++;
        }
        assert.ok(weights[1]<=weights[0]);
      }
    }
  }
}
const plan=make('52',1,40,3);
for(const bad of [null,{}, {id:'xx'},{id:'constructor'},{id:52},{method:'bad'},{total:41},{first:0},
  {ends:[12,24,40]}, {ends:[10,20,39]},{ends:[2,2,40]},{ends:[2,null,40]}, {method:'manual',ends:[28,20,40]},
  {method:'manual',ends:[0,2,40]},{method:'manual',ends:[1,'39',40]},{method:'manual',ends:[1,40,40]}]){
  assert.throws(()=>validatedPlan(bad===null?null:Object.keys(bad).length?{...plan,...bad}:bad,3));
}
const custom={id:'new',total:500,first:6,last:492,method:'manual',ends:[25,56,492]};
assert.equal(materialize({title:'自建',seats:3,script:custom}).items.at(-1),'C 组 · 第 57–492 集');
assert.throws(()=>materialize({title:'',seats:3,script:custom}));
assert.throws(()=>validatedPlan({...custom,method:'cues'},3));
const one={title:'单集',seats:1,script:{id:'new',total:1,first:1,last:1,method:'equal',ends:[1]}};
assert.deepEqual(materialize(one).items,['A 组 · 第 1 集']);
const base='http://127.0.0.1:4188/';
const a='0'.repeat(32),b='1'.repeat(32);
for(const url of [a,base+'?room='+a])assert.equal(roomDestination(url,base),'?room='+a);
for(const url of ['bad',base+'?room='+a+'&room='+b,'https://example.org/?room='+a,base+'?script=52']){
  assert.throws(()=>roomDestination(url,base));
}
// Simulate two independent rooms via SQLite, with the same team in each.
const db=openDatabase(':memory:'),engine=createLotteryEngine();
const people=['a','b','c','d'].map(c=>c.repeat(32));
let now=1000;
const realNow=Date.now;
Date.now=()=>now;
async function act(code,who,action='sync',extra={},status=200){
  const req=new Request(base+'api/room?room='+code,{method:'POST',
    headers:{'X-Seat':people[who],Origin:new URL(base).origin,'Content-Type':'application/json'},
    body:JSON.stringify({action,...extra})});
  const res=await handleLottery(req,db,new URL(base).origin,'',engine);
  const v=await res.json();
  assert.equal(res.status,status,action+': '+JSON.stringify(v));
  for(const seat of people)assert.ok(!JSON.stringify(v).includes(seat));
  return v;
}
const makeRoom=(id,ordering,script)=>({config:{script,name:'成员0',title:'错误剧名',seats:3,ordering,mode:'split',items:['伪造']}});
await act(a,0,'create',makeRoom('52','rps',{...plan,ends:[1,1,40]}),409);
let v=await act(a,0,'create',makeRoom('52','rps',plan));
assert.equal(v.title,catalog['52'].title);
assert.equal(v.mode,'single');assert.equal(v.itemsCount,3);
const manual={...make('56',8,40,3),method:'manual',ends:[19,28,40]};
const other=await act(b,0,'create',makeRoom('56','random',manual));
assert.equal(other.title,catalog['56'].title);
for(const room of [a,b])for(const i of [1,2])await act(room,i,'join',{name:'成员'+i,round:1});
assert.equal((await act(a,3)).canClearSeats,false);
v=await act(a,2);assert.ok(v.canClearSeats);assert.equal(v.phase,'rps');
await act(a,0,'move',{move:0,round:1,bout:1});
await act(a,2,'clearSeats',{revision:v.revision,round:1},409);
v=await act(a,2);v=await act(a,2,'clearSeats',{revision:v.revision,round:1});
assert.equal(v.round,2);assert.deepEqual(v.players,[]);assert.deepEqual(v.script,plan);
assert.equal((await act(b,1)).phase,'draw');
for(let i=0;i<3;i++)await act(a,i,'join',{name:'新成员'+i,round:2});
for(let i=0;i<3;i++)await act(a,i,'move',{move:i?1:0,round:2,bout:1});
now+=4800;
for(const i of [1,2])await act(a,i,'move',{move:i-1,round:2,bout:2});
now+=4800;
for(const room of [a,b]){
  const spec=room===a?plan:manual;
  v=await act(room,0);assert.equal(v.phase,'draw');
  for(let step=0;step<3;step++){
    v=await act(room,v.order[step],'draw',{round:v.round,step});
    assert.deepEqual(v.results,[]);assert.equal(v.canClearSeats,false);
    await act(room,0,'clearSeats',{revision:v.revision,round:v.round},409);
    now=v.until+1;
    v=await act(room,3);
    if(step<2)assert.deepEqual(v.results,[]);
  }
  assert.equal(v.phase,'finished');assert.deepEqual(v.script,spec);
  assert.deepEqual(v.results.flatMap(r=>r.items).sort(),groupsFor(spec).map(g=>g.label).sort());
  assert.equal(new Set(v.results.map(r=>r.name)).size,3);
  assert.ok(!JSON.stringify(v.results).includes('伪造'));
  const same=await act(room,0,'again',{round:v.round});
  assert.equal(same.players.length,3);assert.deepEqual(same.script,spec);
  const empty=await act(room,0,'reset',{round:same.round,revision:same.revision});
  assert.deepEqual(empty.players,[]);assert.deepEqual(empty.script,spec);
}
db.close();Date.now=realNow;
console.log('Passed '+tested+' contiguous episode plans, two-room isolation, manual ranges, stale clears, RPS, anonymous results until final draw, replay, fixed and custom titles.');
