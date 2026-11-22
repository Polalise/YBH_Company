import {assertAssetStage} from './asset-stage.mjs';
assertAssetStage(import.meta.url);
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

// Review exports only: no alpha cleanup, geometry stretching, trimming or runtime registration.
const base='assets/design-source/floor-v4';
const output='assets/design-exports/floor-v4';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const reference='docs/design/details/13-floor-layout/c-interaction-v2.png';
const referenceSha256=hash(await fs.readFile(reference));
const definitions=[
 ['architecture','wall-axis-ne-v1','크림 직선 벽 · 우상향'],
 ['architecture','wall-axis-nw-v1','크림 직선 벽 · 우하향'],
 ['architecture','doorway-axis-ne-v1','열린 출입구 · 우상향'],
 ['architecture','doorway-axis-nw-v1','열린 출입구 · 우하향'],
 ['architecture','corner-wall-v1','안쪽 코너 벽'],
 ['entrance','cream-corridor-tile-v1','크림 복도 바닥'],
 ['entrance','oak-room-floor-v1','오크 방 바닥'],
 ['entrance','outer-plinth-corner-v1','외곽 기단 코너'],
 ['entrance','elevator-entry-v1','엘리베이터 입구'],
 ['furniture','central-round-table-v1','중앙 원탁 · 의자 분리'],
 ['furniture','meeting-chair-front-v1','미팅 의자 · 앞'],
 ['furniture','meeting-chair-back-v1','미팅 의자 · 뒤'],
 ['furniture','long-workbench-v1','다인용 긴 작업대'],
];
const parentManifestSha256=hash(await fs.readFile(`${base}/manifest.json`));
const records=[];
for(const file of ['parent-records.json','architecture/records.json','entrance/records.json','furniture/records.json']){
 const data=JSON.parse(await fs.readFile(`${base}/${file}`,'utf8'));
 records.push(...(Array.isArray(data)?data:data.assets??data.records??data.artifacts));
}
const assets=[];
await fs.mkdir(output,{recursive:true});
for(const [group,id,label] of definitions){
 const source=`${base}/${group}/${id}.png`,prompt=`${base}/${group}/${id}-prompt.txt`;
 const bytes=await fs.readFile(source),meta=await sharp(bytes).metadata();
 if(!meta.hasAlpha)throw Error('Missing original alpha: '+id);
 if((await fs.readFile(prompt,'utf8')).trim().length<100)throw Error('Missing prompt: '+id);
 const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let clear=0,partial=0,solid=0;
 let left=info.width,top=info.height,right=-1,bottom=-1;
 for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){
  const alpha=data[(y*info.width+x)*4+3];
  if(alpha===0)clear++;else if(alpha<200)partial++;else{solid++;left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
 }
 if(!clear||!solid)throw Error('No transparent background or substantial content: '+id);
 const record=records.find(a=>a.id===id||a.key===id);
 if(!record)throw Error('Missing visual observation: '+id);
 const files=[];
 for(const [resolution,width] of [['review-384',384],['review-768',768]]){
  const file=`${output}/${id}-${resolution}.png`;
  const png=await sharp(bytes).resize({width,withoutEnlargement:true}).png().toBuffer();
  const m=await sharp(png).metadata();await fs.writeFile(file,png);
  files.push({file,width:m.width,height:m.height,sha256:hash(png)});
 }
 assets.push({id,label,group,source,sourceSha256:hash(bytes),prompt,promptSha256:hash(await fs.readFile(prompt)),width:meta.width,height:meta.height,
  references:[{file:reference,sha256:referenceSha256}],status:'candidate-needs-calibration',runtimeReady:false,
  alphaMetrics:{clear,partialBelow200:partial,solidAtLeast200:solid,solidBounds:{left,top,width:right-left+1,height:bottom-top+1}},
  // A bounding box is deliberately not presented as a measured footprint or seating anchor.
  calibration:{worldSize:null,pivot:null,footprint:null,interactionPoints:[],occlusionLayers:[],verified:false},
  visualReview:{scope:'retained-record-not-new-review',inspected:true,observed:record.observed,remaining:record.remaining},files});
}
const manifest={version:'floor-v4-candidates',schema:'ybh-floor-review-materialization/v2',recordedAt:new Date().toISOString(),legacyRecordDate:'2026-10-26',generator:'mechanical-review-export',claimedOriginalGenerator:'built-in image_gen',originalGeneration:'unverified',rights:'unknown',parentManifestSha256,runtimeReady:false,
 reference:{file:reference,sha256:referenceSha256},
 processing:'Original RGBA retained byte-for-byte. Review exports use proportional resize only; no matte cleanup or image editing.',
 alphaMetricNote:'Alpha presence/content counts are file checks, not proof of clean edges, seamless tiling or projection fidelity.',
 assets};
