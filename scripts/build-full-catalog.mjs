import fs from 'node:fs/promises';
import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
const read=async p=>JSON.parse(await fs.readFile(p,'utf8')),root='public/office-assets/full-v3';
const characters=await read(root+'/characters.json'),rooms=await read(root+'/rooms.json'),previous=await read('public/office-assets/production-v2/catalog.json');
const shared=previous.assets.filter(a=>a.kind!=='character');
// Preserved v1 rear chairs now have compatible native rear seated characters.
const legacy=await read('public/office-assets/v1/catalog.json');
shared.push(...legacy.assets.filter(a=>['furniture/task-chair-nw-v1','furniture/reading-chair-nw-v1'].includes(a.key)));
const serverFurniture=await read(root+'/server-furniture.json');
let contactFurniture=[];try{contactFurniture=await read(root+'/contact-furniture.json');}catch(error){if(error.code!=='ENOENT')throw error;}
let actionFurniture=[];try{actionFurniture=await read(root+'/action-furniture.json');}catch(error){if(error.code!=='ENOENT')throw error;}
let floorAssets=[];try{floorAssets=await read(root+'/floor-assets.json');}catch(error){if(error.code!=='ENOENT')throw error;}
let surfaceParts=[];try{surfaceParts=await read(root+'/surface-parts.json');}catch(error){if(error.code!=='ENOENT')throw error;}
const assets=[...shared,...characters,...rooms,...serverFurniture,...floorAssets,...contactFurniture,...actionFurniture,...surfaceParts],index={version:'full-v3',assets:{}};
for(const a of assets)index.assets[a.key]=Object.fromEntries(a.files.map((f,i)=>[i?'2x':'1x',{image:f.file,pivot:f.pivot}]));
await fs.writeFile(root+'/catalog.json',JSON.stringify({version:'full-v3',animationReady:true,bodyUnitMasterPx:256,assets},null,2)+'\n');
(await import('./build-runtime-catalog.mjs')).writeRuntimeCatalog(root);
await fs.writeFile(root+'/atlas-index.json',JSON.stringify(index,null,2)+'\n');
const sourceRecords=[];
for(const kind of ['characters','rooms'])for(const entry of await fs.readdir('assets/design-source/full-v3/'+kind,{withFileTypes:true})){if(!entry.isDirectory())continue;const dir=`assets/design-source/full-v3/${kind}/${entry.name}`;sourceRecords.push({...await read(dir+'/source.json'),selected:true});try{sourceRecords.push({...await read(dir+'/source-v1.json'),selected:false});}catch(e){if(e.code!=='ENOENT')throw e;}}
sourceRecords.push(await read('assets/design-source/server-rack-v1.json'));
try{sourceRecords.push(...(await read('assets/design-source/action-cycles/source.json')).records);}catch(error){if(error.code!=='ENOENT')throw error;}
try{sourceRecords.push(...(await read('assets/design-source/contact-surfaces/source.json')).records);}catch(error){if(error.code!=='ENOENT')throw error;}
try{const contact=await read('assets/design-source/contact-poses/source.json');sourceRecords.push(...contact.sources.map(s=>({...s,references:s.references??[]})));}catch(error){if(error.code!=='ENOENT')throw error;}
try{const rear=await read('assets/design-source/room-ergonomics/source.json');sourceRecords.push({...rear,prompt:'assets/design-source/room-ergonomics/seated-back-atlas.prompt.txt',selected:true});}catch(error){if(error.code!=='ENOENT')throw error;}
await fs.writeFile('assets/design-source/full-v3/manifest.json',JSON.stringify({version:3,selected:sourceRecords.filter(r=>r.selected).length,records:sourceRecords},null,2)+'\n');
console.log(JSON.stringify({assets:assets.length,characterFrames:characters.length,species:new Set(characters.map(a=>a.species)).size,rooms:rooms.length+2,delivery:'loose frames, demand-loaded'}));
