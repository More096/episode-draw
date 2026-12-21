import {POST} from './room.mjs';

export async function route(request,db,publicOrigin,pagesOrigin=""){
  const origin=request.headers.get('Origin');
  const headers=new Headers({
    'Vary':'Origin',
    'Cache-Control':'private, no-store',
    'Referrer-Policy':'no-referrer',
    'X-Content-Type-Options':'nosniff'
  });
  const url=new URL(request.url);
  if(url.pathname!=='/api/room')return new Response('Not Found',{status:404,headers});
  if(origin){
    if(origin==='null'||(origin!==publicOrigin&&origin!==pagesOrigin)){
      return new Response('Origin denied',{status:403,headers});
    }
    headers.set('Access-Control-Allow-Origin',origin);
  }else if(request.headers.get('sec-fetch-site')==='cross-site'){
    return new Response('Origin required',{status:403,headers});
  }
  if(request.method==='OPTIONS'){
    headers.set('Access-Control-Allow-Methods','POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers','Content-Type, X-Seat');
    headers.set('Access-Control-Max-Age','600');
    return new Response(null,{status:204,headers});
  }
  if(request.method!=='POST')return new Response('Method not allowed',{status:405,headers});
  try{
    const result=await POST(request,db);
    result.headers.forEach((value,key)=>headers.set(key,value));
    return new Response(result.body,{status:result.status,headers});
  }catch{
    return Response.json({error:'房间暂时无法同步，请稍后重试。'},{status:503,headers});
  }
}