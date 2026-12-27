import {chromium} from 'playwright';import WebSocket from 'ws';import {spawn} from 'node:child_process';
const srv=spawn('node',['server/index.js'],{env:{...process.env,PORT:'3111'}});await new Promise(r=>srv.stdout.once('data',r));
const url='http://localhost:3111/',b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}),errors=[];
const open=async(o={})=>{const c=await b.newContext({viewport:{width:640,height:400},...o}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>m.text().startsWith('dbg')&&console.log(m.text()));p.on('console',m=>m.type()==='error'&&!m.location().url.includes('fonts.g')&&errors.push(m.text()+' '+m.location().url));await p.goto(url);await p.waitForFunction('window.game');return p};
const check=(n,v)=>console.log(v?'PASS':'FAIL',n),wait=ms=>new Promise(r=>setTimeout(r,ms)),ev=(p,s)=>p.evaluate(s);
const until=(p,s)=>p.waitForFunction(s,null,{timeout:15000}).then(()=>true,()=>false);
try{
const a=await open(),c=await open({hasTouch:true,isMobile:true,viewport:{width:390,height:720}});
await a.click('#public');await c.tap('#public');await until(a,'game.joined()');await until(c,'game.joined()');
check('public matchmaking pairs players',await until(a,'game.others.size===1'));
await c.tap('#wave');check('emote reaches other player',await until(a,'document.querySelector("#feed").textContent.includes("Hello")'));
await a.keyboard.press('Escape');check('pause',await a.isVisible('#pause'));await a.click('#snd2');check('sound toggle saved',await ev(a,'game.save.sound===false'));
await a.click('#copy');check('invite link feedback',await until(a,'/Invite link|room=/.test(document.querySelector("#feed").textContent)'));
await a.click('#resume');check('resume',await a.isHidden('#pause'));
await wait(1500);const y=await ev(c,'game.me.p.y');await c.locator('[data-key=Space]').hover();await c.mouse.down();check('mobile jump button',await until(c,`game.me.p.y>${y}+.3`));await c.mouse.up();
await wait(2500);await c.locator('[data-key=KeyE]').hover();await c.mouse.down();await wait(1200);await c.mouse.up();check('mobile slime button',await until(a,'game.tiles().length>0'));
const w=await ev(c,'game.yaw()');await c.mouse.move(200,300);await c.mouse.down();await c.mouse.move(260,300,{steps:4});await c.mouse.up();check('drag turns camera',Math.abs(await ev(c,'game.yaw()')-w)>.1);
await c.screenshot({path:'phone.png'});await c.tap('#menuBtn');await c.tap('#leave');check('leave room',await c.isVisible('#menu')&&await until(a,'game.others.size===0'));
check('no page errors',!errors.length);
}finally{await b.close();srv.kill()}
