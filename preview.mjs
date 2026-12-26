// Local-only launcher for the bundled site. No dependency installation or deployment.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
const host='127.0.0.1',port=4197;
const url='http://'+host+':'+port+'/';
const autoOpen=process.platform==='win32' && !process.argv.includes('--no-open');
const open=()=>{
  console.log('Episode Draw   '+url);
  if(autoOpen)spawn('explorer.exe',[url],{windowsHide:true,detached:true,stdio:'ignore'}).unref();
};
async function live(){
  try{
    const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(1400)});
    if(res.ok&&(await res.text()).includes('name="episode-draw-library"'))return true;
    throw new Error('Another application is using port '+port+'.');
  }catch(e){
    if(e.cause?.code==='ECONNREFUSED')return false;
    throw e;
  }
}
if(await live()){
  open();
}else{
  Object.assign(process.env,{HOST:host,PORT:String(port),PUBLIC_ORIGIN:new URL(url).origin,
    PAGES_ORIGIN:'',DATA_DIR:fileURLToPath(new URL('./.data/',import.meta.url))});
  const {server}=await import('./server.mjs');
  if(!server.listening)await once(server,'listening');
  if(!(await live()))throw new Error('Preview did not start.');
  console.log('Keep this window open while using the local preview. Press Ctrl+C to stop.');
  open();
}
