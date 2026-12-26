import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openDatabase} from '../backend/sqlite.mjs';
import {saveScriptRoom,localProjects} from '../backend/projects.mjs';
import {covers,coverLabel,changeProjects,randomCover,basics,projectLink} from '../docs/projects.js';
import {handleLottery} from '../custom-api.mjs';
import {createLotteryEngine} from '../docs/engine.js';

const host='127.0.0.1',port=4197,origin='http://'+host+':'+port;
const headers={host:host+':'+port,origin,'content-type':'application/json'};
const db=openDatabase(':memory:'),engine=createLotteryEngine();
const api=(body,overrides={})=>localProjects(db,host,port,{method:'POST',headers,text:JSON.stringify(body),...overrides});
async function library(body={action:'list'}){
  const res=api(body);
  assert.equal(res.status,200);
  const value=await res.json();
  assert.doesNotMatch(JSON.stringify(value),/nickname|隐私测试|secret|[a-f0-9]{32}/);
  return value;
}
assert.equal(api({}, {method:'GET'}).status,403);
assert.equal(api({}, {headers:{...headers,origin:'null'}}).status,403);
assert.equal(api({}, {headers:{...headers,host:'other'}}).status,403);
assert.equal(api({}, {headers:{...headers,'content-type':'text/plain'}}).status,403);
assert.equal(api({}, {text:'bad'}).status,400);
assert.equal(covers.length,10);
const arts=covers.map(key=>{
  const svg=readFileSync('docs/covers/'+key+'.svg','utf8');
  assert(svg.includes(coverLabel[key])&&svg.includes('0 0 720 246'));
  assert.doesNotMatch(svg,/<script|<image|https:|NaN|undefined/);
  return svg;
});
assert.equal(new Set(arts).size,10);
for(let round=0;round<100;round++){
  let rows=[];
  for(let j=0;j<30;j++){
    const {rows:next,project}=changeProjects(rows,{action:'save',title:'作品'+j,total:j+1});
    assert.equal(project.no,57+j);
    assert.equal(project.seats,Math.min(3,j+1));
    assert.notEqual(randomCover(next,project.cover),project.cover);
    rows=next;
    if((j+1)%10===0)assert.equal(new Set(rows.slice(0,10).map(p=>p.cover)).size,10);
  }
}
for(const title of ['','   ','\n','a\rb','\u200B','甲'.repeat(81),17])assert.throws(()=>basics(title,20));
for(const total of [0,1.5,-1,501,'48',NaN])assert.throws(()=>basics('A',total));
const code=k=>k.toString(16).padStart(32,'0');
const script={id:'new',total:20,first:3,last:19,ends:[10,19],method:'manual'};
const config={script,title:'A  Tale',name:'隐私测试',seats:2,ordering:'rps',cover:'beacon'};
async function room(id,conf,status=200,hook=saveScriptRoom){
  const req=new Request(origin+'/api/room?room='+code(id),{method:'POST',
    headers:{origin,'x-seat':code(999),'content-type':'application/json'},
    body:JSON.stringify({action:'create',config:conf})});
  const result=await handleLottery(req,db,origin,'',engine,hook);
  assert.equal(result.status,status);
  return result.json();
}
// Import older custom rooms only. Standalone drawings and catalog titles stay separate.
await room(1,config,200,null);
await room(2,{title:'抽签',name:'隐私测试',items:['苹果'],seats:1,mode:'single'},200,null);
const original=(await library()).rows;
assert.equal(original.length,1);assert.deepEqual(original[0].plan,script);
const no=original[0].no;
const again=await room(3,{...config,title:'Ａ tale'});
assert.equal(again.projectNo,no);
assert.equal((await library()).rows[0].cover,original[0].cover);
const same=await library({action:'cover',no,cover:'sakura'});
assert.equal(same.project.cover,'sakura');
assert.equal(api({action:'cover',no,cover:'unknown'}).status,409);
assert.equal(api({action:'save',title:'不匹配',total:20,seats:2,plan:{...script,ends:[19,19]}}).status,409);
await room(3,{...config,title:'不应出现'},409);
await room(4,{...config,name:''},409);
assert.equal((await library()).rows.length,1);
const second=await library({action:'save',title:'A tale',total:19,nickname:'secret'});
assert.notEqual(second.project.no,no);assert.notEqual(second.project.cover,'sakura');
assert.equal(second.rows.length,2);
const archived=await library({action:'archive',no});
assert.equal(archived.project.archived,true);
assert.deepEqual((await library({action:'import',title:'A tale',total:20})).project,archived.project);
const restored=(await library({action:'restore',no})).project;
assert.equal(restored.cover,'sakura');assert.deepEqual(restored.plan,script);
const picked=(await library({action:'shuffle',no})).project;
assert.notEqual(picked.cover,restored.cover);
const card=await room(5,{...config,title:'海风',cover:'lagoon'});
const top=(await library()).rows[0];
assert.equal(top.no,card.projectNo);assert.equal(top.cover,'lagoon');
assert.equal(projectLink(card.projectNo),'?script=new&project='+top.no);
// Failure of the second write must roll back the room insertion as well.
const before=db.prepare('SELECT count(*) AS n FROM lottery_rooms').first('n');
db.prepare("CREATE TRIGGER stop_card BEFORE INSERT ON script_library BEGIN SELECT RAISE(ABORT,'failed'); END").run();
await room(6,{...config,title:'回滚测试'},503);
assert.equal(db.prepare('SELECT count(*) AS n FROM lottery_rooms').first('n'),before);
db.close();
console.log('Passed 10 cover assets, 3,000 balanced draws, local permissions, migration, room auto-save, duplicates, settings, privacy, rollback, archive and restore.');
