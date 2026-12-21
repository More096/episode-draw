import {DurableObject} from 'cloudflare:workers';
import {storage} from './backend/adapter.mjs';
import {route} from './backend/http.mjs';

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
    return route(request,this.db,new URL(request.url).origin,this.pagesOrigin);
  }
}
export default {
  fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname!=='/api/room')return env.ASSETS.fetch(request);
    const object=env.DRAW_ROOM.get(env.DRAW_ROOM.idFromName('episode-draw-v1'));
    return object.fetch(request);
  }
};