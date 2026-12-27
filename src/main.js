import * as T from 'three';
import {build} from './world.js';
import {snail,animate} from './snail.js';
import {setup} from './fx.js';
const $=s=>document.querySelector(s),C=[0xff7a6b,0x8b7cf6,0x3fb8c9,0xffb347,0xe86ab5,0xf4f4f0];
let save={};try{save=JSON.parse(localStorage.silverpath)}catch{}
save={id:crypto.randomUUID?.()||String(Math.random()).slice(2),nick:'Snail-'+(Math.random()*900+100|0),color:0,sound:true,shells:[],blooms:0,crown:false,best:0,...save};
const store=()=>{try{localStorage.silverpath=JSON.stringify(save)}catch{}};store();
const R=new T.WebGLRenderer({canvas:$('canvas'),antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,1.5));R.shadowMap.enabled=true;
const scene=new T.Scene();scene.background=new T.Color(0x9fd3d6);scene.fog=new T.Fog(0x9fd3d6,35,90);
const cam=new T.PerspectiveCamera(60,1,.1,200);
const sun=new T.DirectionalLight(0xfff0d0,2.4);sun.position.set(15,40,10);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-25,right:25,top:25,bottom:-25,far:90});
scene.add(sun,new T.HemisphereLight(0xcdefff,0x5b4a66,1.4));
const fx=setup(R,scene,cam,sun,m=>toast(m));
const resize=()=>{R.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};addEventListener('resize',resize);resize();
const tileMesh=new T.InstancedMesh(new T.CylinderGeometry(.8,.8,.12,10),new T.MeshStandardMaterial({roughness:.1,metalness:.7,transparent:true,opacity:.88}),600);
tileMesh.frustumCulled=false;tileMesh.receiveShadow=true;scene.add(tileMesh);
let tiles=[],world,ws,joined=false,you,last,paused=false,clock=0;
const me={p:new T.Vector3(0,.5,0),v:0,ry:0,slime:100,ground:false,safe:new T.Vector3(0,.5,0)},others=new Map(),keys={},o=new T.Object3D();
let myMesh,yaw=0,pitch=.45,stick={x:0,y:0},serverNow=0;
function drawTiles(){tiles.forEach((t,i)=>{o.position.set(t[0],t[1]-.06,t[2]);o.updateMatrix();tileMesh.setMatrixAt(i,o.matrix);tileMesh.setColorAt(i,new T.Color(t[3]).lerp(new T.Color(0xdfe8f0),.78))});
  tileMesh.count=tiles.length;tileMesh.instanceMatrix.needsUpdate=true;if(tileMesh.instanceColor)tileMesh.instanceColor.needsUpdate=true}
drawTiles();
let ac;function beep(f,d=.12){if(!save.sound)return;ac||=new AudioContext();const s=ac.createOscillator(),g=ac.createGain();s.frequency.value=f;g.gain.setValueAtTime(.06,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);s.connect(g).connect(ac.destination);s.start();s.stop(ac.currentTime+d)}
function toast(m){const d=document.createElement('div');d.textContent=m;$('#feed').append(d);setTimeout(()=>d.remove(),3500)}
const send=m=>ws?.readyState===1&&ws.send(JSON.stringify(m));
let tries=0;
function connect(mode,code){last={mode,code};ws?.close();const s=ws=new WebSocket(location.origin.replace('http','ws')+'/api/ws');let opened=false;
  s.onopen=()=>(opened=true,tries=0,$('#err').textContent='',send({t:'join',mode,code,id:save.id,nick:save.nick,color:C[save.color]}));
  s.onclose=()=>{if(s!==ws||!last)return;
    if(!opened&&!joined){if(++tries>40){last=null;$('#err').textContent='No game server here. Multiplayer needs the Node server (for example on Render), not a static or Vercel site.';return}
      $('#err').textContent='Connecting to the game server. A sleeping server takes about a minute.';return setTimeout(()=>{if(s===ws&&last)connect(last.mode,last.code)},2000)}joined=false;toast('Connection lost. Reconnecting…');setTimeout(()=>{if(s===ws&&last)connect(last.mode,last.code)},1500)};
  s.onmessage=e=>on(JSON.parse(e.data))}
