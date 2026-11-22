import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const root=process.cwd(),src=path.join(root,'assets/design-source/mobile-v1'),out=path.join(root,'public/office-assets/mobile-v1');
const species=['cat','rabbit','dog','bear'],rooms=['reading','executing','editing','unknown'];
const poses=['idle-front','idle-back','sit','wait','read-0','read-1','type-0','type-1',...Array.from({length:4},(_,i)=>`walk-front-${i}`),...Array.from({length:4},(_,i)=>`walk-back-${i}`)];
const assets=[],warnings=[];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const rel=p=>path.relative(root,p).replaceAll('\\','/');
await fs.mkdir(out,{recursive:true});
async function exists(p){try{await fs.access(p);return true;}catch{return false;}}
function bounds(data,w,h){let x=w,y=h,r=-1,b=-1,count=0,border=0;for(let j=0;j<h;j++)for(let i=0;i<w;i++){if(data[(j*w+i)*4+3]<=16)continue;x=Math.min(x,i);y=Math.min(y,j);r=Math.max(r,i);b=Math.max(b,j);count++;if(i<2||j<2||i>=w-2||j>=h-2)border++;}return {left:x,top:y,width:r-x+1,height:b-y+1,count,border};}
function components(data,w,h){const seen=new Uint8Array(w*h),queue=new Int32Array(w*h),parts=[];for(let n=0;n<w*h;n++){if(seen[n]||data[n*4+3]<64)continue;let read=0,count=1,l=w,t=h,r=0,b=0;queue[0]=n;seen[n]=1;while(read<count){const p=queue[read++],x=p%w,y=Math.floor(p/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);for(const q of [x?p-1:-1,x+1<w?p+1:-1,y?p-w:-1,y+1<h?p+w:-1])if(q>=0&&!seen[q]&&data[q*4+3]>=64){seen[q]=1;queue[count++]=q;}}if(count>1000)parts.push({left:l,top:t,width:r-l+1,height:b-t+1,count,cx:(l+r)/2,cy:(t+b)/2});}return parts;}
async function normalizeObject(file,dest){const input=await fs.readFile(file),{data,info}=await sharp(input).ensureAlpha().raw().toBuffer({resolveWithObject:true}),box=bounds(data,info.width,info.height);if(!box.count||box.count>info.width*info.height*.9)throw Error(`Invalid object alpha: ${file}`);const factor=Math.min(440/box.width,360/box.height),w=Math.round(box.width*factor),h=Math.round(box.height*factor),object=await sharp(input).extract({left:box.left,top:box.top,width:box.width,height:box.height}).resize(w,h).png().toBuffer(),result=await sharp({create:{width:512,height:512,channels:4,background:'#00000000'}}).composite([{input:object,left:Math.round(256-w/2),top:448-h}]).png().toBuffer();await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,result);return {source:rel(file),sourceSha256:sha(input),file:rel(dest),sha256:sha(result),width:512,height:512,sourceBounds:box,pivot:[256,448],registration:'native-alpha bbox export; seat contact calibrated in proof only'};}
async function add(key,kind,input,destination,extra={}){const buffer=await fs.readFile(input),meta=await sharp(buffer).metadata();await fs.mkdir(path.dirname(destination),{recursive:true});const result=await sharp(buffer).png().toBuffer();await fs.writeFile(destination,result);assets.push({key,kind,source:rel(input),sourceSha256:sha(buffer),file:rel(destination),sha256:sha(result),width:meta.width,height:meta.height,...extra});}
for(const animal of species){
 const portrait=path.join(src,'characters',`${animal}-portrait.png`);
 if(await exists(portrait))for(const [label,size]of [['portrait',512],['thumbnail',128]]){const dest=path.join(out,'portraits',`${animal}-${label}.png`);await fs.mkdir(path.dirname(dest),{recursive:true});const buffer=await sharp(portrait).resize(size,size,{fit:'contain',background:'#00000000'}).png().toBuffer();await fs.writeFile(dest,buffer);assets.push({key:`${label}/${animal}`,kind:label,source:rel(portrait),sourceSha256:sha(await fs.readFile(portrait)),file:rel(dest),sha256:sha(buffer),width:size,height:size});}
 const sheet=path.join(src,'characters',`${animal}-poses.png`);if(!await exists(sheet)){warnings.push(`${animal}: pose sheet not yet supplied`);continue;}
 const meta=await sharp(sheet).metadata();if(!meta.hasAlpha)throw Error(`${animal}: native transparency is missing`);
 const {data:sheetData}=await sharp(sheet).ensureAlpha().raw().toBuffer({resolveWithObject:true}),parts=components(sheetData,meta.width,meta.height).sort((a,b)=>b.count-a.count).slice(0,16).sort((a,b)=>a.cy-b.cy);
 if(parts.length!==16)throw Error(`${animal}: expected16 independent alpha silhouettes, got${parts.length}`);
 const ordered=[];for(let row=0;row<4;row++)ordered.push(...parts.slice(row*4,row*4+4).sort((a,b)=>a.cx-b.cx));
 const cells=[];
 for(let i=0;i<16;i++){const part=ordered[i],left=Math.max(0,part.left-2),top=Math.max(0,part.top-2),cw=Math.min(meta.width-left,part.width+4),ch=Math.min(meta.height-top,part.height+4),raw=await sharp(sheet).extract({left,top,width:cw,height:ch}).ensureAlpha().raw().toBuffer(),box=bounds(raw,cw,ch);if(part.left<2||part.top<2||part.left+part.width>meta.width-2||part.top+part.height>meta.height-2)warnings.push(`${animal}/${poses[i]}: source image edge contact; inspect silhouette`);cells.push({raw,box,cw,ch,sourceRect:{left,top,width:cw,height:ch}});}
 const scale=Math.min(1,Math.min(...cells.map(({box})=>Math.min(400/box.height,440/box.width))));
 for(let i=0;i<16;i++){
  const {raw,box,cw,ch,sourceRect}=cells[i],w=Math.max(1,Math.round(box.width*scale)),h=Math.max(1,Math.round(box.height*scale));
  const crop=await sharp(raw,{raw:{width:cw,height:ch,channels:4}}).extract({left:box.left,top:box.top,width:box.width,height:box.height}).resize(w,h).png().toBuffer();
  const normalized=await sharp({create:{width:512,height:512,channels:4,background:'#00000000'}}).composite([{input:crop,left:Math.round(256-w/2),top:448-h}]).png().toBuffer();
  for(const [resolution,size]of [['1x',128],['2x',256]]){const dest=path.join(out,'characters',animal,`${poses[i]}@${resolution}.png`);await fs.mkdir(path.dirname(dest),{recursive:true});const buffer=await sharp(normalized).resize(size,size).png().toBuffer();await fs.writeFile(dest,buffer);assets.push({key:`character/${animal}/${poses[i]}/${resolution}`,kind:'character',species:animal,pose:poses[i],resolution,source:rel(sheet),sourceSha256:sha(await fs.readFile(sheet)),sourceRect,extraction:'connected-alpha silhouette rectangle; source RGBA retained without masks',file:rel(dest),sha256:sha(buffer),width:size,height:size,pivot:[size/2,size*.875],anchorStatus:'estimated-bottom-center; seating and gait require visual review',alphaBounds:box,normalizationScale:scale});}
 }
}
for(const room of rooms){const file=path.join(src,'backgrounds',`${room}-background.png`);if(!await exists(file))continue;const dest=path.join(out,'backgrounds',`${room}.png`);await fs.mkdir(path.dirname(dest),{recursive:true});const buffer=await sharp(file).resize(768,576,{fit:'cover'}).png().toBuffer();await fs.writeFile(dest,buffer);assets.push({key:`background/${room}`,kind:'background',room,source:rel(file),sourceSha256:sha(await fs.readFile(file)),file:rel(dest),sha256:sha(buffer),width:768,height:576});}
for(const room of rooms.filter(r=>r!=='unknown')){await fs.rm(path.join(out,'workstations',`${room}-rear.png`),{force:true});const file=path.join(src,'workstations',`${room}-front.png`);if(await exists(file))assets.push({key:`workstation/${room}/front`,kind:'workstation',room,layer:'front',...await normalizeObject(file,path.join(out,'workstations',`${room}-front.png`))});}
const chair=path.join(src,'workstations','shared-chair.png');if(await exists(chair))assets.push({key:'workstation/shared/rear',kind:'workstation',room:'shared',layer:'rear',...await normalizeObject(chair,path.join(out,'workstations','shared-chair.png'))});
const iconDir=path.join(out,'icons');if(await exists(iconDir))for(const name of (await fs.readdir(iconDir)).filter(n=>n.endsWith('.svg'))){const file=path.join(iconDir,name),buffer=await fs.readFile(file);assets.push({key:`icon/${name.slice(0,-4)}`,kind:'icon',file:rel(file),sha256:sha(buffer),width:24,height:24,origin:'lucide-react; ISC license'});}
const catalog={version:'mobile-v1',schema:'ybh-mobile-mechanical-export/v2',recordedAt:new Date().toISOString(),generatedWith:'mechanical-export',claimedOriginalTool:'built-in image_gen',originalGeneration:'unverified',rights:'unknown',runtimeIntegration:'not-verified-this-run',poses,species,rooms,assets,warnings};
await fs.writeFile(path.join(out,'catalog.json'),JSON.stringify(catalog,null,2)+'\n');
console.log(JSON.stringify({assets:assets.length,byKind:Object.fromEntries([...new Set(assets.map(a=>a.kind))].map(k=>[k,assets.filter(a=>a.kind===k).length])),warnings},null,2));
