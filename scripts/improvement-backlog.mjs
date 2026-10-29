import {readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const input='docs/IMPROVEMENT_BACKLOG.json',output='docs/IMPROVEMENT_BACKLOG.md';
const read=file=>readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n');
const json=file=>JSON.parse(read(file));
const data=json(input),items=data.items;
const mode=process.argv.slice(2);
assert(mode.length===1&&['--write','--check'].includes(mode[0]),'--write 또는 --check 하나를 지정하세요.');
const unique=values=>[...new Set(values)];
const sourceIds={
 integrated:json('docs/INTEGRATED_IMPLEMENTATION_REGISTER.json').groups.flatMap(g=>g.items.map(i=>i.id)),
 reference:json('docs/AI_OFFICE_REFERENCE_CENSUS.json').references.flatMap(r=>r.useful.map((_,i)=>r.id+'.'+String(i+1).padStart(2,'0'))),
 auditDocument:Object.keys(json('docs/DOCS_AUDIT_EVIDENCE.json').documentDecisions),
 audit:[...read('docs/DOCS_AUDIT_PLAN.md').matchAll(/^### (A\d{2})\./gm)].map(m=>m[1]),
 feature:unique([...read('docs/FEATURE_ADOPTION_RESEARCH.md').matchAll(/^\| (F\d{2})(?: \|| )/gm)].map(m=>m[1])),
 legacy:unique([...read('docs/미도입기능_우선순위_도입제안.md').matchAll(/^\| (\d+) \|/gm)].map(m=>'L'+m[1].padStart(2,'0'))),
 mobile:unique([...read('docs/관찰기_확정범위_Claude_휴대폰_로드맵.md').matchAll(/^\| ([1-6])\. /gm)].map(m=>'M'+m[1].padStart(2,'0'))),
 space:unique([...read('docs/공간확장_작업분해_공동검토_GitHub_설계제안.md').matchAll(/^## (\d+)\./gm)].map(m=>'SPACE-'+m[1].padStart(2,'0'))),
 approvedScope:['SCOPE-01'],
};
assert(read(data.corpora.approvedScope.path).includes('## 후속 범위'),'별도 계측 범위 절이 필요합니다.');
assert.equal(unique(items.map(i=>i.id)).length,items.length,'통합 ID 중복');
assert.equal(unique(items.map(i=>i.key)).length,items.length,'통합 key 중복');
const ids=new Map(items.map(i=>[i.id,i]));
const priorityOrder=Object.keys(data.priorityPolicy);
for(const [n,i]of items.entries()){
 assert.equal(i.rank,n+1);assert.match(i.id,/^U\d{3}$/);
 assert(priorityOrder.includes(i.priority));
 assert(i.title&&i.scope&&i.currentStatus&&i.priorityReason&&i.acceptance&&i.size,i.id+' 필수 내용');
 for(const dep of i.dependsOn){
  const parent=ids.get(dep);assert(parent&&parent.rank<i.rank,i.id+' 선행 순서');
  assert(priorityOrder.indexOf(parent.priority)<=priorityOrder.indexOf(i.priority),i.id+' 후순위 의존');
 }
 if(n)assert(priorityOrder.indexOf(items[n-1].priority)<=priorityOrder.indexOf(i.priority),'우선순위 정렬');
 const refs=data.crosswalk.filter(x=>x.targets.includes(i.id)).map(x=>x.corpus+':'+x.sourceId);
 assert.deepEqual(i.sourceRefs,refs,i.id+' 역방향 출처 대응');
 assert(refs.length,i.id+' 근거 없음');
}
assert.equal(unique(data.crosswalk.map(x=>x.corpus+':'+x.sourceId)).length,data.crosswalk.length,'출처 ID 중복');
for(const [corpus,expected]of Object.entries(sourceIds)){
 const rows=data.crosswalk.filter(x=>x.corpus===corpus);
 assert.deepEqual(rows.map(x=>x.sourceId).sort(),[...expected].sort(),corpus+' 출처 누락/추가');
 assert.equal(data.corpora[corpus].count,expected.length,corpus+' 수');
}
for(const x of data.crosswalk){
 assert(sourceIds[x.corpus],'알 수 없는 출처 종류');
 for(const target of x.targets)assert(ids.has(target),'없는 대상 '+target);
 assert(x.targets.length||x.disposition,'처분 없는 제외 '+x.sourceId);
}
assert.equal(data.summary.items,items.length);
assert.equal(data.summary.sourceUnits,data.crosswalk.length);
assert.equal(data.summary.mappedUnits,data.crosswalk.filter(x=>x.targets.length).length);
assert.equal(data.summary.explicitlyExcluded,data.crosswalk.filter(x=>!x.targets.length).length);
assert.deepEqual(data.summary.priorities,Object.fromEntries(priorityOrder.map(p=>[p,items.filter(i=>i.priority===p).length])),'우선순위 집계');
assert.equal(unique(data.sourceManifest.map(s=>s.file)).length,data.sourceManifest.length);
for(const s of data.sourceManifest){
 const hash=createHash('sha256').update(read(s.file)).digest('hex');
 assert.equal(hash,s.sha256LF,s.file+' 출처가 변경되었습니다. 의미 대응을 다시 검토하고 hash를 갱신하세요.');
}
const esc=s=>String(s).replaceAll('|','\\|').replaceAll('\n',' ');
let checklistChecked;
if(mode[0]==='--check'){
 const text=read('docs/IMPROVEMENT_CHECKLIST.md');
 const rows=[...text.matchAll(/^- \[([ xX])\] \*\*(U\d{3}) — (.+)\*\*$/gm)];
 assert.deepEqual(rows.map(r=>r[2]),items.map(i=>i.id),'체크리스트 ID 누락/추가/중복/순서');
 for(const [n,r]of rows.entries()){
  const i=items[n],before=text.slice(0,r.index),block=text.slice(r.index,rows[n+1]?.index??text.length);
  const headings=[...before.matchAll(/^## (P[0-4]) · /gm)];
  assert.equal(headings.at(-1)?.[1],i.priority,i.id+' 체크리스트 우선순위');
  assert.equal(r[3],i.title,i.id+' 체크리스트 제목');
  const fields=['현재 범위: '+i.currentStatus+' · 상대 규모 '+i.size,'적용 내용: '+i.scope,'우선 이유: '+i.priorityReason,'완료 기준: '+i.acceptance];
  const deps=i.dependsOn.length?i.dependsOn.map(id=>'['+id+'](IMPROVEMENT_BACKLOG.md#'+id.toLowerCase()+')').join(' · '):'없음';
  fields.push('선행 조건: '+deps);
  for(const field of fields)assert(block.includes('  - '+field+'\n'),i.id+' 체크리스트 내용 불일치: '+field);
 }
 checklistChecked=rows.filter(r=>r[1].toLowerCase()==='x').length;
}
const targetLinks=ids=>ids.length?ids.map(id=>'['+id+'](#'+id.toLowerCase()+')').join(' · '):'오탐 제외';
const shortPath=file=>file.replace(/^docs\//,'');
let md='# 전체 개선 통합 대장과 프로젝트 적용 우선순위\n\n';
md+='2026-10-29 · **제안·관리 안내** · 코드 기준 main `'+data.baseCommit.slice(0,7)+'` · 이슈 #'+data.issue+'\n\n';
md+='[기준 데이터·전체 출처 대응](IMPROVEMENT_BACKLOG.json) · [문서 관리 대장](DOCUMENT_REGISTER.md) · [문서 안내](README.md)\n\n';
md+='실행 진행 기록은 [88개 항목 체크리스트](IMPROVEMENT_CHECKLIST.md)를 사용한다. 체크 상태·작업 메모는 직접 관리하며 이 대장 재생성은 체크리스트를 덮어쓰지 않는다.\n\n';
md+='## 적용 판단\n\n';
md+='**먼저 실제 근거의 누락과 문서 모순을 해소하고, 그다음 관계·산출물·검색으로 관제 효용을 높인다.** 실행형 회사와 인지·사회는 그 기반·권한·품질·비용을 입증한 뒤 확장한다.\n\n';
md+='전체 제안을 **'+items.length+'개 적용 항목**으로 중복 통합했다. 기능뿐 아니라 문서 정비·정책·평가·보류 실험을 포함하므로 신규 기능 '+items.length+'개라는 뜻은 아니다. 표는 유일한 적용 목록이며 원본 보고서는 조사 당시의 근거다.\n\n';
md+='| 우선 | 뜻 | 항목 수 |\n| --- | --- | ---: |\n';
for(const [p,meaning]of Object.entries(data.priorityPolicy))md+='| '+p+' | '+meaning+' | '+items.filter(i=>i.priority===p).length+' |\n';
md+='\n'+data.estimation+' 같은 등급 안의 번호는 선행 조건을 먼저 배치한 기본 권장 순서다. 문서/평가 작업은 기능 작업과 병행할 수 있고, 검증은 해당 단계에 필요한 범위부터 적용한다. P2는 조건을 만족하면 앞당길 수 있다. P3/P4는 별도 제품 범위 결정 뒤 시작한다.\n\n';
md+='**첫 기능 묶음:** U001~U004(지원표·Hook 이력/주의·건강도). **동시 문서/검증 묶음:** U005~U010. 다음에는 부모 관계·산출물 근거·겹침·인스펙터·문서 검색으로 이어 간다. 보안 경계 U010은 모든 단계에 적용한다.\n\n';
md+='## 하나의 적용 목록\n\n';
md+='| 순서·ID | 우선·현황·규모 | 개선·최소 적용 범위 | 먼저 하는 이유 | 선행 | 완료 기준 |\n| --- | --- | --- | --- | --- | --- |\n';
for(const i of items)md+='| <a id="'+i.id.toLowerCase()+'"></a>'+i.rank+' · '+i.id+' | '+i.priority+' · '+esc(i.currentStatus)+' · '+i.size+' | **'+esc(i.title)+'** — '+esc(i.scope)+' | '+esc(i.priorityReason)+' | '+(i.dependsOn.length?targetLinks(i.dependsOn):'—')+' | '+esc(i.acceptance)+' |\n';
md+='\n## 기존 첫 구현의 처리\n\n';
md+='기존 1~10순위의 제한된 구현을 다시 만들지 않는다. 아래 대응은 그 기반에서 아직 필요한 확장/검증을 가리킨다. 기본 꺼짐·읽기 전용·동시 1개·한 파일/두 역할·수동 결론 등 원래 계약은 별도 변경이 승인되기 전까지 유지한다.\n\n';
md+='| 기존 순위 | 확인한 첫 범위 | 잔여의 통합 항목 |\n| --- | --- | --- |\n';
for(const x of data.crosswalk.filter(x=>x.corpus==='legacy'))md+='| '+x.sourceId+' | '+esc(x.baseline)+' | '+targetLinks(x.targets)+' |\n';
md+='\n## 출처·중복 통합과 누락 검사\n\n';
md+='| 조사·로드맵 | 대응 단위 수 | 원문 |\n| --- | ---: | --- |\n';
for(const [key,c]of Object.entries(data.corpora))md+='| '+c.label+' | '+c.count+' | ['+shortPath(c.path)+']('+shortPath(c.path)+') |\n';
md+='\n원본 대응 '+data.summary.sourceUnits+'개 중 '+data.summary.mappedUnits+'개는 통합 항목으로 연결했고, '+data.summary.explicitlyExcluded+'개(A12 경로 후보)는 오탐으로 명시적으로 제외했다. 73개 URL은 활용점 243개로 나누어 대응했다. 이 수치는 서로 다른 종류의 **출처 단위**를 합친 것이며 기능/독립 증거/검증 횟수가 아니다. 한 활용점에 여러 개선이 있으면 복수 대상에 연결했다. 원문이 제시한 수정·보존·제약도 함께 유지한다.\n\n';
md+='18개 후보의 빠른 대응:\n\n| 원 후보 | 통합 대상 |\n| --- | --- |\n';
for(const x of data.crosswalk.filter(x=>x.corpus==='feature'))md+='| '+x.sourceId+' | '+targetLinks(x.targets)+' |\n';
md+='\n감사 지적의 빠른 대응:\n\n| 지적 | 통합 대상·처분 |\n| --- | --- |\n';
for(const x of data.crosswalk.filter(x=>x.corpus==='audit'))md+='| '+x.sourceId+' | '+targetLinks(x.targets)+(x.reason?' · '+esc(x.reason):'')+' |\n';
md+='\n기존 조사 PR [#154](https://github.com/Polalise/YBH_Company/pull/154)·[#156](https://github.com/Polalise/YBH_Company/pull/156)·[#158](https://github.com/Polalise/YBH_Company/pull/158)·[#160](https://github.com/Polalise/YBH_Company/pull/160)의 문서 8개와 원본 커밋 이력을 통합했다. 각 원본 head를 실제 merge commit으로 연결하고 #154의 감사 재현 스크립트·처분 데이터도 보존했다. 겹치는 인덱스·안내·분류는 최신 통합 대장을 기준으로 정리했다. [통합 PR #162](https://github.com/Polalise/YBH_Company/pull/162)의 반영 이력에서 네 연구 PR의 원본 커밋까지 추적할 수 있다.\n\n';
md+='## 우선순위의 근거와 한계\n\n';
md+='P0는 현재 코드에서 다시 확인한 History source/kind 제외, permission 주의 분류 경계와 문서 감사의 불일치를 먼저 처리한다. 알림 미지원은 요구사항 결정이 필요한 확장이며 모든 권한 요청이 이미 알림 대상이라고 가정하지 않는다. P1은 기존 parentSessionId·수동 카드·PR 조회·노트/문서·공유 Canvas 위에서 모델 호출 없이 시작할 수 있는 효용을 우선한다.\n\n';
md+='Hook lifecycle의 명시 신호는 [Claude 공식 참조](https://code.claude.com/docs/en/hooks)에서 재확인했다. 문서 검색은 [FTS5 공식 문서](https://www.sqlite.org/fts5.html#the_trigram_tokenizer)의 tokenizer 특성과 기존 한국어 소실험을 평가 조건으로 삼는다. 시각 회귀는 [Playwright 공식 설명](https://playwright.dev/docs/test-snapshots)에 따라 같은 실행 환경과 출처를 먼저 고정한다. 우선순위 자체는 이 프로젝트의 코드 공백·선행 관계·범위·검증 비용을 바탕으로 한 판단이다.\n\n';
md+='외부 자료 전체를 이번에 다시 실행/재검증한 것은 아니다. 앞선 조사의 README/명세 주장·포크 중복·공식 대체 경로·실행 미검증을 그대로 보존한다. 구현/배포 성공이나 현재 운영 상태를 이 목록으로 확정하지 않는다. 일정·모델 적합성·비용 절감·성능 개선의 수치도 약속하지 않는다.\n\n';
md+='채택하지 않거나 조건을 바꾼 방향:\n\n';
for(const x of data.deferredOrExcluded)md+='- **'+x.topic+':** '+x.reason+'\n';
md+='\n장기 항목의 5명/가상 30일, F1/FPS/JSON/지연 수치와 감정 가중치는 원문 실험 가설이다. 실제 하드웨어·지원 표면·실행 권한·품질 기준을 확인한 뒤 해당 항목을 활성화한다. 현재 채팅의 한도 재개 예약 지침을 앱 런타임의 자동 재개 기능으로 해석하지 않는다.\n\n';
md+='## 관리·검증·다음 작업\n\n';
md+='기준 데이터는 JSON 한 곳에서 관리하고 이 문서는 스크립트로 생성한다. 원본 항목을 통합/보류/제외해도 crosswalk에서 지우지 말고 대상/처분을 기록한다. 출처 본문이 바뀌면 의미 대응을 검토한 뒤 sourceManifest의 LF 정규화 SHA-256을 명시적으로 갱신한다.\n\n';
md+='```powershell\nnode scripts/improvement-backlog.mjs --write\nnode scripts/improvement-backlog.mjs --check\nnode scripts/docs-register.mjs --check\n```\n\n';
md+='검사는 원본 ID 전수 대응·중복·선행 순서/우선 등급·역방향 출처·13개 입력 hash·생성 문서 일치를 확인한다. 의미 통합·우선순위는 사람이 검토한 판단이며 기계 검사가 자연어의 진실성을 인증하지 않는다.\n\n';
if(data.validation?.checks)md+='이번 변경 검증: '+data.validation.checks+'\n\n';
md+='다음 실제 코드 작업은 U001/U002와 관련된 작은 이슈부터 별도 worktree/PR로 진행한다. 이 목록 요청은 88개 항목의 일괄 구현·모델 설치·공유·권한 확대·기존 PR 머지를 승인하는 요청으로 사용하지 않는다.\n\n';
md+='한도 재개 기록: '+data.quotaResume+'\n';
if(mode[0]==='--write')writeFileSync(path.join(root,output),md);
else assert.equal(read(output),md,'통합 대장을 --write로 재생성하세요.');
console.log(JSON.stringify({items:items.length,sourceUnits:data.crosswalk.length,excluded:data.summary.explicitlyExcluded,priorities:data.summary.priorities,sourceHashes:data.sourceManifest.length,...(checklistChecked!==undefined?{checklistItems:items.length,checklistChecked}:{}),mode:mode[0]}));
