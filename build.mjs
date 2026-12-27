// copies the static game into dist/ (what Vercel serves)
import {cpSync,rmSync} from 'node:fs';
const at=p=>new URL(p,import.meta.url);
rmSync(at('dist'),{recursive:true,force:true});
for(const[a,b]of[['public','public'],['public/index.html','index.html'],['src','src'],['node_modules/three/build','three'],['node_modules/three/examples/jsm','addons']])cpSync(at(a),at('dist/'+b),{recursive:true});
