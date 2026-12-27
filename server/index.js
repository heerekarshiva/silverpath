import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,join,normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import {WebSocketServer} from 'ws';
import {attach} from './hub.js';
import '../build.mjs';
const root=fileURLToPath(new URL('../dist',import.meta.url));
const server=http.createServer(async(q,r)=>{let u=q.url.split('?')[0];if(u==='/')u='/index.html';
  const f=join(root,normalize(u));
  try{if(!f.startsWith(root))throw 0;const body=await readFile(f);
    r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html; charset=utf-8'}[extname(f)]??'application/octet-stream'});r.end(body)}
  catch{r.writeHead(404);r.end('Not found')}});
await attach(new WebSocketServer({server,maxPayload:2048}),process.env.REDIS_URL);
server.listen(process.env.PORT||3000,()=>console.log('Silverpath on port '+server.address().port));
