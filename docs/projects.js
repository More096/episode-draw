import {validatedPlan,autoEnds} from './plan.js';

export const covers=['beacon','dunes','aurora','sakura','orbit','vineyard','palace','rails','lagoon','rain'];
export const titleKey=t=>t.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
export const sameProject=(p,title,total)=>p.total===total&&titleKey(p.title)===titleKey(title);
export const projectLink=no=>'?script=new&project='+no;
export const coverLabel={
  beacon:'海角灯塔',dunes:'沙海落日',aurora:'极光雪屋',sakura:'樱雨春山',orbit:'星环远航',
  vineyard:'暮色庄园',palace:'月下古堡',rails:'山谷列车',lagoon:'南岛风帆',rain:'霓虹雨巷'
};

// Pick from the least-used illustrations. Every scene appears before a repeat.
export function randomCover(rows,except=''){
  const count=new Map(covers.filter(id=>id!==except).map(id=>[id,0]));
  for(const p of rows)if(!p.archived&&count.has(p.cover))count.set(p.cover,count.get(p.cover)+1);
  const min=Math.min(...count.values());
  const available=[...count.keys()].filter(id=>count.get(id)===min);
  return available[Math.floor(Math.random()*available.length)];
}
export function basics(title,total){
  if(typeof title!=='string'||!title.replace(/[\p{Cf}\s]/gu,'')||/[\p{Cc}\u2028\u2029]/u.test(title)||[...title.trim()].length>80)
    throw Error('请输入 1 至 80 字的单行剧名。');
  if(!Number.isInteger(total)||total<1||total>500)throw Error('全剧集数应为 1 至 500 的整数。');
  return {title:title.normalize('NFC').trim(),total};
}
export function settingsOf({total,plan,seats,order}){
  if(!plan){
    seats=Math.min(total,3);
    plan={id:'new',total,method:'equal',first:1,last:total,ends:autoEnds('new',total,1,total,seats,'equal')};
    order='rps';
  }
  if(plan.id!=='new'||plan.total!==total)throw Error('请核对剧本和分组的总集数。');
  return {seats,order:order==='rps'?'rps':'random',plan:validatedPlan(plan,seats)};
}
export function changeProjects(rows,body){
  if(body?.action==='list')return {rows};
  if(body?.action==='save'||body?.action==='import'){
    const fields=basics(body.title,body.total);
    const current=rows.find(p=>sameProject(p,fields.title,fields.total));
    if(current&&body.action==='import')return {rows,project:current};
    if(body.no!=null&&current?.no!==body.no)throw Error('找不到对应的剧本，请返回剧本分配重试。');
    const no=current?.no??(rows.reduce((n,p)=>Math.max(n,p.no),56)+1);
    // Reopening or creating another room never replaces an existing cover.
    const requested=covers.includes(body.cover)?body.cover:null;
    const cover=current?.cover??requested??randomCover(rows);
    const project={...fields,no,cover,archived:false,...settingsOf(body)};
    return {rows:[project,...rows.filter(p=>p.no!==no)],project};
  }
  const current=rows.find(p=>p.no===body?.no);
  if(!current)throw Error('该剧本不存在，请刷新后重试。');
  let next={...current};
  if(body.action==='shuffle')next.cover=randomCover(rows,current.cover);
  else if(body.action==='cover'&&covers.includes(body.cover))next.cover=body.cover;
  else if(body.action==='archive'||body.action==='restore')next.archived=body.action==='archive';
  else throw Error('不支持的操作。');
  return {rows:rows.map(r=>r.no===next.no?next:r),project:next};
}
