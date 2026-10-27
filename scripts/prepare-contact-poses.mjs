import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const dir='assets/design-source/contact-poses',root='public/office-assets/full-v3';
const names=['cat','dog','bear','rabbit','fox','red-panda','deer','sheep','penguin','wolf','tiger','hamster','pig','hedgehog','otter','raccoon-dog'];
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
// Generated grids are visual guides, not exact cell boundaries. Segment whole
// alpha-connected silhouettes so a paw/antler/foot can never be cut by a grid.
async function silhouettes(bytes){
 const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true}),w=info.width,h=info.height,seen=new Uint8Array(w*h),parts=[];
 for(let start=0;start<w*h;start++){
  if(seen[start]||data[start*4+3]<200)continue;
  const queue=[start];seen[start]=1;let l=w,t=h,r=0,b=0;
  for(let j=0;j<queue.length;j++){
   const k=queue[j],x=k%w,y=Math.floor(k/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
   for(const n of [k-1,k+1,k-w,k+w])if(n>=0&&n<w*h&&!seen[n]&&Math.abs(n%w-x)<=1&&data[n*4+3]>=200){seen[n]=1;queue.push(n);}
  }
  if(queue.length>1500)parts.push({left:Math.max(0,l-2),top:Math.max(0,t-2),width:Math.min(w,r+3)-Math.max(0,l-2),height:Math.min(h,b+3)-Math.max(0,t-2),area:queue.length});
 }
 const largest=parts.sort((a,b)=>b.area-a.area).slice(0,16).sort((a,b)=>(a.top+a.height/2)-(b.top+b.height/2));
 if(largest.length!==16)throw Error('Expected 16 complete silhouettes, got '+largest.length);
 return [0,1,2,3].flatMap(row=>largest.slice(row*4,row*4+4).sort((a,b)=>a.left+a.width/2-b.left-b.width/2));
}
// Authored anatomical landmarks in each source cell (not alpha/ear bounds).
const hips=[[184,275],[185,278],[184,282],[187,283],[189,278],[188,280],[185,277],[187,280],[186,270],[188,278],[187,280],[187,279],[187,280],[188,280],[190,280],[188,280]];
const necks=[178,178,185,194,180,181,185,192,173,185,183,181,177,187,177,183];
const paws=[[288,210],[285,214],[282,217],[285,217],[290,213],[287,213],[286,216],[284,219],[288,211],[286,211],[289,214],[285,216],[286,215],[287,215],[287,211],[286,214]];
const existing=JSON.parse(await fs.readFile(root+'/characters.json','utf8')).filter(a=>!['desk-back','reach-back','sit-back'].includes(a.pose));
const added=[],sources=[];
for(const pose of ['desk-back','reach-back','sit-back']){
 const source=pose==='sit-back'?'assets/design-source/room-ergonomics/seated-back-atlas.png':dir+'/'+(pose==='desk-back'?'desk':'reach')+'-atlas.png';
 let bytes;try{bytes=await fs.readFile(source);}catch(e){if(e.code==='ENOENT')continue;throw e;}
 const meta=await sharp(bytes).metadata(),parts=await silhouettes(bytes);
 for(const [i,name]of names.entries()){
  const left=Math.floor(meta.width*(i%4)/4),top=Math.floor(meta.height*Math.floor(i/4)/4);
  const cell=parts[i];
  const raw=await sharp(bytes).extract(cell).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  let l=cell.width,t=cell.height,r=-1,b=-1;
  for(let y=0;y<cell.height;y++)for(let x=0;x<cell.width;x++)if(raw.data[(y*cell.width+x)*4+3]>=200){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
  if(r<l)throw Error('Empty contact sprite '+name);
  l=Math.max(0,l-1);t=Math.max(0,t-1);r=Math.min(cell.width-1,r+1);b=Math.min(cell.height-1,b+1);
  const desk=pose!=='reach-back',calm=pose==='sit-back',sourceHip=calm?[190,290]:hips[i],sourceNeck=calm?200:necks[i];
  const hip=[sourceHip[0]+left-cell.left,sourceHip[1]+top-cell.top],ratio=desk?80/(sourceHip[1]-sourceNeck):.9;
  const width=Math.round((r-l+1)*ratio),height=Math.round((b-t+1)*ratio);
  const pivot=desk?[256,360]:[256,448];
  const x=desk?Math.round(256-(hip[0]-l)*ratio):Math.round(256-width/2),y=desk?Math.round(360-(hip[1]-t)*ratio):448-height;
  const png=await sharp(bytes).extract({left:cell.left+l,top:cell.top+t,width:r-l+1,height:b-t+1}).resize(width,height).png().toBuffer();
  const master=await sharp({create:{width:512,height:512,channels:4,background:'#00000000'}}).composite([{input:png,left:x,top:y}]).png().toBuffer();
  const normalized=`assets/design-exports/full-v3/characters/${name}/${pose}.png`;
  await fs.mkdir(path.dirname(normalized),{recursive:true});await fs.writeFile(normalized,master);
  const files=[];
  for(const [resolution,factor]of [['1x',.25],['2x',.5]]){
   const file=`${root}/characters/${name}/${pose}@${resolution}.png`,data=await sharp(master).resize(512*factor,512*factor).png().toBuffer();
   await fs.writeFile(file,data);files.push({file,width:512*factor,height:512*factor,pivot:pivot.map(v=>v*factor),sha256:hash(data)});
  }
  const hand=desk?[256+(paws[i][0]-sourceHip[0])*ratio,360+(paws[i][1]-sourceHip[1])*ratio]:[x+width*.94,y+height*.38];
  added.push({key:`characters/${name}/${pose}-v3`,kind:'character',species:name,pose,nativeFacing:'ne',frame:[512,512],pivot,bounds:{left:x,top:y,width,height},landmarks:{...(desk?{pelvis:pivot}:{}),hand},source,sourceSha256:hash(bytes),sourceComponent:{...cell,cell:i},normalized,normalizedSha256:hash(master),files});
 }
 if(pose!=='sit-back')sources.push({source,sha256:hash(bytes),tool:'built-in image_gen',prompt:dir+'/'+(pose==='desk-back'?'desk':'reach')+'-atlas.prompt.txt',selected:true});
}
await fs.writeFile(root+'/characters.json',JSON.stringify([...existing,...added],null,2)+'\n');
for(const name of ['chairs','utilities','meeting-stool']){const source=dir+'/'+name+'.png';try{sources.push({source,sha256:hash(await fs.readFile(source)),tool:'built-in image_gen',prompt:dir+'/'+name+'.prompt.txt',selected:true});}catch(e){if(e.code!=='ENOENT')throw e;}}
for(const record of sources){
 const refs=record.source.includes('atlas')?['assets/design-source/room-ergonomics/seated-back-atlas.png']:record.source.includes('chairs')?['assets/design-exports/furniture/reading-chair-nw-v1.png','assets/design-exports/furniture/task-chair-nw-v1.png']:record.source.includes('utilities')?['public/office-assets/room-studies-v2/search-kiosk@2x.png','public/office-assets/room-studies-v2/coffee-machine@2x.png']:['assets/design-source/floor-v4/furniture/meeting-chair-front-v1.png'];
 record.references=await Promise.all(refs.map(async file=>({file,sha256:hash(await fs.readFile(file))})));
}
await fs.writeFile(dir+'/source.json',JSON.stringify({sources,normalization:'Alpha-connected silhouettes, not grid boundaries. Desk: measured neck-to-pelvis scale and pelvis pivot. Reach: foot pivot. RGBA source retained.',species:names},null,2)+'\n');
await import('./build-full-catalog.mjs');
