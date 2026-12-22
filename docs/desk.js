import {createLotteryEngine} from './engine.js?v=2';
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
function setup(){
  setTitle('新建抽签');
  const old=saved('lastLottery');
  shell(nav('自定义抽签','<a href="./">返回剧本抽签</a>')+
    '<main class="createDesk"><div class="deckTitle"><div class="titles"><b></b><h1>新建抽签</h1><b></b></div><p>写下要抽的内容，分享链接，一起等结果。</p></div>'+
    '<form id="maker" class="glass" autocomplete="off">'+
    '<div class="columns"><label>抽签主题<input id="topic" maxlength="80" placeholder="例如 周末聚餐" /></label><label>你的昵称<input required maxlength="12" id="creator" placeholder="输入昵称" /></label></div>'+
    '<div class="clabel"><label for="entries">签池 <em id="entryCount">0 项</em></label><div class="examples"><button type="button" id="sample">填入示例</button>'+(old?'<button type="button" id="reuse">复用上次</button>':'')+'<button type="button" id="clearItems">清空</button></div></div>'+
    '<textarea id="entries" rows="6" required placeholder="一行一项，可粘贴名单、数字、任务或地点。&#10;火锅&#10;烤肉&#10;日料"></textarea>'+
    '<div class="hint">最多 500 项，每项不超过 80 字。同名项请加编号。</div>'+
    '<div class="columns"><label>抽签人数<input id="seats" type="number" required min="1" max="30" value="1" inputmode="numeric" /></label><label>抽签顺序<select id="method"><option value="rps">石头剪刀布</option><option value="random">随机排序</option></select></label></div>'+
    '<div class="legend">分配方式</div><div class="modes">'+
    '<label><input type="radio" name="mode" value="single" checked><span><b>每人一签</b><small>余下的签可继续抽</small></span></label>'+
    '<label><input type="radio" name="mode" value="split"><span><b>全部均分</b><small>每人最多相差一项</small></span></label></div>'+
    '<p class="calc" id="rule"></p><div class="deskError" role="alert" id="formError"></div>'+
    '<button type="submit" id="create" class="gold wideaction">创建抽签</button>'+
    '<div id="practiceOptions" hidden><div class="practiceButtons"><button class="outline" type="button" id="tryCustom">测试自定义抽签</button><button class="outline" type="button" id="tryDrama">测试剧本抽签</button></div><p class="hint">测试仅在本机运行，模拟成员自动参与。</p></div>'+
    '<p class="hint centered">创建者占一个席位。持链接的其他人可加入或围观。</p></form></main>');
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
    $('#create').textContent=n===1?'创建并进入抽签':'创建房间并入座';
    const all=$('input[name="mode"]:checked').value==='split';
    $('#rule').textContent=dupes?'有 '+dupes+' 个重复项，请加上编号。':count>500?'签池最多 500 项。':!Number.isInteger(n)||n<1||n>30?'支持 1 至 30 人。':count<n?'请至少填写 '+n+' 项。':all?
      (count%n?'前 '+(count%n)+' 人各抽 '+Math.ceil(count/n)+' 项，其余各抽 '+Math.floor(count/n)+' 项。':'每人抽 '+count/n+' 项。'):
      '本轮抽取 '+n+' 项，剩余 '+(count-n)+' 项。';
    $('#formError').textContent='';
  }
  function restore(c){
    $('#topic').value=c.title||'';nick.value=c.name||nick.value;people.value=c.seats;items.value=c.items.join('\n');
    $('input[value="'+(c.mode==='split'?'split':'single')+'"]').checked=true;refresh();mode.value=c.ordering;
  }
  $('#maker').oninput=refresh;$('#maker').onchange=refresh;
  $('#sample').onclick=()=>restore({title:'周末聚餐',items:['火锅','烤肉','粤菜','寿司','云南菜','意面'],seats:1,mode:'single',ordering:'random'});
  $('#clearItems').onclick=()=>{items.value='';refresh();items.focus()};
  if(old)$('#reuse').onclick=()=>restore(old);
  if(para.has('reuse')&&old)restore(old);else refresh();
  const config=()=>({title:$('#topic').value.trim()||'随机抽签',name:nick.value,items:listText(items.value),seats:+people.value,ordering:mode.value,mode:$('input[name="mode"]:checked').value});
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
async function createRoom(config,demo){
  if(busy)return;
  busy=true;$('#create').disabled=true;$('#create').textContent='准备中…';
  try{
    if(demo&&config.name!=='shyhs')throw Error('请输入你的昵称。');
    if(demo&&!config.items.length)config.items=Array.from({length:Math.max(6,config.seats||1)},(_,i)=>'测试签 '+(i+1));
    const proposed=core.create('practice',config,Date.now());
    if(demo){
      seat='practice';testing=true;sim=proposed;
      for(let i=1;i<sim.seats;i++)core.apply(sim,'bot'+i,{action:'join',round:1,name:'模拟成员 '+i},Date.now());
      room=core.view(sim,seat,Date.now());
    }else{
      code=token();seat=identity();
      let v;
      try{v=await request({action:'create',config})}
      catch{v=await request({action:'sync'});if(!v.host)throw Error('未能确认创建，请重试。')}
      if(v.error)throw Error(v.error);
      room=v;history.replaceState(null,'',href(code));
    }
    save('lastLottery',config);
    begin();
  }catch(e){if($('#formError')){$('#formError').textContent=e.message;$('#create').disabled=false;$('#create').textContent='创建抽签'}else notice(e.message)}
  finally{busy=false}
}
function simulate(body){
  const now=Date.now();
  if(body.action!=='sync')core.apply(sim,seat,body,now);
  let v=core.view(sim,seat,now);
  if(v.phase==='rps'){
    for(const i of v.contenders)if(i!==0&&!v.locked[i]){
      core.apply(sim,'bot'+i,{round:v.round,action:'move',move:Math.floor(Math.random()*3),bout:v.bout},now);
    }
  }else if(v.phase==='draw'&&v.order[v.step]!==0){
    core.apply(sim,'bot'+v.order[v.step],{round:v.round,action:'draw',step:v.step},now);
  }
  return core.view(sim,seat,now);
}
function begin(){
  shell(nav('抽签室',testing?'<a href="?new=1&reuse=1">退出测试</a>':'<a href="?new=1">新建抽签</a><button class="share" id="invite">分享房间</button>')+
    '<main id="live" class="live"><div class="loading">正在同步房间…</div></main><dialog id="shareBox"><div class="sheet"><h2>分享房间</h2><p class="message">所有人使用这个链接加入或围观。请在同一浏览器里完成抽签。</p><input readonly id="link" aria-label="房间链接"/><div class="pair"><button class="outline" data-act="close">关闭</button><button class="gold" data-act="copy">复制链接</button></div></div></dialog>'+
    '<dialog id="restart" aria-labelledby="resetTitle"><div class="sheet"><h2 id="resetTitle"></h2><p class="message"></p><div class="pair"><button class="outline" data-act="close">取消</button><button class="gold" data-act="confirm"></button></div></div></dialog>');
  if(!testing){$('#link').value=href(code);$('#invite').onclick=()=>$('#shareBox').showModal()}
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
    if(me)return '<div class="deskstatus">已入座，还差 '+(v.seats-v.players.length)+' 人</div>'+button('invite','邀请朋友加入','gold wideaction');
    if(watch)return '<div class="deskstatus">正在围观，等待成员到齐</div>'+button('unwatch','我也要抽签');
    return '<form id="joinCustom"><input id="guest" maxlength="12" aria-label="你的昵称" required placeholder="请输入昵称" autocomplete="off"><button class="gold" type="submit">加入抽签</button>'+button('watch','围观')+'</form>';
  }
  if(['rps','shaking','reveal'].includes(p)){
    const show=p==='reveal',shake=p==='shaking',can=p==='rps'&&v.contenders.includes(v.mine)&&!v.locked[v.mine];
    const prompt=show?v.message:shake?'石头、剪刀、布！':!me?'正在围观猜拳':!v.contenders.includes(v.mine)?'你的顺序已定，等待加赛':can?'点击手势出拳':'已锁定，等待其他成员';
    const options=show?v.contenders.map(i=>'<div class="choice shown"><i class="hand hand'+v.moves[i]+'"></i><span>'+esc(v.players[i])+'</span><small>'+hand[v.moves[i]]+'</small></div>'):
      hand.map((h,i)=>'<button class="choice'+(v.moves[v.mine]===i?' chosen':'')+'" data-act="move" data-value="'+i+'" '+(can?'':'disabled')+'><i class="hand hand'+(shake?0:i)+'"></i>'+esc(shake?'？':h)+'</button>');
    return '<p class="bout">第 '+v.bout+' 次猜拳 · '+v.contenders.length+' 人参与</p><div class="gestureRow '+(shake?'shaking':'')+'">'+options.join('')+'</div><div class="deskstatus" role="status">'+esc(prompt)+'</div>';
  }
  const turn=v.order[v.step],mine=turn===v.mine&&me;
  if(p==='spinning')return '<div class="deskstatus" role="status"><i class="miniSpin"></i>'+esc(v.players[turn])+' 正在抽签…</div>';
  if(p==='draw')return mine?button('draw','抽取第 '+(v.step+1)+' 签','gold wideaction primaryTake')+
    '<p class="subcaption">轮到你了 · 点击抽签</p>':'<div class="deskstatus">等待 '+esc(v.players[turn])+' 抽取第 '+(v.step+1)+' 签</div>';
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
    v.phase==='lobby'?(i===0?'房主':'已入座'):v.order.includes(i)?'第 '+(v.order.indexOf(i)+1)+' 位':v.locked[i]?'已出拳':'等待出拳';
    return '<li class="'+(current?'onturn':'')+'"><em>'+String(idx+1).padStart(2,'0')+'</em><b>'+esc(player||'空席位')+(i===v.mine?'（我）':'')+'</b><span>'+status+'</span></li>';
  });
  const waiting=!testing&&v.players.length===v.seats&&(v.phase==='rps'||(v.phase==='draw'&&v.step===0));
  const clear=waiting&&v.canClearSeats&&!offline?button('clearSeats','重置席位','seatClear'):'';
  const hint=waiting&&!v.host&&v.canClearSeats===false?'<p class="seatHint">'+(v.mine>=0?
    '房主可重置席位。房主离线超过 2 分钟后，你也能重置。':'席位已满。全部成员离线超过 2 分钟后，围观者可重置席位。')+'</p>':'';
  return '<div class="queue"><div class="boardtop"><h2>'+(inDraw?'抽签顺序':'参与成员')+'</h2><div class="seatActions"><span>'+(inDraw?'已抽取 '+v.step:'已入座 '+v.players.length)+' / '+v.seats+'</span>'+clear+'</div></div>'+hint+'<ol>'+list.join('')+'</ol></div>';
}
function render(){
  const v=room,done=v.phase==='finished',idle=v.phase==='lobby';
  const key=[v.revision,v.phase,v.round,v.bout,v.step,v.canClearSeats,offline,watch].join(':');
  if(key===renderKey)return;
  renderKey=key;
  const previous=$('#guest')?.value||'',editing=document.activeElement?.id==='guest';
  setTitle((testing?'测试 · ':'')+v.title);
  const pool=(!done&&['draw','spinning','lobby'].includes(v.phase));
  const art=pool?'<div class="ticketArt'+(v.phase==='spinning'?' rolling':'')+'" aria-hidden="true"><div class="image"></div></div>':'';
  $('#live').innerHTML='<div class="liveTitle">'+(testing?'<div class="practiceFlag">本机测试 · 模拟成员自动参与</div>':'')+
    '<h1>'+esc(v.title)+'</h1><div class="facts">第 '+v.round+' 轮<span>·</span>'+v.seats+' 人<span>·</span>'+(v.mode==='single'?'每人一签':'全部均分')+'<span>·</span>'+(v.seats===1?'单人抽签':v.ordering==='rps'?'猜拳定序':'随机定序')+'</div></div>'+
    art+'<div class="deskControl" aria-live="polite">'+game(v)+'</div>'+
    (!done&&v.seats>1?seats(v):'')+
    '<div class="roomnote"><span>'+(v.mine<0?'围观中':v.host?'房主':'参与者')+' · 签池共 '+v.itemsCount+' 项'+(!done&&v.seats>1?' · 全部抽完后揭晓':'')+'</span>'+
      (idle&&v.mine>=0&&v.players.length>1?button('leave','退出席位','textBtn'):'')+
      (v.host&&!testing&&!v.canClearSeats&&v.seats>1&&(v.players.length>1||done)?button('reset','换人重开','textBtn'):'')+
      (v.host?'<a href="?new=1&reuse=1">编辑签池</a>':'')+'</div>';
  if($('#guest')){$('#guest').value=previous;if(editing)$('#guest').focus()}
}
function resultText(){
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
    try{await navigator.clipboard.writeText(text);target.textContent='已复制';setTimeout(()=>target.textContent=a==='copy'?'复制链接':'复制本轮结果',1700)}
    catch{
      if(a==='copy'){$('#link').select();notice('请长按链接复制')}
      else window.prompt('请复制结果',text);
    }
    return;
  }
  if(a==='watch'||a==='unwatch'){watch=a==='watch';render();return}
  if(busy)return;
  if(a==='reset'||a==='clearSeats'){
    const clear=a==='clearSeats';
    resetVersion={action:a,round:room.round,revision:room.revision};
    $('#resetTitle').textContent=clear?'重置席位？':'换人重开？';
    $('#restart .message').textContent=clear?
      (room.host?'保留你的房主席位，清空其他席位':'房主已离线，将清空全部席位，下一位入座的成员成为房主')+
      '。猜拳和抽签顺序将重置，保留当前签池和房间链接。':
      '新一轮会补齐所有签项，只保留房主席位。请先保存需要的结果。';
    $('#restart [data-act="confirm"]').textContent=clear?'确认重置':'换人重开';
    $('#restart').showModal();return;
  }
  target.disabled=true;
  if(a==='confirm'){$('#restart').close();await act(resetVersion.action,resetVersion)}
  else if(a==='move')await act(a,{move:Number(target.dataset.value)});
  else await act(a);
  target.disabled=false;
}
if(initial!==null){
  if(!/^[0-9a-f]{32}$/.test(initial)){
    shell('<div class="loading">房间链接不完整，请重新打开邀请链接。</div>');
  }else{
    try{seat=identity();begin()}catch(e){shell('<div class="loading">'+esc(e.message)+'</div>')}
  }
}else setup();
