import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import sharp from 'sharp';
const root='public/office-assets/runtime-v1',read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const catalog=await read(root+'/catalog.json'),index=await read(root+'/atlas-index.json');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const species=catalog.assets.filter(a=>a.kind==='character').map(a=>a.species).sort();
assert(species.join(',')==='bear,cat,dog,rabbit','Wrong runtime species');
assert(catalog.assets.length===13&&!catalog.animationReady,'Unexpected runtime scope');
for(const a of catalog.assets){
  assert(hash(await fs.readFile(a.source))===a.sourceSha256,'Source hash '+a.key);
  for(const [i,res]of ['1x','2x'].entries()){
    const e=index.assets[a.key]?.[res];assert(e,'Missing frame index '+a.key);
    const page=await read(e.page),frame=page.frames[e.frame],r=frame.frame;
    const image=e.page.slice(0,e.page.lastIndexOf('/')+1)+page.meta.image;
    const input=await fs.readFile(a.files[i].file);assert(hash(input)===a.files[i].sha256,'Export hash');
    const raw=await sharp(input).ensureAlpha().raw().toBuffer();
    const fromAtlas=await sharp(image).extract({left:r.x,top:r.y,width:r.w,height:r.h}).ensureAlpha().raw().toBuffer();
    assert(!frame.rotated&&!frame.trimmed&&raw.length===fromAtlas.length,'Frame shape '+a.key);
    for(let p=0;p<raw.length;p+=4){assert(raw[p+3]===fromAtlas[p+3],'Alpha changed');if(raw[p+3])for(let c=0;c<3;c++)assert(Math.abs(raw[p+c]-fromAtlas[p+c])<=1,'Visible color changed');}
  }
}
const budgets=[];
for(const resolution of ['1x','2x']){const files=[...new Set(index.pages.filter(p=>p.resolution===resolution).map(p=>p.image))];let bytes=0,decoded=0;
  for(const file of files){const data=await fs.readFile(file),m=await sharp(data).metadata();bytes+=data.length;decoded+=m.width*m.height*4;}
  assert(bytes<8*1024*1024&&decoded<64*1024*1024,'Runtime budget exceeded');budgets.push({resolution,pages:files.length,bytes,decodedBytes:decoded});
}
await fs.writeFile('docs/design/runtime-asset-verification.json',JSON.stringify({assets:13,characters:4,libraryObjects:9,frames:26,alpha:'exact',visibleRgbTolerance:1,budgets,animationReady:false},null,2)+'\n');
console.log(JSON.stringify({assets:13,frames:26,budgets}));
