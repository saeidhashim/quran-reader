'use strict';
const el=id=>document.getElementById(id), root=document.documentElement, audio=el('audio');
const key='quran-reader:v1';
const stored=(()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}})();
const surahNo=n=>Number.isInteger(n)&&n>=1&&n<=114?n:1;
const state={theme:stored.theme==='light'?'light':'dark',screen:'listen',read:surahNo(stored.read),listen:surahNo(stored.listen),reciter:stored.reciter===1?1:0};
let data, verses, choiceMode, ready=false, active=false, sequence=0;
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
 save();window.scrollTo(0,0);
}
addEventListener('hashchange',()=>screen());screen(location.hash?undefined:stored.screen);
function message(value=''){text('player-message',value)}
function track(){return data.surahs[state.listen-1]}
function reciter(){return data.reciters[state.reciter]}
function trackURL(){return reciter().base+String(state.listen).padStart(3,'0')+'.mp3'}
function media(){
 if(!('mediaSession' in navigator)||!data)return;
 try {navigator.mediaSession.metadata=new MediaMetadata({title:track()[0],artist:reciter().name,album:'Quran recitation',artwork:[{src:new URL('icon-192.png',location.href).href,sizes:'192x192',type:'image/png'},{src:new URL('icon-512.png',location.href).href,sizes:'512x512',type:'image/png'}]});navigator.mediaSession.playbackState=active?'playing':'paused'}catch{}
}
function player(){
 const [name,arabic]=track();text('listen-number',`Surah ${state.listen}`);text('listen-name',name);text('listen-arabic',arabic);text('listen-short-name',name);text('listen-reciter',reciter().name);text('short-reciter',reciter().short);
 el('prev-track').disabled=state.listen===1;el('next-track').disabled=state.listen===114;
 text('flow-note',state.listen===114?'Last surah · Online audio':'Continues to the next surah · Online audio');
 text('play-label',active?'Pause':'Play');el('play-icon').setAttribute('href',active?'#pause':'#play');media();
}
function stop(){++sequence;active=false;audio.pause();player()}
function start({retry=false}={}){
 if(!ready)return;
 if(!navigator.onLine){active=false;player();message('Connect to the internet to play recitation. Reading still works offline.');return}
 const id=++sequence;
 if(audio.getAttribute('src')!==trackURL()||retry||audio.error){audio.src=trackURL();}
 if(audio.ended)audio.currentTime=0;
 active=true;player();message('Loading recitation…');
 Promise.resolve(audio.play()).catch(e=>{
   if(id!==sequence)return;active=false;player();
   message(e.name==='NotAllowedError'?'Tap Play to continue.':navigator.onLine?'Could not play this recitation. Tap Play to try again.':'Connect to the internet to play recitation.');
 });
}
function selectTrack(n,r=state.reciter,play=active){
 if(!ready||n<1||n>114)return;
 const changed=n!==state.listen||r!==state.reciter;
 if(changed){stop();audio.removeAttribute('src');audio.load();state.listen=n;state.reciter=r;save();player();}
 message();if(play)start();
}
el('play-button').addEventListener('click',()=>{if(active){stop();message();}else start()});
el('prev-track').addEventListener('click',()=>selectTrack(state.listen-1));el('next-track').addEventListener('click',()=>selectTrack(state.listen+1));
audio.addEventListener('playing',()=>{if(active)message()});
audio.addEventListener('waiting',()=>{if(active)message('Buffering…')});
audio.addEventListener('error',()=>{if(!audio.getAttribute('src')||!ready)return;if(active){++sequence;active=false;player();message(navigator.onLine?'Could not play this recitation. Tap Play to try again.':'Connect to the internet to play recitation.')}});
audio.addEventListener('pause',()=>{if(active&&!audio.ended&&audio.paused){active=false;player();message()}});
audio.addEventListener('ended',()=>{if(!active)return;if(state.listen<114)selectTrack(state.listen+1,state.reciter,true);else{active=false;player();message('Reached the end of the Quran.')}});
if('mediaSession' in navigator)for(const [action,fn] of Object.entries({play:()=>start(),pause:()=>{stop();message()},stop:()=>{stop();message()},previoustrack:()=>selectTrack(state.listen-1),nexttrack:()=>selectTrack(state.listen+1)}))try{navigator.mediaSession.setActionHandler(action,fn)}catch{}
function selectRead(n,scroll=true){state.read=surahNo(n);save();renderRead();if(scroll)scrollTo(0,0)}
function renderRead(){
 const [name,arabic,count]=data.surahs[state.read-1], lines=verses[state.read-1];
 text('read-name',name);text('read-arabic',arabic);text('read-info',`Surah ${state.read} · ${count} ${count===1?'ayah':'ayahs'}`);
 const list=el('ayahs'), frag=document.createDocumentFragment();list.setAttribute('aria-label',`Ayahs in ${name}`);
 // Tanzil includes the opening basmalah in the first record except in surahs 1 and 9.
 // Split its presentation only; a join with the original separating space is lossless.
 const b=verses[0][0], open=state.read!==1&&state.read!==9&&lines[0].startsWith(b+' ');
 text('basmalah',open?b:'');el('basmalah').hidden=!open;
 for(let i=0;i<lines.length;i++){
  const li=make('li','ayah'), num=make('span','num',i+1), p=make('p','words arabic',open&&i===0?lines[i].slice(b.length+1):lines[i]);
  p.lang='ar';p.dir='rtl';li.append(num,p);frag.append(li);
 }
 list.replaceChildren(frag);el('read-prev').disabled=state.read===1;el('read-next').disabled=state.read===114;
}
el('read-listen').addEventListener('click',()=>{if(ready){screen('listen');selectTrack(state.read,state.reciter,true)}});
el('read-prev').addEventListener('click',()=>selectRead(state.read-1));el('read-next').addEventListener('click',()=>selectRead(state.read+1));
const search=el('search'), chooser=el('chooser'), choices=el('choices');
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g,'').replace(/[’'\-]/g,' ').replace(/\s+/g,' ').trim();
function fillChoices(){
 const query=fold(search.value), frag=document.createDocumentFragment();let n=0;
 const rec=choiceMode==='reciter';
 (rec?data.reciters:data.surahs).forEach((entry,i)=>{
  const j=i+1, name=rec?entry.name:entry[0];
  if(!rec&&query&&!( /^\d+$/.test(query)? Number(query)===j : (fold(name).includes(query)||fold(entry[1]).includes(query)||fold(name).replace(/ /g,'').includes(query.replace(/ /g,'')))))return;
  const button=make('button','choice');button.type='button';button.dataset.choice=String(rec?i:j);
  button.setAttribute('aria-pressed',String(rec?i===state.reciter:j===(choiceMode==='read'?state.read:state.listen)));
  if(!rec)button.append(make('span','num',j));
  button.append(make('span','',name));
  if(!rec){const arabic=make('span','arabic',entry[1]);arabic.lang='ar';arabic.dir='rtl';button.append(arabic)}
  frag.append(button);n++;
 });
 if(!n)frag.append(make('p','empty-search','No matching surahs.'));
 choices.replaceChildren(frag);choices.scrollTop=0;
}
function showChoice(mode){if(!ready)return;choiceMode=mode;text('choice-title',mode==='reciter'?'Choose reciter':'Choose surah');search.hidden=mode==='reciter';search.value='';fillChoices();chooser.showModal();el('choice-close').focus({preventScroll:true});}
search.addEventListener('input',fillChoices);el('choice-close').addEventListener('click',()=>chooser.close());
choices.addEventListener('click',e=>{const opt=e.target.closest('button[data-choice]');if(!opt)return;const n=Number(opt.dataset.choice);chooser.close();if(choiceMode==='reciter')selectTrack(state.listen,n);else if(choiceMode==='read')selectRead(n);else selectTrack(n)});
el('choose-listen-surah').addEventListener('click',()=>showChoice('listen'));el('choose-read-surah').addEventListener('click',()=>showChoice('read'));el('choose-reciter').addEventListener('click',()=>showChoice('reciter'));
function parse(src,meta){
 const grouped=Array.from({length:114},()=>[]);
 for(const line of src.split(/\r?\n/)){
  if(!line||line.startsWith('#'))continue;
  const match=/^(\d+)\|(\d+)\|(.+)$/u.exec(line);
  if(!match)throw Error('Invalid ayah');
  const [,s,a,t]=match, group=grouped[Number(s)-1];
  if(!group||group.length+1!==Number(a))throw Error('Invalid ayah sequence');
  group.push(t);
 }
 if(meta.surahs.length!==114||grouped.some((list,i)=>list.length!==meta.surahs[i][2])||grouped.reduce((n,v)=>n+v.length,0)!==6236)throw Error('Incomplete Quran text');
 return grouped;
}
async function checked(url, kind){const response=await fetch(url);if(!response.ok)throw Error('Could not open app data');return response[kind]();}
async function open(){
 try{
  const [meta,raw]=await Promise.all([checked('catalogue.json','json'),checked('quran-uthmani.txt','text')]);
  verses=parse(raw,meta);data=meta;ready=true;player();renderRead();
  for(const id of ['play-button','choose-listen-surah','choose-reciter','choose-read-surah','read-listen'])el(id).disabled=false;
 }catch{
  const error='Could not open Quran. Open the app online and reload to try again.';
  el('ayahs').replaceChildren(make('li','read-loading',error));message(error);
 }
}
void open();
let offlineReady=false;
function connection(){const p=el('offline-status');p.hidden=navigator.onLine;text('offline-status',offlineReady?'Offline · Quran text is available. Audio needs internet.':'Offline · Open online once to set up offline reading.');}
addEventListener('offline',connection);addEventListener('online',()=>{connection();if(!active)message()});connection();
if('serviceWorker' in navigator&&isSecureContext){navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{offlineReady=true;connection()}).catch(()=>{});}