await fs.writeFile(`${base}/manifest.json`,JSON.stringify(manifest,null,2)+'\n');
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const link=f=>path.relative('docs/design',f).replaceAll('\\','/');
const cards=assets.map(a=>`<article data-id="${a.id}"><h2>${esc(a.label)}</h2><p class="id">${a.id}</p><div class="pair"><div class="light"><img src="${link(a.files[0].file)}" alt="${esc(a.label)}・밝은 배경"></div><div class="dark"><img src="${link(a.files[0].file)}" alt="${esc(a.label)}・어두운 배경"></div></div><p>${esc(a.visualReview.observed)}</p><p class="remaining">${esc(Array.isArray(a.visualReview.remaining)?a.visualReview.remaining.join(' · '):a.visualReview.remaining)}</p><p><a href="${link(a.source)}">원본 PNG</a> · <a href="${link(a.prompt)}">생성 프롬프트</a></p></article>`).join('\n');
const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>플로어 추가 에셋 13종 · 검토</title><style>*{box-sizing:border-box}body{margin:0;padding:32px;background:#f4f1eb;color:#2d363b;font:14px/1.65 system-ui}header{max-width:1100px;margin-bottom:24px}h1{font-size:28px;margin:0 0 8px}h2{font-size:18px;margin:0}.id{font:12px monospace;color:#687176}main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}article{padding:18px;background:white;border:1px solid #d9d4cc}.pair{display:grid;grid-template-columns:1fr 1fr;gap:8px}.pair>div{height:220px;display:grid;place-items:center}.light{background:#e9e5dd}.dark{background:#293c4b}.pair img{width:100%;height:100%;max-height:220px;object-fit:contain}p{margin:8px 0}.remaining{color:#815b31}a{color:#2b5972}@media(max-width:760px){body{padding:16px}main{grid-template-columns:1fr}.pair>div{height:170px}.pair img{max-height:170px}}</style><header><h1>플로어 구현 준비 · 추가 에셋 13종</h1><p>2026-10-26 보존 후보의 기계적 재내보내기 · 새 생성/육안 검토/공개 채택 아님. 벽·문·바닥·입구·원탁·의자·작업대.</p><p><strong>보정 전 후보:</strong> 투명 PNG에도 외곽 번짐이 남을 수 있습니다. 타일 이음매, 정확한 투영, 배치 앵커와 치수, 가림 레이어는 미검증입니다. 밝은/어두운 배경은 같은 파일의 합성 비교입니다. 앱에 연결하지 않았습니다.</p><p><a href="details/13-floor-layout/c-interaction-v2.png">기준 시안</a> · <a href="FLOOR_ASSETS.md">제작 기록·검증 범위</a> · <a href="${link(base+'/manifest.json')}">출처·해시</a></p></header><main>${cards}</main></html>`;
await fs.writeFile('docs/design/FLOOR_ASSET_GALLERY.html',html);
console.log(JSON.stringify({assets:assets.length,reviewExports:assets.reduce((n,a)=>n+a.files.length,0),runtimeReady:false}));
