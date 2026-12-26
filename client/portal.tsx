import {createRoot} from "react-dom/client";
import {useEffect,useState,useRef} from "react";
import {ArrowRight,ArrowLeft,ArrowUpRight,Clapperboard,History,Link2,CircleHelp,X,ChevronRight,Film,Tickets,Plus,Check,Minus,CircleAlert,Monitor,Archive,ChevronDown,Dices,Hand,SlidersHorizontal,Copy,Info,ClipboardList} from "lucide-react";
import {Emblem,Poster} from "./art";
import {Image as Picture,RotateCcw,ArchiveRestore,Save,Shuffle} from 'lucide-react';
import {catalog} from "../docs/catalog.js";
import {autoEnds,validatedPlan,groupsFor,groupName,allocationSummary,randomQuota} from "../docs/plan.js";
import {openDesk,createRoom,hostHint} from "../docs/desk.js";
import {readRecent,roomDestination} from "../docs/history.js";
import {shelf,loadProjects,relatedRooms} from "../docs/shelf.js";
import {basics,covers,coverLabel,randomCover,projectLink,sameProject} from "../docs/projects.js";

const query=new URL(location.href).searchParams;
const id=query.get('script');
const list='?scripts=1';
const onDevice=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const panelId=id&&Object.hasOwn(catalog,id)?id:id==='new'?'new':null;
const library=query.has('scripts')||id!==null;
const root=document.getElementById('app')!;
const app=(query.has('room')||query.has('new'))?null:createRoot(root);

