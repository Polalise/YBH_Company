import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
// Separate process avoids mixing the project's and AssetPack's libvips versions.
import fs from 'node:fs/promises';
import path from 'node:path';
import {AssetPack} from '@assetpack/core';
import {texturePacker} from '@assetpack/core/texture-packer';
const root='public/office-assets/runtime-v1',catalog=JSON.parse(await fs.readFile(root+'/catalog.json','utf8'));
const entry=path.resolve('output/runtime-pack',String(Date.now()));
for(const a of catalog.assets.filter(a=>['cat','dog'].includes(a.species)))for(let i=0;i<2;i++){
  const dir=path.join(entry,`runtime-${i?'2x':'1x'}{tps}`);await fs.mkdir(dir,{recursive:true});await fs.copyFile(a.files[i].file,path.join(dir,a.key.replaceAll('/','--')+'.png'));
}
const pack=new AssetPack({entry,output:root+'/atlases',cache:false,strict:true,logLevel:'error',pipes:[texturePacker({texturePacker:{allowRotation:false,allowTrim:false,padding:2},resolutionOptions:{resolutions:{default:1},maximumTextureSize:1024}})]});
try{await pack.run();}finally{pack.stop();}
