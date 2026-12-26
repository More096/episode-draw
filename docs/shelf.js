import {changeProjects,sameProject,projectLink} from './projects.js';

const key='episode-draw:library:v1';
export const local=location.hostname==='127.0.0.1';
const links='episode-draw:project-index';
export function scriptPath(room){
  if(room.script.id!=='new')return '?script='+room.script.id;
  if(Number.isSafeInteger(room.projectNo))return projectLink(room.projectNo);
  try{
    const p=JSON.parse(sessionStorage.getItem(links)||'[]').find(p=>sameProject(p,room.title,room.script.total));
    if(p)return projectLink(p.no);
  }catch{}
  return '?scripts=1';
}
export function cacheRoomProject(room){
  if(!Number.isSafeInteger(room.projectNo)||room.script?.id!=='new')return;
  try{
    const stored=JSON.parse(sessionStorage.getItem(links)||'[]');
    const p={title:room.title,total:room.script.total,no:room.projectNo};
    sessionStorage.setItem(links,JSON.stringify([p,...stored.filter(row=>row.no!==p.no)]));
  }catch{}
}
export async function shelf(body){
  let value;
  if(local){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),5500);
    try{
      const res=await fetch('/api/projects',{method:'POST',cache:'no-store',redirect:'error',
        headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal});
      value=await res.json();
    }catch{throw Error('暂时无法读取剧本库，请检查本机预览服务后重试。')}
    finally{clearTimeout(timer)}
    if(value.error)throw Error(value.error);
  }else{
    let rows;
    try{rows=JSON.parse(localStorage.getItem(key)||'[]')}
    catch{throw Error('请允许浏览器保存剧本。')}
    value=changeProjects(rows,body);
    if(rows!==value.rows){
      try{localStorage.setItem(key,JSON.stringify(value.rows))}
      catch{throw Error('浏览器未能保存剧本，请检查存储空间。')}
    }
  }
  try{sessionStorage.setItem(links,JSON.stringify(value.rows.map(({title,total,no})=>({title,total,no}))))}catch{}
  return value;
}
export async function loadProjects(){
  // A previous build kept the last custom distribution in the current tab only.
  const oldKey='episode-draw:plan:new';
  let old;
  try{old=JSON.parse(sessionStorage.getItem(oldKey)||'null')}catch{}
  if(old?.plan?.id==='new'&&old.title){
    try{
      const {title,plan,seats,order}=old;
      const result=await shelf({action:'import',title,total:plan.total,plan,seats,order});
      sessionStorage.removeItem(oldKey);
      return result.rows;
    }catch{}
  }
  return (await shelf({action:'list'})).rows;
}
export function relatedRooms(recent,p){
  if(!p.no)return recent.filter(r=>r.script===p.id);
  return recent.filter(r=>r.script==='new'&&sameProject(p,r.title,r.total??p.total));
}
