// Sample small colour clusters locally. Select a vivid accent plus a second
// distinct hue. Keep the foreground bright and the room lighting subdued.
const limit=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
function hsl(r,g,b){
 const hi=Math.max(r,g,b), lo=Math.min(r,g,b),diff=hi-lo, l=(hi+lo)/510;
 if(!diff)return [0,0,l];
 let h=hi===r?(g-b)/diff:hi===g?2+(b-r)/diff:4+(r-g)/diff;
 return [(60*h+360)%360,diff/(255*(1-Math.abs(l*2-1))),l];
}
export function palette(bytes){
 const bins=Array.from({length:30},()=>({weight:0,x:0,y:0,sat:0}));
 for(let i=0;i<bytes.length;i+=4){
   const [h,s,l]=hsl(bytes[i],bytes[i+1],bytes[i+2]);
   if(l<.07||l>.92||s<.15||bytes[i+3]<150)continue;
   const bin=bins[Math.round(h/12)%30],w=s*(1-Math.abs(l-.48))**1.6;
   bin.weight+=w;bin.x+=w*Math.cos(h*Math.PI/180);bin.y+=w*Math.sin(h*Math.PI/180);bin.sat+=s*w;
 }
 const ranked=bins.filter(b=>b.weight>0).sort((a,b)=>b.weight-a.weight).map(b=>({h:(Math.atan2(b.y,b.x)*180/Math.PI+360)%360,s:b.sat/b.weight*100,w:b.weight}));
 if(!ranked.length||ranked[0].w<3)return {sea:'210 10% 29%',sky:'224 8% 25%',accent:'#ece9e1'};
 const {h,s,w}=ranked[0];
 const other=ranked.find(b=>Math.abs(h-b.h)>65&&Math.abs(h-b.h)<295&&b.w>w*.025);
 const cool=other||{h:(h+36)%360,s:s*.75};
 return {sea:Math.round(cool.h)+' '+limit(cool.s*1.15,30,56)+'% 30%',
   sky:Math.round(h)+' '+limit(s*.51,23,49)+'% 27%',
   accent:'hsl('+Math.round(h+(h>0&&h<22?4:0))+' '+limit(s*1.23,64,100)+'% '+(h>190&&h<285?73:65)+'%)'};
}
const defaults={sea:'191 52% 30%',sky:'15 46% 26%',accent:'#ff794e'};
const themes=new Map();
let request=0;
export async function theme(url,enabled){
 const revision=++request;
 let next=defaults;
 if(enabled&&url){
   if(!themes.has(url)){
    const img=new Image();img.crossOrigin='anonymous';img.src=url;
    try{
      await img.decode();
      const c=document.createElement('canvas');c.width=c.height=48;
      const ctx=c.getContext('2d');ctx.drawImage(img,0,0,48,48);
      themes.set(url,palette(ctx.getImageData(0,0,48,48).data));
    }catch{ /* Clear the previous record’s theme if sampling is unavailable. */ }
   }
   next=themes.get(url)||defaults;
 }
 if(request!==revision)return;
 const node=document.querySelector('.atmosphere');
 const wash=document.createElement('div');wash.className='wash';
 wash.style.setProperty('--sea',next.sea);wash.style.setProperty('--sky',next.sky);
 document.documentElement.style.setProperty('--accent',next.accent);
 node.append(wash);
 requestAnimationFrame(()=>requestAnimationFrame(()=>wash.style.opacity=1));
 setTimeout(()=>{if(revision===request){
    node.style.setProperty('--sea',next.sea);node.style.setProperty('--sky',next.sky);node.replaceChildren();
 }else wash.remove()},1250);
}
