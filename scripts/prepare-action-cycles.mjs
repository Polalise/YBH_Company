import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';import sharp from 'sharp';import crypto from 'node:crypto';
import {silhouettes} from './source-silhouettes.mjs';
const dir='assets/design-source/action-cycles',root='public/office-assets/full-v3',hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const names=['cat','dog','bear','rabbit','fox','red-panda','deer','sheep','penguin','wolf','tiger','hamster','pig','hedgehog','otter','raccoon-dog'];
const sockets=[[251,216],[555,217],[855,218],[1157,226],[253,527],[568,527],[862,527],[1156,537],[250,814],[565,817],[862,817],[1155,825],[257,1105],[558,1110],[864,1105],[1154,1110]];
const source=dir+'/body-atlas.png',bytes=await fs.readFile(source),parts=await silhouettes(bytes),added=[];
for(const [i,species]of names.entries()){
 const c=parts[i],raw=await sharp(bytes).extract(c).ensureAlpha().raw().toBuffer({resolveWithObject:true});let left=c.width,right=0;
 for(let y=c.height-30;y<c.height;y++)for(let x=0;x<c.width;x++)if(raw.data[(y*c.width+x)*4+3]>=200){left=Math.min(left,x);right=Math.max(right,x);}
 const footX=c.left+(left+right)/2,footY=c.top+c.height-2,ratio=104/(footY-sockets[i][1]);
 if(ratio<.6||ratio>1.5)throw Error('Socket registration '+species);
 const width=Math.round(c.width*ratio),height=Math.round(c.height*ratio),x=Math.round(256-(footX-c.left)*ratio),y=Math.round(448-height);
 const image=await sharp(bytes).extract(c).resize(width,height).png().toBuffer();
 const master=await sharp({create:{width:512,height:512,channels:4,background:'#00000000'}}).composite([{input:image,left:x,top:y}]).png().toBuffer();
 const normalized=`assets/design-exports/full-v3/characters/${species}/work-body.png`;await fs.writeFile(normalized,master);const files=[];
 for(const [res,factor]of [['1x',.25],['2x',.5]]){const file=`${root}/characters/${species}/work-body@${res}.png`,data=await sharp(master).resize(512*factor,512*factor).png().toBuffer();await fs.writeFile(file,data);files.push({file,width:512*factor,height:512*factor,pivot:[256*factor,448*factor],sha256:hash(data)});}
 const near=[256+(sockets[i][0]-footX)*ratio,344];
 added.push({key:`characters/${species}/work-body-v3`,kind:'character',species,pose:'work-body',nativeFacing:'ne',frame:[512,512],pivot:[256,448],bounds:{left:x,top:y,width,height},landmarks:{near,far:[256-38*ratio,350],neck:[256-8*ratio,344-22*ratio],hand:[near[0]+10,416]},source,sourceSha256:hash(bytes),sourceComponent:c,normalized,normalizedSha256:hash(master),files});
}
const characters=JSON.parse(await fs.readFile(root+'/characters.json','utf8')).filter(a=>a.pose!=='work-body');await fs.writeFile(root+'/characters.json',JSON.stringify([...characters,...added],null,2)+'\n');
const coffeeSource=dir+'/coffee-empty.png',coffeeBytes=await fs.readFile(coffeeSource),trim=await sharp(coffeeBytes).trim({threshold:20}).png().toBuffer({resolveWithObject:true}),width=180,height=Math.round(trim.info.height*180/trim.info.width),left=422,top=896-height;
const master=await sharp({create:{width:1024,height:1024,channels:4,background:'#00000000'}}).composite([{input:await sharp(trim.data).resize(width,height).png().toBuffer(),left,top}]).png().toBuffer(),normalized='assets/design-exports/full-v3/action-coffee-empty.png',files=[];await fs.writeFile(normalized,master);
for(const [res,factor]of [['1x',.25],['2x',.5]]){const file=`${root}/action-coffee-empty@${res}.png`,data=await sharp(master).resize(1024*factor,1024*factor).png().toBuffer();await fs.writeFile(file,data);files.push({file,width:1024*factor,height:1024*factor,pivot:[512*factor,896*factor],sha256:hash(data)});}
await fs.writeFile(root+'/action-furniture.json',JSON.stringify([{key:'furniture/contact-coffee-empty-v2',kind:'furniture',frame:[1024,1024],pivot:[512,896],bounds:{left,top,width,height},source:coffeeSource,sourceSha256:hash(coffeeBytes),normalized,normalizedSha256:hash(master),files}],null,2)+'\n');
const records=[];for(const [source,prompt,ref]of [[dir+'/body-atlas.png',dir+'/body-atlas.prompt.txt','assets/design-source/contact-poses/reach-atlas.png'],[coffeeSource,dir+'/coffee-empty.prompt.txt','assets/design-exports/full-v3/contact-coffee.png']])records.push({source,sha256:hash(await fs.readFile(source)),prompt,tool:'built-in image_gen',selected:true,references:[{file:ref,sha256:hash(await fs.readFile(ref))}]});await fs.writeFile(dir+'/source.json',JSON.stringify({records,normalization:'Complete alpha silhouettes; measured sleeve sockets; shoulder-to-floor registration; source RGBA preserved'},null,2)+'\n');
await import('./build-full-catalog.mjs');
