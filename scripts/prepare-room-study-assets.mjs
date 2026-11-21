import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import sharp from 'sharp';

const source='assets/design-source/room-studies-v2',out='public/office-assets/room-studies-v2';
await mkdir(source,{recursive:true});await mkdir(out,{recursive:true});
// Input files are copied once from the built-in generator, then retained here.
// No alpha thresholding, matting or silhouette reconstruction is performed.
const specs=[
 {id:'mobile-board',anchor:[660,944],visibleWidth:2.3,description:'Freestanding review board with two posts and visible wheeled base'},
 {id:'pen-display',anchor:[790,963],visibleWidth:.85,description:'Desktop drawing display and stylus on its own angled stand'},
 {id:'search-kiosk',anchor:[530,1260],visibleWidth:1.1,description:'Information search touchscreen on a physically supported oak pedestal'},
 {id:'lounge-chair',anchor:[680,950],visibleWidth:1.1,description:'Independent upholstered lounge chair; estimated floor support centre'},
 {id:'coffee-machine',anchor:[680,1090],visibleWidth:.58,description:'Coffee machine and mug; tabletop support centre'},
];
const records=[];
for(const s of specs){
 const file=`${source}/${s.id}.png`,raw=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const {width,height}=raw.info;let l=width,t=height,r=-1,b=-1;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(raw.data[(y*width+x)*4+3]>=200){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
 if(r<l)throw Error('Empty asset '+s.id);
 const scale=s.visibleWidth*256/(r-l+1),w=Math.round(width*scale),h=Math.round(height*scale),left=Math.round(768-s.anchor[0]*scale),top=Math.round(1152-s.anchor[1]*scale);
 if(left<0||top<0||left+w>1536||top+h>1536)throw Error('Asset exceeds normalized frame '+s.id);
 const image=await sharp(file).resize(w,h).png().toBuffer();
 const normalized=await sharp({create:{width:1536,height:1536,channels:4,background:'#00000000'}}).composite([{input:image,left,top}]).png().toBuffer();
 await writeFile(`${out}/${s.id}@2x.png`,await sharp(normalized).resize(768,768).png().toBuffer());
 const key=`study/${s.id}`,bounds={left:left+l*scale,top:top+t*scale,width:(r-l+1)*scale,height:(b-t+1)*scale};
 const promptFile=`${source}/${s.id}-prompt.txt`,editPromptFile=s.id==='pen-display'?`${source}/pen-display-edge-edit-prompt.txt`:undefined,referenceFile=s.id==='pen-display'?`${source}/pen-display-before-edge-review.png`:undefined;
 records.push({key,kind:'furniture',frame:[1536,1536],pivot:[768,1152],bounds,source:file,sourceSha256:createHash('sha256').update(await readFile(file)).digest('hex'),file:`${out}/${s.id}@2x.png`,sha256:createHash('sha256').update(await readFile(`${out}/${s.id}@2x.png`)).digest('hex'),promptFile,promptSha256:createHash('sha256').update(await readFile(promptFile)).digest('hex'),editPromptFile,editPromptSha256:editPromptFile?createHash('sha256').update(await readFile(editPromptFile)).digest('hex'):undefined,referenceFile,referenceSha256:referenceFile?createHash('sha256').update(await readFile(referenceFile)).digest('hex'):undefined,sourceAnchor:s.anchor,visibleWidth:s.visibleWidth,registration:s.description+'; manually estimated floor/table support anchor; alpha preserved'});
}
await writeFile(`${out}/catalog.json`,JSON.stringify({version:2,assets:records},null,2)+'\n');
console.log(JSON.stringify(records.map(a=>({key:a.key,bounds:a.bounds}))));
