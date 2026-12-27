import {chromium} from 'playwright';import WebSocket from 'ws';import {spawn} from 'node:child_process';
const srv=spawn('node',['server/index.js'],{env:{...process.env,PORT:'3111'}});await new Promise(r=>srv.stdout.once('data',r));
const url='http://localhost:3111/',b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}),errors=[];
const open=async(o={})=>{const c=await b.newContext({viewport:{width:640,height:400},...o}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>m.text().startsWith('dbg')&&console.log(m.text()));p.on('console',m=>m.type()==='error'&&!m.location().url.includes('fonts.g')&&errors.push(m.text()+' '+m.location().url));await p.goto(url);await p.waitForFunction('window.game');return p};
const check=(n,v)=>console.log(v?'PASS':'FAIL',n),wait=ms=>new Promise(r=>setTimeout(r,ms)),ev=(p,s)=>p.evaluate(s);
const until=(p,s)=>p.waitForFunction(s,null,{timeout:15000}).then(()=>true,()=>false);
try{
const a=await open(),id=await ev(a,'game.save.id');await a.fill('#nick','Alice');await a.locator('#nick').blur();await a.reload();await a.waitForFunction('window.game');
check('id persists',id===await ev(a,'game.save.id'));check('nickname persists',await a.inputValue('#nick')==='Alice');
await a.click('#create');check('private room, solo play',await until(a,'game.joined()'));const code=await a.textContent('#code');
const x=await ev(a,'game.me.p.z');await a.keyboard.down('KeyW');await wait(600);await a.keyboard.up('KeyW');check('moves',Math.abs(await ev(a,'game.me.p.z')-x)>.5);
const c=await open({hasTouch:true,isMobile:true,viewport:{width:390,height:720}});await c.fill('#roomCode',code);await c.tap('#join');
check('join by code',await until(c,'game.joined()'));check('see each other',await until(a,'game.others.size===1')&&await until(c,'game.others.size===1'));
console.log('fps',await ev(c,'new Promise(r=>{let n=0;const f=()=>{n++;n<10?requestAnimationFrame(f):r(10000/(performance.now()-t))},t=performance.now();requestAnimationFrame(f)})'));const pos=()=>ev(a,'[...game.others.values()][0].mesh.position.toArray()');const p0=await pos();
const box=await c.locator('#pad').boundingBox();await c.mouse.move(box.x+60,box.y+10);await c.mouse.down();await wait(3000);await c.mouse.up();await wait(300);const p1=await pos();
check('mobile joystick moves, other client sees it',Math.hypot(p1[0]-p0[0],p1[2]-p0[2])>.5);
await ev(a,'game.keys.KeyE=true');await wait(500);await ev(a,'game.keys.KeyE=false');check('slime bridge shared',await until(c,'game.tiles().length>0'));
const bots=[];const bot=()=>new Promise(res=>{const w=new WebSocket(url.replace('http','ws'));bots.push(w);w.on('open',()=>w.send(JSON.stringify({t:'join',mode:'join',code,nick:'bot'})));w.on('message',d=>{const m=JSON.parse(d);if(m.t==='joined'||m.t==='err')res(m.t)})});
const r=[];for(let i=0;i<8;i++)r.push(await bot());check('10 players in room',r.every(t=>t==='joined')&&await until(a,'document.querySelector("#count").textContent==="10/10"'));
check('11th rejected',await bot()==='err');bots.forEach(w=>w.close());check('disconnect cleanup',await until(a,'game.others.size===1'));
await ev(c,'game.socket().close()');await wait(2500);check('reconnect to same room',await until(c,'game.joined()')&&await c.textContent('#code')===code&&await until(a,'game.others.size===1'));
// autopilot: walk island to island holding slime, to prove the climb is possible
await a.bringToFront();await a.setViewportSize({width:240,height:160});await ev(a,'window.lite=true');const top=await ev(a,`new Promise(res=>{const g=game,r=g.world().route;g.me.p.set(0,.01,0);let i=1,n=0;
let k=0;const t=setInterval(()=>{g.step(1/60);if(++k%100===0)console.log("dbg",i,g.me.p.toArray().map(v=>v.toFixed(1)).join(),g.tiles().length,g.me.ground);i=g.me.idx+1;const s=r[i],m=g.me,dx=s.x-m.p.x,dz=s.z-m.p.z,d=Math.hypot(dx,dz);g.setYaw(Math.atan2(dx,dz));i=Math.min(i,g.me.idx+1);const q=r[i-1];g.keys.KeyW=!(g.me.ground&&g.me.slime<70&&Math.hypot(q.x-m.p.x,q.z-m.p.z)<q.r-.5);g.keys.KeyE=Math.hypot(q.x-m.p.x,q.z-m.p.z)>q.r-1.5&&d>s.r-.6;
if(i>14||++n>7000){clearInterval(t);g.keys.KeyW=g.keys.KeyE=false;res({reached:i-1,y:m.p.y})}},20)})`);
console.log('autopilot',top);check('summit reachable',top.reached>=14);
await ev(a,'window.lite=false');await a.setViewportSize({width:960,height:600});await wait(800);await a.screenshot({path:'desk.png'});await c.screenshot({path:'phone.png'});
check('no page errors',!errors.length);if(errors.length)console.log(errors);
}finally{await b.close();srv.kill()}
