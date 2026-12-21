import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {route} from '../backend/http.mjs';
import {openDatabase} from '../backend/sqlite.mjs';
const db=openDatabase(':memory:');
const pages='https://team.github.io';
const site='https://draw.example.org';
const req=async(method,origin,body,token="")=>route(new Request(site+'/api/room',{
  method,headers:{'content-type':'application/json',origin,'x-seat':token},body:body?JSON.stringify(body):undefined
}),db,site,pages);
let r=await req('OPTIONS',pages);
assert.equal(r.status,204);
assert.equal(r.headers.get('access-control-allow-origin'),pages);
assert.ok(r.headers.get('access-control-allow-headers').toLowerCase().includes('x-seat'));
assert.equal((await req('POST','https://other.github.io',{action:'enter'})).status,403);
assert.equal((await req('POST',pages+'.other.com',{action:'enter'})).status,403);
assert.equal((await req('POST','null',{action:'enter'})).status,403);
assert.equal((await req('POST',pages,{action:'sync'})).status,401);
assert.equal((await req('GET',pages)).status,405);
r=await req('POST',pages,{action:'enter'});
assert.equal(r.status,200);
const {ticket}=await r.json();
assert.equal((await req('POST',pages,{action:'join',round:1,name:'测试席位'},ticket)).status,200);
const watcher=(await (await req('POST',site,{action:'enter'})).json()).ticket;
r=await req('POST',site,{action:'sync',heartbeat:true},watcher);
const snap=await r.json();
assert.equal(snap.mine,-1);
assert.equal(snap.players[0],'测试席位');
assert.ok(!JSON.stringify(snap).includes(ticket));
r=await req('POST',pages,{action:'reset',round:1,revision:snap.revision},watcher);
assert.equal(r.status,409);
assert.equal(r.headers.get('access-control-allow-origin'),pages);
const html=readFileSync('docs/index.html','utf8');
const css=readFileSync('docs/site.css','utf8');
const js=readFileSync('docs/app.js','utf8');
for(const match of [...html.matchAll(/(?:href|src)="([^"]+)"/g),...css.matchAll(/url\(([^)]+)\)/g)]){
  assert.ok(match[1].startsWith('./'));
  assert.ok(readFileSync('docs/'+match[1].split(/[?#]/,1)[0]).length>0);
}
assert.ok(![html,css,js].join('').includes('chatgpt.site'));
assert.ok(!js.includes('悬吊救援、双人动作'));
assert.ok(js.includes('加入抽签'));
assert.ok(js.includes('EPISODE_API_ORIGIN'));
assert.ok(!js.includes('process.env.NODE_ENV'));
assert.equal(new URL('./','https://team.github.io/episode-draw/index.html?test').href,'https://team.github.io/episode-draw/');
// .draw is both a game phase on the section and a button class in the lobby.
assert.doesNotMatch(css, /(?:^|[},\s])\.draw(?=[\s,{])/m, 'Never size the whole draw stage as a button');
assert.match(css, /\.stage\.draw,\.stage\.spinning\{height:auto/);
assert.match(html, /site\.css\?v=/);
assert.ok(js.includes('抽取我的集数') && js.includes('轮到你了'));
db.close();
console.log('Passed same-origin and Pages authorization, CORS errors and preflight, shared state, seat privacy, static files and project subpath.');