function on(m){
  if(m.t==='err'){$('#err').textContent=m.m;last=null;ws.close();show('menu')}
  if(m.t==='joined'){const again=last.mode==='join'&&world&&last.code===m.code&&you;you=m.you;last={mode:'join',code:m.code};joined=true;
    if(world){world.g.removeFromParent()}world=build(scene,m.seed);world.seed=m.seed;if(!again){me.idx=me.top=me.laid=me.got=0;task=0;base={}}fx.dress(world);tiles=m.tiles;drawTiles();
    others.forEach(x=>x.mesh.removeFromParent());others.clear();
    myMesh?.removeFromParent();myMesh=snail(C[save.color]);scene.add(myMesh);if(!again)respawn(true);show('hud');$('#code').textContent=m.code}
  if(m.t==='tile'){tiles.push(m.p);if(tiles.length>600)tiles.shift();drawTiles()}
  if(m.t==='toast')toast(m.m);
  if(m.t==='group'){save.crown=true;store();toast('Everyone bloomed together. Crown unlocked!');beep(1200,.8)}
  if(m.t==='emote'){const x=m.n===you?{mesh:myMesh}:others.get(m.n);if(x){x.mesh.userData.emote={type:m.e,t:2};toast(['👋 Hello!','✨ Nice bridge!','🆘 Help me up!'][m.e])}}
  if(m.t==='snap'){serverNow=m.now;$('#count').textContent=m.p.length+'/'+m.max;const seen=new Set();
    for(const[n,nick,color,x,y,z,ry]of m.p){if(n===you)continue;seen.add(n);let r=others.get(n);
      if(!r){r={mesh:snail(color),to:new T.Vector3(x,y,z),nick};r.mesh.position.copy(r.to);scene.add(r.mesh);others.set(n,r)}r.to.set(x,y,z);r.ry=ry}
    others.forEach((r,n)=>{if(!seen.has(n)){r.mesh.removeFromParent();others.delete(n)}});
    $('#friends').textContent=[...others.values()].map(r=>r.nick+' ↕'+Math.round(r.to.y-me.p.y)+'m').join('\n')}}
function respawn(start){me.p.copy(start?new T.Vector3(Math.random()*2-1,.5,Math.random()*2-1):me.safe);if(start){me.safe.copy(me.p);yaw=Math.atan2(world.route[1].x,world.route[1].z)}me.v=0;me.slime=100}
function show(id){for(const s of['menu','hud','pause'])$('#'+s).hidden=s!==id;paused=id!=='hud'}
let laid=new T.Vector3(1e9);
let task=0,base={};
const TASKS=[['Climb to island',()=>me.top,3],['Lay slime tiles',()=>me.laid,25],['Catch golden drops',()=>me.got,1],['Climb islands without falling',()=>me.streak||0,4]];
function tasks(){const[label,get,n]=TASKS[task%4],goal=n*(1+Math.floor(task/4));base[task]??=task%4?get():0;const have=get()-base[task];
  if(have>=goal){task++;save.points=(save.points||0)+10*task;store();toast('Task done! +'+10*task);beep(800,.5)}return'\nTask: '+label+' '+Math.max(0,Math.min(have,goal))+'/'+goal+'. Points: '+(save.points||0)}
