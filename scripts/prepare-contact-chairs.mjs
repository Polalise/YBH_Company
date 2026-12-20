import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';
import sharp from 'sharp';
import crypto from 'node:crypto';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex'),root='public/office-assets/full-v3';
const assets=[];
for(const group of ['chairs','utilities','meeting-stool']){
const source=`assets/design-source/contact-poses/${group}.png`,bytes=await fs.readFile(source),meta=await sharp(bytes).metadata();
const names=group==='chairs'?['reading','task']:group==='utilities'?['kiosk','coffee']:['meeting-stool'];
for(const [i,name]of names.entries()){
 const part={left:Math.floor(meta.width*i/names.length),top:0,width:Math.floor(meta.width*(i+1)/names.length)-Math.floor(meta.width*i/names.length),height:meta.height};
 const trim=await sharp(await sharp(bytes).extract(part).png().toBuffer()).trim({threshold:20}).png().toBuffer({resolveWithObject:true});
 const width=group==='chairs'?320:group==='utilities'?(name==='coffee'?180:240):220,height=Math.round(trim.info.height*width/trim.info.width),left=512-width/2,top=896-height;
 const master=await sharp({create:{width:1024,height:1024,channels:4,background:'#00000000'}}).composite([{input:await sharp(trim.data).resize(width,height).png().toBuffer(),left,top}]).png().toBuffer();
 const id=group==='chairs'?'contact-chair-'+name:'contact-'+name;
 const normalized=`assets/design-exports/full-v3/${id}.png`;await fs.writeFile(normalized,master);const files=[];
 for(const [res,factor]of [['1x',.25],['2x',.5]]){const file=`${root}/${id}@${res}.png`,data=await sharp(master).resize(1024*factor,1024*factor).png().toBuffer();await fs.writeFile(file,data);files.push({file,width:1024*factor,height:1024*factor,pivot:[512*factor,896*factor],sha256:hash(data)});}
 assets.push({key:`furniture/${id}-v1`,kind:'furniture',frame:[1024,1024],pivot:[512,896],bounds:{left,top,width,height},source,sourceSha256:hash(bytes),normalized,normalizedSha256:hash(master),files});
}
}
await fs.writeFile(root+'/contact-furniture.json',JSON.stringify(assets,null,2)+'\n');await import('./build-full-catalog.mjs');
