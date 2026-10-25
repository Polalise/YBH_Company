import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import sharp from 'sharp';
const root='public/office-assets/runtime-v1';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const source=JSON.parse(await fs.readFile('assets/design-source/runtime-v1/manifest.json','utf8'));
const pilot=JSON.parse(await fs.readFile('public/office-assets/v1/catalog.json','utf8'));
const pilotIndex=JSON.parse(await fs.readFile('public/office-assets/v1/atlas-index.json','utf8'));
const roomNames=['plant','reading-desk','reading-chair-se','low-bookcase','desk-lamp','open-book'];
const keys=[...['bear','rabbit'].map(s=>`characters/${s}/idle-se-v1`),...roomNames.map(n=>`furniture/${n}-v1`),'architecture/oak-floor-v1','architecture/cream-wall-left-v2','architecture/cream-wall-right-v2'];
const catalog={version:'library-runtime-v1',status:'standing-runtime',animationReady:false,bodyUnitMasterPx:256,unitDisplayCssPx:64,assets:pilot.assets.filter(a=>keys.includes(a.key))};
if(catalog.assets.length!==keys.length)throw Error('Missing pilot source');
const index={version:catalog.version,maxPagePx:2048,padding:2,trim:false,rotation:false,pages:[],assets:Object.fromEntries(keys.map(k=>[k,pilotIndex.assets[k]]))};
for(const item of source.artifacts){
  const bytes=await fs.readFile(item.source);if(hash(bytes)!==item.sha256)throw Error('Source changed');
  const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  let l=info.width,t=info.height,r=0,b=0,clear=0;
  for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){const a=data[(y*info.width+x)*4+3];if(a===0)clear++;if(a>16){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);}}
  if(clear<info.width*info.height*.1)throw Error('No alpha');
  let head=0;
  for(let y=t;y<t+(b-t)*.65;y++){let run=0;for(let x=l;x<=r;x++){if(data[(y*info.width+x)*4+3]>80){run++;head=Math.max(head,run);}else run=0;}}
  const headCoreRatio=item.species==='dog'?.8:1; // Floppy ears extend beyond the face core.
  const scale=176/(head*headCoreRatio);
  let shoeLeft=info.width,shoeRight=0,leftY=0,rightY=0;
  const shoes=[];
  for(let y=Math.floor(b-(b-t)*.12);y<=b;y++)for(let x=l;x<=r;x++){const p=(y*info.width+x)*4,R=data[p],G=data[p+1],B=data[p+2];if(data[p+3]>100&&R>G*1.15&&G>B*1.08&&R<215){shoeLeft=Math.min(shoeLeft,x);shoeRight=Math.max(shoeRight,x);shoes.push([x,y]);}}
  const anchorX=(shoeLeft+shoeRight)/2;
  for(const[x,y]of shoes){if(x<=anchorX)leftY=Math.max(leftY,y);else rightY=Math.max(rightY,y);}
  const anchor=[anchorX,(leftY+rightY)/2],w=Math.round((r-l+1)*scale),h=Math.round((b-t+1)*scale);
  const left=Math.round(256-(anchor[0]-l)*scale),top=Math.round(448-(anchor[1]-t)*scale);
  if(left<10||top<10||left+w>502||top+h>502)throw Error('Frame clipping');
  const resized=await sharp(bytes).extract({left:l,top:t,width:r-l+1,height:b-t+1}).resize(w,h).toBuffer();
  const master=await sharp({create:{width:512,height:512,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite([{input:resized,left,top}]).png().toBuffer();
  const normalized=`assets/design-exports/runtime-v1/${item.species}-idle-se-v1.png`;await fs.mkdir(path.dirname(normalized),{recursive:true});await fs.writeFile(normalized,master);
  const files=[];
  for(const[name,factor]of [['1x',.25],['2x',.5]]){const file=`${root}/${item.species}-idle-se-v1@${name}.png`,out=await sharp(master).resize(512*factor,512*factor).png().toBuffer();await fs.mkdir(root,{recursive:true});await fs.writeFile(file,out);files.push({file,width:512*factor,height:512*factor,pivot:[256*factor,448*factor],sha256:hash(out)});}
  catalog.assets.push({key:item.key,kind:'character',species:item.species,action:'idle',direction:'se',frame:[512,512],pivot:[256,448],bounds:{left,top,width:w,height:h},source:item.source,sourceSha256:item.sha256,normalized,normalizedSha256:hash(master),headCoreRatio,sourceAnchor:anchor,scale,files});
}
await fs.mkdir(root,{recursive:true});await fs.writeFile(root+'/catalog.json',JSON.stringify(catalog,null,2)+'\n');
const result=spawnSync(process.execPath,['scripts/pack-runtime-assets.mjs'],{stdio:'inherit'});if(result.status!==0)throw Error('Runtime packing failed');
for(const name of (await fs.readdir(root+'/atlases')).filter(n=>n.endsWith('.json'))){
  const file=root+'/atlases/'+name,page=JSON.parse(await fs.readFile(file,'utf8')),resolution=name.includes('2x')?'2x':'1x',image=root+'/atlases/'+page.meta.image;
  index.pages.push({file,image,resolution,width:page.meta.size.w,height:page.meta.size.h,sha256:hash(await fs.readFile(image))});
  for(const frame of Object.keys(page.frames)){const key=frame.replace(/\.png$/,'').replaceAll('--','/');index.assets[key]??={};index.assets[key][resolution]={page:file,frame,pivot:catalog.assets.find(a=>a.key===key).files[resolution==='2x'?1:0].pivot};}
}
const oldPages=new Set(keys.flatMap(k=>Object.values(index.assets[k]).map(e=>e.page)));
index.pages.push(...pilotIndex.pages.filter(p=>oldPages.has(p.file)));
await fs.writeFile(root+'/atlas-index.json',JSON.stringify(index,null,2)+'\n');
console.log(JSON.stringify({runtime:catalog.assets.length,newSpecies:source.artifacts.map(a=>a.species)}));
