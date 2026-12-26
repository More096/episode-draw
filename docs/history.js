const key='episode-draw:recent:v1';
const codePattern=/^[0-9a-f]{32}$/;
export function readRecent(){
  try{
    const list=JSON.parse(localStorage.getItem(key)||'[]');
    return list.filter(r=>r&&codePattern.test(r.code)&&typeof r.title==='string'&&Number.isFinite(r.time)).slice(0,12);
  }catch{return []}
}
export function remember(code,room){
  if(!codePattern.test(code)||!room||!(room.mine>=0||room.host))return;
  try{
    const row={code,title:room.title,script:room.script?.id||null,total:room.script?.total,time:Date.now()};
    if(room.hostOnly&&room.host)row.hostOnly=true;
    const list=[row,...readRecent().filter(r=>r.code!==code)].slice(0,12);
    localStorage.setItem(key,JSON.stringify(list));
  }catch{}
}
export function roomDestination(raw,base){
  const text=raw.trim();
  if(codePattern.test(text))return '?room='+text;
  let url;
  try{url=new URL(text)}catch{throw Error('请粘贴完整的房间链接或 32 位房间号。')}
  const current=new URL(base);
  if(url.origin!==current.origin||url.username||url.password||
      new URL('./',url).pathname!==new URL('./',current).pathname)
    throw Error('请使用当前站点的邀请链接。本机预览与线上房间相互独立。');
  const codes=url.searchParams.getAll('room');
  if(codes.length===1&&codePattern.test(codes[0]))return '?room='+codes[0];
  if(!codes.length&&url.searchParams.get('legacy')==='1')return '?legacy=1';
  throw Error('链接中没有有效的房间号，请从房间内重新复制。');
}
