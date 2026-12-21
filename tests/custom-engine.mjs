import assert from 'node:assert/strict';
import {createLotteryEngine} from '../docs/engine.js';
const {create,apply,view} = createLotteryEngine();
const itemList = n => Array.from({length:n},(_,i)=>'hidden-item-'+i);
const uid=n=>'private-id-'+n;
const config={title:'test',name:'Host',mode:'split',ordering:'random',seats:3,items:itemList(7)};
const clone=s=>JSON.parse(JSON.stringify(s));
const send=(s,i,action,opts={},now=10)=>apply(s,uid(i),{round:s.round,action,...opts},now);
const peek=(s,now=10,i=-1)=>{
  const before=JSON.stringify(s), v=view(s,uid(i),now);
  assert.equal(JSON.stringify(s),before);
  assert.ok(!JSON.stringify(v).includes('private-id-'));
  if(v.phase!=='finished')assert.ok(!JSON.stringify(v).includes('hidden-item-'));
  return v;
};
const reject=(s,action)=>{
  const before=JSON.stringify(s);
  assert.throws(action);
  assert.equal(JSON.stringify(s),before);
};
function room(opts={}){
  const s=create(uid(0), {...config,...opts},0);
  for(let i=1;i<s.seats;i++)send(s,i,'join',{name:'会员'+i});
  return s;
}
function run(s,t=10){
  for (let step=0; step<s.seats; step++){
    const v=peek(s,t);
    assert.equal(v.phase,'draw');
    const i=v.order[step];
    assert.equal(v.step,step);
    reject(s,()=>send(s,-1,'draw',{step},t));
    if(s.seats>1)reject(s,()=>send(s,(i+1)%s.seats,'draw',{step},t));
    reject(s,()=>send(s,i,'draw',{step:step+1},t));
    send(s,i,'draw',{step},t);
    reject(s,()=>send(s,i,'draw',{step},t));
    const spin=peek(s,t+1599);
    assert.equal(spin.phase,'spinning');
    assert.equal(spin.step,step);
    assert.equal(spin.until,t+1600);
    s=clone(s);
    t+=1600;
  }
  const done=peek(s,t);
  assert.equal(done.phase,'finished');
  assert.equal(done.results.length,s.seats);
  assert.deepEqual(done.results.map(x=>x.name),done.order.map(i=>s.players[i].name));
  return {done,s,t};
}
for(const invalid of [{name:''},{name:'a'.repeat(13)},{seats:0},{seats:31},{seats:2.1},{seats:8},{items:[]},{items:itemList(501)},{items:['a','a','b']},{items:['a','b','c'.repeat(81)]}])
  assert.throws(()=>create(uid(0),{...config,...invalid},0));
{
  const s=create(uid(0),config,0);
  reject(s,()=>send(s,1,'join',{name:'hOst'}));
  send(s,1,'join',{name:'AAA'});
  send(s,0,'leave');
  assert.equal(peek(s,20,1).host,true);
  reject(s,()=>send(s,0,'reset',{revision:s.revision}));
  reject(s,()=>send(s,1,'reset',{revision:0}));
  send(s,1,'reset',{revision:s.revision});
  reject(s,()=>send(s,0,'join',{name:'old',round:1}));
}
for(let seats=1;seats<=30;seats++){
  for(const size of [seats, seats+1, 2*seats+1, 500]){
    const {s,t,done}=run(room({seats,items:itemList(size)}));
    assert.deepEqual(done.results.map(x=>x.items.length),Array.from({length:seats},(_,i)=> Math.floor(size/seats)+Number(i<size%seats)));
    assert.deepEqual(done.results.flatMap(x=>x.items).sort(),itemList(size).sort());
    assert.equal(done.left,0);
    reject(s,()=>send(s,0,'continue',{},t));
    send(s,0,'again',{},t);
    assert.equal(s.round,2);
    assert.equal(peek(s,t).left,size);
    send(s,0,'reset',{revision:s.revision},t);
    assert.equal(s.players.length,1);
    assert.equal(peek(s,t).phase,seats===1?'draw':'lobby');
  }
  const first=run(room({seats,mode:'single',items:itemList(2*seats)}));
  send(first.s,0,'continue',{},first.t);
  const second=run(first.s,first.t);
  assert.equal(new Set([...first.done.results,...second.done.results].flatMap(x=>x.items)).size,2*seats);
  reject(second.s,()=>send(second.s,0,'continue',{},second.t));
}
for(const seats of [2,3]){
  for(let i=0;i<3**seats;i++){
    let s=room({seats,ordering:'rps'}),t=100;
    const moves=Array.from({length:seats},(_,n)=>Math.floor(i/3**n)%3);
    for(let p=0;p<seats;p++){
      send(s,p,'move',{bout:1,move:moves[p]},t);
      reject(s,()=>send(s,p,'move',{bout:1,move:moves[p]},t));
      assert.deepEqual(peek(s,t).moves,Array(seats).fill(null));
    }
    assert.equal(peek(s,t).phase,'shaking');
    assert.deepEqual(peek(s,t).order,Array(seats).fill(-1));
    assert.deepEqual(peek(s,t+1600).moves,moves);
    t+=4600;
    let b=peek(s,t);
    if(new Set(moves).size!==2){
      assert.equal(b.contenders.length,seats);
      assert.equal(b.bout,2);
    }else{
      const w=moves.find(x=>moves.includes((x+1)%3));
      if(moves.filter(i=>i===w).length===1)assert.equal(b.order[0],moves.indexOf(w));
      if(moves.filter(i=>i!==w).length===1)assert.equal(b.order.at(-1),moves.findIndex(i=>i!==w));
    }
    while(b.phase==='rps'){
      for(const [j,p] of b.contenders.entries()){
        s=clone(s);
        reject(s,()=>send(s,p,'move',{bout:1,move:0},t));
        send(s,p,'move',{bout:b.bout,move:Number(j>0)},t);
      }
      t+=4600;b=peek(s,t);
    }
    assert.equal(new Set(b.order).size,seats);
    run(s,t);
  }
}
console.log("Passed validation, stale/host permissions, 120 split configurations, 30 continuation cycles, 36 RPS permutations, privacy and serialized timing.");
