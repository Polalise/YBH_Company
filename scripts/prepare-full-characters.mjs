import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
const base='assets/design-source/full-v3/characters',out='public/office-assets/full-v3';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// Source-alpha components, not assumed rectangular cell boundaries: antlers and
// tails can extend into an adjacent cell's transparent gutter. Originals stay intact.
function components(data,width,height){
 const labels=new Int32Array(width*height),queue=new Int32Array(width*height),parts=[];let id=0;
 for(let n=0;n<labels.length;n++){
  if(labels[n]||data[n*4+3]<64)continue;id++;let read=0,count=0,l=width,t=height,r=0,b=0;queue[count++]=n;labels[n]=id;
  while(read<count){const p=queue[read++],x=p%width,y=Math.floor(p/width);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
   for(const q of [x? p-1:-1,x+1<width?p+1:-1,y?p-width:-1,y+1<height?p+width:-1])if(q>=0&&!labels[q]&&data[q*4+3]>=64){labels[q]=id;queue[count++]=q;}
  }
  if(count>1000)parts.push({id,count,left:l,top:t,right:r,bottom:b,cx:(l+r)/2,cy:(t+b)/2});
 }
 return {labels,parts};
}
const only=process.argv[2];
const all=only?JSON.parse(await fs.readFile(out+'/characters.json','utf8')).filter(a=>a.species!==only):[];
for(const species of (await fs.readdir(base)).filter(s=>!only||s===only)){
 const spec=JSON.parse(await fs.readFile(`${base}/${species}/source.json`,'utf8')),bytes=await fs.readFile(spec.source);
 if(hash(bytes)!==spec.sha256)throw Error('Source changed '+species);
 const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true}),{labels,parts}=components(data,info.width,info.height);
 const count=spec.format==='five-by-six'?24:16,chosen=parts.sort((a,b)=>b.count-a.count).slice(0,count).sort((a,b)=>a.cy-b.cy);
 if(chosen.length!==count)throw Error(`Expected ${count} silhouettes for ${species}, got ${chosen.length}`);
 const cells=[];for(let row=0;row<count/4;row++)cells.push(...chosen.slice(row*4,row*4+4).sort((a,b)=>a.cx-b.cx));
 const idle=cells[0];let head=0;
 for(let y=idle.top;y<idle.top+(idle.bottom-idle.top)*.5;y++){let run=0;for(let x=idle.left;x<=idle.right;x++){if(labels[y*info.width+x]===idle.id){run++;head=Math.max(head,run);}else run=0;}}
 const scale=Math.min(176/(head*(species==='dog'?.8:1)),360/(idle.bottom-idle.top+1));
 const mappings=spec.format==='five-by-six'?
 [['idle-front',0],['idle-back',2],...[0,1,2,3].map(i=>['walk-front-'+i,4+i]),...[0,1,2,3].map(i=>['walk-back-'+i,12+i]),['read-0',20],['read-1',21],['type-0',22],['type-1',23]]:
 [['idle-front',0],['idle-back',1],['read-0',2],['type-0',3],...[0,1,2,3].map(i=>['walk-front-'+i,4+i]),...[0,1,2,3].map(i=>['walk-back-'+i,8+i]),['read-1',12],['type-1',13],['sit',14],['wait',15]];
 for(const [pose,index] of mappings){
  const c=cells[index],l=Math.max(0,c.left-2),t=Math.max(0,c.top-2),r=Math.min(info.width-1,c.right+2),b=Math.min(info.height-1,c.bottom+2),w=r-l+1,h=b-t+1,raw=Buffer.alloc(w*h*4);
  let sumX=0,points=0;
  for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){
   let belongs=false;for(let dy=-2;dy<=2&&!belongs;dy++)for(let dx=-2;dx<=2;dx++){const qx=x+dx,qy=y+dy;if(qx>=0&&qx<info.width&&qy>=0&&qy<info.height&&labels[qy*info.width+qx]===c.id){belongs=true;break;}}
   const p=(y*info.width+x)*4,q=((y-t)*w+x-l)*4;if(belongs&&data[p+3]>=16){for(let k=0;k<4;k++)raw[q+k]=data[p+k];
    if(y>c.top+(c.bottom-c.top)*.6&&y<c.bottom-(c.bottom-c.top)*.12&&data[p+2]>data[p+1]*1.04&&data[p+1]>=data[p]*.98&&data[p+2]<180){sumX+=x;points++;}}
  }
  const anchorX=points?sumX/points:(c.left+c.right)/2,anchorY=c.bottom;
  const width=Math.round(w*scale),height=Math.round(h*scale),left=Math.round(256-(anchorX-l)*scale),top=Math.round(448-(anchorY-t)*scale);
  if(left<0||top<0||left+width>512||top+height>512)throw Error('Frame clipping '+species+'/'+pose);
  const image=await sharp(raw,{raw:{width:w,height:h,channels:4}}).resize(width,height).png().toBuffer();
  const master=await sharp({create:{width:512,height:512,channels:4,background:'#00000000'}}).composite([{input:image,left,top}]).png().toBuffer();
  const normalized=`assets/design-exports/full-v3/characters/${species}/${pose}.png`;await fs.mkdir(path.dirname(normalized),{recursive:true});await fs.writeFile(normalized,master);
  const files=[];for(const [resolution,factor]of [['1x',.25],['2x',.5]]){const file=`${out}/characters/${species}/${pose}@${resolution}.png`,png=await sharp(master).resize(512*factor,512*factor).png().toBuffer();await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,png);files.push({file,width:512*factor,height:512*factor,pivot:[256*factor,448*factor],sha256:hash(png)});}
  const nativeFacing=(['cat','dog'].includes(species)&&!pose.startsWith('walk')&&pose!=='idle-back')?'se':pose.includes('back')?'nw':'sw';
  all.push({key:`characters/${species}/${pose}-v3`,kind:'character',species,pose,nativeFacing,frame:[512,512],pivot:[256,448],bounds:{left,top,width,height},source:spec.source,sourceSha256:spec.sha256,sourceComponent:{...c,cell:index},sourceAnchor:[anchorX,anchorY],scale,normalized,normalizedSha256:hash(master),files});
 }
 console.log(JSON.stringify({species,components:parts.length,frames:mappings.length,scale}));
}
await fs.mkdir(out,{recursive:true});await fs.writeFile(out+'/characters.json',JSON.stringify(all,null,2)+'\n');
