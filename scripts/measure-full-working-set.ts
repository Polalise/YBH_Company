import {assertAssetStage,assetRelativePath} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';
import {allSpecies} from '../src/office/appearance.ts';
import {fullAssetKeys} from '../src/office/full-assets.ts';
import type {Session} from '../shared/contracts.ts';
const now=new Date().toISOString(),records:Record<string,typeof allSpecies[number]>={};
const sessions=Array.from({length:24},(_,i)=>{const id='budget-'+i;records[id]=allSpecies[i%16];const activity=(i%2===(i>=16?0:1)?'reading':'editing') as 'reading'|'editing';return{id,projectId:'synthetic-budget',checkout:'',version:'fixture',summary:'합성 예산 검증',activity,phase:'active',lastEventAt:now,lastObservedAt:now,activeTools:{job:activity}} as Session;});
const catalog=JSON.parse(await fs.readFile('public/office-assets/full-v3/catalog.json','utf8')),assets=new Map<string,any>(catalog.assets.map((a:any)=>[a.key,a]));
const keys=fullAssetKeys(sessions,'all',{version:3,records},['wolf','deer'],true),budgets=[];
for(const [i,resolution]of ['1x','2x'].entries()){let bytes=0,decodedBytes=0;for(const key of keys){const f=assets.get(key).files[i];decodedBytes+=f.width*f.height*4;const file=assetRelativePath(f.file);if(!file.startsWith('public/office-assets/full-v3/'))throw Error('Working-set input path refused');bytes+=(await fs.stat(file)).size;}if(bytes>8*1024*1024||decodedBytes>64*1024*1024)throw Error('Working set budget exceeded');budgets.push({resolution,files:keys.length,bytes,decodedBytes});}
const report={schema:'ybh-working-set-file-plan/v2',recordedAt:new Date().toISOString(),synthetic:true,scope:'connected floor, conservative 24-record / 16-species / two walking-species demand plan',budgets,limits:{encodedBytes:8*1024*1024,decodedBytes:64*1024*1024},includes:'visible connected architecture, room/shared images, and requested poses; replaced meeting assembly omitted',notMeasured:'actual browser/GPU transient peak memory'};
await fs.writeFile('docs/design/full-working-set.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
