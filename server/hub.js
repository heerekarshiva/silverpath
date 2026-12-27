// Room logic shared by Vercel (api/ws.js) and a normal Node server. With REDIS_URL, players on different instances share rooms.
const MAX=10,TTL=3600,STALE=8000;
function memory(){const R=new Map(),subs=new Map();
  const get=c=>R.get(c),live=r=>{for(const[k,t]of r.m)if(Date.now()-t>STALE)r.m.delete(k);return r.m};
  return{async create(c,meta){if(R.has(c))return false;R.set(c,{meta,m:new Map(),t:[]});return true},async meta(c){return get(c)?.meta},
    async enter(c,id){const r=get(c);if(!r||(!live(r).has(id)&&r.m.size>=MAX))return false;r.m.set(id,Date.now());return true},
    async exit(c,id){get(c)?.m.delete(id)},async tiles(c){return get(c)?.t??[]},async addTile(c,v){const t=get(c)?.t;if(t){t.push(v);if(t.length>600)t.shift()}},
    async publics(){return[...R].filter(([,r])=>r.meta.pub).map(([c])=>c)},
    async publish(c,m){subs.get(c)?.forEach(f=>f(m))},async subscribe(c,f){const s=subs.get(c)??new Set();subs.set(c,s);s.add(f);return()=>s.delete(f)}}}
async function redis(url){const{default:Redis}=await import('ioredis'),db=new Redis(url),sub=new Redis(url),subs=new Map(),k=(t,c)=>'sp:'+t+':'+c;
  for(const c of[db,sub])c.on('error',e=>console.error('redis',e.message));
  sub.on('message',(c,m)=>subs.get(c)?.forEach(f=>f(JSON.parse(m))));
  // drop silent members, then admit only if there is space (atomic, so an 11th player cannot slip in)
  const ENTER=`for i,id in ipairs(redis.call('zrangebyscore',KEYS[1],0,ARGV[2]-${STALE})) do redis.call('zrem',KEYS[1],id) end
    if not redis.call('zscore',KEYS[1],ARGV[1]) and redis.call('zcard',KEYS[1])>=${MAX} then return 0 end
    redis.call('zadd',KEYS[1],ARGV[2],ARGV[1]) redis.call('expire',KEYS[1],${TTL}) redis.call('expire',KEYS[2],${TTL}) redis.call('expire',KEYS[3],${TTL}) return 1`;
  return{async create(c,meta){const ok=await db.set(k('r',c),JSON.stringify(meta),'EX',TTL,'NX');if(ok&&meta.pub)await db.sadd('sp:pub',c);return!!ok},
    async meta(c){return JSON.parse(await db.get(k('r',c)))},
    async enter(c,id){return!!await db.eval(ENTER,3,k('m',c),k('r',c),k('t',c),id,Date.now())},async exit(c,id){await db.zrem(k('m',c),id)},
    async tiles(c){return(await db.lrange(k('t',c),0,-1)).map(v=>JSON.parse(v))},
    async addTile(c,v){await db.multi().rpush(k('t',c),JSON.stringify(v)).ltrim(k('t',c),-600,-1).expire(k('t',c),TTL).exec()},
    async publics(){const all=await db.smembers('sp:pub');const out=[];for(const c of all)(await db.exists(k('r',c)))?out.push(c):await db.srem('sp:pub',c);return out},
    async publish(c,m){await db.publish(k('c',c),JSON.stringify(m))},
    async subscribe(c,f){const ch=k('c',c);let s=subs.get(ch);if(!s){subs.set(ch,s=new Set());await sub.subscribe(ch)}s.add(f);return()=>{s.delete(f);if(!s.size){subs.delete(ch);sub.unsubscribe(ch)}}}}}
