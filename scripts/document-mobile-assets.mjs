import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root=process.cwd(),sourceRoot='assets/design-source/mobile-v1',catalog=JSON.parse(await fs.readFile('public/office-assets/mobile-v1/catalog.json','utf8'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const selected=new Set(catalog.assets.map(a=>a.source).filter(Boolean));
const originals=[];
for(const category of ['characters','backgrounds','workstations']){
 const dir=`${sourceRoot}/${category}`;
 for(const name of (await fs.readdir(dir)).filter(n=>n.endsWith('.png'))){
  const file=`${dir}/${name}`,stem=name.slice(0,-4),choices=[`${stem}.prompt.txt`,`${stem}-prompt.txt`,`${stem.replace('-layers','')}-prompt.txt`];let promptFile;
  for(const candidate of choices){try{await fs.access(`${dir}/${candidate}`);promptFile=`${dir}/${candidate}`;break;}catch{}}
  if(!promptFile)throw Error(`Exact prompt missing: ${file}`);
  const prompt=await fs.readFile(promptFile,'utf8'),buffer=await fs.readFile(file);
  const entry={file,sha256:sha(buffer),promptFile,selected:selected.has(file),category,tool:'built-in image_gen',status:selected.has(file)?'used-in-composition-proof':'preserved-candidate-not-deployed'};
  originals.push(entry);await fs.writeFile(`${file}.json`,JSON.stringify({prompt,origin:'Built-in image_gen, exact prompt retained; image bytes unmodified'},null,2)+'\n');
 }
}
for(const name of ['compact','detail'])await fs.writeFile(`${sourceRoot}/references/${name}.png.json`,JSON.stringify({prompt:`Origin: previously user-selected hybrid mobile ${name} concept generated with built-in image_gen in this chat; reference only, not a runtime asset.`},null,2)+'\n');
for(const a of catalog.assets.filter(a=>a.source)){
 const original=originals.find(s=>s.file===a.source),prompt=await fs.readFile(original.promptFile,'utf8');await fs.writeFile(`${a.file}.json`,JSON.stringify({prompt,origin:`Mechanical export from ${a.source}; exact source SHA256 ${a.sourceSha256}. No creative retouching/alpha masking.`},null,2)+'\n');
}
const manifest={version:'mobile-v1',tool:'built-in image_gen',apiKeyUsed:false,selectedSourceImages:originals.filter(o=>o.selected).length,preservedCandidates:originals.filter(o=>!o.selected).length,originals,references:[`${sourceRoot}/references/compact.png`,`${sourceRoot}/references/detail.png`],catalog:'public/office-assets/mobile-v1/catalog.json',proof:'mobile-proof.html',runtimeIntegrated:false};
await fs.writeFile(`${sourceRoot}/manifest.json`,JSON.stringify(manifest,null,2)+'\n');
const labels={cat:'고양이',rabbit:'토끼',dog:'강아지',bear:'곰',reading:'자료실',executing:'서버실',editing:'개발실',unknown:'위치 미확인'};
const review=catalog.assets.filter(a=>['portrait','background','workstation'].includes(a.kind)).map(a=>({id:a.key,title:a.kind==='portrait'?`${labels[a.key.split('/')[1]]} · 투명 초상화`:a.kind==='background'?`${labels[a.room]} · 장소 배경`:a.room==='shared'?'공통 의자 · 후경':`${labels[a.room]} · 전경 작업대`,src:'../../../'+a.file,href:'../../../'+a.file,prompt:`Source: ${a.source}. 자세한 프롬프트는 원본 폴더에서 확인.`}));
review.push(...['cat','rabbit','dog','bear'].map(s=>({id:`poses-${s}`,title:`${labels[s]} · 동작 기준 원본 16자세`,src:`../../../${sourceRoot}/characters/${s}-poses.png`,prompt:'균등 격자 대신 native alpha 연결 요소별 경계로 프레임 추출. 원본 RGBA 보존.'})));
await fs.writeFile('docs/design/mobile-v1/review-manifest.json',JSON.stringify(review,null,2)+'\n');
console.log(JSON.stringify({selected:manifest.selectedSourceImages,candidates:manifest.preservedCandidates,galleryItems:review.length,workspace:root},null,2));
