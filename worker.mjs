import {DurableObject} from 'cloudflare:workers';
import {storage} from './backend/adapter.mjs';
import {route} from './backend/http.mjs';

import {createLotteryEngine} from './docs/engine.js';
import {handleLottery} from './custom-api.mjs';
const lotteryEngine=createLotteryEngine();

export class DrawRoom extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    this.pagesOrigin=(env.PAGES_ORIGIN||'').trim().replace(/\/+$/,'');
    this.db=storage((sql,values)=>{
      const cursor=ctx.storage.sql.exec(sql,...values);
      const rows=cursor.toArray();
      return {rows,changes:cursor.rowsWritten};
    },fn=>ctx.storage.transactionSync(fn));
  }
  async fetch(request){
    const url=new URL(request.url);
    if(url.searchParams.has("room")) return handleLottery(request,this.db,url.origin,this.pagesOrigin,lotteryEngine);
    return route(request,this.db,new URL(request.url).origin,this.pagesOrigin);
  }
}
export default {
  fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname!=='/api/room')return env.ASSETS.fetch(request);
    const code=url.searchParams.get('room');
    if(code!==null && !/^[a-f0-9]{32}$/.test(code)) return new Response('Invalid room',{status:400});
    const object=env.DRAW_ROOM.get(env.DRAW_ROOM.idFromName(code?'lottery:'+code:'episode-draw-v1'));
    return object.fetch(request);
  }
};