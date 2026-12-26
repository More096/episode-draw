import {catalog} from './catalog.js';

const valid=(n,low,high)=>Number.isInteger(n)&&n>=low&&n<=high;
const ensure=(condition,reason)=>{if(!condition)throw new Error(reason)};

export function checkRange(total,first,last,seats){
  ensure(valid(total,1,500),'全剧集数应为 1 至 500 的整数。');
  ensure(valid(first,1,total),'请检查预留集数，至少留出 1 集参与分配。');
  ensure(valid(last,first,total),'结束集应在第 '+first+' 至 '+total+' 集之间。');
  ensure(valid(seats,1,30),'分配人数应为 1 至 30 的整数。');
  ensure(seats<=last-first+1,'参与分配的集数少于人数，请减少人数或扩大范围。');
}

export function autoEnds(id,total,first,last,seats,method){
  checkRange(total,first,last,seats);
  // Individual episodes have no group boundaries before people draw.
  if(method==='random')return [];
  const count=last-first+1;
  if(method==='equal'){
    const size=Math.floor(count/seats);
    return Array.from({length:seats},(_,i)=>first-1+(i+1)*size+Math.min(i+1,count%seats));
  }
  const info=catalog[id];
  ensure(method==='cues'&&info?.stats&&info.total===total,'该剧本没有可用的分集统计。');
  // Minimize squared deviations in cue counts among contiguous, nonempty groups.
  const sum=[0];
  for(const [,n] of info.stats.slice(first-1,last))sum.push(sum.at(-1)+n);
  const mean=sum[count]/seats;
  let costs=Array(count+1).fill(Infinity);
  costs[0]=0;
  const previous=[[]];
  for(let k=1;k<=seats;k++){
    const next=Array(count+1).fill(Infinity);
    previous[k]=[];
    for(let stop=k;stop<=count-(seats-k);stop++){
      for(let j=k-1;j<stop;j++){
        const score=costs[j]+(sum[stop]-sum[j]-mean)**2;
        if(score<next[stop]){
          next[stop]=score;
          previous[k][stop]=j;
        }
      }
    }
    costs=next;
  }
  const ends=[];
  for(let k=seats,stop=count;k>0;k--){
    ends.unshift(first-1+stop);
    stop=previous[k][stop];
  }
  return ends;
}
export const groupName=i=>(i<26?'': 'A')+String.fromCharCode(65+i%26)+' 组';
export const episodeRange=(a,b)=>'第 '+a+(a===b?'':'–'+b)+' 集';
export function groupsFor({id,first,ends}){
  const stats=catalog[id]?.stats;
  return ends.map((end,i)=>{
    const start=i===0?first:ends[i-1]+1;
    const rows=stats?.slice(start-1,end);
    const name=groupName(i);
    const range=episodeRange(start,end);
    return {start,end,name,range,label:name+' · '+range,size:end-start+1,
      scenes:rows?.reduce((s,row)=>s+row[0],0),cues:rows?.reduce((s,row)=>s+row[1],0)};
  });
}

export function validatedPlan(raw,seats){
  ensure(raw&&typeof raw==='object'&&!Array.isArray(raw),'请重新选择剧本。');
  const {id,total,first,last,ends,method}=raw;
  checkRange(total,first,last,seats);
  ensure(typeof id==='string'&&(id==='new'||Object.hasOwn(catalog,id)&&catalog[id].total===total),'剧本与集数不匹配。');
  if(method==='random'){
    ensure(ends===undefined||Array.isArray(ends)&&!ends.length,'随机抽集无需预先分段。');
    return {id,total,first,last,method,ends:[]};
  }
  ensure(['manual','equal','cues'].includes(method),'请选择分组方式。');
  ensure(Array.isArray(ends)&&ends.length===seats&&ends.at(-1)===last,'每人一组，最后一组需分到第 '+last+' 集。');
  const expected=method==='manual'?null:autoEnds(id,total,first,last,seats,method);
  for(let i=0;i<seats;i++){
    const min=i?ends[i-1]+1:first;
    const max=last-seats+i+1;
    ensure(valid(ends[i],min,max),groupName(i)+'的结束集应在第 '+min+' 至 '+max+' 集之间。');
    ensure(!expected||ends[i]===expected[i],'自动分组有变化，请重新核对。');
  }
  return {id,total,first,last,method,ends:[...ends]};
}
export function materialize(config){
  const script=validatedPlan(config.script,config.seats);
  const title=catalog[script.id]?.title??config.title;
  ensure(typeof title==='string'&&title.trim(),'请填写剧名。');
  if(script.method==='random'){
    const items=Array.from({length:script.last-script.first+1},(_,i)=>episodeRange(script.first+i,script.first+i));
    return {...config,script,title,mode:'split',items};
  }
  return {...config,script,title,mode:'single',items:groupsFor(script).map(g=>g.label)};
}
export function randomQuota({first,last},seats){
  const count=last-first+1,base=Math.floor(count/seats),extra=count%seats;
  const label=extra?(extra===1?'第一位抽 ':'前 '+extra+' 人各抽 ')+(base+1)+' 集，'+
    (seats-extra===1?'最后一位抽 ':'其余每人抽 ')+base+' 集':'每人抽 '+base+' 集';
  return {count,base,extra,label};
}
export function randomGroup(plan,numbers){
  const stats=catalog[plan.id]?.stats;
  const label='第 '+numbers.join('、')+' 集';
  return {numbers,label,size:numbers.length,
    scenes:stats&&numbers.reduce((sum,n)=>sum+stats[n-1][0],0),
    cues:stats&&numbers.reduce((sum,n)=>sum+stats[n-1][1],0)};
}
export function allocationSummary(plan){
  const {first,last,total}=plan;
  const skip=[];
  if(first>1)skip.push(episodeRange(1,first-1));
  if(last<total)skip.push(episodeRange(last+1,total));
  return '分配 '+episodeRange(first,last)+(skip.length?' · 预留 '+skip.join('、'):' · 全剧参与');
}
