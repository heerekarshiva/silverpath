import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {sky as makeSky} from './sky.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
function surface(rgb,spread,repeat){const N=128,h=new Float32Array(N*N);
  for(let cell=32;cell>=2;cell/=2){const n=N/cell,g=Array.from({length:n*n},Math.random),at=(x,y)=>g[(y%n)*n+x%n];
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/cell,v=y/cell,i=u|0,j=v|0,a=u-i,b=v-j;h[y*N+x]+=((at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b-.5)*cell/40}}
  const make=fn=>{const c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d'),im=x.createImageData(N,N);
    for(let i=0;i<N*N;i++)im.data.set([...fn(i),255],i*4);x.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);return t};
  const map=make(i=>rgb.map(v=>v+h[i]*spread+(Math.random()-.5)*24));map.colorSpace=T.SRGBColorSpace;
  const H=(x,y)=>h[((y+N)%N)*N+(x+N)%N];
  const normalMap=make(i=>{const x=i%N,y=i/N|0,n=new T.Vector3((H(x-1,y)-H(x+1,y))*3,(H(x,y+1)-H(x,y-1))*3,1).normalize();return[n.x*127+128,n.y*127+128,n.z*127+128]});
  return new T.MeshStandardMaterial({map,normalMap,roughness:.92})}