const nums=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(v=>Number.isFinite(v)&&Math.abs(v)<1e5);
const newCode=()=>Array.from({length:5},()=>'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.random()*31|0]).join('');
export async function attach(wss,url){
  const store=url?await redis(url):memory();
  wss.on('connection',ws=>{
    const me={n:1+(Math.random()*2**31|0),nick:'Snail',color:0,s:[0,1,0,0],bloom:false},peers=new Map(),send=m=>ws.readyState===1&&ws.send(JSON.stringify(m));
    let code,unsub,timers=[],dirty=true,beat=0,tileAt=0,emoteAt=0,grouped=false,queue=Promise.resolve();
    const say=m=>store.publish(code,m),mine=()=>say({t:'p',p:me});
    const hear=m=>{if(m.t==='p'){if(m.p.n===me.n)return;if(!peers.has(m.p.n))dirty=true;peers.set(m.p.n,{...m.p,at:Date.now()})}
      else if(m.t==='bye'){peers.delete(m.n);if(m.n!==me.n)send({t:'toast',m:m.nick+' left'})}else send(m)};
    const leave=async()=>{if(!code)return;const c=code;code=null;timers.forEach(clearInterval);timers=[];unsub?.();peers.clear();await store.exit(c,me.n);await store.publish(c,{t:'bye',n:me.n,nick:me.nick})};
    async function join(m){await leave();let c,full=false;
      if(m.mode==='join'){c=String(m.code).toUpperCase().slice(0,5);if(!await store.meta(c))return send({t:'err',m:'No room has that code. Check it and try again.'});full=!await store.enter(c,me.n)}
      else{if(m.mode==='public')for(const p of await store.publics())if(await store.enter(p,me.n)){c=p;break}
        if(!c){do c=newCode();while(!await store.create(c,{pub:m.mode==='public',seed:1+(Math.random()*1e9|0)}));await store.enter(c,me.n)}}
      if(full)return send({t:'err',m:'That room is full (10/10).'});
      if(ws.readyState!==1)return store.exit(c,me.n);
      code=c;me.nick=String(m.nick||'Snail').slice(0,16);me.color=Number(m.color)&0xffffff;
      unsub=await store.subscribe(code,hear);const meta=await store.meta(code);
      send({t:'joined',code,you:me.n,seed:meta.seed,tiles:await store.tiles(code),pub:meta.pub});
      await say({t:'toast',m:me.nick+' joined'});await mine();
      let last='';
      timers=[setInterval(()=>{if(!code)return;const now=Date.now(),s=JSON.stringify(me);
          // publish on movement, otherwise once a second, to keep Redis use down
          if(s!==last||now-beat>1000){last=s;beat=now;mine()}
          for(const[n,p]of peers)if(now-p.at>STALE)peers.delete(n);
          const all=[me,...peers.values()];
          send({t:'snap',now,max:MAX,p:all.map(p=>[p.n,p.nick,p.color,...p.s])});
          if(!grouped&&all.length>1&&all.every(p=>p.bloom)){grouped=true;send({t:'group'})}},90),
        setInterval(()=>code&&store.enter(code,me.n),2500)];
    }
    async function on(m){
      if(m.t==='join')return join(m);if(!code)return;const now=Date.now();
      if(m.t==='s'&&nums(m.s,4))me.s=m.s.map(v=>Math.round(v*100)/100);
      else if(m.t==='tile'&&nums(m.p,3)&&now-tileAt>40&&Math.hypot(m.p[0]-me.s[0],m.p[2]-me.s[2])<6){tileAt=now;const p=[...m.p,me.color];await store.addTile(code,p);await say({t:'tile',p})}
      else if(m.t==='emote'&&[0,1,2].includes(m.e)&&now-emoteAt>800){emoteAt=now;await say({t:'emote',n:me.n,e:m.e})}
      else if(m.t==='bloom'&&!me.bloom){me.bloom=true;await say({t:'toast',m:me.nick+' reached the bloom'})}
      else if(m.t==='leave')await leave();
    }
    const run=fn=>queue=queue.then(fn).catch(e=>console.error(e.message));
    ws.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch{return}if(m)run(()=>on(m))});
    ws.on('close',()=>run(leave));ws.on('error',()=>{});
  });
}
