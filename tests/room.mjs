import {strict as assert} from 'node:assert';
import {POST} from '../backend/room.mjs';
import {openDatabase} from '../backend/sqlite.mjs';
const db=openDatabase(':memory:');
const call=async (action,id="",params={})=>{
 const r=await POST(new Request("http://localhost/api/room",{method:"POST",headers:{"content-type":"application/json","x-seat":id},body:JSON.stringify({action,round:1,heartbeat:true,...params})}),db);
 return {...await r.json(),status:r.status};
};

let now=Date.now();Date.now=()=>now;
const people=await Promise.all([0,1,2,3].map(async()=> (await call("enter")).ticket));
const lobby=await Promise.all(people.map((id,i)=>call("join",id,{name:"成员"+i})));
assert.equal(lobby.filter(x=>x.status===200).length,3);
const viewer=people[lobby.findIndex(r=>r.status===409)];
const state=()=>call("sync",viewer);
const members=(await state()).players.map(n=>people[Number(n.slice(-1))]);
assert.equal((await state()).phase,"rps");
assert.equal((await call("move",viewer,{bout:1,move:1})).status,409);
assert.equal((await call("move",members[0],{bout:1,move:0})).status,200);
assert.deepEqual((await state()).moves,[null,null,null]);
assert.equal((await call("move",members[0],{bout:1,move:1})).status,409);
await Promise.all([1,2].map(i=>call("move",members[i],{bout:1,move:i})));
assert.equal((await state()).phase,"shaking");
now+=2200;
assert.deepEqual((await state()).moves,[0,1,2]);
now+=4200;
assert.equal((await state()).bout,2);
await Promise.all(members.map((id,i)=>call("move",id,{bout:2,move:[0,1,1][i]})));
assert.deepEqual((await state()).order,[-1,-1,-1]);
now+=6500;
assert.deepEqual((await state()).contenders,[1,2]);
assert.equal((await call("move",members[0],{bout:3,move:2})).status,409);
await Promise.all([1,2].map(i=>call("move",members[i],{bout:3,move:i})));
now+=6500;
assert.deepEqual((await state()).order,[0,1,2]);
for(let step=0;step<3;step++){
 const batch=await Promise.all([...people,members[step]].map(id=>call("draw",id,{step})));
 assert.equal(batch.filter(x=>x.status===200).length,1);
 assert.equal((await state()).phase,"spinning");
 assert.equal((await state()).results.length,0);
 now+=4000;
 if(step!==2)assert.equal((await state()).results.length,0);
}
const output=await state();assert.equal(output.phase,"finished");
assert.deepEqual(output.results.flatMap(p=>p.assessment.episodes.map(e=>e.num)).sort((a,b)=>a-b),Array.from({length:33},(_,i)=>8+i));
console.log("Passed seat race, spectator rejection, hidden gestures, tie, two-player round, concurrent 5-client draws x3, final reveal, 33 episodes.",output.results.map(x=>[x.group,x.assessment.score]));
assert.equal((await call("reset",viewer,{revision:output.revision})).status,409);
assert.equal((await call("reset",members[0],{revision:output.revision})).round,2);
const {apply,lobby:makeRoom,current}=await import("../backend/game.mjs");
for(let first=0;first<27;first++){
 const room=makeRoom();
 members.forEach((id,i)=>apply(room,id,{action:"join",name:"test"+i},0,false));
 const moves=[first%3,Math.floor(first/3)%3,Math.floor(first/9)];
 members.forEach((id,i)=>apply(room,id,{action:"move",bout:1,move:moves[i]},100,false));
 current(room,8000);
 const b=room.battle;
 if(new Set(moves).size!==2)assert.equal(b.contenders.length,3);
 else {
   assert.equal(b.contenders.length,2);
   const lone=moves.findIndex((m,i)=>moves.indexOf(m)===moves.lastIndexOf(m));
   const other=moves[(lone+1)%3];
   assert.equal(b.order[(moves[lone]+1)%3===other?0:2],lone);
   b.contenders.forEach((i,j)=>apply(room,members[i],{action:"move",bout:2,move:j},8100,false));
   assert.deepEqual(b.order.slice().sort(),[0,1,2]);
 }
}
console.log("Passed all 27 three-way combinations and order placement.");
