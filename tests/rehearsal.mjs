import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
let now=100;
const window={};
runInNewContext(readFileSync('docs/rehearsal.js','utf8'),{window,crypto,Date:{now:()=>now}});
for(const other of ['SHYHS','shyhs ','other',''])assert.equal(window.startScriptRehearsal(other),false);
assert.equal(window.episodeRoomFetch,undefined);
assert.equal(window.startScriptRehearsal('shyhs'),true);
const act=async body=>await(await window.episodeRoomFetch(window.EPISODE_API_ORIGIN+'/api/room',{body:JSON.stringify(body)})).json();
let v=await act({action:'sync'});assert.equal(v.players[0],'shyhs');
for(let i=0;i<500&&v.phase!=='finished';i++){
  now+=1000;
  assert.equal(v.results.length,0);
  if(v.phase==='rps'&&v.contenders.includes(0)&&!v.locked[0])v=await act({action:'move',move:i%3,bout:v.bout,round:v.round});
  else if(v.phase==='draw'&&v.order[v.step]===0)v=await act({action:'draw',step:v.step,round:v.round});
  else v=await act({action:'sync'});
}
assert.equal(v.phase,'finished');assert.equal(v.results.length,3);assert.equal(v.results.flatMap(r=>r.assessment.episodes).length,33);
v=await act({action:'reset',round:v.round,revision:v.revision});
assert.equal(v.round,2);assert.equal(v.step,0);
console.log("Passed isolated nickname rehearsal and replay without network access.");