function step(dt){clock+=dt;const rain=Math.floor(serverNow/1000)%60<10;
  let x=(keys.KeyD?1:0)-(keys.KeyA?1:0)+stick.x,y=(keys.KeyW?1:0)-(keys.KeyS?1:0)-stick.y;if(paused)x=y=0;
  const len=Math.min(1,Math.hypot(x,y));
  if(len>.1){const dir=yaw+Math.atan2(-x,y),sp=(keys.ShiftLeft?6.5:4.2)*len;me.p.x+=Math.sin(dir)*sp*dt;me.p.z+=Math.cos(dir)*sp*dt;me.ry=dir}
  if(keys.Space&&me.ground&&!paused){me.v=7;beep(330)}
  const bridging=(keys.KeyE)&&!paused;
  if(bridging&&me.ground&&me.slime>=4){const tx=me.p.x+Math.sin(me.ry)*.9,tz=me.p.z+Math.cos(me.ry)*.9;
    if(Math.hypot(tx-laid.x,tz-laid.z)>.6){laid.set(tx,0,tz);send({t:'tile',p:[tx,me.p.y+.3,tz]});me.laid++;if(!rain)me.slime-=4;beep(500+Math.random()*120,.06)}}
  const before=me.p.y;me.v-=18*dt;me.p.y+=me.v*dt;let floor=-1e9,solid=false;
  for(const s of world.surf)if(Math.hypot(me.p.x-s.x,me.p.z-s.z)<s.r&&s.y<=before+.6&&s.y>floor){floor=s.y;solid=true}
  for(const t of tiles)if(Math.hypot(me.p.x-t[0],me.p.z-t[2])<.85&&t[1]<=before+.6&&t[1]>floor){floor=t[1];solid=false}
  me.ground=me.v<=0&&me.p.y<=floor+.02;
  if(me.ground){me.p.y=floor;me.v=0;if(solid)me.slime=Math.min(100,me.slime+25*dt);{const i=world.route.findIndex(s=>me.p.y-s.y>-.3&&me.p.y-s.y<1.6&&Math.hypot(me.p.x-s.x,me.p.z-s.z)<s.r);
    if(i>=0&&i!==me.idx){if(i>me.idx)me.streak=(me.streak||0)+i-me.idx;me.idx=i;me.top=Math.max(me.top,i);if(i%5===0){const s=world.route[i];me.safe.set(s.x,s.y+.5,s.z);if(i)toast('Checkpoint: island '+i)}}}}
  if(me.p.y<me.safe.y-14){respawn();me.streak=0;base={};me.idx=Math.round(me.safe.y/2.1);beep(120,.4)}
  for(const d of world.dews){d.rotation.y+=dt*2;if(d.visible&&d.position.distanceTo(me.p)<1.1){d.visible=false;d.userData.t=clock+20;me.slime=100;beep(900,.25)}else if(!d.visible&&clock>d.userData.t)d.visible=true}
  for(const s of world.shrooms)if(me.v<=0&&s.position.distanceTo(me.p)<.9){me.v=12;beep(200,.3)}
  for(const s of world.shells)if(s.position.distanceTo(me.p)<1.3&&!save.shells.includes(s.userData.i)){save.shells.push(s.userData.i);store();toast('Golden shell found. New colour unlocked!');beep(1000,.5)}
  const high=Math.max(me.p.y,...[...others.values()].map(r=>r.to.y));while(world.route.length<high/2.1+8)fx.extend(world.grow());
  const top=world.route[9];if(!me.done&&me.ground&&solid&&Math.hypot(me.p.x-top.x,me.p.z-top.z)<top.r&&Math.abs(me.p.y-top.y)<.3){me.done=true;save.blooms++;if(!save.best||clock<save.best)save.best=Math.round(clock);store();send({t:'bloom'});toast('You reached the bloom in '+Math.round(clock)+' s');beep(700,.9)}
  $('#slime').value=me.slime;$('#goal').textContent=(rain?'Golden rain: slime is free! ':'Endless climb. ')+'Island '+me.top+', '+Math.max(0,Math.round(me.p.y))+' m. Shells '+save.shells.length+'/3'+fx.chase(me,serverNow)+tasks();}
let prev=performance.now(),sent=0;
R.setAnimationLoop(now=>{const dt=Math.min(.05,(now-prev)/1000);prev=now;
  if(joined&&world){if(!window.lite)step(dt);myMesh.position.copy(me.p);myMesh.rotation.y=me.ry;
    for(const r of others.values()){const p=r.mesh.position,x=p.x,y=p.y,z=p.z;p.lerp(r.to,1-Math.exp(-14*dt));r.mesh.rotation.y=r.ry;animate(r.mesh,dt,{speed:Math.hypot(p.x-x,p.z-z)/dt,vy:(p.y-y)/dt})}
    const sp=Math.hypot(me.p.x-(me.lx??me.p.x),me.p.z-(me.lz??me.p.z))/dt;me.lx=me.p.x;me.lz=me.p.z;
    animate(myMesh,dt,{speed:sp,vy:me.ground?0:me.v,tired:me.slime<25,bridge:!!keys.KeyE&&me.slime>=4&&!paused});
    if(now-sent>66){sent=now;send({t:'s',s:[me.p.x,me.p.y,me.p.z,me.ry]})}}
  const d=9;cam.position.set(me.p.x-Math.sin(yaw)*Math.cos(pitch)*d,me.p.y+Math.sin(pitch)*d+1,me.p.z-Math.cos(yaw)*Math.cos(pitch)*d);cam.lookAt(me.p.x,me.p.y+1,me.p.z);
  sun.position.set(me.p.x+14,me.p.y+30,me.p.z+10);sun.target.position.copy(me.p);sun.target.updateMatrixWorld();fx.render(dt)});
