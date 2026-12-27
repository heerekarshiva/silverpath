import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {sky as makeSky} from './sky.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
export function setup(R,scene,cam,sun,toast){
  const touch=matchMedia('(pointer:coarse)').matches;if(touch)R.setPixelRatio(1);
  R.toneMapping=T.ACESFilmicToneMapping;R.shadowMap.type=T.PCFSoftShadowMap;sun.color.set(0xffb46a);sun.intensity=3.2;sun.shadow.normalBias=.05;
  scene.traverse(o=>{if(o.isHemisphereLight){o.color.set(0xb9c8ff);o.groundColor.set(0x6b4455);o.intensity=1}});
  const sky=new T.Mesh(new T.SphereGeometry(150,24,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 v;void main(){vec3 c=mix(vec3(.95,.5,.3),vec3(.12,.2,.45),smoothstep(-.05,.6,v.y));c+=vec3(1.,.6,.25)*pow(max(dot(v,normalize(vec3(.85,.45,.3))),0.),60.);gl_FragColor=vec4(c,1.);}'}));
  const env=new T.Scene();env.add(sky.clone());scene.environment=new T.PMREMGenerator(R).fromScene(env).texture;scene.environmentIntensity=.6;
  scene.add(sky);scene.background=null;scene.fog=new T.FogExp2(0xd98a70,.016);
  const mist=new T.Mesh(new T.CircleGeometry(120,32),new T.MeshBasicMaterial({color:0xf0b090,transparent:true,opacity:.55}));mist.rotation.x=-Math.PI/2;mist.position.y=-9;scene.add(mist);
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
  const comp=new EffectComposer(R);comp.addPass(new RenderPass(scene,cam));comp.addPass(new UnrealBloomPass(new T.Vector2(256,256),.35,.4,.92));comp.addPass(new OutputPass());
  const air=makeSky(scene);let extend=()=>{};
  let w=0,h=0,frames=0,time=0,fancy=true;
  return{
    async dress(wd){world=wd;air.seed(wd.seed||1);const[dew,shell,shroom,rock,grass,isle]=await models;
      const swap=(o,m,size,y)=>{o.material=o.material.clone();o.material.visible=false;const c=fit(m,size);c.position.y=y;o.add(c)};
      wd.dews.forEach(o=>swap(o,dew,.6,-.3));wd.shells.forEach(o=>swap(o,shell,1,-.4));wd.shrooms.forEach(o=>swap(o,shroom,1.4,-.1));
      const geo=isle.clone().rotateX(-Math.PI/2).center();geo.computeBoundingBox();const d=geo.boundingBox.getSize(new T.Vector3()),stone=new T.MeshStandardMaterial({color:0x8d6a72,roughness:.9,bumpMap:grain,bumpScale:2,flatShading:true});
      wd.g.children.filter(o=>o.geometry?.type==='ConeGeometry'&&o.rotation.x===Math.PI).forEach(o=>o.visible=false);
      for(const s of wd.surf){const m=new T.Mesh(geo,stone),k=s.r*1.85/d.x;m.scale.setScalar(k);m.position.set(s.x,s.y-.55-d.y*k/2,s.z);wd.g.add(m)}
      wd.route.forEach((s,i)=>{const r=fit(rock,.9);r.position.set(s.x+Math.sin(i*2)*s.r*.7,s.y,s.z+Math.cos(i*2)*s.r*.7);r.rotation.y=i;wd.g.add(r)});
      wd.g.children.forEach(o=>{if(o.geometry?.type==='CylinderGeometry'&&o.material.visible){o.material.roughnessMap=o.material.bumpMap=grain;o.material.needsUpdate=true}});
      const tuft=wd.g.children.find(o=>o.isInstancedMesh);let gm;grass.updateMatrixWorld(true);grass.traverse(m=>gm||=m.isMesh&&m);
      const gg=gm.geometry.clone().applyMatrix4(gm.matrixWorld);gg.computeBoundingBox();const b=gg.boundingBox,k=.55/(b.max.x-b.min.x);gg.translate(0,-b.min.y,0).scale(k,k,k).translate(0,-.2,0);
      tuft.geometry=gg;tuft.material=gm.material;tuft.count=160;tuft.computeBoundingSphere();
      extend=({s,dew:o})=>{swap(o,dew,.6,-.3);const m=new T.Mesh(geo,stone),k=s.r*1.85/d.x;m.scale.setScalar(k);m.position.set(s.x,s.y-.55-d.y*k/2,s.z);wd.g.add(m);
        wd.g.children.filter(c=>c.geometry?.type==='ConeGeometry'&&c.rotation.x===Math.PI).forEach(c=>c.visible=false)}},
    extend(n){extend(n)},
    chase(me,now){if(!world)return'';const k=Math.floor(now/20000),i=Math.max(1,(me.idx||0)+1+k%2),a=world.route[i],b=world.route[i+1];
      drop.position.set((a.x+b.x)/2,(a.y+b.y)/2+1.2+Math.sin(now/300)*.2,(a.z+b.z)/2);drop.visible=got!==k;
      if(drop.visible&&drop.position.distanceTo(me.p)<1.3){got=k;score++;me.got++;me.slime=100;toast('Golden drop caught!')}
      return`\nGolden drops: ${score}. Next one in ${20-Math.floor(now/1000)%20} s`},
    render(dt){sky.position.copy(cam.position);air.update(performance.now()/1000,cam.position);if(window.lite)return;if(innerWidth!==w||innerHeight!==h){w=innerWidth;h=innerHeight;comp.setSize(w,h)}
      if(fancy&&!document.hidden){frames++;time+=dt;if(frames>90){if(frames/time<28){fancy=false}frames=time=0}}
      fancy?comp.render():R.render(scene,cam)}}}
