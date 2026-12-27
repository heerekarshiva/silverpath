import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const mat=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.45,...o});
const ball=new T.SphereGeometry(1,20,14);
export function snail(color){
  const g=new T.Group(),rig=new T.Group();g.add(rig);
  const skin=mat(0xc9a27c,{roughness:.28}),ink=mat(0x1c1533,{roughness:.15}),white=mat(0xffffff,{roughness:.2}),shellMat=mat(color,{roughness:.25,metalness:.15});
  const add=(to,geo,m,x,y,z,sx=1,sy=sx,sz=sx)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;to.add(o);return o};
  const foot=add(rig,ball,skin,0,.13,-.05,.27,.14,.62),tail=add(rig,new T.ConeGeometry(.16,.5,10),skin,0,.1,-.75);tail.rotation.x=-Math.PI/2;
  const head=new T.Group();head.position.set(0,.28,.34);rig.add(head);add(head,ball,skin,0,.08,.06,.25,.27,.24);
  // spiral shell: a tube that winds inward and thins
  const shell=new T.Group();shell.position.set(0,.55,-.2);rig.add(shell);
  const parts=[[],[]],small=new T.SphereGeometry(1,12,9);
  for(let i=0;i<30;i++){const k=i/30,a=k*11,R=.3*(1-k),r=.2*(1-k*.75);parts[i%4<2?0:1].push(small.clone().scale(r,r,r).translate(k*.16,Math.sin(a)*R,Math.cos(a)*R))}
  [shellMat,mat(new T.Color(color).offsetHSL(0,0,.14),{roughness:.25})].forEach((m,i)=>add(shell,mergeGeometries(parts[i]),m,0,0,0));
  const eyes=[-1,1].map(s=>{const stalk=new T.Group();stalk.position.set(s*.11,.27,.08);head.add(stalk);add(stalk,new T.CylinderGeometry(.035,.05,.26,8),skin,0,.12,0);
    const eye=new T.Group();eye.position.y=.29;stalk.add(eye);add(eye,ball,white,0,0,0,.11);const pupil=add(eye,ball,ink,0,0,.085,.058);add(eye,ball,white,.025,.03,.14,.017);
    const lid=add(eye,new T.SphereGeometry(1,16,8,0,6.29,0,1.57),skin,0,0,0,.118);return{s,stalk,eye,pupil,lid}});
  const smile=add(head,new T.TorusGeometry(.085,.018,8,16,Math.PI),ink,0,.05,.29);smile.rotation.z=Math.PI;
  const mouthO=add(head,ball,ink,0,.02,.28,.055,.07,.03);
  for(const s of[-1,1])add(head,ball,mat(0xff8f8f),s*.17,.06,.23,.05,.032,.02);
  g.userData={rig,foot,tail,head,shell,eyes,smile,mouthO,t:Math.random()*9,land:0,air:false,emote:null};return g}
export function animate(g,dt,{speed=0,vy=0,tired=false,bridge=false}){
  const u=g.userData;u.t+=dt;const t=u.t,move=Math.min(1,speed/4),air=Math.abs(vy)>1.2;
  if(u.air&&!air)u.land=1;u.air=air;u.land=Math.max(0,u.land-dt*4);
  let e=u.emote;if(e&&(e.t-=dt)<=0)e=u.emote=null;
  const falling=vy<-7,happy=e&&e.type<2,sad=e&&e.type===2;
  const wave=Math.sin(t*11)*move;u.foot.scale.z=.62*(1+wave*.13);u.tail.position.z=-.75-wave*.07;u.head.position.z=.34+wave*.07;
  const sq=(air?Math.min(.3,Math.abs(vy)*.025):0)-Math.sin(u.land*Math.PI)*.3;u.rig.scale.set(1-sq*.5,1+sq+Math.sin(t*2.5)*.015,1-sq*.5);
  u.rig.position.y=e&&e.type===0?Math.abs(Math.sin(t*9))*.25:0;
  u.shell.rotation.x=Math.sin(t*11)*.07*move+(bridge?Math.sin(t*30)*.05:0);u.shell.rotation.y=e&&e.type===1?t*9:0;
  u.head.rotation.x=sad?.35:bridge?.18:falling?-.25:Math.sin(t*1.7)*.04;u.head.rotation.y=move<.1&&!e?Math.sin(t*.6)*.45:0;
  const blink=(t%3.4)<.13;
  for(const q of u.eyes){q.stalk.rotation.z=-q.s*(sad?.7:.18)+Math.sin(t*(happy?12:2.2)+q.s)*(happy?.35:.08);q.stalk.rotation.x=falling?-.5:-move*.3+(tired?.45:0);
    q.eye.scale.setScalar(falling?1.3:1);q.pupil.scale.setScalar(falling?.035:.058);
    q.lid.rotation.x=blink||(happy&&!falling)?1.45:tired||sad?.55:bridge?.35:-.75}
  u.mouthO.visible=falling||bridge;u.smile.visible=!u.mouthO.visible;u.smile.rotation.z=sad||tired?0:Math.PI;u.smile.scale.setScalar(happy?1.4:1)}
