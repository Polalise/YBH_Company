import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
const root=process.cwd(), sourceManifest=JSON.parse(await fs.readFile('assets/design-source/manifest.json','utf8'));
const catalog={version:'first-two-rooms-v1',status:'key-pose-and-furniture-candidates',animationReady:false,bodyUnitMasterPx:256,unitDisplayCssPx:64,assets:[]};
const reviews=JSON.parse(await fs.readFile('assets/design-source/reviews.json','utf8'));
const selected=new Set(JSON.parse(await fs.readFile('assets/design-source/selection.json','utf8')).selectedKeys);
for(const item of sourceManifest.artifacts){
  if(!/^(characters|furniture|architecture)\/[a-z0-9/-]+-v\d+$/.test(item.key))throw Error('Invalid asset key');
  if(!selected.has(item.key)){
    for(const file of ['assets/design-exports/'+item.key+'.png',...['1x','2x'].map(r=>'public/office-assets/v1/'+item.key+'@'+r+'.png')])await fs.rm(file,{force:true});
    continue;
  }
  item.visualReview=reviews[item.key]||null;
  if(!item.transparent)throw Error('Not transparent: '+item.key);
  const {data,info}=await sharp(item.source).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const b=item.bounds;const isCharacter=item.kind==='character';
  let anchor=[(b.left+b.right)/2,b.bottom],scale,headWidth=null;
  const frame=isCharacter?512:(item.module==='floor'||item.object==='ivory-rug')?2048:1024;
  const pivot=[frame/2,frame*0.875];
  if(isCharacter){
    headWidth=0;
    for(let y=b.top;y<Math.floor(b.top+(b.bottom-b.top)*.65);y++){
      let run=0;for(let x=b.left;x<=b.right;x++){if(data[(y*info.width+x)*4+3]>80){run++;headWidth=Math.max(headWidth,run);}else run=0;}
    }
    if(headWidth<50)throw Error('Cannot estimate head scale '+item.key);
    const shoe=[];const start=Math.floor(b.bottom-(b.bottom-b.top)*.20);
    for(let y=start;y<=b.bottom;y++)for(let x=b.left;x<=b.right;x++){
      const p=(y*info.width+x)*4,r=data[p],g=data[p+1],blue=data[p+2];
      if(data[p+3]>100&&r>g*1.15&&g>blue*1.08&&r<215)shoe.push([x,y]);
    }
    if(shoe.length>100){
      const minX=Math.min(...shoe.map(p=>p[0])),maxX=Math.max(...shoe.map(p=>p[0])),mid=(minX+maxX)/2;
      let leftY=0,rightY=0;for(const [x,y]of shoe){if(x<=mid)leftY=Math.max(leftY,y);else rightY=Math.max(rightY,y);}
      anchor=[mid,leftY&&rightY?(leftY+rightY)/2:b.bottom];
    }
    scale=176/headWidth;
  }else{
    const w=item.sizeWorld?.[0]||1,d=item.sizeWorld?.[1]||1;
    scale=((w+d)*Math.cos(Math.PI/6)*256)/(b.right-b.left+1);
  }
  const limits=[(pivot[0]-12)/Math.max(1,anchor[0]-b.left),(frame-pivot[0]-12)/Math.max(1,b.right-anchor[0]),(pivot[1]-12)/Math.max(1,anchor[1]-b.top),(frame-pivot[1]-12)/Math.max(1,b.bottom-anchor[1])];
  const requestedScale=scale;scale=Math.min(scale,...limits);
  const crop={left:b.left,top:b.top,width:b.right-b.left+1,height:b.bottom-b.top+1};
  const resizedW=Math.max(1,Math.round(crop.width*scale)),resizedH=Math.max(1,Math.round(crop.height*scale));
  const left=Math.round(pivot[0]-(anchor[0]-b.left)*scale),top=Math.round(pivot[1]-(anchor[1]-b.top)*scale);
  if(left<0||top<0||left+resizedW>frame||top+resizedH>frame)throw Error('Frame clip '+item.key);
  const sprite=await sharp(item.source).extract(crop).resize(resizedW,resizedH).toBuffer();
  const base=await sharp({create:{width:frame,height:frame,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite([{input:sprite,left,top}]).png().toBuffer();
  const normalized='assets/design-exports/'+item.key+'.png';await fs.mkdir(path.dirname(normalized),{recursive:true});await fs.writeFile(normalized,base);
  const exported=[];
  for(const [name,factor]of [['1x',.25],['2x',.5]]){
    const file='public/office-assets/v1/'+item.key+'@'+name+'.png';await fs.mkdir(path.dirname(file),{recursive:true});
    const bytes=await sharp(base).resize(Math.round(frame*factor),Math.round(frame*factor)).png().toBuffer();await fs.writeFile(file,bytes);
    exported.push({file,width:Math.round(frame*factor),height:Math.round(frame*factor),pivot:pivot.map(n=>n*factor),sha256:crypto.createHash('sha256').update(bytes).digest('hex')});
  }
  catalog.assets.push({key:item.key,kind:item.kind,species:item.species,action:item.action,direction:item.direction,source:item.source,sourceSha256:item.sha256,normalized,normalizedSha256:crypto.createHash('sha256').update(base).digest('hex'),frame:[frame,frame],bounds:{left,top,width:resizedW,height:resizedH},pivot,sourceAnchor:anchor,headWidthSource:headWidth,scale:Number(scale.toFixed(6)),scaleClamped:scale<requestedScale-.00001,registration:'shoe-contact estimate and fixed head width; furniture bounding-box bottom-center, not calibrated footprint; review before layout use',sizeWorld:item.sizeWorld,requiresOcclusionSplit:item.requiresOcclusionSplit||false,visualReview:item.visualReview,files:exported});
}
await fs.mkdir('public/office-assets/v1',{recursive:true});await fs.writeFile('public/office-assets/v1/catalog.json',JSON.stringify(catalog,null,2)+'\n');
console.log(JSON.stringify({assets:catalog.assets.length,clamped:catalog.assets.filter(a=>a.scaleClamped).map(a=>a.key),catalog:'public/office-assets/v1/catalog.json'}));
