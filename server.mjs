import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {openDatabase} from './backend/sqlite.mjs';
import {route} from './backend/http.mjs';

import {createLotteryEngine} from './docs/engine.js';
import {handleLottery} from './custom-api.mjs';
const lotteryEngine=createLotteryEngine();
const base=path.dirname(fileURLToPath(import.meta.url));
const data=process.env.DATA_DIR||path.join(base,'.data');
fs.mkdirSync(data,{recursive:true});
const db=openDatabase(path.join(data,'room.sqlite'));
const types=new Map([['index.html','text/html; charset=utf-8'],['config.js','text/javascript; charset=utf-8'],['app.js','text/javascript; charset=utf-8'],['site.css','text/css; charset=utf-8'],['favicon.svg','image/svg+xml'],['hands.webp','image/webp'],['stage.webp','image/webp'],['third-party-notices.txt','text/plain; charset=utf-8']]);
for(const filename of ['engine.js','desk.js','start.js','rehearsal.js'])types.set(filename,'text/javascript; charset=utf-8');
types.set('desk.css','text/css; charset=utf-8');
const host=process.env.HOST||'127.0.0.1';
const port=Number(process.env.PORT||8080);
const pages=(process.env.PAGES_ORIGIN||'').replace(/\/+$/,'');
const app=http.createServer(async(req,res)=>{
  try{
    const origin=process.env.PUBLIC_ORIGIN||'http://'+(req.headers.host||'localhost');
    const u=new URL(req.url,origin);
    if(u.pathname==='/api/room'){
      let size=0,parts=[];
      for await(const chunk of req){
        size+=chunk.length;
        if(size>(u.searchParams.has("room")?204800:2048)){res.writeHead(413);res.end();return}
        parts.push(chunk);
      }
      const request=new Request(new URL('/api/room'+u.search,origin),{method:req.method,headers:req.headers,body:parts.length?Buffer.concat(parts):undefined});
      const response=u.searchParams.has("room")?await handleLottery(request,db,new URL(origin).origin,pages,lotteryEngine):await route(request,db,new URL(origin).origin,pages);
      res.writeHead(response.status,Object.fromEntries(response.headers.entries()));
      res.end(Buffer.from(await response.arrayBuffer()));return;
    }
    const name=u.pathname==='/'?'index.html':u.pathname.slice(1);
    if(!types.has(name)||!['GET','HEAD'].includes(req.method)){
      res.writeHead(404);res.end('Not Found');return;
    }
    const file=fs.readFileSync(path.join(base,'docs',name));
    res.writeHead(200,{'Content-Type':types.get(name),'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Length':file.length});
    res.end(req.method==='HEAD'?undefined:file);
  }catch{res.writeHead(400);res.end('Invalid request')}
});
app.listen(port,host,()=>console.log('Listening on '+host+':'+port));
process.on('SIGTERM',()=>app.close(()=>{db.close();process.exit(0)}));