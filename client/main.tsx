import {createRoot} from "react-dom/client";

import { useRef, useState, useEffect, useCallback } from "react";
import type { FormEvent, ReactNode } from "react";
import { Clapperboard, CircleHelp, Users, Share2, UserRound, Shuffle, Film, Copy, Check, X, Eye, Ticket, BarChart3, RefreshCw, LoaderCircle, ShieldCheck, AlertCircle, LockKeyhole, Radio, ClipboardList, Sparkles } from "lucide-react";
type Assessment={score:string;key:string;focus:string;handover:string;episodes:{num:number;score:number;memo:string}[]};
declare global { interface Window {inRehearsal?:boolean;startRehearsal:(name:string)=>void;EPISODE_API_ORIGIN?:string; episodeRoomFetch?:(url:string, init:RequestInit)=>Promise<Pick<Response, "status"|"json">>} }
const configured=(window.EPISODE_API_ORIGIN||"").trim().replace(/\/+$/, "");
const api=configured||location.origin;
const problem=(!configured&&location.hostname.endsWith(".github.io"))?"尚未连接抽签后台，请联系房间创建者。":
  (configured&&!/^https:\/\/[^/\s?#]+$/i.test(configured))?"后台网址配置有误，请联系房间创建者。":"";
const storageKey="film-lottery-seat:"+new URL("./",location.href).pathname+":"+api;

type Draw={name:string;group:number;assessment:Assessment};
type State={revision:number;round:number;now:number;online:number;phase:"lobby"|"rps"|"shaking"|"reveal"|"draw"|"spinning"|"finished";mine:number;canReset:boolean;canClearSeats?:boolean;players:string[];bout:number;contenders:number[];order:number[];locked:boolean[];moves:(number|null)[];message:string;step:number;results:Draw[];until:number;error?:string};
type Modal="help"|"share"|"reset"|"clearSeats"|"detail"|null;
const gestures=["石头","剪刀","布"];
const bands=["8–18","19–29","30–40"];
const letters=["A","B","C"];
const grade=["","简单","较易","中等","较难","很难"];
function Hand({n}:{n:number}){return <i aria-hidden="true" className={"hand hand"+n}/>;}
function Popup({children,close,wide}:{children:ReactNode;close:()=>void;wide:boolean}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const el=ref.current!;
    el.showModal();
    const before=document.body.style.overflow;
    document.body.style.overflow="hidden";
    return ()=>{el.close();document.body.style.overflow=before};
  },[]);
  return <dialog ref={ref} className={wide?"wide":""} aria-labelledby="dialog-title" onCancel={close}
    onClick={e=>{if(e.target===ref.current)close();}}>
    <div className="sheet">
      <button type="button" className="close" aria-label="关闭" onClick={close}><X size={20}/></button>
      {children}
    </div>
  </dialog>;
}

function ShareField({url,title,sub,icon}:{url:string;title:string;sub:string;icon:ReactNode}){
  const [done,set]=useState(false);
  const field=useRef<HTMLInputElement>(null);
  async function copy(){
    let ok=false;
    try{await navigator.clipboard.writeText(url);ok=true}catch{
      field.current?.select();try{ok=document.execCommand("copy")}catch{}
    }
    set(ok);
    if(ok)setTimeout(()=>set(false),2200);
  }
  return <div className="shareline">
    <h3>{icon}{title}</h3><p>{sub}</p>
    <div className="url"><input aria-label={title} ref={field} readOnly onFocus={e=>e.currentTarget.select()} value={url}/>
      <button onClick={copy}>{done?<Check size={16}/>:<Copy size={16}/>}{done?"已复制":"复制"}</button>
    </div>
  </div>;
}

