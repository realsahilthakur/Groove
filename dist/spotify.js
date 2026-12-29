// Spotify's browser PKCE flow. The ID is public. No client secret is used.
const scopes = [
 'streaming','user-read-email','user-read-private','user-read-playback-state',
 'user-modify-playback-state','user-read-recently-played','user-library-read',
 'user-library-modify','playlist-read-private','playlist-read-collaborative'
].join(' ');
const accounts='https://accounts.spotify.com';
const service='https://api.spotify.com/v1/me';
export const redirect=()=>new URL('/',location.origin).href;
const base64url=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
function random(n){return base64url(crypto.getRandomValues(new Uint8Array(n)))}
export const clientID=()=>localStorage.getItem('groove.app')||'';
export function clearSession(){
 sessionStorage.removeItem('groove.session');
 sessionStorage.removeItem('groove.attempt');
}
export async function signIn(id){
 if(!/^[a-z0-9]{32}$/i.test(id))throw Error('Enter the 32-character Client ID from the Spotify dashboard.');
 if(!crypto.subtle)throw Error('Open the secure HTTPS link to sign in.');
 const verifier=random(64),state=random(32);
 const challenge=base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
 const params=new URLSearchParams({client_id:id,response_type:'code',redirect_uri:redirect(),state,
    scope:scopes,code_challenge_method:'S256',code_challenge:challenge});
 localStorage.setItem('groove.app',id);
 clearSession();
 sessionStorage.setItem('groove.attempt',JSON.stringify({state,verifier,id,time:Date.now()}));
 location.assign(accounts+'/authorize?'+params);
}
async function exchange(fields,prior){
 const res=await fetch(accounts+'/api/token',{method:'POST',body:new URLSearchParams(fields),
   headers:{'Content-Type':'application/x-www-form-urlencoded'},signal:AbortSignal.timeout(16000)});
 if(!res.ok){
   if(res.status===400||res.status===401)clearSession();
   throw Error('Spotify could not authorize Groove. Reconnect and check your app’s Client ID and redirect URI.');
 }
 const {access_token,refresh_token,expires_in}=await res.json();
 if(!access_token)throw Error('Spotify did not return an access token. Reconnect to continue.');
 const info={id:fields.client_id,access:access_token,refresh:refresh_token||prior,expires:Date.now()+expires_in*1000};
 sessionStorage.setItem('groove.session',JSON.stringify(info));
 return access_token;
}
export async function restore(){
 const params=new URLSearchParams(location.search);
 if(params.has('code')||params.has('error')){
  const pending=JSON.parse(sessionStorage.getItem('groove.attempt')||'null');
  sessionStorage.removeItem('groove.attempt');
  history.replaceState(null,'',location.pathname);
  if(!pending||pending.state!==params.get('state')||Date.now()-pending.time>900000)
    throw Error('Sign-in expired or opened in a different tab. Start again here.');
  if(params.has('error'))throw Error('Spotify sign-in was cancelled. You can still play the demo.');
  await exchange({client_id:pending.id,code_verifier:pending.verifier,grant_type:'authorization_code',
   code:params.get('code'),redirect_uri:redirect()});
 }
 if(!sessionStorage.getItem('groove.session'))return false;
 await token();
 return true;
}
let refreshing;
export async function token(force=false){
 const session=JSON.parse(sessionStorage.getItem('groove.session')||'null');
 if(!session)throw Error('Reconnect to Spotify to continue.');
 if(!force && session.expires>Date.now()+60000)return session.access;
 if(!session.refresh){clearSession();throw Error('Your session ended. Reconnect to Spotify.')}
 if(!refreshing)refreshing=exchange({client_id:session.id,grant_type:'refresh_token',refresh_token:session.refresh}).finally(()=>refreshing=null);
 return refreshing;
}
let retryAt=0;
export async function api(path,method='GET',body){
 if(Date.now()<retryAt)throw Error('Spotify is limiting requests. Try again in '+Math.ceil((retryAt-Date.now())/1000)+' seconds.');
 const request=async renew=>fetch(service+path,{method,body:body?JSON.stringify(body):undefined,
   headers:{Authorization:'Bearer '+await token(renew),...(body?{'Content-Type':'application/json'}:{})},signal:AbortSignal.timeout(16000)});
 let response=await request(false);
 if(response.status===401)response=await request(true);
 if(response.status===204)return null;
 const data=await response.json().catch(()=>null);
 if(response.ok)return data;
 if(response.status===429){
   const delay=Math.max(2,Number(response.headers.get('retry-after'))||60);
   retryAt=Date.now()+delay*1000;throw Error('Spotify request limit reached. Try again in '+delay+' seconds.');
 }
 if(response.status===403)throw Error('Spotify declined this action. Check Premium, app access and device restrictions.');
 if(response.status===404)throw Error('No active player. Choose a device or start a track from the shelf.');
 if(response.status===401){clearSession();throw Error('Reconnect to Spotify to continue.')}
 throw Error(data?.error?.message||'Spotify could not complete that action. Try again.');
}
export const savedPath=(uri,check=false)=>'/library'+(check?'/contains':'')+'?uris='+encodeURIComponent(uri);
export const libraryRoutes={
 recent:'/player/recently-played?limit=40',
 playlists:'/playlists?limit=50',
 albums:'/albums?limit=50'
};
export function playerPath(command,device,fields={}){
 const query=new URLSearchParams(fields);
 if(device)query.set('device_id',device);
 return '/player/'+command+(query.size?'?'+query:'');
}
export function playBody(item){
 return item.type==='track'||item.type==='episode'?{uris:[item.uri]}:{context_uri:item.uri};
}
export function toItem(o){
 if(!o)return null;
 const album=o.album||o.show,cover=album?.images?.[0]||o.images?.[0];
 return {uri:o.uri,type:o.type,name:o.name,art:cover?.url||'assets/logo.svg',
   artist:o.artists?.map(a=>a.name).join(', ')||o.owner?.display_name||o.show?.publisher||'Spotify',
   album:album?.name||'',duration:(o.duration_ms||0)/1000,link:o.external_urls?.spotify,
   artistLink:o.artists?.[0]?.external_urls?.spotify,albumLink:album?.external_urls?.spotify,
   restricted:o.is_playable===false||o.is_local||!o.uri};
}
export async function library(tab){
 const data=await api(libraryRoutes[tab]);
 const mapped=data.items.map(o=>toItem(tab==='albums'?o?.album:tab==='recent'?o?.track:o)).filter(Boolean);
 return Array.from(new Map(mapped.map(o=>[o.uri,o])).values());
}
export function loadBrowserPlayer({volume,ready,changed,problem}){
 const fail=()=>problem('Browser audio is unavailable. Open Spotify on another device and select it here.');
 window.onSpotifyWebPlaybackSDKReady=()=>{
  const player=new window.Spotify.Player({name:'Groove · Web Player',volume,
   getOAuthToken:cb=>token().then(cb).catch(e=>problem(e.message))});
  player.addListener('ready',({device_id})=>ready(player,device_id));
  player.addListener('not_ready',()=>ready(player,null));
  player.addListener('player_state_changed',changed);
  player.addListener('autoplay_failed',()=>problem('Press play to enable audio in this tab.'));
  player.addListener('initialization_error',fail);
  player.addListener('account_error',()=>problem('Browser playback needs Spotify Premium.'));
  player.addListener('authentication_error',()=>problem('Reconnect to Spotify to refresh browser access.'));
  player.addListener('playback_error',()=>problem('This item could not play in the browser. Try another track or device.'));
  player.connect().then(ok=>{if(!ok)fail()}).catch(fail);
 };
 const sdk=document.createElement('script');
 sdk.src='https://sdk.scdn.co/spotify-player.js';sdk.async=true;sdk.onerror=fail;
 document.head.append(sdk);
}
