'use strict';
const root=new URL('./',self.location.href);
const base=`quran-reader:${root.pathname}:`;
const version=base+'2';
const home=new URL('index.html',root).href;
const assets=['index.html','style.css','app.js','quran-uthmani.txt','catalogue.json','noto-naskh-arabic.ttf','font-license.txt','paper-grain.png','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png'].map(p=>new URL(p,root).href);
const shell=new Set(assets);
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets.map(url=>new Request(url,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(base)&&k!==version).map(k=>caches.delete(k)))),self.clients.claim()])));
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
self.addEventListener('fetch',e=>{
 const {request}=e,u=new URL(request.url);
 if(request.method!=='GET'||u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return;
 if(/^offline-audio\/[a-z-]+\/\d{3}\.mp3$/.test(u.pathname.slice(root.pathname.length))){e.respondWith(savedAudio(request));return;}
 const nav=request.mode==='navigate'&&(u.pathname===root.pathname||u.pathname===new URL(home).pathname);
 if(!nav&&!shell.has(u.href))return;
 // Versioned atomic shell. The original audio hosts never enter this cache.
 e.respondWith(caches.open(version).then(async c=>(await c.match(nav?home:u.href))||fetch(request)));
});
