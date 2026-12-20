import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const base='assets/design-source/full-v3/rooms',out='public/office-assets/full-v3',calibration=JSON.parse(await fs.readFile(base+'/calibration.json','utf8')),assets=[];
for(const [room,c]of Object.entries(calibration)){
 const spec=JSON.parse(await fs.readFile(`${base}/${room}/source.json`,'utf8')),input=await fs.readFile(spec.source);if(hash(input)!==spec.sha256)throw Error('Source hash '+room);
 const {data,info}=await sharp(input).ensureAlpha().raw().toBuffer({resolveWithObject:true}),raw=Buffer.from(data),core=new Uint8Array(info.width*info.height);
 // Alpha-derived furniture matte removes diffuse generated ambient haze, preserving
 // actual opaque silhouettes and their original 3px antialiased boundary, not a box.
 for(let p=0;p<core.length;p++)if(data[p*4+3]>=250)core[p]=1;
 let l=info.width,t=info.height,r=0,b=0;
 for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){
  let keep=false;for(let dy=-3;dy<=3&&!keep;dy++)for(let dx=-3;dx<=3;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<info.width&&yy>=0&&yy<info.height&&core[yy*info.width+xx]){keep=true;break;}}
  const p=(y*info.width+x)*4;if(!keep||data[p+3]<16){raw[p]=raw[p+1]=raw[p+2]=raw[p+3]=0;}else{l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
 }
 const width=r-l+1,height=b-t+1,scale=Math.min(1228/width,800/height),w=Math.round(width*scale),h=Math.round(height*scale),left=Math.round((1536-w)/2),top=896-h;
 const cut=await sharp(raw,{raw:{width:info.width,height:info.height,channels:4}}).extract({left:l,top:t,width,height}).resize(w,h).png().toBuffer();
 const master=await sharp({create:{width:1536,height:1024,channels:4,background:'#00000000'}}).composite([{input:cut,left,top}]).png().toBuffer();
 const pivot=[left+(c.seat[0]-l)*scale,top+(c.seat[1]-t)*scale],plane=top+(c.plane-t)*scale;
 const normalized=`assets/design-exports/full-v3/rooms/${room}.png`;await fs.mkdir(path.dirname(normalized),{recursive:true});await fs.writeFile(normalized,master);
 const files=[];for(const [resolution,factor]of [['1x',.25],['2x',.5]]){const file=`${out}/rooms/${room}@${resolution}.png`,png=await sharp(master).resize(1536*factor,1024*factor).png().toBuffer();await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,png);files.push({file,width:1536*factor,height:1024*factor,pivot:pivot.map(p=>p*factor),sha256:hash(png)});}
 assets.push({key:`rooms/${room}/assembly-v3`,kind:'room',room,frame:[1536,1024],pivot,bounds:{left,top,width:w,height:h},occlusionY:plane,source:spec.source,sourceSha256:spec.sha256,normalized,normalizedSha256:hash(master),files});
 console.log(JSON.stringify({room,width:w,height:h,sourcePivot:c.seat,sourcePlane:c.plane}));
}
await fs.writeFile(out+'/rooms.json',JSON.stringify(assets,null,2)+'\n');
