'use strict';
const root=new URL('./',self.location.href);
const base=`quran-reader:${root.pathname}:`;
const version=base+'4';
const home=new URL('index.html',root).href;
const assets=['index.html','style.css','app.js','catalogue.json','mushaf-index.json','mushaf-packs.json','noto-naskh-arabic.ttf','font-license.txt','paper-grain.png','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png'].map(p=>new URL(p,root).href);
const shell=new Set(assets);
const pageCache=base+'1441-pages';
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets.map(url=>new Request(url,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(base)&&k!==version&&k!==pageCache).map(k=>caches.delete(k)))),self.clients.claim()])));
// Offline audio lives separately from the versioned app shell so updates keep downloads.
async function savedAudio(request){
 const cache=await caches.open(`quran-audio:v1:${root.pathname}`), cached=await cache.match(request.url);
 if(!cached)return new Response(null,{status:404});
 const range=request.headers.get('Range');
 if(!range)return new Response(cached.body,{headers:{'Content-Type':'audio/mpeg','Accept-Ranges':'bytes'}});
 const blob=await cached.blob(), match=/^bytes=(\d*)-(\d*)$/.exec(range);
 let start=match&&match[1]?Number(match[1]):Math.max(0,blob.size-Number(match?.[2])), end=match?.[1]&&match?.[2]?Math.min(blob.size-1,Number(match[2])):blob.size-1;
 if(!match||!match[1]&&!match[2]||!Number.isInteger(start)||start<0||start>end||start>=blob.size)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${blob.size}`}});
 return new Response(blob.slice(start,end+1),{status:206,headers:{'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Range':`bytes ${start}-${end}/${blob.size}`,'Content-Length':String(end-start+1)}});
}
let layout;
async function packedPage(request,u){
 const cache=await caches.open(pageCache), existing=await cache.match(request);if(existing)return existing;
 const n=Number(u.pathname.slice(-8,-5));if(n<1||n>604)return new Response(null,{status:404});
 layout=layout||caches.open(version).then(c=>c.match(new URL('mushaf-packs.json',root))).then(r=>r.json());
 const ld=await layout,[pack,start,size]=ld.pages[n-1],[file,total]=ld.packs[pack];
 const res=await fetch(new URL(file,root),{cache:'no-store',headers:{Range:`bytes=${start}-${start+size-1}`}});
 let blob;
 if(res.status===206&&res.headers.get('Content-Range')===`bytes ${start}-${start+size-1}/${total}`)blob=await res.blob();
 else if(res.status===200){const whole=await res.blob();if(whole.size!==total)return new Response(null,{status:502});blob=whole.slice(start,start+size);}
 else return new Response(null,{status:502});
 if(blob.size!==size)return new Response(null,{status:502});
 const payload=new Response(blob,{headers:{'Content-Type':'image/webp'}});
 try{await cache.put(request,payload.clone());}catch{}
 return payload;
}
self.addEventListener('fetch',e=>{
 const {request}=e,u=new URL(request.url);
 if(request.method!=='GET'||u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return;
 if(/^offline-audio\/[a-z-]+\/\d{3}\.mp3$/.test(u.pathname.slice(root.pathname.length))){e.respondWith(savedAudio(request));return;}
 const manifest=new URL('manifest.webmanifest',root).href;
 if(u.href===manifest){e.respondWith(fetch(new Request(request,{cache:'no-cache'})).then(res=>res.ok?res:Promise.reject()).catch(()=>caches.open(version).then(c=>c.match(manifest))));return;}
 const nav=request.mode==='navigate'&&(u.pathname===root.pathname||u.pathname===new URL(home).pathname);
 if(/^pages\/\d{3}\.webp$/.test(u.pathname.slice(root.pathname.length))){
  e.respondWith(packedPage(request,u).catch(()=>new Response(null,{status:503})));return;
 }
 if(!nav&&!shell.has(u.href))return;
 // Versioned atomic shell. The original audio hosts never enter this cache.
 e.respondWith(caches.open(version).then(async c=>(await c.match(nav?home:u.href))||fetch(request)));
});