export function setup(R,scene,cam,sun,toast){
  const touch=matchMedia('(pointer:coarse)').matches;if(touch)R.setPixelRatio(1);
  R.toneMapping=T.ACESFilmicToneMapping;R.shadowMap.type=T.PCFSoftShadowMap;sun.color.set(0xfff3e0);sun.intensity=3;sun.shadow.normalBias=.05;
  scene.traverse(o=>{if(o.isHemisphereLight){o.color.set(0xcfe4ff);o.groundColor.set(0x9a8c74);o.intensity=1.2}});
  const sky=new T.Mesh(new T.SphereGeometry(150,24,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 v;void main(){vec3 c=mix(vec3(.3,.52,.82),vec3(.02,.1,.42),smoothstep(-.05,.45,v.y));c+=vec3(1.,.95,.85)*pow(max(dot(v,normalize(vec3(.4,.75,.3))),0.),300.);gl_FragColor=vec4(c,1.);}'}));
  const env=new T.Scene();env.add(sky.clone());scene.environment=new T.PMREMGenerator(R).fromScene(env).texture;scene.environmentIntensity=.6;
  scene.add(sky);scene.background=null;scene.fog=new T.FogExp2(0x6f9fd4,.0045);
  const mist=new T.Mesh(new T.CircleGeometry(120,32),new T.MeshBasicMaterial({color:0xa8c8ea,transparent:true,opacity:.45}));mist.rotation.x=-Math.PI/2;mist.position.y=-9;scene.add(mist);
  // grain used as a bump and roughness map
  const cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d');
  for(let i=0;i<2500;i++){const v=120+Math.random()*135|0;x.fillStyle=`rgb(${v},${v},${v})`;x.fillRect(Math.random()*128,Math.random()*128,3,3)}
  const grain=new T.CanvasTexture(cv);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(3,3);
  const gl=new GLTFLoader(),load=n=>gl.loadAsync('/public/'+n+'.glb').then(g=>g.scene);
  const models=Promise.all([...['droplet','shell','mushroom','rock','grass'].map(load),new STLLoader().loadAsync('/public/island.stl')]);
  const fit=(src,size)=>{const o=src.clone(),b=new T.Box3().setFromObject(o),d=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),s=size/Math.max(d.x,d.y,d.z),g=new T.Group();
    o.scale.multiplyScalar(s);o.position.set(-c.x*s,-b.min.y*s,-c.z*s);o.traverse(m=>m.castShadow=m.receiveShadow=true);g.add(o);return g};
  let world,score=0,got=0;
  const drop=new T.Mesh(new T.IcosahedronGeometry(.45,1),new T.MeshStandardMaterial({color:0xffd257,emissive:0xffa000,emissiveIntensity:2}));scene.add(drop);
  const comp=new EffectComposer(R);comp.addPass(new RenderPass(scene,cam));comp.addPass(new UnrealBloomPass(new T.Vector2(256,256),.18,.3,.97));comp.addPass(new OutputPass());
  const air=makeSky(scene);let extend=()=>{};
  let w=0,h=0,frames=0,time=0,fancy=true;
  return{
    async dress(wd){world=wd;air.seed(wd.seed||1);const[dew,shell,shroom,rock,grass,isle]=await models;
      const swap=(o,m,size,y)=>{o.material=o.material.clone();o.material.visible=false;const c=fit(m,size);c.position.y=y;o.add(c)};
      wd.shells.forEach(o=>swap(o,shell,1,-.4));wd.shrooms.forEach(o=>swap(o,shroom,1.4,-.1));
      const under=isle.clone().rotateX(-Math.PI/2).center();under.computeBoundingBox();const d=under.boundingBox.getSize(new T.Vector3());
      const p=under.attributes.position,uv=[];for(let i=0;i<p.count;i++)uv.push((p.getX(i)+p.getZ(i))/40,p.getY(i)/30);under.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      const turf=surface([78,112,42],70,4),stone=surface([165,150,132],90,2),soil=surface([104,80,56],60,3);
      wd.g.children.find(o=>o.isInstancedMesh).visible=false;
      let gm;grass.updateMatrixWorld(true);grass.traverse(m=>gm||=m.isMesh&&m);
      const gg=gm.geometry.clone().applyMatrix4(gm.matrixWorld);gg.computeBoundingBox();const bb=gg.boundingBox,k=.5/(bb.max.x-bb.min.x);gg.translate(0,-bb.min.y,0).scale(k,k,k);
      const decorate=s=>{
        wd.g.children.forEach(c=>{if(Math.abs(c.position.x-s.x)<.01&&Math.abs(c.position.z-s.z)<.01&&Math.abs(c.position.y-s.y)<s.r*2){
          if(c.geometry?.type==='CylinderGeometry'&&c.geometry.parameters.radiusTop>1)c.material=[soil,turf,soil];
          if(c.geometry?.type==='ConeGeometry'&&c.rotation.x===Math.PI)c.visible=false}});
        const m=new T.Mesh(under,stone),f=s.r*1.85/d.x;m.scale.setScalar(f);m.position.set(s.x,s.y-.55-d.y*f/2,s.z);m.receiveShadow=true;wd.g.add(m);
        const n=Math.round(s.r*14),tufts=new T.InstancedMesh(gg,gm.material,n),o=new T.Object3D();
        for(let i=0;i<n;i++){const a=Math.random()*6.29,q=Math.sqrt(Math.random())*s.r*.92;o.position.set(s.x+Math.sin(a)*q,s.y-.05,s.z+Math.cos(a)*q);o.rotation.y=a*3;o.scale.setScalar(.4+Math.random()*.8);o.updateMatrix();tufts.setMatrixAt(i,o.matrix)}
        tufts.receiveShadow=true;tufts.computeBoundingSphere();wd.g.add(tufts);
        for(let i=0;i<4;i++){const r=fit(rock,i?.35+Math.random()*.4:1.3),a=i*1.7+s.y;r.position.set(s.x+Math.sin(a)*s.r*.85,s.y-.08,s.z+Math.cos(a)*s.r*.85);r.rotation.y=a;wd.g.add(r)}
        const c=fit(shroom,.35);c.position.set(s.x-s.r*.6,s.y,s.z+s.r*.3);wd.g.add(c)};
      wd.dews.forEach(o=>swap(o,dew,.6,-.3));wd.surf.forEach(decorate);
      extend=({s,dew:o})=>{swap(o,dew,.6,-.3);decorate(s)}},
    extend(n){extend(n)},
    chase(me,now){if(!world)return'';const k=Math.floor(now/20000),i=Math.max(1,(me.idx||0)+1+k%2),a=world.route[i],b=world.route[i+1];
      drop.position.set((a.x+b.x)/2,(a.y+b.y)/2+1.2+Math.sin(now/300)*.2,(a.z+b.z)/2);drop.visible=got!==k;
      if(drop.visible&&drop.position.distanceTo(me.p)<1.3){got=k;score++;me.got++;me.slime=100;toast('Golden drop caught!')}
      return`\nGolden drops: ${score}. Next one in ${20-Math.floor(now/1000)%20} s`},
    render(dt){sky.position.copy(cam.position);air.update(performance.now()/1000,cam.position);if(window.lite)return;if(innerWidth!==w||innerHeight!==h){w=innerWidth;h=innerHeight;comp.setSize(w,h)}
      if(fancy&&!document.hidden){frames++;time+=dt;if(frames>90){if(frames/time<28){fancy=false}frames=time=0}}
      fancy?comp.render():R.render(scene,cam)}}}