function Modal({title,onClose,children,wide=false}){
  const el=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    el.current?.showModal();
    const old=document.body.style.overflow;
    document.body.style.overflow="hidden";
    return ()=>{document.body.style.overflow=old};
  },[]);
  return <dialog className={'portModal'+(wide?' coverModal':'')} ref={el} aria-labelledby="modalTitle" onCancel={onClose}
    onClick={e=>{if(e.target===el.current)onClose()}}>
    <section><button type="button" onClick={onClose} className="close" aria-label="关闭"><X size={19}/></button>
      <h2 id="modalTitle">{title}</h2>{children}</section>
  </dialog>
}
function HistoryList({only=null}){
  const items=only?relatedRooms(readRecent(),only):readRecent();
  return <div className="recent">
    {items.length===0?<p>这个浏览器暂时没有参与或主持的房间。</p>:items.map(r=><a key={r.code} href={'?room='+r.code}>
      {r.script?<Film/>:<Tickets/>}<div><b>{r.title}</b><small>{r.hostOnly?'我主持 · ':''}{r.script?'剧本分配':'自定义抽签'}　{new Date(r.time).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}　#{r.code.slice(-6)}</small></div><ChevronRight size={18}/>
    </a>)}
    <p>保留本浏览器最近参与或主持的 12 个房间。请用原浏览器恢复自己的身份。</p>
  </div>
}
function Help(){
  return <div className="pHelp">
    <h3>分配剧本</h3><p>设置人数、开头预留和结束集。选「随机抽集」时，剩下的集数按单集随机分配，每人点一次，抽到的集号可以不连续。想要连续分段，可选按集均分、按动作量或手动分段。</p>
    <h3>添加自己的剧本</h3><p>点「其他剧本」，填好剧名和集数就能保存。直接创建分配房间也会保存。相同剧名和集数共用一张卡片，你可以更换封面，或将卡片移至历史项目。模拟测试不会新建卡片。</p>
    <h3>自定义抽签</h3><p>一行一个签项，可抽人名、任务或奖品。选择每人一签或均分全部。</p>
    <h3>房主模式</h3><p>默认创建者也抽签。建房时开启「房主模式」，你就只负责主持，不占名额。比如另有 3 人抽签，人数填 3。重开后你仍是房主。</p>
    <h3>加入与揭晓</h3><p>其他人用同一个房间链接加入或围观。两三人可以猜拳定序，抽完后统一揭晓。重开前请先复制结果。</p>
    {onDevice&&<p className="localNote">本机预览仅供这台电脑使用。请用不同浏览器模拟不同成员，同一浏览器的标签页共用席位。</p>}
  </div>
}
function Home(){
  const [error,setError]=useState('');
  function join(e){
    e.preventDefault();
    try{location.assign(roomDestination(e.currentTarget.elements.invite.value,location.href))}
    catch(err){setError(err.message)}
  }
  return <main className="lobbyHome">
    <div className="welcome">
      <h1><i/>抽签大厅<i/></h1>
      <p>选择一种方式，创建你的抽签房间</p>
    </div>
    <div className="doorGrid">
      {[true,false].map(film=><a key={String(film)} href={film?list:'?new=1'} className={'door '+(film?'amber':'azure')}>
        <Emblem film={film}/>
        <div className="doorBody">
          <div className="doorTag">{film?<Clapperboard size={19}/>:<Tickets size={19}/>}{film?'SCRIPTS':'CUSTOM'}</div>
          <h2>{film?'剧本分配':'自定义抽签'}</h2>
          <p>{film?<>连续分组或随机抽集<br/>按集分配剧本任务</>:<>自填名单、任务或奖品<br/>可反复抽取</>}</p>
          <span className="goDoor">{film?'选择剧本':'新建抽签'} <ArrowRight size={18}/></span>
        </div>
      </a>)}
    </div>
    <form className="joinBar" onSubmit={join}>
      <label htmlFor="invite"><Link2 size={22}/>加入房间</label>
      <input id="invite" name="invite" autoComplete="off" placeholder="粘贴邀请链接或房间号" onChange={()=>setError('')} required />
      <button type="submit" className="joinNow">进入 <ArrowUpRight size={17}/></button>
    </form>
    {error&&<p className="portError" role="alert">{error}</p>}
  </main>
}
function CoverArt({kind}){
  return <img className="poster" src={'./covers/'+kind+'.svg'} alt={coverLabel[kind]} width="720" height="246"/>;
}
function CoverChooser({current,choose,onClose,busy=false,error=''}){
  return <Modal title="选择封面" wide onClose={onClose}>
    <p className="coverIntro">选择一张插画，或随机换一张。</p>
    <div className="coverGallery">
      {covers.map(kind=><button key={kind} type="button" aria-pressed={kind===current} disabled={busy}
        aria-label={coverLabel[kind]} onClick={()=>kind===current?onClose():choose(kind)}>
        <CoverArt kind={kind}/><span>{coverLabel[kind]}{current===kind&&<Check size={15}/>}</span>
      </button>)}
    </div>
    {error&&<p className="portError" role="alert">{error}</p>}
    <button type="button" className="portGhost roll" disabled={busy} onClick={()=>choose('')}><Shuffle size={17}/>随机换一张</button>
  </Modal>
}
function TitleArt({title}){
  const short=[...title].length<=12&&/\p{Script=Han}/u.test(title);
  return <h2 dir="auto" className={'titleArt'+(short?' brush':'')}>{title}</h2>;
}
function Library({open,rows,setRows,loading,error,reload}){
  const recent=readRecent();
  const [dialog,setDialog]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [problem,setProblem]=useState('');
  const active=rows.filter(p=>!p.archived);
  const archived=rows.filter(p=>p.archived);
  const close=()=>{if(!busy){setDialog(null);setProblem('')}};
  useEffect(()=>{
    if(!message)return;
    const timeout=setTimeout(()=>setMessage(''),2700);
    return ()=>clearTimeout(timeout);
  },[message]);
  async function update(p,action,cover=''){
    if(busy)return;
    setBusy(true);setProblem('');setMessage('');
    try{
      const next=await shelf({action,no:p.no,cover});
      setRows(next.rows);
      setDialog(null);
      setMessage(action==='archive'?'已移至历史项目':action==='restore'?'已恢复到剧本分配':'已更换封面 · '+coverLabel[next.project.cover]);
      if(action==='restore')requestAnimationFrame(()=>document.getElementById('film-'+p.no)?.scrollIntoView({block:'center'}));
    }catch(err){setProblem(err.message)}
    finally{setBusy(false)}
  }
  return <main className="libMain">
    <a className="backLink" href="./"><ArrowLeft/>返回首页</a>
    <div className="libTitle">
      <div><h1>剧本分配</h1><p>选择一部剧本开始分组，或从「其他剧本」添加新剧。</p></div>
      <a className="portGhost" href="?script=new"><Plus size={18}/>其他剧本</a>
    </div>
    {loading&&<p className="shelfStatus" role="status">正在读取剧本…</p>}
    {error&&<p className="portError" role="alert">{error}<button onClick={reload}><RotateCcw size={16}/>重试</button></p>}
    {message&&<div className="shelfMessage" role="status"><Check size={17}/>{message}</div>}
    <div className="doorGrid filmGrid">
      {[...active,...Object.values(catalog)].map(p=>{
        const prev=relatedRooms(recent,p);
        const no=p.no||p.id;
        return <article className={'movie movie'+(p.cover||p.id)} id={'film-'+no} key={no}>
          <a className="movieLink" href={p.no?projectLink(no):'?script='+no}>
            <div className="backdrop">
              {p.no?<CoverArt kind={p.cover}/>:<Poster mountain={p.id==='52'}/>}
              <span>NO. {no}</span>
            </div>
            <div className="movieText"><TitleArt title={p.title}/>
              <div><span><Film size={17}/>全 {p.total} 集</span>
                {p.no?<><span>{p.seats} 人</span><span>{p.plan.method==='random'?'随机抽集':p.plan.method==='manual'?'手动分段':'按集均分'}</span></>:
                  <><span>{p.stats.reduce((a,r)=>a+r[0],0)} 场</span><span>欧美</span></>}
              </div>
              <strong>设置分配 <ArrowRight size={18}/></strong>
            </div>
          </a>
          {p.no&&<div className="cardTools">
            <button type="button" className="changeCover" onClick={()=>setDialog({type:'cover',p})}><Picture size={16}/>换封面</button>
            <button type="button" className="toArchive" aria-label={'归档《'+p.title+'》'} title="移至历史项目" onClick={()=>setDialog({type:'archive',p})}><Archive size={17}/></button>
          </div>}
          {prev.length>0&&<button className="continue" onClick={()=>open(p)}><History size={17}/>查看本剧房间（{prev.length}）<ChevronRight size={16}/></button>}
        </article>
      })}
    </div>
    <details className="archive"><summary><Archive size={18}/>历史项目 <ChevronDown size={18}/></summary>
      {archived.map(p=><div className="archivedItem" key={p.no}>
        <span>{p.title}<small>全 {p.total} 集</small></span>
        <button type="button" disabled={busy} onClick={()=>update(p,'restore')}><ArchiveRestore size={17}/>恢复</button>
      </div>)}
      {!dialog&&problem&&<p className="portError" role="alert">{problem}</p>}
      <a href="?legacy=1"><span>困于继兄夜诱 <small>原三人抽签室</small></span><ChevronRight size={17}/></a>
    </details>
    {dialog?.type==='cover'&&<CoverChooser current={dialog.p.cover} onClose={close} busy={busy} error={problem}
      choose={kind=>update(dialog.p,kind?'cover':'shuffle',kind)}/>}
    {dialog?.type==='archive'&&<Modal title="移至历史项目？" onClose={close}>
      <div className="pHelp"><p>《{dialog.p.title}》将从列表中收起。封面、分组设置和已有房间都会保留，可随时从「历史项目」恢复。</p></div>
      {problem&&<p className="portError" role="alert">{problem}</p>}
      <div className="archiveActions"><button className="portGhost" disabled={busy} onClick={close}>取消</button>
        <button className="gold" disabled={busy} onClick={()=>update(dialog.p,'archive')}>确认归档</button></div>
    </Modal>}
  </main>
}
const numberValue=(s:string)=>/^\d+$/.test(s)?Number(s):NaN;
function Numeric({label,value,set,min,max,stepper=false,suffix='集'}){
  return <label className="numeric"><span>{label}</span>
    <div className={'portInput '+(stepper?'stepper':'')}>
      {stepper&&<button type="button" aria-label={'减少'+label} disabled={Number(value)<=min} onClick={()=>set(String(Number(value)-1))}><Minus size={17}/></button>}
      <input value={value} aria-label={label} inputMode="numeric" type="text" autoComplete="off" maxLength={3}
        onChange={e=>{if(/^\d{0,3}$/.test(e.target.value))set(e.target.value)}}/>
      <small>{suffix}</small>
      {stepper&&<button type="button" aria-label={'增加'+label} disabled={Number(value)>=max} onClick={()=>set(String(Number(value)+1))}><Plus size={17}/></button>}
    </div></label>
}
function EpisodePool({plan,seats}){
  const {count,label}=randomQuota(plan,seats);
  return <div className="episodePool">
    <div className="planTotal" aria-live="polite"><strong>{count}</strong> 集 <ArrowRight/> <strong>{seats}</strong> 人 <span>随机抽集</span></div>
    <div className="episodeTrack" aria-hidden="true">
      {plan.first>1&&<i style={{flex:plan.first-1}}/>}
      <b style={{flex:count}}/>
      {plan.last<plan.total&&<i style={{flex:plan.total-plan.last}}/>}
    </div>
    <p className="rangeNote">{allocationSummary(plan)}</p>
    <div className="poolRule"><Shuffle size={20}/><div><strong>{label}</strong>
      <p>每人点一次，抽完自己的全部集数。所有人抽完后统一揭晓。</p>
    </div></div>
    <h3>可抽集号</h3>
    <div className="episodeNumbers" tabIndex={count>30?0:undefined}>
      {Array.from({length:count},(_,i)=><span key={i}>{plan.first+i}</span>)}
    </div>
  </div>
}
function Config({project,saved,rows}){
  const preset=catalog[project],other=!preset;
  const fresh=other&&!saved;
  const draftKey='episode-draw:plan:'+(saved?'card:'+saved.no:fresh?'simulation':project);
  const [cached]=useState(()=>{
    try{
      const data=JSON.parse(sessionStorage.getItem(draftKey)||'null');
      if(data?.plan?.id===project && validatedPlan(data.plan,data.seats))return data;
    }catch{}
    return null;
  });
  const draft=saved?{...saved,name:cached?.name}:cached;
  const [title,setTitle]=useState(preset?.title||draft?.title||'');
  const [cover,setCover]=useState(()=>saved?.cover||cached?.cover||randomCover(rows));
  const [choosing,setChoosing]=useState(false);
  const [who,setWho]=useState(draft?.name||'');
  const [hostOnly,setHostOnly]=useState(cached?.hostOnly===true);
  const [count,setCount]=useState(String(preset?.total||draft?.plan.total||40));
  const [until,setUntil]=useState(String(draft?.plan.last||count));
  const [skip,setSkip]=useState(String((draft?.plan.first||1)-1));
  const [qty,setQty]=useState(String(draft?.seats||3));
  const [method,setMethod]=useState(draft?.plan.method||'equal');
  const random=method==='random';
  const [manual,setManual]=useState<string[]>(draft?.plan.ends.map(String)||[]);
  const [groupOrder,setGroupOrder]=useState(random?'rps':draft?.order||'rps');
  const [singleOrder,setSingleOrder]=useState(random&&draft?.order?draft.order:'random');
  const order=random?singleOrder:groupOrder,setOrder=random?setSingleOrder:setGroupOrder;
  const [creating,setCreating]=useState(false);
  const [saving,setSaving]=useState(false);
  const locked=saving||creating;
  const [manualSeats,setManualSeats]=useState(!!draft);
  const [error,setError]=useState('');
  const [showNotes,setShowNotes]=useState(false);
  const [copied,setCopied]=useState(false);
  const total=numberValue(count),first=numberValue(skip)+1,last=numberValue(until),seats=numberValue(qty);
  const duplicate=fresh&&rows.find(p=>sameProject(p,title,total));
  const shownCover=duplicate?.cover||cover;
  const duel=seats===2||seats===3,ordering=duel?order:'random';
  const spec={id:project,total,first,last,method};
  let plan=null,issue='',initial:number[]=[],cuts:number[]=[];
  try{
    initial=autoEnds(project,total,first,last,seats,method==='manual'?'equal':method);
    cuts=method==='manual'?initial.map((n,i)=>i<seats-1?numberValue(manual[i]??String(n)):n):initial;
    plan=validatedPlan({...spec,ends:cuts},seats);
  }catch(err){issue=err.message}
  const groups=plan?groupsFor(plan):[];
  const groupText=groups.map(g=>g.label+'（'+g.size+' 集'+(preset?'，'+g.scenes+' 场，'+g.cues+' 段动作提示':'')+'）').join('\n');
  function update(set){
    return (v:string)=>{set(v);setManual([]);setError('')}
  }
  function changeMethod(next){
    if(next==='manual')setManual((cuts.length?cuts:initial).map(String));
    else setManual([]);
    setError('');setMethod(next);
  }
  function setTotal(v:string){
    if(until===count||+until>+v)setUntil(v);
    if(!manualSeats&&+v>=1)setQty(String(Math.min(3,+v)));
    setCount(v);
  }
  async function saveProject(){
    if(locked)return;
    setError('');
    try{
      const fields=basics(title,total);
      if(!plan)throw Error(issue);
      setSaving(true);
      await shelf({action:'save',no:saved?.no,...fields,plan,seats,order,cover:shownCover});
      try{sessionStorage.removeItem(draftKey)}catch{}
      location.replace(list);
    }catch(err){
      setError(err.message);setSaving(false);
      if(!title.trim())document.getElementById('scriptTitle')?.focus();
    }
  }
  async function start(testing=false){
    if(locked)return;
    if(!title.trim()){setError("请填写剧名。");document.getElementById('scriptTitle')?.focus();return}
    if(!plan){setError(issue);return}
    if(!who.trim()){setError('请输入你的昵称。');document.getElementById('scriptName')?.focus();return}
    setCreating(true);setError('');
    try{
      await createRoom({title,name:who,script:plan,seats,ordering,hostOnly,...(other?{cover:shownCover}:{})},testing,()=>{
        try{
          if(fresh&&!testing)sessionStorage.removeItem(draftKey);
          else sessionStorage.setItem(draftKey,JSON.stringify({title,name:who,plan,seats,order,hostOnly,cover:shownCover}));
        }catch{}
        app!.unmount();
      });
    }catch(err){setError(err.message);setCreating(false)}
  }
  async function copy(){
    const heading='《'+(title.trim()||'未命名剧本')+'》';
    const value=random?heading+'随机抽集\n'+allocationSummary(plan)+'\n'+seats+' 人参与，'+randomQuota(plan,seats).label+'。按单集随机抽取，不重复。':
      heading+'分组方案\n'+allocationSummary(plan)+'\n'+groupText;
    try{await navigator.clipboard.writeText(value);setCopied(true);setTimeout(()=>setCopied(false),1700)}
    catch{window.prompt('请复制分配方案',value)}
  }
  return <main className="builder">
    <a className="backLink" href={list}><ArrowLeft/>返回剧本分配</a>
    <div className="buildName"><span>{fresh?'新剧本':'NO. '+(saved?.no||project)}</span><h1>{saved?.title||preset?.title||'其他剧本'}</h1>{!fresh&&<b>全 {total} 集</b>}</div>
    <form className="planGrid" noValidate onSubmit={e=>{e.preventDefault();start()}} onInput={()=>setError('')}>
      <fieldset className="portBox" disabled={locked}>
        <div className="portHeading"><h2><SlidersHorizontal/>分配设置</h2>
          <button className="jumpPreview" type="button" onClick={()=>document.getElementById('review')?.scrollIntoView({block:'start'})}>{random?'查看集号':'查看分组'}<ChevronDown/></button>
        </div>
        {fresh&&<>
          <div className="fieldRow otherScript"><label>剧名<input type="text" className="portInput" id="scriptTitle" placeholder="填写剧名" maxLength={80} value={title} onChange={e=>setTitle(e.target.value)}/></label>
            <Numeric label="全剧集数" min={1} max={500} value={count} set={update(setTotal)}/></div>
          <div className={'miniPoster movie'+shownCover}>
            <CoverArt kind={shownCover}/>
            <TitleArt title={title.trim()||'剧名预览'}/>
            {!duplicate&&<button type="button" className="changeCover" onClick={()=>setChoosing(true)}><Picture size={16}/>换封面</button>}
          </div>
          <div className="saveRow">
            <p>{duplicate?'将沿用 '+duplicate.no+' 号封面，'+(duplicate.archived?'恢复卡片并':'')+'更新分配设置。':'无需昵称，建房也会自动保存。'}</p>
            <button type="button" onClick={saveProject} className="portGhost" disabled={!plan||locked}><Save/>{saving?'保存中…':'保存到剧本分配'}</button>
          </div>
          {error&&!creating&&<p className="portError saveIssue" role="alert">{error}</p>}
        </>}
        <div className="fieldRow">
          <label>你的昵称<input className="portInput" type="text" id="scriptName" value={who} onChange={e=>setWho(e.target.value)} maxLength={12} autoComplete="off" placeholder={hostOnly?'输入房主昵称':'创建后自动入座'}/></label>
          <Numeric label="分配人数" suffix="人" min={1} max={30} value={qty} set={update(v=>{setManualSeats(true);setQty(v)})} stepper/>
        </div>
        <label className="hostMode">
          <span>房主模式<small id="hostHint" aria-live="polite">{hostHint(hostOnly,seats)}</small></span>
          <input type="checkbox" role="switch" aria-label="房主模式" aria-describedby="hostHint" checked={hostOnly} onChange={e=>setHostOnly(e.target.checked)}/>
        </label>
        <div className="fieldRow">
          <Numeric label="开头预留" value={skip} set={update(setSkip)} min={0} max={total-1}/>
          <Numeric label="分配到第几集" min={1} max={total} value={until} set={update(setUntil)}/>
        </div>
        <div className="rangeChoice"><button type="button" onClick={()=>{update(setSkip)('0');setUntil(count)}}>分配全剧</button>
          {total>7&&<button type="button" onClick={()=>{update(setSkip)('7');setUntil(count)}}>预留前 7 集</button>}
        </div>
        <div className="fieldTitle">分配模式</div>
        <div className="portSwitch allocationModes" role="group" aria-label="分配模式">
          {[['equal','按集均分'],['random','随机抽集'],...(!other?[['cues','按动作量']]:[]),['manual','手动分段']].map(([key,s])=>
            <button key={key} type="button" aria-pressed={method===key} onClick={()=>changeMethod(key)}>{s}</button>)}
        </div>
        <p className="fieldHint">{random?'跳过预留集数，剩下的按单集随机抽取。集号可以不连续，每人最多相差 1 集。':method==='equal'?'连续分组，每组集数最多相差 1 集。':method==='cues'?'尽量均衡各组的动作提示段数，每组集数可能不同。':'调整各组结束集，下一组自动衔接。最后一组分到所选终点。'}</p>
        {method==='manual'&&initial.length>1&&<div className="cuts">
          {initial.slice(0,-1).map((n,i)=><Numeric key={i} label={groupName(i)+'结束集'} min={first+i} max={last} value={manual[i]??String(n)}
            set={v=>{const a=manual.slice();a[i]=v;setManual(a)}}/>)}
        </div>}
        <div className="fieldTitle">抽签顺序</div>
        <div className="portSwitch" role="group" aria-label="抽签顺序">
          <button type="button" disabled={!duel} aria-pressed={ordering==='rps'} onClick={()=>setOrder('rps')}><Hand/>猜拳定序</button>
          <button type="button" aria-pressed={ordering==='random'} onClick={()=>setOrder('random')}><Dices/>{seats===1?'单人抽取':'随机定序'}</button>
        </div>
        <p className="fieldHint">{random?(seats===1?'单人将获得全部可抽集数。':'全员入座后按顺序抽取，余数从第一位起每人多抽 1 集。'):duel?'全员入座后定序，每人抽取一组。':'2 或 3 人可选猜拳，4 至 30 人自动随机定序。'}</p>
      </fieldset>
      <div className="portBox breakdown" id="review">
        <div className="portHeading"><h2><ClipboardList/>{random?'抽集预览':'分组预览'}</h2>
          {plan&&<button type="button" className="copyPlan" onClick={copy}>{copied?<Check/>:<Copy/>}{copied?'已复制':'复制方案'}</button>}
        </div>
        {issue?<p className="portError" role="alert"><CircleAlert size={18}/>{issue}</p>:random?<EpisodePool plan={plan} seats={seats}/>:<>
          <div className="planTotal" aria-live="polite"><strong>{last-first+1}</strong> 集 <ArrowRight/> <strong>{seats}</strong> 组 <span>每人一组</span></div>
          <div className="episodeTrack" aria-hidden="true">
            {first>1&&<i style={{flex:first-1}}/>}
            {groups.map((g,i)=><b key={i} style={{flex:g.size}}/>)}
            {last<total&&<i style={{flex:total-last}}/>}
          </div>
          <p className="rangeNote">{allocationSummary(plan)}</p>
          <ol className="groupList">
            {groups.map((g,i)=><li key={i}>
              <b>{g.name.split(' ')[0]}</b>
              <div><strong>{g.range}</strong>{preset&&<span>{g.scenes} 场 · {g.cues} 段动作提示</span>}</div>
              <em>{g.size} 集</em>
            </li>)}
          </ol>
        </>}
        {plan&&preset&&<button type="button" className="explain" onClick={()=>setShowNotes(true)}><Info size={15}/>查看逐集统计与计算说明</button>}
        <div className="createActions">
          {error&&!fresh&&<p className="portError" role="alert">{error}</p>}
          <button type="submit" className="gold createScript" disabled={!plan||locked}>{creating?'正在建房…':hostOnly?'创建房间并主持':'创建分配房间'} <ArrowRight size={19}/></button>
          {saved&&<button type="button" className="portGhost" onClick={saveProject} disabled={!plan||locked}><Save/>{saving?'保存中…':random?'保存抽集设置':'保存分组设置'}</button>}
          {who==='shyhs'&&<button type="button" className="portGhost" onClick={()=>start(true)} disabled={!plan||locked}>本机测试 · 模拟成员</button>}
          <p>{onDevice?'本机预览，房间数据保存在本机。':'建房后复制邀请链接，其他人可加入或围观。'}</p>
        </div>
      </div>
    </form>
    {choosing&&<CoverChooser current={shownCover} onClose={()=>setChoosing(false)}
      choose={kind=>{setCover(kind||randomCover(rows,shownCover));setChoosing(false)}}/>}
    {showNotes&&<Modal title="逐集统计" onClose={()=>setShowNotes(false)}>
      <div className="pHelp"><p>场次按剧本中的场号统计。动作提示统计以 △ 开头的段落，剔除以「△【字幕」开头的提示。段数只反映文字标记量，不等于镜头数、制作难度或工时。</p>
        <p>{random?'随机抽集只均衡每人的集数，不按动作量分组。':'按动作量分组会在保持集数连续的前提下，使各组提示段数与平均值的平方差之和最小。'}</p></div>
      <table className="metrics"><thead><tr><th>集数</th><th>场次</th><th>动作提示</th><th>{random?'范围':'分组'}</th></tr></thead><tbody>
        {preset.stats.map(([s,c],i)=><tr key={i}><td>{i+1}</td><td>{s}</td><td>{c} 段</td><td>{random?(i+1>=first&&i+1<=last?'可抽':'预留'):groups.find(g=>g.end>=i+1&&g.start<=i+1)?.name||'预留'}</td></tr>)}
      </tbody></table>
    </Modal>}
  </main>
}

