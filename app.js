'use strict';
const el=id=>document.getElementById(id), root=document.documentElement, audio=el('audio');
const key='quran-reader:v1';
const stored=(()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}})();
const surahNo=n=>Number.isInteger(n)&&n>=1&&n<=114?n:1;
const state={theme:stored.theme==='light'?'light':'dark',screen:'listen',read:surahNo(stored.read),listen:surahNo(stored.listen),page:Number.isInteger(stored.page)&&stored.page>=1&&stored.page<=604?stored.page:0,reciter:Number.isInteger(stored.reciter)&&stored.reciter>=0?stored.reciter:0};
let data, mushaf, pageStarts, surahStarts, choiceMode, ready=false, active=false, sequence=0, starting=false;
let downloading=null, downloads={}, downloadNote={}, deleting=false;
const save=()=>{try{localStorage.setItem(key,JSON.stringify(state))}catch{}};
const text=(id,value)=>{el(id).textContent=value};
const make=(tag,className,value)=>{const e=document.createElement(tag);if(className)e.className=className;if(value!==undefined)e.textContent=value;return e};
function theme(){root.dataset.theme=state.theme;text('theme-label',state.theme==='dark'?'Light':'Dark');document.querySelector('[name="theme-color"]').content=state.theme==='dark'?'#000000':'#f4efe4';}
el('theme').querySelector('span').id='theme-label';
el('theme').addEventListener('click',e=>{e.preventDefault();state.theme=state.theme==='light'?'dark':'light';theme();save()});theme();
function screen(target){
 if(target)history.replaceState(null,'',target==='read'?'#read':'#listen');
 state.screen=location.hash==='#read'?'read':'listen';root.dataset.screen=state.screen;
 document.querySelectorAll('[data-tab]').forEach(a=>{if(a.dataset.tab===state.screen)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 save();window.scrollTo(0,0);if(ready&&state.screen==='read')renderRead();
}
addEventListener('hashchange',()=>screen());screen(location.hash?undefined:stored.screen);
function message(value=''){text('player-message',value)}
function track(){return data.surahs[state.listen-1]}
function reciter(){return data.reciters[state.reciter]}
const pad=n=>String(n).padStart(3,'0');
const tracks=(r=reciter())=>Object.keys(r.tracks).map(Number);
const hasTrack=(n,r=reciter())=>Object.hasOwn(r.tracks,n);
function neighbor(delta,n=state.listen,r=reciter()){
 const opts=tracks(r);return delta>0?opts.find(x=>x>n):[...opts].reverse().find(x=>x<n);
}
const trackURL=(n=state.listen,r=reciter())=>r.base+pad(n)+'.mp3';
const savedURL=(n,r)=>new URL(`offline-audio/${r.id}/${pad(n)}.mp3`,location.href).href;
const audioCacheName=`quran-audio:v1:${new URL('./',location.href).pathname}`;
const audioCache=()=>caches.open(audioCacheName);
const formatGB=n=>n>=1e9?`${(n/1e9).toFixed(2)} GB`:`${Math.ceil(n/1e6)} MB`;
const savedSet=r=>downloads[r.id]||new Set();
function renderDownload(){
 if(!ready)return;
 const r=reciter(), all=tracks(r), count=savedSet(r).size, busy=downloading?.id===r.id;
 const button=el('save-audio-start'), detail=el('save-audio-detail'), progress=el('save-audio-progress'), rm=el('save-audio-remove');
 text('save-audio-size',`About ${formatGB(all.reduce((n,i)=>n+r.tracks[i],0))}`);
 detail.textContent=count===all.length?`${count} surahs saved on this device.`:`${all.length} of 114 surahs available${all.length<114?' (partial recitation)':''}. Wi-Fi recommended.`;
 button.textContent=busy?'Pause download':count===all.length?'Downloaded':count?'Resume download':all.length===114?'Download full Quran':'Download available surahs';
 button.disabled=deleting||Boolean(downloading&&!busy)||count===all.length&&!busy;
 progress.hidden=!busy&&count===0;progress.max=all.length;progress.value=count;
 rm.hidden=count===0;rm.disabled=Boolean(downloading)||deleting;
 text('save-audio-status',downloadNote[r.id]||(count>0&&count<all.length?`${count} of ${all.length} surahs saved.`:''));
}
async function refreshDownloads(){
 try{
  const keys=await (await audioCache()).keys(), next={};
  for(const r of data.reciters){const files=new Set(keys.map(k=>k.url));next[r.id]=new Set(tracks(r).filter(n=>files.has(savedURL(n,r))));}
  downloads=next;
 }catch{}
 renderDownload();
}
async function saveAudio(){
 const r=reciter();if(downloading){if(downloading.id===r.id)downloading.controller.abort();return;}
 if(!navigator.onLine){downloadNote[r.id]='Connect to Wi-Fi to download.';renderDownload();return;}
 if(!navigator.serviceWorker?.controller||!('caches' in window)){downloadNote[r.id]='Open or reload the app online once before downloading.';renderDownload();return;}
 const controller=new AbortController();downloading={id:r.id,controller};renderDownload();
 try{
  if(navigator.storage?.persist)await navigator.storage.persist().catch(()=>false);
  const cache=await audioCache();await refreshDownloads();const saved=savedSet(r);
  const todo=tracks(r).filter(n=>!saved.has(n));const left=todo.reduce((n,i)=>n+r.tracks[i],0);
  const estimate=await navigator.storage?.estimate?.().catch(()=>null);
  if(estimate?.quota>0&&estimate.quota-(estimate.usage||0)<left){downloadNote[r.id]=`Not enough browser storage. About ${formatGB(left)} still needed.`;return;}
  for(const n of todo){
   if(controller.signal.aborted)throw new DOMException('Paused','AbortError');
   downloadNote[r.id]=`Downloading ${data.surahs[n-1][0]} · ${saved.size} of ${Object.keys(r.tracks).length} saved. Keep the app open.`;renderDownload();
   const response=await fetch(trackURL(n,r),{mode:'cors',credentials:'omit',cache:'no-store',signal:controller.signal});
   if(response.status!==200||!/^audio\//i.test(response.headers.get('content-type')||''))throw Error('Invalid audio');
   await cache.put(savedURL(n,r),response);saved.add(n);
  }
  downloadNote[r.id]='Ready to play without internet.';
 }catch(error){downloadNote[r.id]=controller.signal.aborted?'Paused. Saved surahs are kept.':error.name==='QuotaExceededError'?'Storage is full. Saved surahs are kept.':'Download stopped. Saved surahs are kept; reconnect and tap Resume.';}
 finally{downloading=null;await refreshDownloads();if(!active)player();}
}
async function removeAudio(){
 if(deleting||downloading)return;
 const r=reciter();if(!confirm(`Remove offline audio for ${r.name}?`))return;
 deleting=true;renderDownload();
 try {const cache=await audioCache();for(const n of tracks(r))await cache.delete(savedURL(n,r));downloadNote[r.id]='Download removed.';}
 catch{downloadNote[r.id]='Could not remove the download. Try again.';}
 finally{deleting=false;await refreshDownloads();}
}
el('save-audio-start').addEventListener('click',saveAudio);el('save-audio-remove').addEventListener('click',removeAudio);
function media(){
 if(!('mediaSession' in navigator)||!data)return;
 try {navigator.mediaSession.metadata=new MediaMetadata({title:track()[0],artist:reciter().name,album:'Quran recitation',artwork:[{src:new URL('icon-192.png',location.href).href,sizes:'192x192',type:'image/png'},{src:new URL('icon-512.png',location.href).href,sizes:'512x512',type:'image/png'}]});navigator.mediaSession.playbackState=active?'playing':'paused'}catch{}
}
function player(){
 const [name,arabic]=track();text('listen-number',`Surah ${state.listen}`);text('listen-name',name);text('listen-arabic',arabic);text('listen-short-name',name);text('listen-reciter',reciter().name);text('short-reciter',reciter().short);
 el('prev-track').disabled=!neighbor(-1);el('next-track').disabled=!neighbor(1);
 text('flow-note',`${neighbor(1)?'Continues to the next available surah':'Last available surah'} · ${savedSet(reciter()).has(state.listen)?'Saved offline':'Online audio'}`);renderDownload();
 text('play-label',active?'Pause':'Play');el('play-icon').setAttribute('href',active?'#pause':'#play');media();
}
function stop(){++sequence;starting=false;active=false;audio.pause();player()}
async function start({retry=false}={}){
 if(!ready||starting)return;
 const id=++sequence, n=state.listen, r=reciter();starting=true;
 let useSaved=false;
 try{useSaved=Boolean(navigator.serviceWorker?.controller&&await (await audioCache()).match(savedURL(n,r)));}catch{}
 if(id!==sequence)return;starting=false;
 if(!useSaved&&!navigator.onLine){active=false;player();message('This surah is not saved. Connect to Wi-Fi to download or play it.');return}
 const url=useSaved?savedURL(n,r):trackURL(n,r);
 if(audio.getAttribute('src')!==url||retry||audio.error)audio.src=url;
 if(audio.ended)audio.currentTime=0;
 active=true;player();message('Loading recitation…');
 Promise.resolve(audio.play()).catch(e=>{
  if(id!==sequence)return;active=false;player();
  message(e.name==='NotAllowedError'?'Tap Play to continue.':navigator.onLine?'Could not play this recitation. Tap Play to try again.':'Could not play this saved recitation.');
 });
}
function selectTrack(n,r=state.reciter,play=active){
 if(!ready||!data.reciters[r]||!hasTrack(n,data.reciters[r]))return false;
 const changed=n!==state.listen||r!==state.reciter;
 if(changed){stop();audio.removeAttribute('src');audio.load();state.listen=n;state.reciter=r;save();player();}
 message();if(play)void start();return true;
}
el('play-button').addEventListener('click',()=>{if(active||starting){stop();message()}else void start()});
el('prev-track').addEventListener('click',()=>selectTrack(neighbor(-1)));el('next-track').addEventListener('click',()=>selectTrack(neighbor(1)));
audio.addEventListener('playing',()=>{if(active)message()});
audio.addEventListener('waiting',()=>{if(active)message('Buffering…')});
audio.addEventListener('error',()=>{if(!audio.getAttribute('src')||!ready)return;if(active){++sequence;active=false;player();message(navigator.onLine?'Could not play this recitation. Tap Play to try again.':'Connect to the internet to play recitation.')}});
audio.addEventListener('pause',()=>{if(active&&!audio.ended&&audio.paused){active=false;player();message()}});
audio.addEventListener('ended',()=>{if(!active)return;if(neighbor(1))selectTrack(neighbor(1),state.reciter,true);else{active=false;player();message('Reached the end of this recitation.')}});
if('mediaSession' in navigator)for(const [action,fn] of Object.entries({play:()=>start(),pause:()=>{stop();message()},stop:()=>{stop();message()},previoustrack:()=>selectTrack(neighbor(-1)),nexttrack:()=>selectTrack(neighbor(1))}))try{navigator.mediaSession.setActionHandler(action,fn)}catch{}
const totalPages=604;
function selectRead(n){state.read=surahNo(n);state.page=surahStarts[state.read-1];save();renderRead();scrollTo(0,0)}
function turnPage(delta){
 const next=state.page+delta;
 if(!ready||next<1||next>totalPages)return;
 state.page=next;state.read=pageStarts[next-1][0];save();renderRead();scrollTo(0,0);
}
function pageIndex(meta,catalogue){
 if(!Array.isArray(meta)||meta.length!==totalPages)throw Error('Invalid mushaf index');
 const offsets=[];let j=0;
 for(const chapter of catalogue.surahs){offsets.push(j);j+=chapter[2];}
 pageStarts=meta;
 mushaf=meta.map(([s,a],i)=>{
  if(!Number.isInteger(s)||!Number.isInteger(a)||a<1||a>(catalogue.surahs[s-1]?.[2]||0))throw Error('Invalid mushaf start');
  const index=offsets[s-1]+a-1;
  if(i===0&&index!==0)throw Error('Invalid first page');
  return index;
 });
 if(mushaf.some((x,i)=>i>0&&x<=mushaf[i-1]))throw Error('Invalid mushaf order');
 surahStarts=offsets.map(n=>mushaf.findLastIndex(start=>start<=n)+1);
}
let pageRequest=0;
function renderRead(){
 const [name]=data.surahs[state.read-1], page=state.page;
 text('read-name',name);el('choose-read-surah').setAttribute('aria-label',`Choose surah. Current surah: ${name}`);text('read-info',`${page} / ${totalPages}`);
 el('read-prev').disabled=page===1;el('read-next').disabled=page===totalPages;
 const request=++pageRequest, board=el('mushaf-board'), status=el('mushaf-status'), previous=el('mushaf-image'), pic=new Image(900,1287);
 previous.hidden=true;board.hidden=false;status.hidden=false;status.textContent='Opening printed page…';
 pic.id='mushaf-image';pic.alt=`Madinah Mushaf page ${page}.`;
 pic.onload=()=>{if(request!==pageRequest)return;previous.replaceWith(pic);status.hidden=true;};
 pic.onerror=()=>{if(request!==pageRequest)return;status.textContent=navigator.onLine?'This printed page could not load. Choose the surah again to retry.':'This printed page is not saved. Reconnect and use Save offline to download all 604 pages.';};
 if(!navigator.onLine){
  if(!navigator.serviceWorker?.controller){pic.onerror();return;}
  caches.open(pageCacheName).then(c=>c.match(pageURL(page))).then(hit=>{if(request!==pageRequest)return;if(hit)pic.src=pageURL(page);else pic.onerror();}).catch(()=>pic.onerror());return;
 }
 if(navigator.serviceWorker?.controller)pic.src=pageURL(page);else {
  const [pack,start,size]=pagePacks.pages[page-1];const [file,total]=pagePacks.packs[pack];
  fetch(file,{cache:'no-store',headers:{Range:`bytes=${start}-${start+size-1}`}}).then(async r=>{
   const blob=await r.blob();
   const pageBlob=r.status===206&&blob.size===size?blob.slice(0,size,'image/webp'):r.status===200&&blob.size===total?blob.slice(start,start+size,'image/webp'):null;
   if(!pageBlob)throw Error('Could not read printed page');
   if(request!==pageRequest)return;
   const tmp=URL.createObjectURL(pageBlob);pic.addEventListener('load',()=>URL.revokeObjectURL(tmp),{once:true});pic.addEventListener('error',()=>URL.revokeObjectURL(tmp),{once:true});pic.src=tmp;
  }).catch(()=>pic.onerror());
 }
}
el('read-prev').addEventListener('click',()=>turnPage(-1));el('read-next').addEventListener('click',()=>turnPage(1));
const search=el('search'), chooser=el('chooser'), choices=el('choices');
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g,'').replace(/[’'\-]/g,' ').replace(/\s+/g,' ').trim();
function fillChoices(){
 const query=fold(search.value), frag=document.createDocumentFragment();let n=0;
 const rec=choiceMode==='reciter';
 (rec?data.reciters:data.surahs).forEach((entry,i)=>{
  const j=i+1, name=rec?entry.name:entry[0];
  if(!rec&&choiceMode==='listen'&&!hasTrack(j))return;
  if(!rec&&query&&!( /^\d+$/.test(query)? Number(query)===j : (fold(name).includes(query)||fold(entry[1]).includes(query)||fold(name).replace(/ /g,'').includes(query.replace(/ /g,'')))))return;
  const button=make('button','choice');button.type='button';button.dataset.choice=String(rec?i:j);
  button.setAttribute('aria-pressed',String(rec?i===state.reciter:j===(choiceMode==='read'?state.read:state.listen)));
  if(!rec)button.append(make('span','num',j));
  button.append(make('span','',rec&&tracks(entry).length<114?`${name} (${tracks(entry).length} surahs)`:name));
  if(!rec){const arabic=make('span','arabic',entry[1]);arabic.lang='ar';arabic.dir='rtl';button.append(arabic)}
  frag.append(button);n++;
 });
 if(!n)frag.append(make('p','empty-search','No matching surahs.'));
 choices.replaceChildren(frag);choices.scrollTop=0;
}
function showChoice(mode){if(!ready)return;choiceMode=mode;text('choice-title',mode==='reciter'?'Choose reciter':'Choose surah');search.hidden=mode==='reciter';search.value='';fillChoices();chooser.showModal();el('choice-close').focus({preventScroll:true});}
search.addEventListener('input',fillChoices);el('choice-close').addEventListener('click',()=>chooser.close());
choices.addEventListener('click',e=>{const opt=e.target.closest('button[data-choice]');if(!opt)return;const n=Number(opt.dataset.choice);chooser.close();if(choiceMode==='reciter'){const r=data.reciters[n];selectTrack(hasTrack(state.listen,r)?state.listen:tracks(r)[0],n);}else if(choiceMode==='read')selectRead(n);else selectTrack(n)});
el('choose-listen-surah').addEventListener('click',()=>showChoice('listen'));el('choose-read-surah').addEventListener('click',()=>showChoice('read'));el('choose-reciter').addEventListener('click',()=>showChoice('reciter'));
// Read-page cache is separate from the versioned application shell.
const pagesDialog=el('page-download');
const pageURL=n=>new URL(`pages/${String(n).padStart(3,'0')}.webp`,location.href).href;
const pageCacheName=`quran-reader:${new URL('./',location.href).pathname}:1441-pages`;
const pageIDs=Array.from({length:totalPages},(_,i)=>i+1);
let pageSizes=[], pagePacks, savedPages=new Set(), pageDownload=null, pageNote='';
function showPageDownload(){
 const count=savedPages.size, all=count===totalPages, miB=Math.ceil(pageSizes.reduce((x,y)=>x+y,0)/1e6);
 text('page-download-size',`All ${totalPages} pages · about ${miB} MB`);
 const bar=el('page-download-progress'), b=el('page-download-start');bar.value=count;
 b.textContent=pageDownload?'Pause download':all?'All pages saved':count>0?'Download remaining pages':'Download all pages';
 b.disabled=all&&!pageDownload;
 text('page-download-note',pageNote||(all?'Ready to read offline.':`${count} of ${totalPages} pages saved. Wi-Fi recommended.`));
}
async function refreshPages(){
 try {const cache=await caches.open(pageCacheName), all=new Set((await cache.keys()).map(k=>k.url));savedPages=new Set(pageIDs.filter(n=>all.has(pageURL(n))));}catch{}
 showPageDownload();
}
async function registerWorker(){
 if(!('serviceWorker' in navigator)||!isSecureContext)return;
 try{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;offlineReady=true;connection();}catch{}
}
el('page-download-open').addEventListener('click',()=>{if(!ready)return;pagesDialog.showModal();void refreshPages();});
el('page-download-close').addEventListener('click',()=>pagesDialog.close());
el('page-download-start').addEventListener('click',async()=>{
 if(pageDownload){pageDownload.abort();return;}
 if(!navigator.onLine){pageNote='Connect to Wi-Fi to download the printed pages.';showPageDownload();return;}
 if(!navigator.serviceWorker?.controller){pageNote='Reload the app online once before downloading.';showPageDownload();return;}
 const job=new AbortController();pageDownload=job;pageNote='Preparing download…';showPageDownload();
 try{
  if(navigator.storage?.persist)await navigator.storage.persist().catch(()=>false);
  await refreshPages();const todo=pageIDs.filter(n=>!savedPages.has(n));
  const estimate=await navigator.storage?.estimate?.().catch(()=>null), needed=todo.reduce((v,n)=>v+pageSizes[n-1],0);
  if(estimate?.quota>0&&estimate.quota-(estimate.usage||0)<needed){pageNote=`Not enough browser storage. About ${Math.ceil(needed/1e6)} MB still needed.`;return;}
  const cache=await caches.open(pageCacheName);
  for(let group=0;group<pagePacks.packs.length;group++){
   if(job.signal.aborted)break;
   const pending=todo.filter(n=>pagePacks.pages[n-1][0]===group);
   if(!pending.length)continue;
   const [file,length]=pagePacks.packs[group];
   pageNote=`${savedPages.size} of ${totalPages} pages saved. Downloading part ${group+1} of ${pagePacks.packs.length}…`;showPageDownload();
   const packURL=new URL(file,location.href);packURL.searchParams.set('download','1');
   const item=await fetch(packURL,{cache:'no-store',signal:job.signal});if(item.status!==200)throw Error('Could not download printed pages');
   const pack=await item.blob();if(pack.size!==length)throw Error('Incorrect printed page pack size');
   for(const n of pending){
    if(job.signal.aborted)break;
    const [,start,size]=pagePacks.pages[n-1];
    await cache.put(pageURL(n),new Response(pack.slice(start,start+size,'image/webp')));
    savedPages.add(n);pageNote=`${savedPages.size} of ${totalPages} pages saved. Keep the app open.`;showPageDownload();
   }
  }
  if(job.signal.aborted)pageNote='Paused. Saved pages are kept.';
  else pageNote='Ready to read offline.';
 }catch(err){pageNote=job.signal.aborted?'Paused. Saved pages are kept.':err.name==='QuotaExceededError'?'Storage is full. Saved pages are kept.':'Download stopped. Saved pages are kept; reconnect to continue.';}
 finally{pageDownload=null;await refreshPages();}
});
async function checked(url, kind){const response=await fetch(url);if(!response.ok)throw Error('Could not open app data');return response[kind]();}
async function open(){
 try{
  const [meta,index,packs]=await Promise.all([checked('catalogue.json','json'),checked('mushaf-index.json','json'),checked('mushaf-packs.json','json')]);
  if(!Array.isArray(packs.pages)||packs.pages.length!==totalPages)throw Error('Invalid page packs');
  pageIndex(index,meta);pagePacks=packs;pageSizes=packs.pages.map(x=>x[2]);data=meta;if(!data.reciters[state.reciter])state.reciter=0;if(!hasTrack(state.listen))state.listen=tracks()[0];ready=true;
  if(!state.page)state.page=surahStarts[state.read-1];
  player();if(state.screen==='read'){await Promise.race([worker,new Promise(resolve=>setTimeout(resolve,1200))]);if(!navigator.serviceWorker?.controller&&'serviceWorker' in navigator)await Promise.race([new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true})),new Promise(resolve=>setTimeout(resolve,850))]);renderRead();}
  for(const id of ['play-button','choose-listen-surah','choose-reciter','choose-read-surah','page-download-open'])el(id).disabled=false;
  void refreshDownloads().then(()=>player());
 }catch{
  const error='Could not open Quran. Open the app online and reload to try again.';
  text('mushaf-status',error);message(error);
 }
}
let offlineReady=false;
const worker=registerWorker();
void open();
function connection(){const p=el('offline-status');p.hidden=navigator.onLine;text('offline-status',offlineReady?'Offline · Saved printed pages and audio are available.':'Offline · Open online once to set up offline reading.');}
addEventListener('offline',connection);addEventListener('online',()=>{connection();if(!active)message()});connection();
