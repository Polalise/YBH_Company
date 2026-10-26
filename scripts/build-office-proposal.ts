import {build} from 'vite';
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {proposalKeys} from '../src/proposal/assets.ts';
import {rooms,entrance,corridorLines,tripTo,wallsFor} from '../src/proposal/layout.ts';

const out='docs/design/office-proposal';await mkdir(out,{recursive:true});
const rawCatalog=await readFile('public/office-assets/full-v3/catalog.json','utf8'),catalog=JSON.parse(rawCatalog),rawIndex=await readFile('public/office-assets/full-v3/atlas-index.json','utf8'),index=JSON.parse(rawIndex),rawCustom=await readFile('public/office-assets/room-studies-v2/catalog.json','utf8'),custom=JSON.parse(rawCustom);
const files:Record<string,string>={'/office-assets/full-v3/catalog.json':rawCatalog,'/office-assets/full-v3/atlas-index.json':rawIndex,'/office-assets/room-studies-v2/catalog.json':rawCustom};
const assets=[];
for(const key of [...proposalKeys,...custom.assets.map((a:{key:string})=>a.key)]){
 const own=custom.assets.find((a:{key:string})=>a.key===key),a=own??catalog.assets.find((a:{key:string})=>a.key===key),file=own?.file??index.assets[key]['2x'].image,bytes=await readFile(file);
 files['/'+file.replace(/^public\//,'')]='data:image/png;base64,'+bytes.toString('base64');
 const origin=own?'Generated with built-in ImageGen; exact generation and edit prompts preserved below.':`Origin: pre-existing project asset ${key}; source ${a.source}; source SHA256 ${a.sourceSha256}.`;
 const generation=own?await readFile(own.promptFile,'utf8'):null,edit=own?.editPromptFile?await readFile(own.editPromptFile,'utf8'):null;
 // Companion provenance preserves PNG bytes and all earlier image hashes.
 // The shared embed-prompt scanner accepts this recoverable form for PNG too.
 const sidecar=file+'.json';let sidecarExists=true;try{await access(sidecar);}catch{sidecarExists=false;}
 if(own||!bytes.includes(Buffer.from('impeccable:prompt'))&&!sidecarExists)await writeFile(sidecar,JSON.stringify({prompt:generation?generation+(edit?'\nEdit instruction:\n'+edit:''):origin,origin,source:a.source,sourceSha256:a.sourceSha256,generationPrompt:generation,editPrompt:edit},null,2)+'\n');
 assets.push({key,file,sha256:createHash('sha256').update(bytes).digest('hex'),source:a.source,sourceSha256:a.sourceSha256});
}
const built=await build({configFile:false,define:{'process.env.NODE_ENV':JSON.stringify('production')},build:{write:false,emptyOutDir:false,lib:{entry:'src/office-proposal.tsx',name:'OfficeProposal',formats:['iife']},cssCodeSplit:false,minify:true}});
const outputs=Array.isArray(built)?built.flatMap(b=>b.output):'output'in built?built.output:[];
const js=outputs.filter(o=>o.type==='chunk').map(o=>o.type==='chunk'?o.code:'').join('\n'),css=outputs.filter(o=>o.type==='asset'&&o.fileName.endsWith('.css')).map(o=>o.type==='asset'?String(o.source):'').join('\n');
if(!js||!css)throw Error('Standalone bundle is incomplete');
const contract=(await readFile('office-proposal.html','utf8')).match(/<!-- THESIS:[\s\S]*?-->/)?.[0];if(!contract)throw Error('Missing direction contract');
const html=`<!doctype html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>사무실 구현 시안 · YBH WORKS</title><style>${css}</style></head><body>${contract}<div id="root"></div><script>window.__officeProposalFiles=${JSON.stringify(files).replace(/</g,'\\u003c')};</script><script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
await writeFile(`${out}/preview.html`,html);
await writeFile(`${out}/assets.json`,JSON.stringify({assetCount:assets.length,assets},null,2)+'\n');
await writeFile(`${out}/floor-plan.json`,JSON.stringify({version:1,entrance,corridors:corridorLines,rooms:rooms.map(r=>({id:r.id,name:r.name,origin:r.origin,size:r.size,walls:wallsFor(r),items:r.items,stations:r.stations})),trips:rooms.flatMap(r=>r.stations.map((_,i)=>tripTo(r.id,i)))},null,2)+'\n');
console.log(JSON.stringify({standalone:`${out}/preview.html`,bytes:Buffer.byteLength(html),assets:assets.length,rooms:rooms.length,workpoints:rooms.reduce((n,r)=>n+r.stations.length,0)}));
