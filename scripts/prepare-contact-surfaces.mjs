import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';import path from 'node:path';import sharp from 'sharp';import crypto from 'node:crypto';
import {silhouettes} from './source-silhouettes.mjs';
const dir='assets/design-source/contact-surfaces',root='public/office-assets/full-v3',hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const names=['cat','dog','bear','rabbit','fox','red-panda','deer','sheep','penguin','wolf','tiger','hamster','pig','hedgehog','otter','raccoon-dog'];
const colors=['e6ac59','c39160','916647','efe2c6','db8e41','ac6c48','c39760','eee3ce','45454a','95908c','db913f','c79155','ecb7a8','bc9770','99735b','a88a61'];
const hips=[[184,275],[185,278],[184,282],[187,283],[189,278],[188,280],[185,277],[187,280],[186,270],[188,278],[187,280],[187,279],[187,280],[188,280],[190,280],[188,280]],necks=[178,178,185,194,180,181,185,192,173,185,183,181,177,187,177,183];
const sockets=[[233,203],[542,205],[839,211],[1144,214],[237,519],[548,521],[841,530],[1154,534],[233,816],[548,817],[848,819],[1157,820],[253,1104],[554,1104],[847,1100],[1148,1104]];
const added=[],parts=[];
async function save(master,key,relative,extra){
 const normalized='assets/design-exports/full-v3/'+relative+'.png';await fs.mkdir(path.dirname(normalized),{recursive:true});await fs.writeFile(normalized,master);const files=[];
 for(const [res,factor]of [['1x',.25],['2x',.5]]){const file=root+'/'+relative+'@'+res+'.png',data=await sharp(master).resize(512*factor,512*factor).png().toBuffer();await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,data);files.push({file,width:512*factor,height:512*factor,pivot:extra.pivot.map(v=>v*factor),sha256:hash(data)});}
 return{key,frame:[512,512],...extra,normalized,normalizedSha256:hash(master),files};
}
const source=dir+'/desk-body-atlas.png',bytes=await fs.readFile(source),meta=await sharp(bytes).metadata(),components=await silhouettes(bytes);
for(const [i,species]of names.entries()){
 const c=components[i],cell={x:Math.floor(meta.width*(i%4)/4),y:Math.floor(meta.height*Math.floor(i/4)/4)},ratio=80/(hips[i][1]-necks[i]),hip=[cell.x+hips[i][0],cell.y+hips[i][1]],width=Math.round(c.width*ratio),height=Math.round(c.height*ratio),left=Math.round(256-(hip[0]-c.left)*ratio),top=Math.round(360-(hip[1]-c.top)*ratio);
 const master=await sharp({create:{width:512,height:512,channels:4,background:'#00000000'}}).composite([{input:await sharp(bytes).extract(c).resize(width,height).png().toBuffer(),left,top}]).png().toBuffer();
 const near=[256+(sockets[i][0]-hip[0])*ratio,360+(sockets[i][1]-hip[1])*ratio],far=[256-34*ratio,near[1]+3];
 added.push(await save(master,`characters/${species}/desk-body-v3`,`characters/${species}/desk-body`,{kind:'character',species,pose:'desk-body',nativeFacing:'ne',pivot:[256,360],bounds:{left,top,width,height},landmarks:{pelvis:[256,360],near,far,neck:[256,360-80],hand:[near[0]+30,near[1]+20]},source,sourceSha256:hash(bytes),sourceComponent:c}));
}
const partSource=dir+'/parts-atlas.png',partBytes=await fs.readFile(partSource),cc=await silhouettes(partBytes,2,6),kinds=['sleeve','flat','grip','tool','closed-book','cup'];
for(const [i,kind]of kinds.entries()){
 const c=cc[i],width=472,height=Math.round(c.height*width/c.width),left=20,top=Math.round((512-height)/2),original=await sharp(partBytes).extract(c).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const variants=['flat','grip','tool'].includes(kind)?names:[null];
 for(const species of variants){const data=Buffer.from(original.data);if(species){const color=colors[names.indexOf(species)].match(/../g).map(x=>parseInt(x,16));for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const j=(y*c.width+x)*4,r=data[j],g=data[j+1],b=data[j+2];if(x<c.width*.22||data[j+3]===0||g>r*1.06)continue;const shade=(r+g+b)/3/180;const blend=Math.max(0,Math.min(1,(230-r)/35))*Math.max(0,Math.min(1,(x/c.width-.18)/.15));for(let k=0;k<3;k++)data[j+k]=Math.round(data[j+k]*(1-blend)+Math.min(255,color[k]*shade)*blend);}}
  const normalized=await sharp(data,{raw:{width:c.width,height:c.height,channels:4}}).resize(width,height).png().toBuffer(),master=await sharp({create:{width:512,height:512,channels:4,background:'#00000000'}}).composite([{input:normalized,left,top}]).png().toBuffer();
  // Part pivots are contact-aware: tool nib, mug handle, book centre, paw centre.
  const pivot=kind==='tool'?[484,top+height*.43]:kind==='grip'?[410,top+height*.54]:kind==='cup'?[450,top+height*.55]:[256,256];
  const key=`parts/${species?species+'-':''}${kind}-v1`;
  parts.push(await save(master,key,`parts/${species?species+'-':''}${kind}`,{kind:'material',pivot,bounds:{left,top,width,height},source:partSource,sourceSha256:hash(partBytes),sourceComponent:c,derived:species?{furTint:colors[names.indexOf(species)],preserve:'cuff and green tool'}:undefined}));
 }
}
const characters=JSON.parse(await fs.readFile(root+'/characters.json','utf8')).filter(a=>a.pose!=='desk-body');await fs.writeFile(root+'/characters.json',JSON.stringify([...characters,...added],null,2)+'\n');await fs.writeFile(root+'/surface-parts.json',JSON.stringify(parts,null,2)+'\n');
const records=[];for(const name of ['desk-body-atlas','parts-atlas'])records.push({source:dir+'/'+name+'.png',sha256:hash(await fs.readFile(dir+'/'+name+'.png')),prompt:dir+'/'+name+'.prompt.txt',tool:'built-in image_gen',selected:true,references:[{file:name==='parts-atlas'?'assets/design-exports/full-v3/characters/cat/desk-back.png':'assets/design-source/contact-poses/desk-atlas.png',sha256:hash(await fs.readFile(name==='parts-atlas'?'assets/design-exports/full-v3/characters/cat/desk-back.png':'assets/design-source/contact-poses/desk-atlas.png'))}]});
await fs.writeFile(dir+'/source.json',JSON.stringify({records,normalization:'Complete alpha silhouettes, pelvis-preserving registration; texture-preserving fur tint; original RGBA and prompts retained.'},null,2)+'\n');
await import('./build-full-catalog.mjs');
