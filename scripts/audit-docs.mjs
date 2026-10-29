import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const baseline='f2c15a8be76507e1a46115e0fcf85a022ccb10ba';
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:20*1024*1024});
const files=git('ls-tree','-r','-z','--name-only',baseline,'--','docs').split('\0').filter(Boolean);
const blobs=new Map(git('ls-tree','-r','-z',baseline,'--','docs').split('\0').filter(Boolean).map(row=>{const [meta,file]=row.split('\t');return[file,meta.split(' ')[2]];}));
const textExt=new Set(['.md','.txt','.html','.json']);
const textual=files.filter(file=>textExt.has(path.posix.extname(file)));
// 본문 수정 후에도 기준 commit의 내용으로 같은 조사를 재현한다.
const packed=execFileSync('git',['cat-file','--batch'],{cwd:root,input:textual.map(file=>`${baseline}:${file}\n`).join(''),maxBuffer:32*1024*1024});
const baselineText=new Map();let packedOffset=0;
for(const file of textual){const end=packed.indexOf(10,packedOffset);const header=packed.subarray(packedOffset,end).toString('utf8').split(' ');const size=Number(header[2]);if(header[1]!=='blob'||!Number.isFinite(size))throw Error(`Missing baseline blob: ${file}`);baselineText.set(file,packed.subarray(end+1,end+1+size));packedOffset=end+2+size;}
const temporal=/현재|아직|미구현|구현하지|없다|없음|후속|보류|완료|통과|최대|명\/|GET|HEAD|단계|분리|원문|설정/;
const paragraphs=new Map(),hashes=new Map();
const entries=[];
for(const file of files){
 const ext=path.posix.extname(file);let bytes=baselineText.get(file)??readFileSync(path.join(root,file));
 if(!baselineText.has(file)){
  const oid=createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
  if(oid!==blobs.get(file))bytes=execFileSync('git',['show',`${baseline}:${file}`],{cwd:root,maxBuffer:64*1024*1024});
 }
 // 텍스트 해시는 Git 원본(LF) 기준, 변경하지 않은 바이너리는 checkout 바이트 기준이다.
 const sha256=createHash('sha256').update(bytes).digest('hex');
 const same=hashes.get(sha256)??[];same.push(file);hashes.set(sha256,same);
 const entry={file,extension:ext,bytes:bytes.length,sha256,reviewMethod:textExt.has(ext)?'전체 텍스트 기계 조사; 코드 관련 주장 수동 대조 범위는 계획 표 참조':ext==='.pdf'?'42쪽 텍스트 추출; 가상 설정·코드 연동 구분':'기존 자료 역할·해시·보존 관계 조사; 전수 시각 재검증 제외'};
 if(textExt.has(ext)){
  const text=bytes.toString('utf8').replace(/^\uFEFF/,''), lines=text.split(/\r?\n/);
  entry.lines=lines.length;
  if(ext==='.json'){const data=JSON.parse(text);entry.jsonKeys=Array.isArray(data)?['array']:Object.keys(data);}
  if(ext==='.md'||ext==='.txt'||ext==='.html'){
   entry.headings=lines.flatMap((s,i)=>/^#{1,4} /.test(s)?[{line:i+1,text:s}]:[]);
   entry.claimCandidates=file==='docs/DOCUMENT_REGISTER.md'?[]:lines.flatMap((s,i)=>temporal.test(s)?[{line:i+1,text:s.slice(0,700)}]:[]);
   entry.missingLocalLinks=[];
   for(const [i,line] of lines.entries()) for(const m of line.matchAll(/\]\((?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\)/g)){
    const target=m[1]??m[2];if(/^[a-z][a-z\d+.-]*:/i.test(target)||target.startsWith('#'))continue;
    let local;try{local=decodeURIComponent(target.split(/[?#]/)[0]);}catch{continue;}
    if(!existsSync(path.resolve(root,path.posix.dirname(file),local)))entry.missingLocalLinks.push({line:i+1,target});
   }
   entry.missingCodePaths=[];
   for(const [i,line] of lines.entries())for(const m of line.matchAll(/`((?:src|server|shared|tests|scripts|config)\/[a-zA-Z\d_./-]+\.(?:tsx?|m?js|json|ps1|cmd))`/g)){
    if(!existsSync(path.join(root,m[1])))entry.missingCodePaths.push({line:i+1,target:m[1]});
   }
   if(ext==='.md'&&file!=='docs/DOCUMENT_REGISTER.md'){
    let offset=0;for(const block of text.split(/\r?\n\s*\r?\n/)){
     const pos=text.indexOf(block,offset);offset=pos+block.length;
     const normalized=block.trim().replace(/\s+/g,' ');
     if(normalized.length<140||normalized.startsWith('|')||normalized.startsWith('```')||normalized.startsWith('~~~'))continue;
     const occurrences=paragraphs.get(normalized)??[];occurrences.push({file,line:text.slice(0,pos).split('\n').length});paragraphs.set(normalized,occurrences);
    }
   }
  }
 }
 entries.push(entry);
}
const result={baseline,scope:'기준 commit의 docs 852개. 전체 텍스트 자동 조사 결과와 바이트 해시; 자동 후보는 확정 결함이 아님. 문서별 코드 대조·해석은 DOCS_AUDIT_PLAN.md에 기록.',entries,exactDuplicateFiles:[...hashes.values()].filter(a=>a.length>1),repeatedProse:[...paragraphs].filter(([,v])=>new Set(v.map(x=>x.file)).size>1).map(([text,locations])=>({text,locations}))};
const target=path.join(root,'output/docs-audit');mkdirSync(target,{recursive:true});
writeFileSync(path.join(target,'scan.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({files:entries.length,text:entries.filter(e=>textExt.has(e.extension)).length,markdown:entries.filter(e=>e.extension==='.md').length,missingLinks:entries.reduce((s,e)=>s+(e.missingLocalLinks?.length??0),0),missingCodePaths:entries.reduce((s,e)=>s+(e.missingCodePaths?.length??0),0),duplicateGroups:result.exactDuplicateFiles.length,repeatedParagraphs:result.repeatedProse.length}));
if(process.argv.includes('--probe-history')){
 const {Store}=await import('../server/store.ts');
 const {HistoryReader}=await import('../server/history.ts');
 const now=Date.parse('2026-10-29T08:00:00Z'),at=new Date(now-1000).toISOString();
 const config={workspaceRoot:'F:/audit-fixture',projects:[{id:'p',name:'audit',root:'F:/audit-fixture',floor:1,enabled:true,color:'#336699'}],observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:2097152}};
 const session={id:'audit-session',projectId:'p',provider:'claude',checkout:'F:/audit-fixture',version:'synthetic',phase:'active',activity:'reading',summary:'synthetic',lastEventAt:at,lastObservedAt:at,activeTools:{}};
 const store=new Store(':memory:');
 try{
  for(const [key,kind,source] of [['baseline','tool.started','claude'],['permission','permission.requested','hook'],['ended','session.ended','hook']])store.append({key,sessionId:session.id,projectId:'p',occurredAt:at,observedAt:at,kind,activity:'neutral',summary:'synthetic',evidence:{source,file:'synthetic.json',lineOffset:0,historical:true}},session);
  const reader=new HistoryReader(store,config,()=>now);
  const page=reader.read(new URLSearchParams({projectId:'p',from:new Date(now-60000).toISOString(),to:new Date(now).toISOString()}));
  const probe={scope:'메모리 DB·합성 사건만 사용. 수집기·운영 포트·모델 호출 없음',stored:store.forSessions([session.id]).map(e=>e.key),history:page.records.map(e=>e.key),skipped:page.coverage.skipped};
  writeFileSync(path.join(target,'history-hook-probe.json'),JSON.stringify(probe,null,2)+'\n');console.log(JSON.stringify(probe));
 }finally{store.close();}
}
if(process.argv.includes('--publish')){
 const probeFile=path.join(target,'history-hook-probe.json');if(!existsSync(probeFile))throw Error('먼저 --probe-history로 합성 재현 결과를 생성하세요.');
 const decisions=JSON.parse(readFileSync(path.join(root,'scripts/docs-audit-decisions.json'),'utf8'));
 const mdFiles=entries.filter(e=>e.extension==='.md').map(e=>e.file);
 if(JSON.stringify(mdFiles.toSorted())!==JSON.stringify(Object.keys(decisions).toSorted()))throw Error('본문83개와 수동 처분표가 일치하지 않습니다.');
 for(const [file,values] of Object.entries(decisions)){
  if(!Array.isArray(values)||values.length!==3)throw Error(`잘못된 처분: ${file}`);
  for(const source of values[1].split('; '))if(!existsSync(path.join(root,source)))throw Error(`없는 코드 근거: ${source}`);
 }
 const evidence={baseline,scope:result.scope,hashPolicy:'기준 Git blob의 바이트 SHA-256. 텍스트는 Git의 LF 원본. 바이너리 checkout은 Git blob SHA-1으로 동일성 확인하며 변경됐으면 기준 blob에서 읽는다.',summary:{files:entries.length,markdown:entries.filter(e=>e.extension==='.md').length,text:textual.length,pdf:entries.filter(e=>e.extension==='.pdf').length,pdfPages:42,media:entries.filter(e=>['.png','.webp','.webm'].includes(e.extension)).length,missingLocalLinks:entries.reduce((n,e)=>n+(e.missingLocalLinks?.length??0),0),missingCodePathCandidates:entries.reduce((n,e)=>n+(e.missingCodePaths?.length??0),0),duplicateGroups:result.exactDuplicateFiles.length,duplicateFiles:result.exactDuplicateFiles.reduce((n,g)=>n+g.length,0)},historyHookProbe:JSON.parse(readFileSync(probeFile,'utf8')),entries:entries.map(e=>({file:e.file,extension:e.extension,bytes:e.bytes,sha256:e.sha256,...(e.lines?{lines:e.lines}:{}),...(e.claimCandidates?{claimCandidateCount:e.claimCandidates.length}:{}),...(e.missingLocalLinks?.length?{missingLocalLinks:e.missingLocalLinks}:{}),...(e.missingCodePaths?.length?{missingCodePaths:e.missingCodePaths}:{})})),exactDuplicateFiles:result.exactDuplicateFiles,repeatedProse:result.repeatedProse};
 evidence.documentDecisions=decisions;
 writeFileSync(path.join(root,'docs/DOCS_AUDIT_EVIDENCE.json'),JSON.stringify(evidence,null,2)+'\n');
 const relativeLink=p=>`[${p}](<${path.posix.relative('docs',p)}>)`;
 const table=['| 문서 | 처분 계획 | 코드·자료 대조 범위 | 근거와 필요한 정리 |','| --- | --- | --- | --- |',...mdFiles.map(file=>{const [action,sources,reason]=decisions[file];return `| ${relativeLink(file)} | ${action} | ${sources.split('; ').map(relativeLink).join(' · ')} | ${reason} |`;} )].join('\n');
 const planPath=path.join(root,'docs/DOCS_AUDIT_PLAN.md');let plan=readFileSync(planPath,'utf8');
 const begin='<!-- DOCUMENT_DECISIONS:BEGIN -->',end='<!-- DOCUMENT_DECISIONS:END -->';
 if(plan.includes('<!-- DOCUMENT_DECISIONS -->'))plan=plan.replace('<!-- DOCUMENT_DECISIONS -->',`${begin}\n${table}\n${end}`);
 else {const a=plan.indexOf(begin),b=plan.indexOf(end);if(a<0||b<a)throw Error('처분표 경계가 없습니다.');plan=plan.slice(0,a)+`${begin}\n${table}\n${end}`+plan.slice(b+end.length);}
 writeFileSync(planPath,plan);
 console.log('기준 852개 파일의 조사 스냅샷을 docs/DOCS_AUDIT_EVIDENCE.json에 저장했습니다.');
}
