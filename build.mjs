import {rolldown} from 'rolldown';
import {mkdirSync,writeFileSync,unlinkSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {covers,coverLabel} from './docs/projects.js';

// Keep each illustration in its own cached SVG, including in large libraries.
const pictures=await rolldown({input:'./client/scenes.tsx',external:['react','react/jsx-runtime'],
  transform:{jsx:{runtime:'automatic'}}});
const generated='./dist/posters-'+process.pid+'.mjs';
await pictures.write({file:generated,format:'es'});
await pictures.close();
try{
  const {Scene,scenes}=await import(generated);
  mkdirSync('./docs/covers',{recursive:true});
  for(const kind of covers){
    if(scenes[kind]?.[0]!==coverLabel[kind])throw Error('Missing scene '+kind);
    const svg=renderToStaticMarkup(createElement(Scene,{kind}));
    writeFileSync('./docs/covers/'+kind+'.svg',svg);
  }
}finally{
  unlinkSync(generated);
}
const bundler=await rolldown({input:"./client/main.tsx",transform:{jsx:{runtime:"automatic"},define:{"process.env.NODE_ENV":'"production"'}}});
await bundler.write({file:"docs/app.js",format:"iife",minify:true});
await bundler.close();

const portal=await rolldown({input:"./client/portal.tsx",transform:{jsx:{runtime:"automatic"},define:{"process.env.NODE_ENV":'"production"'}}});
await portal.write({file:"docs/portal.js",format:"iife",minify:true});
await portal.close();

const server=await rolldown({input:"./worker.mjs",external:["cloudflare:workers"]});
await server.write({file:"dist/worker.mjs",format:"es"});
await server.close();