function Books({open}){
  const [rows,setRows]=useState([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [revision,setRevision]=useState(0);
  const reload=()=>setRevision(r=>r+1);
  useEffect(()=>{
    let active=true;
    setLoading(true);setError('');
    loadProjects().then(value=>{
      if(active)setRows(value);
    }).catch(err=>{if(active)setError(err.message)}).finally(()=>{if(active)setLoading(false)});
    return ()=>{active=false};
  },[revision]);
  useEffect(()=>{
    if(panelId)return;
    const refresh=()=>{if(!document.hidden)reload()};
    const back=e=>{if(e.persisted)reload()};
    window.addEventListener('pageshow',back);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{window.removeEventListener('pageshow',back);document.removeEventListener('visibilitychange',refresh)};
  },[]);
  if(panelId!=='new')return <Library {...{open,rows,setRows,loading,error,reload}}/>;
  const ref=query.get('project');
  const saved=rows.find(p=>String(p.no)===ref);
  if(loading||error||ref!==null&&(!saved||saved.archived)){
    return <main className="builder">
      <a className="backLink" href={list}><ArrowLeft/>返回剧本分配</a>
      {loading?<p className="shelfStatus" role="status">正在读取剧本…</p>:
        <p className="portError" role="alert">{error||(saved?.archived?'这部剧已归档，请先在历史项目中恢复。':'未找到这部剧本，请返回列表重新选择。')}
          {error&&<button onClick={reload}><RotateCcw size={16}/>重试</button>}</p>}
    </main>
  }
  return <Config project="new" saved={saved} rows={rows}/>;
}
function Portal(){
  const [modal,setModal]=useState<any>('');
  useEffect(()=>{document.title=(panelId?'设置分配':library?'剧本分配':'抽签大厅')+' · Episode Draw'},[]);
  return <div className="portal">
    <header><div className="portNav">
      <a href="./" className="portLogo"><Clapperboard size={27} strokeWidth={2.1}/><b>抽签室</b><small>EPISODE DRAW</small></a>
      <nav>
        <button onClick={()=>setModal('recent')}><History/>最近房间</button>
        <button onClick={()=>setModal('help')} aria-label="使用说明"><CircleHelp/><span>使用说明</span></button>
      </nav>
    </div></header>
    {panelId&&panelId!=='new'?<Config project={panelId} saved={null} rows={[]}/>:library?<Books open={setModal}/>:<Home/>}
    {onDevice&&<footer><Monitor size={15}/>本机预览<span/>与线上房间隔离</footer>}
    {modal&&<Modal title={modal==='help'?'使用说明':modal==='recent'?'最近房间':'本剧房间'} onClose={()=>setModal('')}>
      {modal==='help'?<Help/>:<HistoryList only={modal==='recent'?null:modal}/>}
    </Modal>}
  </div>
}

if(app)app.render(<Portal/>);
else openDesk();
