import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const source='assets/design-source/room-ergonomics/seated-back-atlas.png';
const species=['cat','dog','bear','rabbit','fox','red-panda','deer','sheep','penguin','wolf','tiger','hamster','pig','hedgehog','otter','raccoon-dog'];
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const bytes=await fs.readFile(source),sourceSha256=hash(bytes),meta=await sharp(bytes).metadata();
const root='public/office-assets/full-v3';
const existing=JSON.parse(await fs.readFile(root+'/characters.json','utf8')).filter(a=>a.pose!=='sit-back');
const added=[];
for(const [index,name] of species.entries()){
 const col=index%4,row=Math.floor(index/4),left=Math.floor(meta.width*col/4),top=Math.floor(meta.height*row/4);
 const cell={left,top,width:Math.floor(meta.width*(col+1)/4)-left,height:Math.floor(meta.height*(row+1)/4)-top};
 const raw=await sharp(bytes).extract(cell).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let l=raw.info.width,t=raw.info.height,r=-1,b=-1;
 for(let y=0;y<raw.info.height;y++)for(let x=0;x<raw.info.width;x++)if(raw.data[(y*raw.info.width+x)*4+3]>=200){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
 if(r<l)throw Error('Empty rear sprite '+name);
 const crop={left:Math.max(0,l-2),top:Math.max(0,t-2),width:Math.min(raw.info.width,r+3)-Math.max(0,l-2),height:Math.min(raw.info.height,b+3)-Math.max(0,t-2)};
 // Match the incumbent seated body's total height; the new pose changes the
 // viewing direction, never the character's native proportions.
 const reference=existing.find(a=>a.species===name&&a.pose==='sit')||existing.find(a=>a.species===name&&a.pose==='type-0');
 const height=Math.round(reference.bounds.height),width=Math.round(crop.width*height/crop.height),x=Math.round((512-width)/2),y=448-height;
 const image=await sharp(bytes).extract({left:left+crop.left,top:top+crop.top,width:crop.width,height:crop.height}).resize(width,height).png().toBuffer();
 const master=await sharp({create:{width:512,height:512,channels:4,background:'#00000000'}}).composite([{input:image,left:x,top:y}]).png().toBuffer();
 const normalized=`assets/design-exports/full-v3/characters/${name}/sit-back.png`;
 await fs.mkdir(path.dirname(normalized),{recursive:true});await fs.writeFile(normalized,master);
 const files=[];
 for(const [resolution,factor]of [['1x',.25],['2x',.5]]){
  const file=`${root}/characters/${name}/sit-back@${resolution}.png`,png=await sharp(master).resize(512*factor,512*factor).png().toBuffer();
  await fs.writeFile(file,png);files.push({file,width:512*factor,height:512*factor,pivot:[256*factor,448*factor],sha256:hash(png)});
 }
 added.push({key:`characters/${name}/sit-back-v3`,kind:'character',species:name,pose:'sit-back',nativeFacing:'ne',frame:[512,512],pivot:[256,448],bounds:{left:x,top:y,width,height},source,sourceSha256,sourceComponent:{...cell,cell:index},normalized,normalizedSha256:hash(master),files});
}
await fs.writeFile(root+'/characters.json',JSON.stringify([...existing,...added],null,2)+'\n');
const referenceFiles=['cat/idle-back','cat/sit','rabbit/idle-back','rabbit/sit'].map(p=>`${root}/characters/${p}@2x.png`);
const references=await Promise.all(referenceFiles.map(async file=>({file,sha256:hash(await fs.readFile(file))})));
await fs.writeFile('assets/design-source/room-ergonomics/source.json',JSON.stringify({source,sha256:sourceSha256,tool:'built-in image_gen',prompt:'seated-back-atlas.prompt.txt',references,format:'four-by-four',species,normalization:'Separate grid cells; alpha preserved; uniform resize to incumbent seated height; original retained'},null,2)+'\n');
await import('./build-full-catalog.mjs');
console.log(JSON.stringify({rearSeatedFrames:added.length,sourceSha256}));
