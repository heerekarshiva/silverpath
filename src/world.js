import * as T from 'three';
const mat=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.8,flatShading:true,...o});
export function snail(color){const g=new T.Group(),skin=mat(0xf3d9b1);
  const add=(geo,m,x,y,z)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o};
  add(new T.CapsuleGeometry(.22,.7,4,8),skin,0,.22,.1).rotation.x=Math.PI/2;
  const shell=add(new T.TorusKnotGeometry(.24,.17,48,8,1,3),mat(color,{roughness:.3}),0,.62,-.15);shell.rotation.y=Math.PI/2;
  for(const x of[-.12,.12]){add(new T.CylinderGeometry(.03,.04,.35),skin,x,.55,.48);add(new T.SphereGeometry(.08),mat(0x102a33),x,.76,.5)}
  g.userData.shell=shell;return g}
export function build(scene,seed){
  let a=seed;const rnd=()=>{a=(a*16807)%2147483647;return a/2147483647};
  const g=new T.Group();scene.add(g);const surf=[],dews=[],shells=[],shrooms=[];
  const mesh=(geo,m,x,y,z)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o};
  const isle=(x,y,z,r,c)=>{surf.push({x,y,z,r});mesh(new T.CylinderGeometry(r,r*.86,.6,11),mat(c),x,y-.3,z);mesh(new T.ConeGeometry(r*.86,r*1.3,9),mat(0x7a6272),x,y-.6-r*.65,z).rotation.x=Math.PI};
  const dew=(x,y,z)=>dews.push(mesh(new T.IcosahedronGeometry(.25),mat(0xbdf6ff,{emissive:0x4fd6e8}),x,y,z));
  const route=[];for(let i=0;i<10;i++){const t=i*.82,R=i?13:0,x=Math.sin(t)*R,z=Math.cos(t)*R-(i?0:0),y=i*2.1,r=i===0?5:i===9?4:2.6+rnd()*.8;
    isle(x,y,z,r,i%2?0x6fae7c:0x8cc084);route.push({x,y,z,r});if(i){dew(x+rnd()-.5,y+.6,z+rnd()-.5)}
    if(i%3===2)shrooms.push(mesh(new T.SphereGeometry(.7,10,6,0,7,0,1.6),mat(0xff7a6b),x+1,y+.1,z))}
  for(const i of[2,5,7]){const s=route[i],x=s.x*1.6,z=s.z*1.6,y=s.y-1;isle(x,y,z,1.6,0xc9b56b);const m=mesh(new T.ConeGeometry(.45,.8,8),mat(0xffd257,{emissive:0x805500}),x,y+.6,z);m.userData.i=shells.length;shells.push(m)}
  const top=route[9];for(let i=0;i<8;i++){const p=mesh(new T.SphereGeometry(.8,8,6),mat(0xff9ec4,{emissive:0x551a33}),top.x+Math.sin(i*.785),top.y+2.6,top.z+Math.cos(i*.785));p.scale.set(.6,.25,1.3);p.rotation.y=i*.785}
  mesh(new T.CylinderGeometry(.15,.25,2.6),mat(0x3f7d55),top.x,top.y+1.3,top.z);
  const tuft=new T.InstancedMesh(new T.ConeGeometry(.09,.5,4),mat(0x4d9462),600),o=new T.Object3D();
  for(let i=0;i<600;i++){const s=route[i%10],q=rnd()*6.28,d=Math.sqrt(rnd())*s.r*.92;o.position.set(s.x+Math.sin(q)*d,s.y+.2,s.z+Math.cos(q)*d);o.scale.setScalar(.5+rnd());o.updateMatrix();tuft.setMatrixAt(i,o.matrix)}g.add(tuft);
  const grow=()=>{const i=route.length,q=(()=>{let b=(seed+i*7919)%2147483646+1;return()=>(b=(b*16807)%2147483647)/2147483647})(),t=i*.82,x=Math.sin(t)*13,z=Math.cos(t)*13,y=i*2.1,r=Math.max(1.8,3.1-(i-10)*.04)+q()*.5,s={x,y,z,r};
    isle(x,y,z,r,i%5?0x8cc084:0xe0b25c);route.push(s);dew(x+q()-.5,y+.6,z+q()-.5);return{s,dew:dews[dews.length-1]}};
  return{g,surf,route,dews,shells,shrooms,grow}}
