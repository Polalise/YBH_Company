import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';
import {workingSetFiles} from './working-set-plan.mjs';
import {allSpecies} from '../src/office/appearance.ts';
import {fullAssetKeys} from '../src/office/full-assets.ts';
import type {Session} from '../shared/contracts.ts';
const now=new Date().toISOString(),records:Record<string,typeof allSpecies[number]>={};
const sessions=Array.from({length:24},(_,i)=>{const id='budget-'+i;records[id]=allSpecies[i%16];const activity=(i%2===(i>=16?0:1)?'reading':'editing') as 'reading'|'editing';return{id,projectId:'synthetic-budget',checkout:'',version:'fixture',summary:'합성 예산 검증',activity,phase:'active',lastEventAt:now,lastObservedAt:now,activeTools:{job:activity}} as Session;});
const read=async(file:string)=>JSON.parse(await fs.readFile(file,'utf8'));
const [catalog,index,studyCatalog]=await Promise.all([read('public/office-assets/full-v3/catalog.json'),read('public/office-assets/full-v3/atlas-index.json'),read('public/office-assets/room-studies-v2/catalog.json')]);
const keys=fullAssetKeys(sessions,'all',{version:3,records},['wolf','deer'],true),budgets=[];
for(const resolution of ['1x','2x'] as const){const files=workingSetFiles(keys,catalog,index,studyCatalog,resolution);let bytes=0,decodedBytes=0;for(const file of files){decodedBytes+=file.width*file.height*4;bytes+=(await fs.stat(file.file)).size;}if(bytes>8*1024*1024||decodedBytes>64*1024*1024)throw Error('Working set budget exceeded');budgets.push({resolution,logicalKeys:keys.length,files:files.length,studyFilesFixed2x:files.filter(f=>f.source==='room-studies-v2').length,bytes,decodedBytes});}
const report={schema:'ybh-working-set-file-plan/v2',recordedAt:new Date().toISOString(),synthetic:true,scope:'connected floor, conservative 24-record / 16-species / two walking-species demand plan',budgets,limits:{encodedBytes:8*1024*1024,decodedBytes:64*1024*1024},includes:'current loose-image loader selection including study assets fixed at2x for either requested resolution; encoded files deduplicated; replaced meeting assembly omitted',notMeasured:'actual browser/GPU transient peak memory'};
await fs.writeFile('docs/design/full-working-set.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