// input
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;keys[e.code==='ShiftRight'?'ShiftLeft':e.code]=true;if(e.code==='Space')e.preventDefault();
  if(e.code==='Escape'&&joined)show(paused?'hud':'pause');if(/^Digit[123]$/.test(e.code))send({t:'emote',e:+e.code[5]-1})});
addEventListener('keyup',e=>keys[e.code==='ShiftRight'?'ShiftLeft':e.code]=false);addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
let look=null,lx=0,ly=0;const cv=$('canvas');cv.onpointerdown=e=>{look=e.pointerId;lx=e.clientX;ly=e.clientY;cv.setPointerCapture(look)};cv.onpointerup=cv.onpointercancel=()=>look=null;
cv.onpointermove=e=>{if(e.pointerId!==look)return;yaw-=(e.clientX-lx)*.006;pitch=Math.max(.05,Math.min(1.2,pitch+(e.clientY-ly)*.004));lx=e.clientX;ly=e.clientY};
const pad=$('#pad'),move=e=>{const b=pad.getBoundingClientRect();let x=(e.clientX-b.x)/b.width*2-1,y=(e.clientY-b.y)/b.height*2-1;const l=Math.max(1,Math.hypot(x,y));stick={x:x/l,y:y/l}};
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);move(e)};pad.onpointermove=e=>pad.hasPointerCapture(e.pointerId)&&move(e);pad.onpointerup=pad.onpointercancel=()=>stick={x:0,y:0};
for(const b of document.querySelectorAll('[data-key]')){const k=b.dataset.key;b.onpointerdown=()=>keys[k]=true;b.onpointerup=b.onpointercancel=b.onpointerleave=()=>keys[k]=false}
$('#wave').onclick=()=>send({t:'emote',e:0});$('#menuBtn').onclick=()=>show('pause');
// menu
$('#nick').value=save.nick;$('#nick').onchange=e=>{save.nick=e.target.value.trim()||save.nick;store()};
const swatches=()=>{$('#colors').replaceChildren(...C.slice(0,3+save.shells.length).map((c,i)=>{const b=document.createElement('button');b.style.background='#'+c.toString(16).padStart(6,'0');b.ariaLabel='Shell colour '+(i+1);b.ariaPressed=i===save.color;b.onclick=()=>{save.color=i;store();swatches()};return b}))};swatches();
const sound=()=>{$('#snd').textContent=$('#snd2').textContent='Sound: '+(save.sound?'on':'off')};sound();$('#snd').onclick=$('#snd2').onclick=()=>{save.sound=!save.sound;store();sound()};
const go=(mode,code)=>{if(matchMedia('(pointer:coarse)').matches)document.documentElement.requestFullscreen?.().catch(()=>{});$('#err').textContent='';me.done=false;clock=0;you=0;document.activeElement.blur();connect(mode,code)};
$('#public').onclick=()=>go('public');$('#solo').onclick=$('#create').onclick=()=>go('create');
$('#join').onclick=()=>go('join',$('#roomCode').value.trim());
const invite=new URLSearchParams(location.search).get('room');if(invite){$('#roomCode').value=invite;go('join',invite)}
$('#resume').onclick=()=>show('hud');$('#copy').onclick=()=>{const url=location.origin+'/?room='+last.code;navigator.clipboard?.writeText(url).then(()=>toast('Invite link copied'),()=>toast(url))??toast(url)};
$('#leave').onclick=()=>{send({t:'leave'});last=null;joined=false;ws.close();swatches();show('menu')};
window.game={fx,step,me,others,world:()=>world,tiles:()=>tiles,save,keys,socket:()=>ws,joined:()=>joined,setYaw:v=>yaw=v,yaw:()=>yaw};
