import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as sp from '../dist/spotify.js';
import {palette} from '../dist/palette.js';
import {songs,demoLibrary} from '../dist/demo.js';
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
const id='a'.repeat(32);
let target='';
globalThis.location={origin:'https://example.test',search:'',pathname:'/',assign:url=>target=url};
globalThis.localStorage=memory();globalThis.sessionStorage=memory();
globalThis.history={replaceState(){location.search=''}};
globalThis.fetch=()=>{throw Error('Tests should never make network requests')};
test('PKCE redirects must match and contain no private client credential',async()=>{
 await assert.rejects(sp.signIn('nope'));
 await sp.signIn(id);
 const url=new URL(target);const q=url.searchParams;
 assert.equal(url.origin,'https://accounts.spotify.com');
 assert.equal(q.get('redirect_uri'),location.origin+'/');
 assert.equal(q.get('code_challenge_method'),'S256');
 assert.ok(q.get('code_challenge').length>40);
 assert.match(q.get('scope'),/streaming/);
 assert.equal(q.has('client_secret'),false);
 location.search='?code=fake&state=unrelated';
 await assert.rejects(sp.restore(),/expired/);
 assert.equal(location.search,'');
});
test('sign in, refresh a 401 once, transfer to one device, and disconnect',async()=>{
 await sp.signIn(id);
 location.search='?code=dummy&state='+new URL(target).searchParams.get('state');
 let count=0;
 globalThis.fetch=async(url,init)=>{
   count++;
   if(count===1||count===3){
    assert.equal(url,'https://accounts.spotify.com/api/token');
    assert.equal(init.body.get('client_id'),id);
    if(count===1){
      assert.equal(init.body.get('code'),'dummy');
      assert.ok(init.body.has('code_verifier'));
    }else assert.equal(init.body.get('refresh_token'),'refresh-test');
    assert.equal(init.body.has('client_secret'),false);
    return Response.json({access_token:'mock-'+count,refresh_token:'refresh-test',expires_in:3600});
   }
   assert.equal(url,'https://api.spotify.com/v1/me/player');
   assert.equal(init.method,'PUT');
   assert.deepEqual(JSON.parse(init.body),{device_ids:['browser-1'],play:true});
   if(count===2)return new Response(null,{status:401});
   assert.equal(init.headers.Authorization,'Bearer mock-3');
   return new Response(null,{status:204});
 };
 assert.equal(await sp.restore(),true);
 assert.equal(await sp.api('/player','PUT',{device_ids:['browser-1'],play:true}),null);
 assert.equal(count,4);sp.clearSession();assert.equal(await sp.restore(),false);
});
test('device-specific routes, saved items, and playlist or track playback',()=>{
 assert.equal(sp.playerPath('seek','a b',{position_ms:75000}),'/player/seek?position_ms=75000&device_id=a+b');
 assert.equal(sp.playerPath('play',null),'/player/play');
 assert.equal(sp.savedPath('spotify:track:abc',true),'/library/contains?uris=spotify%3Atrack%3Aabc');
 assert.deepEqual(sp.playBody({uri:'spotify:album:a',type:'album'}),{context_uri:'spotify:album:a'});
 assert.deepEqual(sp.playBody({uri:'spotify:playlist:p',type:'playlist'}),{context_uri:'spotify:playlist:p'});
 assert.deepEqual(sp.playBody({uri:'spotify:track:t',type:'track'}),{uris:['spotify:track:t']});
 const song=sp.toItem({artists:[{name:'One'},{name:'Two'}],album:{name:'Three',images:[{url:'cover'}]},duration_ms:200000,uri:'spotify:track:t'});
 assert.equal(song.artist,'One, Two');assert.equal(song.duration,200);assert.equal(song.art,'cover');
 assert.equal(sp.toItem(null),null);
});
test('all local selections have valid clips, covers and playlists',()=>{
 for(const t of songs)for(const name of [t.audio,t.art])assert.ok(readFileSync('dist/'+name).length>10000);
 for(const tab of ['playlists','albums'])for(const item of demoLibrary(tab,[1,2],[]))assert.ok(item.queue.every(i=>songs[i]));
});
test('changes lighting with the image and handles empty artwork',()=>{
 const pixels=c=>Array(100).fill(c).flat();
 assert.notEqual(palette(pixels([240,30,5,255])).accent,palette(pixels([17,60,198,255])).accent);
 assert.ok(palette([]).accent);
});
