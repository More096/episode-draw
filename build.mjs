import {rolldown} from 'rolldown';
const bundler=await rolldown({input:"./client/main.tsx",transform:{jsx:{runtime:"automatic"},define:{"process.env.NODE_ENV":'"production"'}}});
await bundler.write({file:"docs/app.js",format:"iife",minify:true});
await bundler.close();

const server=await rolldown({input:"./worker.mjs",external:["cloudflare:workers"]});
await server.write({file:"dist/worker.mjs",format:"es"});
await server.close();
