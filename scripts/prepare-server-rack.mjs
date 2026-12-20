import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const source='assets/design-source/server-rack-v1.png';
if(process.argv[2])await fs.copyFile(path.resolve(process.argv[2]),source);
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const trimmed=await sharp(source).trim().resize({width:430,height:600,fit:'inside'}).png().toBuffer({resolveWithObject:true});
const left=Math.round((1024-trimmed.info.width)/2),top=896-trimmed.info.height;
const normalized=await sharp({create:{width:1024,height:1024,channels:4,background:'#00000000'}}).composite([{input:trimmed.data,left,top}]).png().toBuffer();
await fs.mkdir('assets/design-exports/full-v3/furniture',{recursive:true});
const master='assets/design-exports/full-v3/furniture/server-rack-v1.png';await fs.writeFile(master,normalized);
const key='furniture/server-rack-v1',files=[];
await fs.mkdir('public/office-assets/full-v3/furniture',{recursive:true});
for(const [resolution,size]of [['1x',256],['2x',512]]){
  const file=`public/office-assets/full-v3/furniture/server-rack-v1@${resolution}.png`;
  await sharp(normalized).resize(size,size).png().toFile(file);files.push({file,width:size,height:size,pivot:resolution==='1x'?[128,224]:[256,448],sha256:hash(await fs.readFile(file))});
}
const sourceSha256=hash(await fs.readFile(source)),reference='public/office-assets/full-v3/rooms/executing@2x.png';
await fs.writeFile('public/office-assets/full-v3/server-furniture.json',JSON.stringify([{key,kind:'furniture',source,sourceSha256,normalized:master,normalizedSha256:hash(normalized),frame:[1024,1024],pivot:[512,896],bounds:{left,top,width:trimmed.info.width,height:trimmed.info.height},nativeFacing:'se',files}],null,2)+'\n');
await fs.writeFile('assets/design-source/server-rack-v1.json',JSON.stringify({source,sha256:sourceSha256,prompt:'assets/design-source/server-rack-v1.prompt.txt',references:[{file:reference,sha256:hash(await fs.readFile(reference))}],tool:'built-in image_gen',transparent:true,selected:true},null,2)+'\n');
await import('./build-full-catalog.mjs');
console.log(JSON.stringify({key,source,files}));