function Page(){
  const [room,setRoom]=useState<State|null>(null);
  const [name,setName]=useState("");
  const [busy,setBusy]=useState(false);
  const [modal,setModal]=useState<Modal>(null);
  const [selected,setSelected]=useState<Draw|null>(null);
  const [notice,setNotice]=useState("");
  const [offline,setOffline]=useState(false);
  const [origin,setOrigin]=useState("");
  const [watch,setWatch]=useState(false);
  const [copied,setCopied]=useState(false);
  const snapshot=useRef<State|null>(null);
  const confirmation=useRef<{round:number;revision:number}|null>(null);
  const seat=useRef("");
  const lastBeat=useRef(0);
  const input=useRef<HTMLInputElement>(null);
  const sending=useRef(false);
  const toast=useRef<ReturnType<typeof setTimeout>|null>(null);

  const info=useCallback((s:string)=>{
    setNotice(s);
    if(toast.current)clearTimeout(toast.current);
    toast.current=setTimeout(()=>setNotice(""),4000);
  },[]);

  const request=useCallback(async(action="sync",extras:Record<string,unknown>={})=>{
    const mutate=action!=="sync";
    if(mutate&&sending.current)return;
    if(mutate){sending.current=true;setBusy(true)}
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),8500);
    const post=async(data:Record<string,unknown>)=> (window.episodeRoomFetch || fetch)(api+"/api/room",{method:"POST",cache:"no-store",signal:controller.signal,
      headers:{"Content-Type":"application/json","x-seat":seat.current},body:JSON.stringify(data)});
    try{
      if(!seat.current){
        try{seat.current=localStorage.getItem(storageKey)||""}catch{}
        if(!seat.current){
          const r=await post({action:"enter"});
          const key=(await r.json() as {ticket:string}).ticket;
          if(!key)throw Error();
          seat.current=key;
          try{localStorage.setItem(storageKey,key)}catch{}
        }
      }
      const heartbeat=Date.now()-lastBeat.current>10000;
      const response=await post({action,round:snapshot.current?.round,revision:snapshot.current?.revision,heartbeat,...extras});
      if(response.status===401){
        seat.current="";try{localStorage.removeItem(storageKey)}catch{}
        lastBeat.current=0;throw Error();
      }
      const value=await response.json() as State;
      if(!value.phase)throw Error();
      if(heartbeat)lastBeat.current=Date.now();
      if(value.error&&mutate)info(value.error);
      const prev=snapshot.current;
      if(prev&&(prev.revision>value.revision||(prev.revision===value.revision&&prev.now>value.now)))return;
      if(prev&&prev.round!==value.round){
        setModal(null);setSelected(null);setName("");setWatch(false);info("新一轮已开始，请重新入座。");
      }else if(prev&&(prev.phase!==value.phase||prev.revision!==value.revision||prev.canClearSeats!==value.canClearSeats)){
        setModal(m=>m==="reset"||m==="clearSeats"?null:m);
      }
      if(value.mine>=0)setWatch(false);
      setOffline(false);snapshot.current=value;setRoom(value);
    }catch{
      setOffline(true);
      if(mutate)info("正在核对本次操作，请等待同步。");
    }finally{
      clearTimeout(timer);
      if(mutate){sending.current=false;setBusy(false)}
    }
  },[info]);
  useEffect(()=>{
    let mounted=true;
    let timer:ReturnType<typeof setTimeout>;
    let running=false;
    setOrigin(new URL("?legacy=1",location.href).href);
    if(problem)return;
    const sync=async()=>{
      if(!mounted||running)return;
      clearTimeout(timer);running=true;
      if(!document.hidden)await request();
      running=false;
      if(!mounted)return;
      const r=snapshot.current;
      const next=r?.until?Math.max(100,Math.min(750,r.until-r.now+35)):(r?.phase==="finished"?4000:r?.phase==="lobby"?1500:900);
      timer=setTimeout(sync,next);
    };
    const refresh=()=>{if(!document.hidden)void sync()};
    const ready=setTimeout(sync,0);
    window.addEventListener("online",refresh);document.addEventListener("visibilitychange",refresh);
    return ()=>{mounted=false;clearTimeout(ready);clearTimeout(timer);if(toast.current)clearTimeout(toast.current);
      window.removeEventListener("online",refresh);document.removeEventListener("visibilitychange",refresh)};
  },[request]);
  const results=room?.results??[];
  const phase=room?.phase??"lobby";
  const mine=room?.mine??-1;
  const players=room?.players??[];
  const full=phase==="finished";
  const playing=phase==="rps"||phase==="shaking"||phase==="reveal";
  const drawPhase=phase==="draw"||phase==="spinning";
  const isPlayer=mine>=0;
  const canChoose=room?.contenders.includes(mine);
  const locked=room?.locked[mine];
  const step=room?.step??0;
  const turn=room?.order[step]??-1;
  const order=room?.order??[];
  const waitingForFirst=players.length===3&&(phase==="rps"||(phase==="draw"&&step===0));
  const clearing=modal==="clearSeats";
  function confirmRoomAction(action:"reset"|"clearSeats"){
    if(!room)return;
    confirmation.current={round:room.round,revision:room.revision};
    setModal(action);
  }
  const join=(e:FormEvent)=>{
    e.preventDefault();
    if(!name.trim()){input.current?.focus();info("先输入昵称，再加入抽签。");return}
    void request("join",{name});
  };
  function close(){setModal(null)}
  function details(r:Draw){setSelected(r);setModal("detail")}
  async function copyResults(){
    const summary="《困于继兄夜诱》集数分配\n"+[...results].sort((a,b)=>a.group-b.group).map(p=>letters[p.group]+" 组 · 第 "+bands[p.group]+" 集　"+p.name+"　难度 "+p.assessment.score+"/5").join("\n");
    try{await navigator.clipboard.writeText(summary);setCopied(true);setTimeout(()=>setCopied(false),2100)}catch{info("浏览器未允许复制，请选择分配结果复制。")}
  }

  return <div className="theater">
    <header><div className="nav">
      <div className="brand"><Clapperboard className="brand-icon" size={27} strokeWidth={2.1}/><span>集数抽签室</span></div>
      <div className="tools">
        <span className={"online"+(offline?" bad":"")}><i/>{problem?"未连接":offline?"重连中":room?room.online+" 人在线":"连接中"}</span>
        <span className="vline"/>
        <button className="subtle" onClick={()=>setModal("help")} aria-label="抽签规则"><CircleHelp size={17}/><span>抽签规则</span></button>
        <button hidden={window.inRehearsal} className="share" onClick={()=>setModal("share")}><Share2 size={16}/><span>分享<span className="roomword">房间</span></span></button>
      </div>
    </div></header>
    <nav className="modebar" aria-label="抽签方式">{window.inRehearsal?<><b>本机测试 · 不影响正式房间</b><a href="./">退出测试</a></>:<>
      <a href="./">首页</a><a href="?scripts=1">剧本分配</a><b>历史项目</b>
      {(isPlayer?players[mine]:name)==="shyhs"&&<button type="button" onClick={()=>window.startRehearsal("shyhs")}>测试</button>}
    </>}</nav>
    <main>
      <section className={"stage "+phase} aria-label="抽签区">
        <div className="heading">
          <div className="titles"><b aria-hidden="true"/><h1>{playing?"石头剪刀布":full?"抽签结果":drawPhase?"按序抽签":"困于继兄夜诱"}</h1><b aria-hidden="true"/></div>
          {phase==="lobby"?<p>第 8–40 集 <i/> 3 人抽签 <i/> 每人 11 集</p>:
            playing?<p>第 {room?.bout} 轮 <i/>{room?.contenders.length===2?"两人加赛":"三人猜拳"}<i/>{phase==="reveal"?"本轮揭晓":"同时暗选"}</p>:
            full?<p>困于继兄夜诱<i/>33 集已全部分配</p>:<p>第 {step+1} 签 <i/> 共 3 签 <i/> 全部抽完后揭晓</p>}
        </div>
        {!full&&<div className={"art"+(playing?" fight":"")+(phase==="spinning"?" rolling":"")} aria-hidden="true">
          <div className="image"/>
          <div className="motes">{Array.from({length:16},(_,n)=><i key={n} style={{left:(16+(n*23%69))+"%",top:(12+(n*31%68))+"%",animationDelay:(n*-.39)+"s"}}/>)}</div>
          {phase==="spinning"&&<div className="sweep" key={step}/>}
        </div>}
        {playing&&room&&<div className="arena" key={room.bout+"-"+(phase==="reveal"?"show":"play")}>
          {phase==="reveal"?room.contenders.map(index=><div className="choice shown" key={index}>
            <Hand n={room.moves[index]??0}/><span>{players[index]}</span><small>{gestures[room.moves[index]??0]}</small>
          </div>):gestures.map((g,i)=><button key={i} disabled={phase!=="rps"||!canChoose||!!locked||busy||offline}
            className={"choice"+(room.moves[mine]===i?" chosen":"")} onClick={()=>void request("move",{move:i,bout:room.bout})}>
            <Hand n={phase==="shaking"?0:i}/><span>{phase==="shaking"?"？":g}</span></button>)}
        </div>}
        {full?<div className="endmark"><Sparkles/> 三签已揭晓 <Sparkles/></div>:
        <div className="middle">
          <div className="controller" aria-live="polite">
            {problem?<div className="status"><AlertCircle size={22}/>{problem}</div>:offline?<div className="status"><LoaderCircle className="spinner" size={22}/>连接中断，正在自动重试</div>
            :!room?<div className="status"><LoaderCircle className="spinner" size={22}/>正在同步抽签进度</div>
            :phase==="lobby"?(isPlayer?<div className="status"><Check size={22}/>已入座，等待其他成员<button className="smallaction" disabled={busy} onClick={()=>void request("leave")}>退出席位</button></div>
              :watch?<div className="status"><Eye size={21}/>正在围观<button className="smallaction" onClick={()=>setWatch(false)}>我也要抽签</button></div>
              :<form onSubmit={join}>
                <label className="nickname"><UserRound size={20}/><input ref={input} value={name} onChange={e=>setName(e.target.value)} placeholder="输入你的昵称" aria-label="你的昵称" maxLength={12} autoComplete="off" disabled={busy}/></label>
                <button className="gold draw" disabled={busy} type="submit"><Ticket size={21}/>{busy?"加入中":"加入抽签"}</button>
                <button type="button" className="observe" onClick={()=>setWatch(true)}><Eye size={20}/>围观</button>
              </form>)
            :phase==="rps"?<div className="status">{!isPlayer?<><Eye size={21}/>正在围观猜拳</>:!canChoose?"你的顺序已确定，等待加赛":locked?<><LockKeyhole size={19}/>已锁定{gestures[room.moves[mine]??0]}，等待其他人</>:"点击一个手势出拳"}</div>
            :phase==="shaking"?<div className="status">石头、剪刀、布！</div>
            :phase==="reveal"?<div className="status">{room.message}</div>
            :phase==="spinning"?<div className="status"><LoaderCircle className="spinner" size={21}/>{players[turn]} 正在抽签…</div>
            :turn===mine?<button className="gold take" disabled={busy} onClick={()=>void request("draw",{step})}><Shuffle size={21}/>抽取我的集数</button>
            :<div className="status"><Ticket size={22}/>等待 {players[turn]} 抽取第 {step+1} 签</div>}
          </div>
          <div className="support">{phase==="lobby"?
            <>{isPlayer||watch?"3 人到齐后自动开始猜拳":<>猜拳定序<span>·</span>依次抽签<span>·</span>统一揭晓难度和结果</>}</>
            :phase==="rps"?"已出拳 "+room?.contenders.filter(i=>room.locked[i]).length+" / "+room?.contenders.length+" 人，全部锁定后亮拳"
            :phase==="reveal"?(order.includes(-1)?"即将进入下一轮":"即将开始抽签")
            :phase==="shaking"?"所有手势已锁定":phase==="spinning"?"抽签中，其他人请稍候":turn===mine?"轮到你了，点击抽取一组集数":"已抽取的签暂时保密"}</div>
        </div>}
      </section>
      <section className={"board"+(full?" finalboard":"")} aria-label="抽签进度">
        <div className="boardtop">
          <h2>{full?<ClipboardList size={21}/>:<Users size={21}/>}{full?"分配结果与制作难度":drawPhase?"抽签顺序":"抽签席位"}</h2>
          {full?<button onClick={copyResults}>{copied?<Check size={16}/>:<Copy size={16}/>}{copied?"已复制":"复制结果"}</button>:<div className="seatActions">
            <div className="count">{drawPhase?"已抽取":"已入座"} <em>{drawPhase?step:players.length}</em> / 3</div>
            {waitingForFirst&&room?.canClearSeats&&<button className="seatClear" disabled={busy||offline} onClick={()=>confirmRoomAction("clearSeats")}><RefreshCw size={15}/>重置席位</button>}
          </div>}
        </div>
        {waitingForFirst&&!isPlayer&&room?.canClearSeats===false&&<p className="seatHint">席位已满，入座成员可重置。全员离线超过 2 分钟后，围观者也能重置。</p>}
        <div className="cards">
          {[0,1,2].map(i=>{
            const idx=drawPhase||full?order[i]:i;
            const p=players[idx];
            const result=results[i];
            const label=idx===mine?p+"（我）":p;
            const status=playing?(room?.order.includes(idx)?"第 "+(room.order.indexOf(idx)+1)+" 位抽签":room?.locked[idx]?"已出拳":"等待出拳"):
            drawPhase?(i<step?"已封签":i===step?(phase==="spinning"?"正在抽签":"轮到抽签"):"等待抽签"):p?"已入座":"等待加入";
            return result?<button className={"card result c"+i} key={"done"+i} onClick={()=>details(result)}>
              <div className="winner"><UserRound size={17}/><b>{label}</b><small>第 {i+1} 签</small></div>
              <div className="range">第 {bands[result.group]} 集</div>
              <div className="metric"><span>制作难度 · 较难</span><b>{result.assessment.score} <small>/ 5</small></b></div>
              <p>重点难集　{result.assessment.key}</p><p>{result.assessment.focus}</p>
              <span className="more"><BarChart3 size={17}/>逐集难度评估</span>
            </button>:<div className={"card seat c"+i+(p?" filled":"")+(drawPhase&&step===i?" now":"")} key={i}>
              <div className="avatar">{p?Array.from(p)[0]:<UserRound size={24} strokeWidth={1.6}/>}</div>
              <div className="seattext"><b>{p?label:"席位 "+(i+1)}</b><span><i/>{status}</span></div>
              <span className="seatnum">0{i+1}</span>
            </div>
          })}
        </div>
        <div className="below">
          <span><LockKeyhole size={14}/>第 1–7 集已预留，不参与抽签</span>
          {room?.canReset&&!room.canClearSeats&&<button disabled={busy||offline||["spinning","shaking","reveal"].includes(phase)} onClick={()=>confirmRoomAction("reset")}><RefreshCw size={15}/>重开本轮</button>}
        </div>
      </section>
    </main>
    {modal&&<Popup key={modal} close={close} wide={modal==="detail"}>
      {modal==="help"&&<>
        <h2 id="dialog-title"><CircleHelp size={22}/>抽签规则</h2>
        <div className="rules">
          <h3>三人入座，其他人围观</h3><p>第 1–7 集已预留。第 8–18、19–29、30–40 集各为一组，每位成员抽取 11 集。使用同一个链接，可输入昵称加入抽签，也可以直接围观。</p>
          <h3>猜拳定序</h3><p>三人到齐后分别暗选石头、剪刀或布，全部锁定后同时亮拳。三人出拳全同或各不相同则重赛。若一人胜出，该成员先抽；若一人落败，该成员最后抽。另两人继续猜拳，直到分出先后。</p>
          <h3>依次抽签，最后一起揭晓</h3><p>只有轮到的人可以点击抽取。每组只会抽中一次。第三签完成后，所有人同时查看分配结果与逐集制作难度。</p>
          <h3>重置席位</h3><p>满员后、第一签抽取前，任一入座成员都能清空席位和猜拳顺序。三位成员都离线超过两分钟后，围观者也可重置。重置后用原链接重新入座。</p>
          <h3>保留席位</h3><p>每人使用独立的设备或浏览器，刷新后可继续。昵称会公开显示。第一位入座的成员可重开本轮，若其离线超过两分钟，其他已入座成员也能重开。</p>
        </div>
        <button className="gold fill" onClick={close}>知道了</button>
      </>}
      {modal==="share"&&<>
        <h2 id="dialog-title"><Share2 size={21}/>分享房间</h2>
        <ShareField icon={<Users size={19}/>} title="抽签与围观共用一个链接" sub="前三位点击「加入抽签」的成员入座，其他人可同步围观。请只把链接发给团队成员。" url={origin}/>
      </>}
      {(clearing||modal==="reset")&&<>
        <h2 id="dialog-title">{clearing?"重置全部席位？":"确定重开本轮？"}</h2>
        <p className="message">{clearing?"将清空 3 个席位、已选手势和抽签顺序。签池不变，所有人都能用原链接重新入座。":"这会清除当前席位、猜拳顺序和抽签结果。所有人都能用原链接重新入座。"}</p>
        <div className="pair"><button className="share" onClick={close}>取消</button><button className="gold" onClick={()=>{close();void request(clearing?"clearSeats":"reset",confirmation.current!)}} disabled={busy||offline}>{clearing?"确认重置":"确认重开"}</button></div>
      </>}
      {modal==="detail"&&selected&&<>
        <h2 id="dialog-title"><BarChart3 size={23}/>{letters[selected.group]} 组 · 第 {bands[selected.group]} 集</h2>
        <p className="detailintro">{selected.name}　·　综合难度 <strong>{selected.assessment.score} / 5</strong>　·　较难</p>
        <div className="tips"><b>重点难集　{selected.assessment.key}</b><p>{selected.assessment.handover}</p></div>
        <div className="episodes">
          {selected.assessment.episodes.map(e=><div className="episode" key={e.num}>
            <strong>第 {e.num} 集</strong><span className={"level l"+e.score}>{e.score} · {grade[e.score]}</span><p>{e.memo}</p>
          </div>)}
        </div>
        <p className="method">按动作、群戏、特效、篇幅和连续性估算，满分 5 分。综合难度为 11 集平均分，保留一位小数。</p>
        <button className="gold fill" onClick={close}>返回房间</button>
      </>}
    </Popup>}
    {notice&&<div className="toast" role="status">{notice}</div>}
  </div>;
}
createRoot(document.getElementById("app")!).render(<Page/>);
