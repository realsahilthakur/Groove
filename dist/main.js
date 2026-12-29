import {decorate,icon} from "./icons.js";
decorate();
import * as sp from './spotify.js';
import {theme} from './palette.js';
import {songs,demoLibrary} from './demo.js';
const $=id=>document.getElementById(id);
const audio=$('audio'),row=$('collection'),modal=$('modal'),body=$('body');
const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('groove.'+key))??fallback}catch{return fallback}};
const set=(key,val)=>{try{localStorage.setItem('groove.'+key,JSON.stringify(val))}catch{}};
const defaults=songs.map(o=>o.id);
let saved=get('saved',[]),recent=get('recent',[1,2,3,4,5,6,7,8,0]);
let motion=get('motion',!matchMedia('(prefers-reduced-motion: reduce)').matches),colors=get('colors',true);
let live=false,playing=false,current=null,volume=get('volume',72),lastVolume=volume||72,shuffle=false,repeat='off',liked=false;
let recentUris=[],queue=[...defaults],visited=[],tab='recent',libraryJob=0,likeJob=0;
let start=0,clock=0,dragging=false,adjusting=false;
let active=null,browserID=null,player=null,disallows={},sdkStatus='Connecting browser audio…',preferred=null;
let syncJob=0,pollTimer,changeTimer,toastTimer,loading=false;
const deviceId=()=>active?.id||preferred?.id||browserID;
const thisTab=()=>!!browserID&&deviceId()===browserID;
const el=(tag,css,text)=>{const node=document.createElement(tag);node.className=css;if(text!=null)node.textContent=text;return node};
const format=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const cap=(v,max)=>Math.max(0,Math.min(max,v));
function toast(msg){
 $('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>$('toast').classList.remove('show'),4500);
}
function errorText(e){
 return e?.name==='TimeoutError'?'The request timed out. Check your connection.':
 e instanceof TypeError?'Could not reach Spotify. Check your connection and try again.':e?.message||'Try again in a moment.';
}
function warn(e){if(e.name!=='AbortError')toast(errorText(e))}
function button(id,name,glyph){
 const node=$(id);node.title=name;node.setAttribute('aria-label',name);
 if(glyph)node.innerHTML=icon(glyph);
}
function slider(node,v){
 node.value=v;node.style.setProperty('--pct',100*v/(Number(node.max)||1)+'%');
}
function link(node,href){
 node.removeAttribute('href');
 if(live&&href?.startsWith('https://open.spotify.com/')){
   node.href=href;node.target='_blank';node.rel='noopener noreferrer';
 }
}
function time(){
 if(!current)return 0;
 if(!live)return cap(audio.currentTime||0,current.duration);
 return cap(start+(playing?(performance.now()-clock)/1000:0),current.duration);
}
function progress(v=time()){
 if(!Number.isFinite(v))v=0;
 const max=current?.duration||0;
 $('seek').max=max||1;slider($('seek'),v);
 $('elapsed').textContent=format(v);$('duration').textContent=format(max);
 $('seek').setAttribute('aria-valuetext',format(v)+' of '+format(max));
 const deg=!current?-19:20*v/(max||1)-(playing?0:4.5);
 $('moving').style.setProperty('--ang',deg+'deg');
}
const motor=$('rotor').animate([{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],
 {duration:10000,iterations:Infinity});
motor.pause();
function renderMotor(){
 document.body.classList.toggle('playing',playing);
 document.body.classList.toggle('still',!motion);
 if(playing&&motion){
  if(motor.playState!=='running')motor.play();
 }else motor.pause();
 $('record').setAttribute('aria-label',playing?'Pause record':'Play record');
 button('play',playing?'Pause':'Play',playing?'pause':'play');
 if(!dragging)progress();
}
function showLike(){
 $('like').setAttribute('aria-pressed',liked);
 button('like',liked?'Remove from saved tracks':'Save track',liked?'saved':'plus');
 $('like').disabled=!current||current.restricted;
}
async function lookupLike(){
 const job=++likeJob;liked=false;
 if(!live)liked=saved.includes(current?.id);
 showLike();
 if(!live||!current||current.restricted)return;
 $('like').disabled=true;
 try{
  const list=await sp.api(sp.savedPath(current.uri,true));
  if(job===likeJob){liked=!!list?.[0];showLike()}
 }catch{if(job===likeJob){$('like').disabled=false;button('like','Retry checking saved status','plus');liked=null}}
}
$('like').onclick=async()=>{
 if(!current)return;
 if(liked===null){lookupLike();return}
 const track=current,next=!liked;
 $('like').disabled=true;
 try{
   if(live)await sp.api(sp.savedPath(track.uri),next?'PUT':'DELETE');
   else{
    saved=next?[track.id,...saved]:saved.filter(n=>n!==track.id);
    set('saved',saved);if(tab==='playlists')shelf(tab);
   }
   if(current?.uri===track.uri)liked=next;
   toast(next?(live?'Added to Liked Songs':'Saved in Playlists'):'Removed from saved tracks');
 }catch(e){warn(e)}finally{showLike()}
};
function highlight(){
 for(const tile of row.children)tile.classList.toggle('active',tile.dataset.uri===current?.uri&&!!current);
}
function metadata(item){
 const different=current?.uri!==item?.uri||current?.name!==item?.name||!item;
 current=item;
 if(!different)return;
 const title=item?.name||'Ready to play',artist=item?.artist||'Choose a track below',album=item?.album||'';
 for(const [id,val,url] of [['title',title,item?.link],['artist',artist,item?.artistLink],['album',album,item?.albumLink]]){
   $(id).textContent=val;$(id).title=val;link($(id),url);
 }
 $('dot').hidden=!album;
 $('title').parentElement.className=title.length>20?'long':title.length>10?'medium':'';
 $('status').textContent=item?'Now playing':'Spotify connected';
 $('art').src=item?.art||'assets/logo.svg';
 $('art').onerror=()=>{$('art').onerror=null;$('art').src='assets/logo.svg'};
 document.title=item?title+' · '+artist+' — Groove':'Groove — Vinyl Player';
 motor.currentTime=0;theme(item?.art,colors);
 highlight();lookupLike();
}
function renderVolume(){
 slider($('volume'),volume);$('volume').setAttribute('aria-valuetext',volume+'%');
 button('mute',volume?'Mute':'Unmute',volume?'volume':'mute');
}
function renderControls(){
 renderMotor();renderVolume();
 const blocked=live&&active?.is_restricted;
 const episode=current?.type==='episode';
 $('prev').disabled=!!(live&&(!current||blocked||(episode?disallows.seeking:disallows.skipping_prev)));
 $('next').disabled=!!(live&&(!current||blocked||(episode?disallows.seeking:disallows.skipping_next)));
 button('prev',episode?'Back 15 seconds':'Previous track');
 button('next',episode?'Forward 15 seconds':'Next track');
 $('seek').disabled=!current||!!disallows.seeking||!!blocked;
 $('record').disabled=$('play').disabled=!!(blocked||(playing?disallows.pausing:disallows.resuming));
 $('shuffle').disabled=!!(blocked||disallows.toggling_shuffle||!current);
 $('repeat').disabled=!!(blocked||!current||(disallows.toggling_repeat_context&&disallows.toggling_repeat_track));
 $('shuffle').setAttribute('aria-pressed',shuffle);
 $('repeat').setAttribute('aria-pressed',repeat!=='off');
 button('repeat',({off:'Repeat off',context:'Repeat all',track:'Repeat one'})[repeat],repeat==='track'?'one':'repeat');
 $('mute').disabled=$('volume').disabled=!!(live&&!thisTab()&&(blocked||active?.supports_volume===false||!deviceId()));
 const device=active||preferred;
 const label=!live||thisTab()?'This browser':device?.name||'Select device';
 $('device').querySelector('span').textContent=label;
 $('device').querySelector('i').innerHTML=icon(deviceIcon(device?.type));
 $('device').title='Playback device · '+label;
}
function deviceIcon(type){return type==='Smartphone'||type==='Tablet'?'phone':!type||type==='Computer'?'computer':'speaker'}

// The local sampler remains entirely separate from the Spotify player.
function remember(){
 if(live||!current)return;
 recent=[current.id,...recent.filter(id=>id!==current.id)];set('recent',recent);
}
async function demoStart(id,autoplay=true,recordHistory=true){
 if(live)return;
 if(recordHistory&&current&&current.id!==id)visited.push(current.id);
 audio.src=songs[id].audio;metadata(songs[id]);progress(0);
 if(autoplay){try{await audio.play()}catch(e){warn(e)}}else{playing=false;renderControls()}
}
function demoMove(forward,automatic=false){
 const id=current.id;
 if(!automatic&&queue.length===1)queue=[...defaults];
 const index=queue.indexOf(id);
 if(!forward&&visited.length){
   demoStart(visited.pop(),true,false);return;
 }
 if(automatic&&repeat==='track'){audio.currentTime=0;audio.play().catch(warn);return}
 if(shuffle&&queue.length>1){
   const others=queue.filter(track=>track!==id);
   demoStart(others[Math.floor(Math.random()*others.length)]);return;
 }
 if(automatic&&index===queue.length-1&&repeat==='off'){audio.currentTime=0;playing=false;renderMotor();return}
 demoStart(queue[(index+(forward?1:-1)+queue.length)%queue.length]);
}
audio.onplaying=()=>{if(!live){playing=true;remember();renderMotor()}};
audio.onpause=()=>{if(!live){playing=false;renderMotor()}};
audio.onended=()=>{if(!live)demoMove(true,true)};
audio.onerror=()=>{if(!live)toast('This preview couldn’t load. Choose another record.')};

// The SDK reports local transitions immediately. Web API snapshots also
// reflect remote playback, unavailable actions, and device/volume changes.
function setClock(t,running){
 start=t||0;clock=performance.now();playing=running;
}
function scheduleSync(delay=850){
 clearTimeout(changeTimer);changeTimer=setTimeout(()=>sync(),delay);
}
function deviceFeedback(p){
 if(!p){scheduleSync(400);return}
 if(!browserID||active&&active.id!==browserID){scheduleSync(350);return}
 ++syncJob;
 active={id:browserID,name:'This browser',type:'Computer',volume_percent:volume};
 disallows=p.disallows||{};shuffle=!!p.shuffle;repeat=['off','context','track'][p.repeat_mode]||'off';
 const item=sp.toItem(p.track_window?.current_track);
 if(item)item.duration=p.duration/1000;
 metadata(item);setClock(p.position/1000,!p.paused);renderControls();
}
async function sync(report=false){
 if(!live)return;
 const job=++syncJob;
 try{
  const p=await sp.api('/player?additional_types=track%2Cepisode');
  if(job!==syncJob)return;
  active=p?.device||null;if(active)preferred=null;
  if(!adjusting&&Number.isFinite(active?.volume_percent))volume=active.volume_percent;
  disallows=p?.actions?.disallows||{};repeat=p?.repeat_state||'off';shuffle=!!p?.shuffle_state;
  metadata(sp.toItem(p?.item));setClock((p?.progress_ms||0)/1000,!!p?.is_playing&&!!current);
  renderControls();
 }catch(e){if(report||!sessionStorage.getItem('groove.session')||playing)warn(e)}
 finally{
  clearTimeout(pollTimer);
  pollTimer=setTimeout(()=>{if(!document.hidden)sync()},thisTab()?30000:playing?9000:16000);
 }
}
function activate(){
 if(player)player.activateElement().catch(()=>{});
}
async function command(name,fields={},body,method='PUT'){
 if(!deviceId())throw Error('Choose a device first. Open Spotify on your phone or wait for browser audio.');
 ++syncJob;
 await sp.api(sp.playerPath(name,deviceId(),fields),method,body);
 scheduleSync();
}
async function playItem(item){
 if(!live){
   queue=item.queue?[...item.queue]:[...defaults];visited=[];
   await demoStart(item.queue?.[0]??item.id,true,!item.queue);return;
 }
 if(item.restricted){toast('Spotify can’t play this item from here.');return}
 try{
  if(thisTab())activate();
  if(!deviceId()){devices();return}
  const body=sp.playBody(item);
  // Starting a recent track should still leave a queue to skip through.
  if(item.type==='track'&&recentUris.includes(item.uri)){
    const i=recentUris.indexOf(item.uri);
    body.uris=[...recentUris.slice(i),...recentUris.slice(0,i)];
  }
  await command('play',{},body);
 }catch(e){warn(e)}
}
async function toggle(){
 try{
   if(!live){if(audio.paused)await audio.play();else audio.pause();return}
   if(!deviceId()){devices();return}
   if(!current){
    if(thisTab())activate();
    const last=(await sp.library('recent')).find(o=>!o.restricted);
    if(last){await playItem(last);return}
    toast('Choose an album or playlist to get started.');return;
   }
   if(thisTab()&&!playing)activate();
   const resume=!playing;
   await command(resume?'play':'pause');
   setClock(time(),resume);renderMotor();
 }catch(e){warn(e)}
}
$('play').onclick=$('record').onclick=toggle;
async function skip(forward){
 if(!live){demoMove(forward);return}
 if(current?.type==='episode'){seek(time()+(forward?15:-15));return}
 try{await command(forward?'next':'previous',{},null,'POST')}catch(e){warn(e)}
}
$('next').onclick=()=>skip(true);
$('prev').onclick=()=>skip(false);
$('shuffle').onclick=async()=>{
 const next=!shuffle;
 try{if(live)await command('shuffle',{state:String(next)});shuffle=next;renderControls()}catch(e){warn(e)}
};
$('repeat').onclick=async()=>{
 const modes=['off','context','track'].filter(m=>m==='off'||!disallows['toggling_repeat_'+m]);
 const next=modes[(modes.indexOf(repeat)+1)%modes.length];
 try{if(live)await command('repeat',{state:next});repeat=next;renderControls();toast($('repeat').title)}catch(e){warn(e)}
};
async function seek(v){
 if(!current||$('seek').disabled)return;
 v=cap(v,current.duration-.05);
 try{
  if(!live)audio.currentTime=v;
  else{await command('seek',{position_ms:Math.floor(v*1000)});setClock(v,playing)}
 }catch(e){warn(e)}
 finally{dragging=false;progress()}
}
$('seek').oninput=e=>{dragging=true;progress(+e.target.value)};
$('seek').onchange=e=>seek(+e.target.value);
$('seek').onpointercancel=()=>{dragging=false;progress()};
async function changeVolume(value){
 value=cap(value,100);
 try{
  if(!live){audio.volume=value/100;set('volume',value)}
  else if(thisTab()&&player)await player.setVolume(value/100);
  else await command('volume',{volume_percent:value});
  volume=value;if(volume)lastVolume=volume;
 }catch(e){warn(e);scheduleSync()}
 finally{adjusting=false;renderVolume()}
}
$('volume').oninput=e=>{
 adjusting=true;const value=+e.target.value;
 slider(e.target,value);
 if(!live)audio.volume=value/100;
};
$('volume').onchange=e=>changeVolume(+e.target.value);
$('volume').onpointercancel=()=>{adjusting=false;renderVolume()};
$('mute').onclick=()=>{if(volume)lastVolume=volume;changeVolume(volume?0:lastVolume)};
setInterval(()=>{
 if(!dragging&&playing&&!document.hidden){
  progress();
  if(live&&current&&time()>=current.duration&&!loading){
    loading=true;sync().finally(()=>setTimeout(()=>loading=false,3500));
  }
 }
},200);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&live)sync()});

