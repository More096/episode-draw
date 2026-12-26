import {createLotteryEngine} from './engine.js';
import {allocationSummary,groupsFor,randomQuota,randomGroup} from './plan.js';
import {catalog} from './catalog.js';
import {remember} from './history.js';
import {scriptPath,cacheRoomProject,local,shelf} from './shelf.js';
const core=createLotteryEngine();
const app=document.getElementById('app');
const $=sel=>document.querySelector(sel);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
const para=new URL(location.href).searchParams;
const save=(k,v)=>{try{sessionStorage.setItem(k,JSON.stringify(v))}catch{}};
const saved=k=>{try{return JSON.parse(sessionStorage.getItem(k))}catch{return null}};
const href=code=>new URL('?room='+code,location.href).href;
const back='./';
const hand=['石头','剪刀','布'];
const listText=s=>s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
const setTitle=t=>document.title=t+' · 抽签室';
const initial=para.get('room');
let code=initial,seat='',room=null,testing=false,sim=null,watch=false,offline=false;
let timer,toastTimer,busy=false,renderKey='',pending=false;
let routeIndex=0;
function notice(t){
  clearTimeout(toastTimer);
  const el=$('#desknotice');el.hidden=false;el.textContent=t;
  toastTimer=setTimeout(()=>el.hidden=true,3500);
}
function nav(title,tools=''){
  return '<header><div class="nav"><a class="deskbrand" href="./"><span aria-hidden="true">✦</span>'+title+'</a><div class="deskTools">'+tools+'</div></div></header>';
}
function shell(html){
  app.innerHTML='<div class="theater studio">'+html+'<div id="desknotice" class="toast" role="status" hidden></div></div>';
}
export function hostHint(hostOnly,seats){
  if(!hostOnly)return '开启后只主持，不参与抽签和分配。';
  return '你不占名额'+(Number.isInteger(seats)&&seats>=1&&seats<=30?'，需邀请 '+seats+' 人抽签。':'，请填写实际抽签人数。');
}
function setup(){
  setTitle('新建抽签');
  const old=saved('lastLottery');
  shell(nav('自定义抽签','<a href="./">返回首页</a><a href="?scripts=1">剧本分配</a>')+
    '<main class="createDesk"><div class="deckTitle"><div class="titles"><b></b><h1>新建抽签</h1><b></b></div><p>写下要抽的内容，分享链接，一起等结果。</p></div>'+
    '<form id="maker" class="glass" autocomplete="off">'+
    '<div class="columns"><label>抽签主题<input id="topic" maxlength="80" placeholder="例如 周末聚餐" /></label><label>你的昵称<input required maxlength="12" id="creator" placeholder="输入昵称" /></label></div>'+
    '<div class="clabel"><label for="entries">签池 <em id="entryCount">0 项</em></label><div class="examples"><button type="button" id="sample">填入示例</button>'+(old?'<button type="button" id="reuse">复用上次</button>':'')+'<button type="button" id="clearItems">清空</button></div></div>'+
    '<textarea id="entries" rows="6" required placeholder="一行一项，可粘贴名单、数字、任务或地点。&#10;火锅&#10;烤肉&#10;日料"></textarea>'+
    '<div class="hint">最多 500 项，每项不超过 80 字。同名项请加编号。</div>'+
    '<div class="columns"><label>抽签人数<input id="seats" type="number" required min="1" max="30" value="1" inputmode="numeric" /></label><label>抽签顺序<select id="method"><option value="rps">石头剪刀布</option><option value="random">随机排序</option></select></label></div>'+
    '<label class="hostMode"><span>房主模式<small id="hostHint" aria-live="polite"></small></span>'+
    '<input id="hostOnly" type="checkbox" role="switch" aria-label="房主模式" aria-describedby="hostHint"></label>'+
    '<div class="legend">分配方式</div><div class="modes">'+
    '<label><input type="radio" name="mode" value="single" checked><span><b>每人一签</b><small>余下的签可继续抽</small></span></label>'+
    '<label><input type="radio" name="mode" value="split"><span><b>全部均分</b><small>每人最多相差一项</small></span></label></div>'+
    '<p class="calc" id="rule"></p><div class="deskError" role="alert" id="formError"></div>'+
    '<button type="submit" id="create" class="gold wideaction">创建抽签</button>'+
    '<div id="practiceOptions" hidden><div class="practiceButtons"><button class="outline" type="button" id="tryCustom">测试自定义抽签</button><button class="outline" type="button" id="tryDrama">测试剧本抽签</button></div><p class="hint">测试仅在本机运行，模拟成员自动参与。</p></div>'+
    '<p class="hint centered">建房后分享链接，其他人可加入或围观。</p></form></main>');
  const hostOnly=$('#hostOnly');
  const people=$('#seats'), mode=$('#method'),nick=$('#creator'),items=$('#entries');
  let canOrder=false;
  function refresh(){
    const n=+people.value,arr=listText(items.value),count=arr.length,dupes=count-new Set(arr).size;
    const next=n===2||n===3;
    if(next!==canOrder||!next){
      mode.innerHTML=next?'<option value="rps">石头剪刀布</option><option value="random">随机排序</option>':'<option value="random">'+(n===1?'单人直接抽取':'随机排序')+'</option>';
      canOrder=next;mode.disabled=!next;
    }
    $('#entryCount').textContent=count+' 项';
    $('#practiceOptions').hidden=nick.value!=='shyhs';
    $('#hostHint').textContent=hostHint(hostOnly.checked,n);
    nick.placeholder=hostOnly.checked?'输入房主昵称':'输入昵称';
    $('#create').textContent=hostOnly.checked?'创建房间并主持':n===1?'创建并进入抽签':'创建房间并入座';
    const all=$('input[name="mode"]:checked').value==='split';
    $('#rule').textContent=dupes?'有 '+dupes+' 个重复项，请加上编号。':count>500?'签池最多 500 项。':!Number.isInteger(n)||n<1||n>30?'支持 1 至 30 人。':count<n?'请至少填写 '+n+' 项。':all?
      (count%n?'前 '+(count%n)+' 人各抽 '+Math.ceil(count/n)+' 项，其余各抽 '+Math.floor(count/n)+' 项。':'每人抽 '+count/n+' 项。'):
      '本轮抽取 '+n+' 项，剩余 '+(count-n)+' 项。';
    $('#formError').textContent='';
  }
  function restore(c){
    if(c.hostOnly!==undefined)hostOnly.checked=c.hostOnly===true;
    $('#topic').value=c.title||'';nick.value=c.name||nick.value;people.value=c.seats;items.value=c.items.join('\n');
    $('input[value="'+(c.mode==='split'?'split':'single')+'"]').checked=true;refresh();mode.value=c.ordering;
  }
  $('#maker').oninput=refresh;$('#maker').onchange=refresh;
  $('#sample').onclick=()=>restore({title:'周末聚餐',items:['火锅','烤肉','粤菜','寿司','云南菜','意面'],seats:1,mode:'single',ordering:'random'});
  $('#clearItems').onclick=()=>{items.value='';refresh();items.focus()};
  if(old)$('#reuse').onclick=()=>restore(old);
  if(para.has('reuse')&&old)restore(old);else refresh();
  const config=()=>({title:$('#topic').value.trim()||'随机抽签',name:nick.value,hostOnly:hostOnly.checked,items:listText(items.value),seats:+people.value,ordering:mode.value,mode:$('input[name="mode"]:checked').value});
  $('#tryDrama').onclick=()=>window.startRehearsal(nick.value);
  $('#tryCustom').onclick=()=>{if(nick.value==='shyhs')createRoom(config(),true)};
  $('#maker').onsubmit=e=>{e.preventDefault();createRoom(config(),false)};
}
function identity(){
  const k='custom-draw:browser:v1';
  let id;
  try {id=localStorage.getItem(k);if(!/^[a-f0-9]{32}$/.test(id)){id=token();localStorage.setItem(k,id)}}catch{throw Error('请允许浏览器保存席位后再试。')}
  return id;
}
async function request(body){
  const endpoints=window.DRAW_ENDPOINTS||[location.origin+'/api/room'];
  const safe=body.action==='sync';
  for(let attempt=0;attempt<(safe?endpoints.length:1);attempt++){
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),safe?5500:10500);
    try{
      const r=await fetch(endpoints[routeIndex]+'?room='+code,{
        method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal,
        headers:{'Content-Type':'application/json','X-Seat':seat},body:JSON.stringify(body)
      });
      const v=await r.json();
      if(r.status>=500||(!v.phase&&!v.error))throw Error();
      return v;
    }catch{
      routeIndex=(routeIndex+1)%endpoints.length;
      if(!safe||attempt===endpoints.length-1)throw Error('房间连接中断，请检查网络后重试。');
    }finally{clearTimeout(timeout)}
  }
}
export async function createRoom(config,demo,releasePortal){
  if(busy)return;
  busy=true;
  if(!releasePortal){$('#create').disabled=true;$('#create').textContent='准备中…'}
  try{
    if(demo&&config.name!=='shyhs')throw Error('请输入你的昵称。');
    if(demo&&!config.script&&!config.items.length)config.items=Array.from({length:Math.max(6,config.seats||1)},(_,i)=>'测试签 '+(i+1));
    const proposed=core.create('practice',config,Date.now());
    if(demo){
      seat='practice';testing=true;sim=proposed;
      const first=sim.players.length;
      for(let i=first;i<sim.seats;i++)core.apply(sim,'bot'+i,{action:'join',round:1,name:'模拟成员 '+(i-first+1)},Date.now());
      room=core.view(sim,seat,Date.now());
    }else{
      code=token();seat=identity();
      let v;
      try{v=await request({action:'create',config})}
      catch{v=await request({action:'sync'});if(!v.host)throw Error('未能确认创建，请重试。')}
      if(v.error)throw Error(v.error);
      if(v.script?.id==='new'){
        if(local)cacheRoomProject(v);
        else{
          try{
            await shelf({action:'save',title:v.title,total:v.script.total,plan:v.script,seats:v.seats,order:v.ordering,cover:config.cover});
          }catch{
            save('episode-draw:plan:new',{title:v.title,plan:v.script,seats:v.seats,order:v.ordering});
          }
        }
      }
      room=v;history.replaceState(null,'',href(code));
    }
    if(!config.script)save('lastLottery',config);
    if(!demo)remember(code,room);
    releasePortal?.();
    window.scrollTo(0,0);
    begin();
  }catch(e){if(releasePortal)throw e;
    if($('#formError')){$('#formError').textContent=e.message;$('#create').disabled=false;$('#create').textContent='创建抽签'}else notice(e.message)}
  finally{busy=false}
}
function simulate(body){
  const now=Date.now();
  if(body.action!=='sync')core.apply(sim,seat,body,now);
  let v=core.view(sim,seat,now);
  if(v.phase==='rps'){
    for(const i of v.contenders)if(i!==v.mine&&!v.locked[i]){
      core.apply(sim,'bot'+i,{round:v.round,action:'move',move:Math.floor(Math.random()*3),bout:v.bout},now);
    }
  }else if(v.phase==='draw'&&v.order[v.step]!==v.mine){
    core.apply(sim,'bot'+v.order[v.step],{round:v.round,action:'draw',step:v.step},now);
  }
  return core.view(sim,seat,now);
}
function begin(){
  const exit=room?.script?scriptPath(room):'?new=1&reuse=1';
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  shell(nav('抽签室',testing?(room?.script?'<a href="?scripts=1">剧本分配</a>':'')+'<a href="'+esc(exit)+'">退出测试</a>':'<a id="roomHome" href="./">返回首页</a><button class="share" id="invite">分享房间</button>')+
    '<main id="live" class="live"><div class="loading">正在同步房间…</div></main><dialog id="shareBox"><div class="sheet"><h2>分享房间</h2><p class="message">所有人使用这个链接加入或围观。请在同一浏览器里完成抽签。</p><input readonly id="link" aria-label="房间链接"/><div class="pair"><button class="outline" data-act="close">关闭</button><button class="gold" data-act="copy">复制链接</button></div></div></dialog>'+
    '<dialog id="restart" aria-labelledby="resetTitle"><div class="sheet"><h2 id="resetTitle"></h2><p class="message"></p><div class="pair"><button class="outline" data-act="close">取消</button><button class="gold" data-act="confirm"></button></div></div></dialog>');
  if(!testing){
    $('#link').value=href(code);$('#invite').onclick=()=>$('#shareBox').showModal();
    if(local)$('#shareBox .message').textContent='本机预览。链接仅能在这台电脑打开，可用其他浏览器或独立的浏览器配置加入。';
  }
  app.onclick=onPress;
  app.onsubmit=e=>{e.preventDefault();if(e.target.id==='joinCustom')act('join',{name:$('#guest').value})};
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});
  window.addEventListener('online',poll);
  if(room)render();
  poll();
}
function schedule(){
  clearTimeout(timer);
  let next=room?.phase==='finished'?4000:room?.phase==='lobby'?1700:1000;
  if(room?.until)next=Math.min(900,Math.max(120,room.until-room.now+30));
  timer=setTimeout(poll,offline?2600:next);
}
async function poll(){
  if(pending||busy||document.hidden){schedule();return}
  await act('sync');
}
async function act(action,extra={}){
  const mut=action!=='sync';
  if(mut&&busy)return;
  if(mut)busy=true;else pending=true;
  clearTimeout(timer);
  const body={action,round:room?.round,revision:room?.revision,step:room?.step,bout:room?.bout,...extra};
  try{
    const data=testing?simulate(body):await request(body);
    if(data.error){
      if(room)notice(data.error);else $('#live').innerHTML='<div class="glass loading">'+esc(data.error)+'<br><a class="outline" href="?new=1">新建抽签</a></div>';
      return;
    }
    if(room&&(data.revision<room.revision||(data.revision===room.revision&&data.now<room.now)))return;
    if($('#restart').open&&(data.revision!==resetVersion.revision||data.round!==resetVersion.round||
        data.phase!==room.phase||data.canClearSeats!==room.canClearSeats)){
      $('#restart').close();
      notice('房间已更新，请重新确认。');
    }
    if(data.mine>=0||room?.round!==data.round)watch=false;
    if(!testing&&(data.mine>=0||data.host)&&!(room?.mine>=0||room?.host))remember(code,data);
    if(room&&data.round!==room.round&&data.phase==='lobby')
      notice(data.host?'席位已重置，可用原链接邀请成员。':'席位已重置，请重新入座。');
    room=data;offline=false;render();
  }catch(e){
    if(testing)notice(e.message);
    else{
      offline=true;
      if(room)render();else $('#live').innerHTML='<div class="loading">连接中断，正在重试…</div>';
      if(mut)notice('正在核对进度，请稍候。');
    }
  }finally{
    if(mut)busy=false;else pending=false;
    schedule();
  }
}
const button=(act,label,cl='outline')=>'<button type="button" data-act="'+act+'" class="'+cl+'">'+esc(label)+'</button>';
function game(v){
  const me=v.mine>=0,p=v.phase;
  if(offline)return '<div class="deskstatus">连接中断，正在核对进度…</div>';
  if(p==='lobby'){
    if(v.hostOnly&&v.host)return '<div class="deskstatus">等待入座，还差 '+(v.seats-v.players.length)+' 人</div>'+button('invite','邀请成员抽签','gold wideaction');
    if(me)return '<div class="deskstatus">已入座，还差 '+(v.seats-v.players.length)+' 人</div>'+button('invite','邀请朋友加入','gold wideaction');
    if(watch)return '<div class="deskstatus">正在围观，等待成员到齐</div>'+button('unwatch','我也要抽签');
    return '<form id="joinCustom"><input id="guest" maxlength="12" aria-label="你的昵称" required placeholder="请输入昵称" autocomplete="off"><button class="gold" type="submit">加入抽签</button>'+button('watch','围观')+'</form>';
  }
  if(['rps','shaking','reveal'].includes(p)){
    const show=p==='reveal',shake=p==='shaking',can=p==='rps'&&v.contenders.includes(v.mine)&&!v.locked[v.mine];
    if(v.hostOnly&&v.host&&!show)return '<p class="bout">第 '+v.bout+' 次猜拳</p><div class="deskstatus" role="status">'+
      (shake?'正在揭晓手势…':'已出拳 '+v.contenders.filter(i=>v.locked[i]).length+' / '+v.contenders.length+' 人')+'</div>';
    const prompt=show?v.message:shake?'石头、剪刀、布！':!me?'正在围观猜拳':!v.contenders.includes(v.mine)?'你的顺序已定，等待加赛':can?'点击手势出拳':'已锁定，等待其他成员';
    const options=show?v.contenders.map(i=>'<div class="choice shown"><i class="hand hand'+v.moves[i]+'"></i><span>'+esc(v.players[i])+'</span><small>'+hand[v.moves[i]]+'</small></div>'):
      hand.map((h,i)=>'<button class="choice'+(v.moves[v.mine]===i?' chosen':'')+'" data-act="move" data-value="'+i+'" '+(can?'':'disabled')+'><i class="hand hand'+(shake?0:i)+'"></i>'+esc(shake?'？':h)+'</button>');
    return '<p class="bout">第 '+v.bout+' 次猜拳 · '+v.contenders.length+' 人参与</p><div class="gestureRow '+(shake?'shaking':'')+'">'+options.join('')+'</div><div class="deskstatus" role="status">'+esc(prompt)+'</div>';
  }
  const turn=v.order[v.step],mine=turn===v.mine&&me;
  if(p==='spinning')return '<div class="deskstatus" role="status"><i class="miniSpin"></i>'+esc(v.players[turn])+' 正在抽签…</div>';
  if(p==='draw'&&v.script?.method==='random'){
    const count=Math.ceil(v.left/(v.seats-v.step));
    return mine?button('draw','随机抽取 '+count+' 集','gold wideaction primaryTake')+
      '<p class="subcaption">轮到你了 · 一次抽完，全部抽完后揭晓</p>':
      '<div class="deskstatus">等待 '+esc(v.players[turn])+' 抽取 '+count+' 集</div>';
  }
  if(p==='draw')return mine?button('draw',v.script?'抽取我的集数':'抽取第 '+(v.step+1)+' 签','gold wideaction primaryTake')+
    '<p class="subcaption">轮到你了 · 点击抽签</p>':'<div class="deskstatus">等待 '+esc(v.players[turn])+' 抽取第 '+(v.step+1)+' 签</div>';
  if(v.script)return scriptResults(v);
  const alone=v.seats===1,carry=v.mode==='single'&&v.left>=v.seats;
  const actions=v.host?'<div class="playAgain">'+(carry?button('continue','继续抽余签（剩 '+v.left+' 项）','gold'):'')+button('again','全部放回再抽',carry?'outline':'gold')+'</div>':'';
  return '<p class="revealLabel">第 '+v.round+' 轮 · '+(alone?'抽签结果':'全部结果已揭晓')+'</p><div class="prizes">'+v.results.map((r,i)=>
    '<article class="prize"><div><span>第 '+(i+1)+' 签</span><b>'+esc(r.name)+(v.mine===v.order[i]?'（我）':'')+'</b></div><ol>'+r.items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol></article>').join('')+
    '</div>'+actions+'<button class="copytext" data-act="summary">复制本轮结果</button>';
}
function seats(v){
  const inDraw=v.phase==='draw'||v.phase==='spinning';
  const hasTurn=inDraw&&v.step<v.seats;
  const list=Array.from({length:v.seats},(_,idx)=>{
    const i=inDraw?v.order[idx]:idx,player=v.players[i],current=hasTurn&&idx===v.step;
    const status=!player?'待加入':inDraw?(current?(v.phase==='spinning'?'正在抽签':i===v.mine?'轮到你了':'轮到抽签'):idx<v.step?'已封签':'等待抽签'):
    v.phase==='lobby'?(i===0&&!v.hostOnly?'房主':'已入座'):v.order.includes(i)?'第 '+(v.order.indexOf(i)+1)+' 位':v.locked[i]?'已出拳':'等待出拳';
    return '<li class="'+(current?'onturn':'')+'"><em>'+String(idx+1).padStart(2,'0')+'</em><b>'+esc(player||'空席位')+(i===v.mine?'（我）':'')+'</b><span>'+status+'</span></li>';
  });
  const waiting=!testing&&v.players.length===v.seats&&(v.phase==='rps'||(v.phase==='draw'&&v.step===0));
  const clear=!testing&&v.canClearSeats&&!offline?button('clearSeats','重置席位','seatClear'):'';
  const hint=waiting&&!v.host&&v.canClearSeats===false?'<p class="seatHint">'+(v.mine>=0?
    '房主可重置席位。房主离线超过 2 分钟后，你也能重置。':'席位已满。全部成员离线超过 2 分钟后，围观者可重置席位。')+'</p>':'';
  return '<div class="queue"><div class="boardtop"><h2>'+(inDraw?'抽签顺序':'参与成员')+'</h2><div class="seatActions"><span>'+(inDraw?'已抽取 '+v.step:'已入座 '+v.players.length)+' / '+v.seats+'</span>'+clear+'</div></div>'+hint+'<ol>'+list.join('')+'</ol></div>';
}
const groupCounts=g=>g.size+' 集'+(g.scenes?' · '+g.scenes+' 场 · '+g.cues+' 段动作提示':'');
function scriptGroups(v){
  if(v.script.method==='random')return v.results.map((r,i)=>({
    ...randomGroup(v.script,r.episodes),result:{...r,own:v.order[i]===v.mine}
  }));
  const plan=v.script, groups=groupsFor(plan);
  const map=new Map(v.results.map((r,i)=>[r.items[0],{...r,own:v.order[i]===v.mine}]));
  return groups.map(g=>({...g,result:map.get(g.label)}));
}
function scriptResults(v){
  const rows=catalog[v.script.id]?.stats;
  const random=v.script.method==='random';
  return '<p class="revealLabel">已分配 '+(v.script.last-v.script.first+1)+' 集 · '+(random?'按抽签顺序排列':'按集数排列')+'</p>'+
    '<div class="allocations'+(random?' byEpisode':'')+'">'+scriptGroups(v).map(g=>{
      const episodes=g.numbers??Array.from({length:g.size},(_,i)=>g.start+i);
      const details=rows?'<details><summary>逐集统计</summary><ol>'+episodes.map(n=>
        '<li><b>第 '+n+' 集</b><span>'+rows[n-1][0]+' 场</span><span>'+rows[n-1][1]+' 段动作提示</span></li>').join('')+'</ol></details>':'';
      const content=random?'<section class="episodeNumbers" aria-label="抽到的集号">'+episodes.map(n=>'<span>'+n+'</span>').join('')+'</section>':'<h2>'+g.range+'</h2>';
      const stats=random?(rows?'<p>'+g.scenes+' 场 · '+g.cues+' 段动作提示</p>':''):'<p>'+groupCounts(g)+'</p>';
      return '<article class="'+(g.result.own?'myGroup':'')+'"><div><b>'+esc(g.result.name)+(g.result.own?'（我）':'')+'</b><span>'+esc(random?g.size+' 集':g.name)+'</span></div>'+content+stats+details+'</article>';
    }).join('')+'</div><div class="playAgain">'+button('summary','复制分配结果','gold')+
    (v.host&&(v.seats>1||v.hostOnly)?button('again',v.seats===1?'再抽一次':'原班人马再抽'):'')+'</div>';
}
function scriptPlan(v){
  if(v.script.method==='random'){
    const {count,label}=randomQuota(v.script,v.seats);
    return '<details class="allocationPlan"><summary>随机抽集 · 共 '+count+' 集</summary><p>'+label+
      '。每人点一次，按单集随机抽取，不重复。全部抽完后统一揭晓。</p></details>';
  }
  return '<details class="allocationPlan"><summary>查看分组 · 共 '+v.seats+' 组</summary>'+
    scriptGroups(v).map(g=>'<div><b>'+esc(g.label)+'</b><span>'+groupCounts(g)+'</span></div>').join('')+
    '<p>每人抽一组，全部抽完后统一揭晓。</p></details>';
}
function render(){
  const v=room,done=v.phase==='finished',idle=v.phase==='lobby';
  const key=[v.revision,v.phase,v.round,v.bout,v.step,v.canClearSeats,offline,watch].join(':');
  if(key===renderKey)return;
  renderKey=key;
  const previous=$('#guest')?.value||'',editing=document.activeElement?.id==='guest';
  setTitle((testing?'测试 · ':'')+v.title);
  const script=v.script,showPlan=$('.allocationPlan')?.open;
  const random=script?.method==='random';
  $('#live').classList.toggle('scriptLive',!!script);
  if($('#roomHome')&&script){$('#roomHome').href='?scripts=1';$('#roomHome').textContent='剧本分配'}
  const pool=(!done&&['draw','spinning','lobby'].includes(v.phase));
  const hosted=v.hostOnly&&v.host;
  const hostLine=v.hostOnly?'<p class="hostLine">房主 <bdi>'+esc(v.hostName)+'</bdi>'+(hosted?'（我）':'')+' · 只主持，不参与抽签</p>':'';
  const canReset=v.host&&!testing&&!v.canClearSeats&&(hosted?v.players.length>0:v.seats>1&&(v.players.length>1||done));
  const art=pool?'<div class="ticketArt'+(v.phase==='spinning'?' rolling':'')+'" aria-hidden="true"><div class="image"></div></div>':'';
  $('#live').innerHTML='<div class="liveTitle">'+(testing?'<div class="practiceFlag">本机测试 · 模拟成员自动参与</div>':'')+
    (script?'<div class="slateNo">剧本分配'+(script.id==='new'?'':'　/　'+esc(script.id))+'</div>':'')+
    '<h1>'+esc(v.title)+'</h1>'+(script?'<p class="planLine">'+esc(allocationSummary(script))+'</p>':'')+
    '<div class="facts">第 '+v.round+' 轮<span>·</span>'+v.seats+' 人<span>·</span>'+(random?'随机抽集':script?'每人一组':v.mode==='single'?'每人一签':'全部均分')+'<span>·</span>'+(v.seats===1?'单人抽签':v.ordering==='rps'?'猜拳定序':'随机定序')+'</div>'+hostLine+'</div>'+
    art+'<div class="deskControl" aria-live="polite">'+game(v)+'</div>'+
    (!done&&(v.seats>1||v.hostOnly)?seats(v):'')+
    (script&&!done?scriptPlan(v):'')+
    '<div class="roomnote"><span>'+(v.host?'房主':v.mine<0?'围观中':'参与者')+(random?' · 共 '+v.itemsCount+' 集':script?' · '+v.seats+' 组':' · 签池共 '+v.itemsCount+' 项')+(!done&&v.seats>1?' · 全部抽完后揭晓':'')+'</span>'+
      (idle&&v.mine>=0&&(v.hostOnly||v.players.length>1)?button('leave','退出席位','textBtn'):'')+
      (canReset?button('reset','换人重开','textBtn'):'')+
      (v.host?(script?'<a href="'+esc(scriptPath(v))+'">另建分配房间</a>':'<a href="?new=1&reuse=1">编辑签池</a>'):'')+'</div>';
  if(showPlan&&$('.allocationPlan'))$('.allocationPlan').open=true;
  if($('#guest')){$('#guest').value=previous;if(editing)$('#guest').focus()}
}
function resultText(){
  if(room.script)return '《'+room.title+'》 · 第 '+room.round+' 轮'+(room.script.method==='random'?' · 随机抽集':'')+'\n'+allocationSummary(room.script)+'\n'+
    scriptGroups(room).map(g=>g.result.name+'　'+g.label+'（'+groupCounts(g)+'）').join('\n');
  return room.title+' · 第 '+room.round+' 轮\n'+room.results.map(r=>r.name+'　'+r.items.join('、')).join('\n');
}
let resetVersion=null;
async function onPress(e){
  const target=e.target.closest('button[data-act]');
  if(!target||target.disabled)return;
  const a=target.dataset.act;
  if(a==='close'){target.closest('dialog').close();return}
  if(a==='invite'){$('#shareBox').showModal();return}
  if(a==='summary'||a==='copy'){
    const text=a==='summary'?resultText():href(code);
    const previous=target.textContent;
    try{await navigator.clipboard.writeText(text);target.textContent='已复制';setTimeout(()=>target.textContent=previous,1700)}
    catch{
      if(a==='copy'){$('#link').select();notice('请长按链接复制')}
      else window.prompt('请复制结果',text);
    }
    return;
  }
  if(a==='watch'||a==='unwatch'){watch=a==='watch';render();return}
  if(busy)return;
  if(a==='reset'||a==='clearSeats'||(a==='again'&&room.script)){
    const clear=a==='clearSeats';
    resetVersion={action:a,round:room.round,revision:room.revision};
    $('#resetTitle').textContent=clear?'重置席位？':'换人重开？';
    $('#restart .message').textContent=clear?
      (room.host?'保留你的房主席位，清空其他席位':'房主已离线，将清空全部席位，下一位入座的成员成为房主')+
      '。猜拳和抽签顺序将重置，保留当前签池和房间链接。':
      '新一轮会补齐所有签项，只保留房主席位。请先保存需要的结果。';
    $('#restart [data-act="confirm"]').textContent=clear?'确认重置':'换人重开';
    if(room.script){
      $('#restart .message').textContent=(clear?'清空所有席位、猜拳记录和抽签顺序。':'清空所有席位和本轮进度，请先保存需要的结果。')+'保留分配设置和房间链接，所有人可重新入座。';
      if(a==='again'){
        $('#resetTitle').textContent='保留成员再抽一次？';
        $('#restart .message').textContent='新一轮会替换当前结果。请先复制需要的分配结果。';
        $('#restart [data-act="confirm"]').textContent='确认再抽';
      }
    }
    if(room.hostOnly&&a!=='again'){
      const poolName=room.script?.method==='random'?'可抽集数':room.script?'分组':'签项';
      $('#restart .message').textContent=(clear?'清空参与者席位、猜拳记录和抽签顺序，保留当前'+(room.script?poolName:'剩余签项')+'。':
        '清空参与者席位和本轮进度，恢复全部'+poolName+'。请先复制需要的结果。')+
        '房主和邀请链接不变，参与者需重新入座。';
    }
    $('#restart').showModal();return;
  }
  target.disabled=true;
  if(a==='confirm'){$('#restart').close();await act(resetVersion.action,resetVersion)}
  else if(a==='move')await act(a,{move:Number(target.dataset.value)});
  else await act(a);
  target.disabled=false;
}
export function openDesk(){
if(initial!==null){
  if(!/^[0-9a-f]{32}$/.test(initial)){
    shell('<div class="loading">房间链接不完整，请重新打开邀请链接。</div>');
  }else{
    try{seat=identity();begin()}catch(e){shell('<div class="loading">'+esc(e.message)+'</div>')}
  }
}else setup();
}
