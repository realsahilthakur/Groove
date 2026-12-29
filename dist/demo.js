const list=[
 ['Afterglow','Kairo','Pacific Drift'],
 ['Out of Focus','Ellis Grey','Soft Edges'],
 ['Violet Sky','Nora Vale','Night Bloom'],
 ['Wildflowers','June Sol','In the Garden'],
 ['Slow Burn','Mira Voss','Velvet Red'],
 ['Poolside','Casa Azul','High Summer'],
 ['Sundown','The Low Roads','Westbound'],
 ['Orbit','Modus Line','Blue Hours'],
 ['Coastline','Lena Mar','Open Roads']
];
export const songs=list.map(([name,artist,album],id)=>({id,name,artist,album,duration:id?17:44,
  type:'track',uri:'demo:'+id,art:'assets/art-'+id+'.webp',audio:'assets/sample-'+id+'.mp3'}));
const mixes=[
 ['Sunset Drive',[8,0,6,1]],['Late Night',[7,2,1,4]],['Sunday Morning',[3,5,8]],
 ['Slow Jams',[4,1,0]],['Beach Club',[5,0,3,8]],['Dream State',[2,7,3]],['Golden Hour',[6,8,0]]
];
export function demoLibrary(tab,saved,history){
 if(tab==='recent')return history.map(id=>songs[id]);
 if(tab==='albums')return [0,3,8,2,5,7,4,1,6].map(id=>({...songs[id],name:songs[id].album,type:'album',queue:[id]}));
 const lists=saved.length?[['Saved tracks',saved],...mixes]:mixes;
 return lists.map(([name,queue])=>({name,queue,art:songs[queue[0]].art,type:'playlist',uri:name,artist:queue.length+(queue.length===1?' track':' tracks')}));
}
