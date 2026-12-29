// Generate a top-down vinyl shader offline. Static specular highlights remain
// fixed under the room lights, while a separate layer rotates with the disc.
// node tools/press.mjs
import { execFileSync } from 'node:child_process';
let seed = 127;
const rnd=()=> (seed = Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
function save(width,buffer,file,type='rgb',depth=96){
  execFileSync("convert",["-size",width+"x"+width,"-depth","8",type+":-","-quality",String(depth),"dist/assets/"+file],{input:buffer});
}
const N=1800, raw=Buffer.alloc(N*N*3), ring=Float32Array.from({length:N},rnd);
const curve=(t,d,w)=>Math.exp(-(((t-d)/w)**2));
const clamp=x=>Math.min(255,Math.max(0,x));
const gaps=[.445,.523,.608,.697,.779,.857,.949];
for(let i=0;i<N*N;i++){
 const x=(i%N+.5)*2/N-1, y=(Math.floor(i/N)+.5)*2/N-1;
 const r=Math.hypot(x,y), a=Math.atan2(y,x);
 if(r>1)continue;
 const p=r*250;
 let t=(a*180/Math.PI+360)%360;
 const light=curve(t,221,20)+.53*curve(t,234,9)+.40*curve(t,205,7)
   +.76*curve(t,48,18)+.48*curve(t,56,6)+.24*curve(t,27,8);
 const blue=.75*curve(t,322,16)+.23*curve(t,312,6)+.49*curve(t,132,16)+.29*curve(t,147,7);
 const ripple=Math.sin(5*a+2*r)*2+1.5*Math.sin(9*a)+1.1*Math.cos(16*a);
 let shine=(light*44+blue*42+4+ripple);
 const micro=Math.sin(p*4.57+1.7*Math.cos(.46*p)+Math.sin(.5*p)*.5);
 const noise=(rnd()+rnd()+rnd()-1.5);
 const grooveNoise=(ring[Math.floor(p*.9)]-.5)*.24+(ring[Math.floor(p*2.5)]-.5)*.26;
 const big=.89+.07*Math.cos(78*r)+.042*Math.sin(44*r);
 let reflect=big+grooveNoise+.24*micro+.11*Math.sin(p*8.7+2);
 let dark=7+noise*2.8+micro*4;
 for(let gap of gaps){
   if(r>gap-.009 && r<gap+.01){
    reflect=.44+.32*Math.cos((r-gap)*350)+.46*curve(r,gap+.005,.0012);
    dark=3+Math.cos((r-gap)*1800)*3+12*curve(r,gap-.005,.0013);
   }
 }
 if(r<.436||r>.954){
   dark=6+noise*1.3;
   reflect= .79+.22*Math.sin(3*a+1);
   for(let v of [.372,.378,.385,.423,.426,.433,.957,.961,.973,.977,.986,.99,.995]){
      dark+=curve(r,v,.0015)*(13+shine*.8)-curve(r,v+.002,.002)*7;
   }
   if(r>.982) reflect*=.55;
   if(r>.99) dark+=curve(r,.994,.002)*(18-18*y);
 }
 const A=dark+reflect*shine+noise*shine*.11;
 raw[3*i]=clamp(A*.98);
 raw[3*i+1]=clamp(A+blue*4+.65);
 raw[3*i+2]=clamp(A*1.033+blue*7+2.3);
}
save(N,raw,'grooves.webp','rgb',98);
const grain=Buffer.from(Array.from({length:200*200},()=>Math.floor(rnd()*255)));
save(200,grain,'grain.png','gray',80);
