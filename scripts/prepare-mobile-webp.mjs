// Encodes the mobile-v1 backgrounds and the four new-species portraits/thumbnails as WebP next to their PNG sources.
// The PNG files stay (mobile-proof and the mobile-v1 catalog use them). Run `node scripts/prepare-mobile-webp.mjs`.
import sharp from 'sharp';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/office-assets/mobile-v1');
const jobs=[
 ...['reading','executing','editing','unknown'].map(n=>({file:`backgrounds/${n}`,options:{quality:88,effort:6}})),
 ...['cat','dog','bear','rabbit'].flatMap(a=>['portrait','thumbnail'].map(k=>({file:`portraits/${a}-${k}`,options:{quality:95,alphaQuality:100,effort:6}}))),
];
for(const {file,options} of jobs){const info=await sharp(path.join(root,file+'.png')).webp(options).toFile(path.join(root,file+'.webp'));console.log(file+'.webp',info.width+'x'+info.height,info.size);}
