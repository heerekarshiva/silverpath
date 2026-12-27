import http from 'node:http';
import {WebSocketServer} from 'ws';
import {attach} from '../server/hub.js';
const server=http.createServer(),wss=new WebSocketServer({server,maxPayload:2048});
if(process.env.REDIS_URL)await attach(wss,process.env.REDIS_URL);
else wss.on('connection',ws=>ws.send(JSON.stringify({t:'err',m:'Server setup is incomplete: add REDIS_URL in Vercel and redeploy.'})));
export default server;
