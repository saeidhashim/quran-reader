'use strict';
const root=new URL('./',self.location.href);
const base=`quran-reader:${root.pathname}:`;
const version=base+'1';
const home=new URL('index.html',root).href;
const assets=['index.html','style.css','app.js','quran-uthmani.txt','catalogue.json','noto-naskh-arabic.ttf','font-license.txt','paper-grain.png','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png'].map(p=>new URL(p,root).href);
const shell=new Set(assets);
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets.map(url=>new Request(url,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(base)&&k!==version).map(k=>caches.delete(k)))),self.clients.claim()])));
self.addEventListener('fetch',e=>{
 const {request}=e,u=new URL(request.url);
 if(request.method!=='GET'||u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return;
 const nav=request.mode==='navigate'&&(u.pathname===root.pathname||u.pathname===new URL(home).pathname);
 if(!nav&&!shell.has(u.href))return;
 // Versioned atomic shell. The original audio hosts never enter this cache.
 e.respondWith(caches.open(version).then(async c=>(await c.match(nav?home:u.href))||fetch(request)));
});
