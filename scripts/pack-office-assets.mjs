// Separate process from sharp-based normalization: AssetPack bundles another libvips.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { AssetPack } from '@assetpack/core';
import { texturePacker } from '@assetpack/core/texture-packer';
import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);

const catalog = JSON.parse(await fs.readFile('public/office-assets/v1/catalog.json','utf8'));
const entry = path.resolve('output/office-atlas-input');
// Fresh staging only; never recursively delete source or public assets.
const run = path.join(entry, String(Date.now()));
for (const asset of catalog.assets) for (let i=0;i<2;i++) {
  const resolution = i===0?'1x':'2x';
  const group = asset.species || (asset.kind==='architecture'?'architecture':'furniture');
  const folder = path.join(run,`${group}-${resolution}{tps}`);
  await fs.mkdir(folder,{recursive:true});
  await fs.copyFile(asset.files[i].file,path.join(folder,asset.key.replaceAll('/','--')+'.png'));
}
const pack = new AssetPack({entry:run,output:'public/office-assets/v1/atlases',cache:false,strict:true,logLevel:'error',pipes:[
  texturePacker({texturePacker:{allowRotation:false,allowTrim:false,padding:2},resolutionOptions:{resolutions:{default:1},maximumTextureSize:2048}})
]});
try { await pack.run(); } finally { pack.stop(); }
const atlasDir='public/office-assets/v1/atlases';
const index={version:catalog.version,maxPagePx:2048,padding:2,trim:false,rotation:false,pages:[],assets:{}};
for(const name of (await fs.readdir(atlasDir)).filter(n=>n.endsWith('.json')).sort()){
  const file=atlasDir+'/'+name,json=JSON.parse(await fs.readFile(file,'utf8'));
  const image=atlasDir+'/'+json.meta.image,bytes=await fs.readFile(image);
  const resolution=name.includes('-2x')?'2x':'1x';
  index.pages.push({file,image,resolution,width:json.meta.size.w,height:json.meta.size.h,bytes:bytes.length,decodedBytes:json.meta.size.w*json.meta.size.h*4,sha256:crypto.createHash('sha256').update(bytes).digest('hex')});
  for(const [frameKey,frame]of Object.entries(json.frames)){
    const key=frameKey.replace(/\.png$/,'').replaceAll('--','/');
    const asset=catalog.assets.find(a=>a.key===key);
    if(!asset)throw Error('Unknown atlas frame '+frameKey);
    index.assets[key]??={};
    index.assets[key][resolution]={page:file,frame:frameKey,pivot:asset.files[resolution==='2x'?1:0].pivot};
  }
}
await fs.writeFile('public/office-assets/v1/atlas-index.json',JSON.stringify(index,null,2)+'\n');
console.log('Packed species/objects separately at 1x and 2x, 2048px pages, no trim/rotation.');