// Library shelf
function pages(){
 const max=row.scrollWidth-row.clientWidth;
 $('back').disabled=row.scrollLeft<=2;
 $('forward').disabled=max-row.scrollLeft<=2;
}
row.onscroll=pages;
new ResizeObserver(pages).observe(row);
function scrollShelf(direction){
 row.scrollBy({left:direction*row.clientWidth*.91,behavior:motion?'smooth':'instant'});
}
$('back').onclick=()=>scrollShelf(-1);$('forward').onclick=()=>scrollShelf(1);
function buildCard(item){
 const tile=el('article','card');tile.dataset.uri=item.uri;
 const cover=el('button','cover');cover.setAttribute('aria-label','Play '+item.name+' by '+item.artist);
 const picture=el('img');picture.alt='';picture.loading='lazy';picture.src=item.art;
 picture.onerror=()=>{picture.onerror=null;picture.src='assets/logo.svg'};
 cover.append(picture);
 cover.onclick=()=>playItem(item);
 const info=el('div','detail');
 const track=el('strong','',item.name),author=el('small','',item.artist);
 track.title=item.name;author.title=item.artist;info.append(track,author);
 if(live&&item.link){
  const open=el('a');link(open,item.link);open.title='Open in Spotify';
  open.setAttribute('aria-label','Open '+item.name+' in Spotify');open.innerHTML=icon('spotify');info.append(open);
 }
 tile.append(cover,info);return tile;
}
async function shelf(which){
 tab=which;const job=++libraryJob;
 for(const btn of document.querySelectorAll('.tabs button')){
   btn.setAttribute('aria-selected',btn.id===tab);btn.tabIndex=btn.id===tab?0:-1;
 }
 row.setAttribute('aria-labelledby',which);row.scrollLeft=0;row.replaceChildren();
 const empty=el('div','empty','Loading your music…');row.append(empty);pages();
 try{
   const items=live?await sp.library(which):demoLibrary(which,saved,recent);
   if(job!==libraryJob)return;
   if(live&&which==='recent')recentUris=items.filter(o=>!o.restricted&&o.type==='track').map(o=>o.uri);
   if(!items.length){
     empty.textContent=({recent:'Play a track on Spotify to see it here.',albums:'Save an album on Spotify to see it here.',playlists:'Create or follow a playlist on Spotify to see it here.'})[which];
     const btn=el('button','','Refresh');btn.onclick=()=>shelf(tab);empty.append(btn);return;
   }
   row.replaceChildren(...items.map(buildCard));highlight();pages();
 }catch(e){
   if(job!==libraryJob)return;
   empty.textContent=errorText(e);
   const retry=el('button','','Retry');retry.onclick=()=>shelf(which);empty.append(retry);
 }
}
const tabs=[...document.querySelectorAll('.tabs button')];
tabs.forEach((b,i)=>{
 b.onclick=()=>shelf(b.id);
 b.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();const n=tabs[(i+(e.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length];n.focus();n.click();
 };
});

// Dialogs and account
function show(title,html){
 $('modalTitle').textContent=title;body.innerHTML=html;
 if(!modal.open)modal.showModal();
}
$('close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal){
 const b=modal.getBoundingClientRect();
 if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close();
}};
function setup(){
 if(live){
   show('Spotify connected','<p>Groove is using your Spotify library and playback devices. Disconnect to return to the demo.</p><p class="small">Your authorization is stored in this tab. You can also <a href="https://www.spotify.com/account/apps/" target="_blank" rel="noopener noreferrer">manage access on Spotify</a>.</p><button class="soft" id="disconnect">Disconnect Spotify</button>');
   $('disconnect').onclick=()=>{player?.disconnect();sp.clearSession();location.replace(sp.redirect())};
   return;
 }
 show('Connect Spotify','<p>You’re listening to demo records. To play your own music, use a Spotify Premium account.</p>'+
  '<p>Open the <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener noreferrer">Spotify Developer Dashboard</a> and create or edit an app for the Web API and Web Playback SDK.</p>'+
  '<p>Save this exact redirect URI in your app settings.</p><div class="code"><code id="uri"></code><button class="icon" id="copy" aria-label="Copy redirect URI">'+icon('copy')+'</button></div>'+
  '<form id="login"><label for="client">Spotify Client ID</label><input type="text" id="client" required pattern="[a-zA-Z0-9]{32}" spellcheck="false" autocomplete="off" placeholder="Paste your public Client ID" title="Enter the 32-character Client ID">'+
  '<p class="small">Groove remembers this ID on your device. Keep your client secret private.</p><p id="formMessage" role="status" class="small"></p>'+
  '<button type="submit" class="action signin">'+icon('spotify')+'Sign in with Spotify</button></form>');
 $('uri').textContent=sp.redirect();
 try{$('client').value=sp.clientID()}catch{}
 $('copy').onclick=async()=>{
   try{await navigator.clipboard.writeText(sp.redirect());$('copy').innerHTML=icon('check');$('formMessage').textContent='Redirect URI copied.'}
   catch{
    const selection=window.getSelection();selection.selectAllChildren($('uri'));$('formMessage').textContent='Copy the selected URI into Spotify’s redirect settings.';
   }
 };
 $('login').onsubmit=async e=>{
  e.preventDefault();const submit=e.target.querySelector('button');
  submit.disabled=true;
  try{await sp.signIn($('client').value.trim())}catch(err){$('formMessage').textContent=errorText(err);submit.disabled=false}
 };
}
$('connect').onclick=setup;
$('settings').onclick=()=>{
 show('Player settings','<label class="opt">Spin the record<input id="animate" type="checkbox"></label>'+
  '<label class="opt">Match artwork colours<input id="colors" type="checkbox"></label>'+
  '<p class="small">Use Space to play or pause, the left and right keys to seek, and M to mute.</p>'+
  (live?'<button id="manage" class="soft">Spotify connection</button>':
   '<p class="small">You’re in demo mode with nine original instrumental previews. Saved tracks appear in Playlists.</p><button id="manage" class="soft">Connect Spotify</button>'));
 $('animate').checked=motion;
 $('colors').checked=colors;
 $('animate').onchange=e=>{motion=e.target.checked;set('motion',motion);renderMotor()};
 $('colors').onchange=e=>{colors=e.target.checked;set('colors',colors);theme(current?.art,colors)};
 $('manage').onclick=setup;
};
function deviceChoice(info){
 const node=el('button','choice');
 node.classList.toggle('selected',info.is_active);
 node.innerHTML=icon(deviceIcon(info.type));
 const label=info.id===browserID?'This browser':info.name;
 node.append(el('span','',label+(info.is_restricted?' · Restricted':'')));
 if(info.is_active)node.insertAdjacentHTML('beforeend',icon('check'));
 node.disabled=!!info.is_restricted||!info.id;
 node.onclick=async()=>{
   if(info.is_active){modal.close();return}
   if(info.id===browserID)activate();
   const choices=[...body.querySelectorAll('button:enabled')];choices.forEach(b=>b.disabled=true);
   try{
    ++syncJob;
    await sp.api('/player','PUT',{device_ids:[info.id],play:playing});
    preferred=info;active=null;disallows={};
    modal.close();renderControls();toast('Playback device selected · '+label);
    scheduleSync(1200);
   }catch(e){
    if($('deviceStatus'))$('deviceStatus').textContent=errorText(e);
    else warn(e);
   }finally{choices.forEach(b=>b.disabled=false);node.disabled=!!info.is_restricted||!info.id}
 };
 return node;
}
let deviceJob=0;
async function devices(){
 if(!live){
   show('Playback device','<div class="choice selected">'+icon('computer')+'<span>This browser</span>'+icon('check')+'</div><p class="small">Demo tracks play in this browser. Connect Spotify to transfer playback to your phone, speakers or other devices.</p><button class="action" id="linkDevice">Connect Spotify</button>');
   $('linkDevice').onclick=setup;return;
 }
 show('Playback device','<p id="deviceStatus">Looking for Spotify Connect devices…</p><div id="list"></div><button id="refresh" class="soft">Refresh devices</button>');
 $('refresh').onclick=devices;
 const job=++deviceJob;
 try{
   const {devices:available}=await sp.api('/player/devices');
   if(!modal.open||job!==deviceJob||!$('list'))return;
   if(browserID&&!available.some(d=>d.id===browserID))
    available.unshift({type:'Computer',id:browserID,name:'This browser',is_active:thisTab()});
   $('deviceStatus').textContent=browserID?'Choose where to listen. Open Spotify on another device to make it available here.':sdkStatus;
   $('list').replaceChildren(...available.map(deviceChoice));
 }catch(e){if($('deviceStatus'))$('deviceStatus').textContent=errorText(e)}
}
$('device').onclick=devices;
$('full').hidden=!document.fullscreenEnabled;
$('full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{toast('Fullscreen is unavailable in this window.')}
};
document.addEventListener('fullscreenchange',()=>{
 const full=!!document.fullscreenElement;button('full',full?'Exit fullscreen':'Enter fullscreen',full?'minimize':'full');
});
document.addEventListener('keydown',e=>{
 if(modal.open||e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input,textarea,[role="tab"]'))return;
 if(e.code==='Space'&&!e.repeat&&!e.target.closest('button,a')){e.preventDefault();$('play').click()}
 if(e.key.toLowerCase()==='m')$('mute').click();
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();seek(time()+(e.key==='ArrowLeft'?-5:5))}
});

async function init(){
 audio.volume=volume/100;
 try{live=await sp.restore()}catch(e){warn(e)}
 if(!live){
   if(!audio.paused)audio.pause();
   metadata(songs[0]);audio.currentTime=14;renderControls();shelf('recent');return;
 }
 audio.pause();document.body.classList.add('live');
 $('connect').querySelector('span').textContent='Connected';$('connect').classList.add('active');
 metadata(null);renderControls();shelf('recent');sync(true);
 sp.loadBrowserPlayer({volume:volume/100,changed:deviceFeedback,
  ready:(instance,id)=>{
   player=instance;browserID=id;
   sdkStatus=id?'Browser audio is ready.':'Browser audio is offline. Select a Spotify Connect device.';
   if($('list')&&modal.open)devices();renderControls();
  },
  problem:msg=>{sdkStatus=msg;if($('deviceStatus'))$('deviceStatus').textContent=msg;else toast(msg)}
 });
}
init();
