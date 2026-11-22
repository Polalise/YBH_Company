import {assertAssetStage,assetRelativePath} from './asset-stage.mjs';
const stage=assertAssetStage(import.meta.url),register=stage.recipe==='floor-runtime-register-v4';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import sharp from 'sharp';
import path from 'node:path';

// Sprite registration, not new artwork: retain originals and their alpha; crop
// empty padding, resize proportionally, and record the measured content bounds.
const base='assets/design-source/floor-v4',out='public/office-assets/full-v3';
const manifest=JSON.parse(await fs.readFile(base+'/manifest.json','utf8'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// Carry the retained prompt text (not proof of generation intent) with each runtime PNG without changing its
// decoded pixels. Native source files remain byte-for-byte unchanged.
function promptChunk(png,prompt){
 const payload=Buffer.from('impeccable:prompt\0'+prompt,'utf8'),type=Buffer.from('tEXt');
 let crc=0xffffffff;for(const byte of Buffer.concat([type,payload])){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
 const chunk=Buffer.alloc(payload.length+12);chunk.writeUInt32BE(payload.length);type.copy(chunk,4);payload.copy(chunk,8);chunk.writeUInt32BE((crc^0xffffffff)>>>0,chunk.length-4);
 if(png.toString('ascii',png.length-8,png.length-4)!=='IEND')throw Error('PNG final chunk');
 return Buffer.concat([png.subarray(0,-12),chunk,png.subarray(-12)]);
}
const widths={
 'wall-axis-ne-v1':1.85,'wall-axis-nw-v1':1.85,
 'doorway-axis-ne-v1':3,'doorway-axis-nw-v1':3,'corner-wall-v1':3.4,
 // Architecture is sampled onto exact world planes; these are texture sampling
 // widths, not floor footprint measurements. Keep the decoded working set small.
 'cream-corridor-tile-v1':3,'oak-room-floor-v1':3,
 'outer-plinth-corner-v1':3.4,'elevator-entry-v1':2.6,
 'central-round-table-v1':2.8,'meeting-chair-front-v1':.8,'meeting-chair-back-v1':.8,'long-workbench-v1':3.4,
};
const sourcePath=value=>{if(typeof value!=='string'||!assetRelativePath(value).startsWith(base+'/'))throw Error('Floor source path refused');return value;};
const referencePath=value=>{if(typeof value!=='string')throw Error('Floor reference refused');assetRelativePath(value);if(!value.startsWith(base+'/')&&value!=='docs/design/details/13-floor-layout/c-interaction-v2.png')throw Error('Floor reference refused');return value;};
if(!Array.isArray(manifest.assets)||manifest.assets.length!==13||manifest.assets.some(a=>!a||typeof a!=='object'||Array.isArray(a)||typeof a.id!=='string'||!Object.hasOwn(widths,a.id))||new Set(manifest.assets.map(a=>a.id)).size!==13)throw Error('Fixed floor inventory required');
const replacement=JSON.parse(await fs.readFile(base+'/runtime/central-round-table-v3.json','utf8'));
if(replacement?.id!=='central-round-table-v3')throw Error('Fixed table inventory required');
// Resolve and validate every retained input before the first image/output.
const prepared=[];
for(const original of manifest.assets){
 let record=original;
 if(original.id==='central-round-table-v1'){
  const s=replacement;
  record={...original,id:s.id,source:s.source,sourceSha256:s.sha256,prompt:s.prompt,promptSha256:s.promptSha256,references:s.references};
 }
 const bytes=await fs.readFile(sourcePath(record.source));
 if(hash(bytes)!==record.sourceSha256)throw Error('Source hash '+record.id);
 const promptBytes=await fs.readFile(sourcePath(record.prompt));
 if(hash(promptBytes)!==record.promptSha256)throw Error('Floor prompt changed');
 if(!Array.isArray(record.references)||record.references.length>16)throw Error('Floor references refused');
 for(const ref of record.references)if(hash(await fs.readFile(referencePath(ref.file)))!==ref.sha256)throw Error('Floor reference changed');
 prepared.push({original,record,bytes,promptBytes});
}
const assets=[];await fs.mkdir(out+'/floor',{recursive:true});
for(const {original,record,bytes,promptBytes} of prepared){
 const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let l=info.width,t=info.height,r=-1,b=-1;
 for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]>=200){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
 if(r<l)throw Error('Missing solid content '+record.id);
 l=Math.max(0,l-2);t=Math.max(0,t-2);r=Math.min(info.width-1,r+2);b=Math.min(info.height-1,b+2);
 const width=r-l+1,height=b-t+1,widthWorld=widths[original.id],w=Math.round(widthWorld*256),h=Math.round(height*w/width);
 const extent=Math.max(w,h),frame=extent>900?2048:extent>650?1024:extent>420?768:512,left=Math.floor((frame-w)/2),top=Math.floor((frame-h)/2);
 const cut=await sharp(bytes).extract({left:l,top:t,width,height}).resize(w,h).png().toBuffer();
 const master=await sharp({create:{width:frame,height:frame,channels:4,background:'#00000000'}}).composite([{input:cut,left,top}]).png().toBuffer();
 const pivot=[left+w/2,top+h],files=[];
 for(const [resolution,factor] of [['1x',.25],['2x',.5]]){
  const file=`${out}/floor/${record.id}@${resolution}.png`,pixels=await sharp(master).resize(frame*factor,frame*factor).png().toBuffer();
  assertAssetStage(import.meta.url,path.resolve(file));
  const png=promptChunk(pixels,promptBytes.toString('utf8'));
  await fs.writeFile(file,png);files.push({file,width:frame*factor,height:frame*factor,pivot:pivot.map(n=>n*factor),sha256:hash(png)});
 }
 assets.push({key:'floor/'+record.id,kind:'floor-module',frame:[frame,frame],bounds:{left,top,width:w,height:h},pivot,
  source:record.source,sourceSha256:record.sourceSha256,prompt:record.prompt,promptSha256:record.promptSha256,references:record.references,
  registration:{version:1,method:'alpha>=200 content bounds plus 2px padding; proportional crop/resize; alpha retained',sourceCrop:{left:l,top:t,width,height},widthWorld,pivotKind:'bottom-centre; architecture surfaces use explicit planar mapping'},files});
}
await fs.writeFile(out+'/floor-assets.json',JSON.stringify(assets,null,2)+'\n');
// Only discard obsolete runtime copies; the reviewed v1/v2 native sources remain.
for(const resolution of ['1x','2x'])await fs.rm(`${out}/floor/central-round-table-v1@${resolution}.png`,{force:true});
if(register){
 const catalog=JSON.parse(await fs.readFile(out+'/catalog.json','utf8'));
 catalog.assets=[...catalog.assets.filter(a=>!a.key.startsWith('floor/')),...assets];
 const index=JSON.parse(await fs.readFile(out+'/atlas-index.json','utf8'));
 for(const a of assets)index.assets[a.key]=Object.fromEntries(a.files.map((f,i)=>[i?'2x':'1x',{image:f.file,pivot:f.pivot}]));
 await fs.writeFile(out+'/catalog.json',JSON.stringify(catalog,null,2)+'\n');
 await fs.writeFile(out+'/atlas-index.json',JSON.stringify(index,null,2)+'\n');
}
console.log(JSON.stringify({registered:register,assets:assets.length,files:assets.length*2,sourceAlpha:'preserved'}));
