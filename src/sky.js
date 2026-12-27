import * as T from 'three';
const rng=a=>()=>{a=(a*16807)%2147483647;return a/2147483647};
export function sky(scene){
  let seed=1,wind=[1,.3];const bands=new Map(),time={value:0},center={value:new T.Vector3()},W={value:new T.Vector2(1,.3)};
  // clouds: soft noise-shaped puffs, grouped into clumps that drift and dissolve
  const N=45,P=8,q=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1)),at=new Float32Array(N*P*4),st=new Float32Array(N*P*3),r=rng(9137);
  for(let i=0;i<N;i++){const x=r()*260,y=r()*70,z=r()*260,s=5+r()*r()*20,v=.4+r()*1.4,ph=r()*9;
    for(let j=0;j<P;j++){const k=i*P+j;at.set([x+(r()-.5)*s*1.8,y+(r()-.3)*s*.45,z+(r()-.5)*s,s*(.55+r()*.7)],k*4);st.set([v,ph+j*.3,r()*50],k*3)}}
  q.setAttribute('at',new T.InstancedBufferAttribute(at,4));q.setAttribute('st',new T.InstancedBufferAttribute(st,3));q.instanceCount=N*P;
  const clouds=new T.Mesh(q,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time,center,W},
   vertexShader:`attribute vec4 at;attribute vec3 st;uniform float time;uniform vec3 center;uniform vec2 W;varying vec2 u;varying float a,d,n;
   void main(){vec3 p=at.xyz;p.xz+=W*time*st.x;p.y+=sin(time*.07+st.y);p=mod(p-center+vec3(130.,35.,130.),vec3(260.,70.,260.))-vec3(130.,35.,130.);
   float edge=smoothstep(130.,95.,length(p.xz))*smoothstep(35.,22.,abs(p.y));p+=center;edge*=smoothstep(24.,38.,length(p.xz));vec4 m=viewMatrix*vec4(p,1.);
   float s=at.w*(1.+.15*sin(time*.11+st.y));m.xy+=position.xy*s*vec2(1.3,.85);u=uv;d=-m.z;n=st.z;a=edge*(.55+.45*sin(time*.05+st.y));gl_Position=projectionMatrix*m;}`,
   fragmentShader:`uniform float time;varying vec2 u;varying float a,d,n;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
   void main(){vec2 p=u*4.+n+time*.03;float f=v(p)*.6+v(p*2.3)*.3+v(p*5.)*.1;float k=smoothstep(.5,.12,length(u-.5)+(f-.5)*.45)*a*.5*smoothstep(3.,14.,d);
   vec3 c=mix(vec3(.62,.68,.78),vec3(1.,1.,.99),clamp(u.y*1.1+f-.45,0.,1.));c=mix(c,vec3(.66,.78,.9),smoothstep(40.,150.,d));gl_FragColor=vec4(c,k);}`}));
  clouds.frustumCulled=false;scene.add(clouds);
  const flat=(c,o={})=>new T.MeshStandardMaterial({color:c,flatShading:true,roughness:.9,...o});
  const tree=new T.ConeGeometry(.5,1.6,6),leaf=flat(0x4f8f5c),glow=flat(0x9ff5ff,{emissive:0x3ab8d0}),bud=new T.IcosahedronGeometry(.3),rock=flat(0xffffff,{vertexColors:true});
  const fall=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float time;varying vec2 u;void main(){float s=.6+.4*sin(u.y*40.+time*7.+sin(u.x*17.)*3.);gl_FragColor=vec4(.8,.93,1.,s*u.y*.7);}'});
  function island(k,i){const R=rng(seed+((k+50)*31+i)*7919),g=new T.Group(),size=[1,2.5,4,7,11][R()<.08?4:R()*4|0];
    const geo=new T.IcosahedronGeometry(1,size>3?3:1),p=geo.attributes.position,col=[],c=new T.Color(),o=R()*9;
    for(let j=0;j<p.count;j++){let x=p.getX(j),y=p.getY(j),z=p.getZ(j);const n=1+.28*Math.sin(x*4+o)*Math.sin(z*5+o*2)+.12*Math.sin((x+y+z)*11+o);
      y=y>0?y*.18:y*(1.1+.5*Math.sin(x*7+z*6+o));p.setXYZ(j,x*n*size,y*size,z*n*size);
      c.set(y>-.02?0x5a8a3c:Math.floor(y*7+o)%2?0x6b6258:0x857b6c);col.push(c.r,c.g,c.b)}
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.computeVertexNormals();g.add(new T.Mesh(geo,rock));
    if(size>2)for(let j=0;j<size*2;j++){const m=new T.Mesh(tree,leaf),a=R()*6.3,d=R()*size*.7;m.position.set(Math.sin(a)*d,size*.17+.6,Math.cos(a)*d);m.scale.setScalar(.6+R());g.add(m)}
    if(size>6){const w=new T.Mesh(new T.PlaneGeometry(1.4,24),fall);w.position.set(0,-12,size*.95);g.add(w)}
    if(size>10)for(let j=0;j<8;j++){const m=new T.Mesh(bud,glow),a=j*.8;m.position.set(Math.sin(a)*size*.6,size*.2+.3,Math.cos(a)*size*.6);g.add(m)}
    const a=i*1.26+R()*.6+k,d=42+R()*45;g.position.set(Math.sin(a)*d,k*24+R()*18,Math.cos(a)*d);g.userData={y:g.position.y,o,s:(R()-.5)/size};scene.add(g);return g}
  const drop=g=>{scene.remove(g);g.children.forEach(m=>{if(m.geometry!==tree&&m.geometry!==bud)m.geometry.dispose()})};
  const pn=new Float32Array(600).map(()=>r()*40),pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(pn,3));
  const pollen=new T.Points(pg,new T.PointsMaterial({color:0xfff0b0,size:.04}));pollen.frustumCulled=false;scene.add(pollen);
  return{
    seed(s){seed=s%100000+1;const a=rng(seed*48271)()*6.3;W.value.set(Math.cos(a),Math.sin(a));bands.forEach(b=>b.forEach(drop));bands.clear()},
    update(t,at){time.value=t;center.value.copy(at);const k=Math.floor(at.y/24);
      for(let b=k-1;b<=k+2;b++)if(!bands.has(b))bands.set(b,[0,1,2,3,4].map(i=>island(b,i)));
      bands.forEach((l,b)=>{if(b<k-2||b>k+3){l.forEach(drop);bands.delete(b)}else for(const g of l){const u=g.userData;g.position.y=u.y+Math.sin(t*.25+u.o)*.8;g.rotation.y=t*u.s*.15}});
      const w=W.value,wrap=(v,c)=>c+((v-c+20)%40+40)%40-20;for(let i=0;i<600;i+=3){pn[i]=wrap(pn[i]+w.x*.012,at.x);pn[i+1]=wrap(pn[i+1]+Math.sin(t+i)*.004,at.y);pn[i+2]=wrap(pn[i+2]+w.y*.012,at.z)}pg.attributes.position.needsUpdate=true}}}
