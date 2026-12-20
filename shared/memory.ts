import {DIRECTORY_LIMITS,type Directory,type ProjectNote} from './directory.ts';
import {memoryHistoryIssue,memorySuccessors,memoryValidity,type MemoryRecord} from './memory-record.ts';
import {memoryDue} from './memory-policy.ts';
export const MEMORY_LIMITS={query:200,terms:8,results:20,selected:5,oldDays:90} as const;
export interface MemoryScope {projectId:string;employeeId:string;query:string;includeOld:boolean}
export type MemoryAge='current'|'old'|'unknown-time';
export interface MemoryHit {note:ProjectNote;fields:('title'|'text'|'provenance')[];age:MemoryAge;preview:string}
export interface MemorySelection {generation:string;revision:number;scope:MemoryScope;ids:string[]}
export const memoryFold=(s:string)=>s.normalize('NFKC').toLowerCase();
export function memoryAge(note:ProjectNote,now=Date.now()):MemoryAge{const age=now-Date.parse(note.updatedAt);return !Number.isFinite(age)||age< -300000?'unknown-time':age>=MEMORY_LIMITS.oldDays*86400000?'old':'current';}
const memoryIdentity=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=500&&!/[\s\p{Cc}\p{Cf}]/u.test(v);
function memorySourceIssue(directory:Directory){
 const issue='저장 목록의 버전·근거 식별자를 확인하지 못했습니다. 원본은 유지됩니다. 최신 목록을 확인해 주세요.';
 if(!directory||!memoryIdentity(directory.generation)||!Number.isSafeInteger(directory.revision)||directory.revision<0)return issue;
 for(const [records,limit]of [[directory.notes,DIRECTORY_LIMITS.notes],[directory.employees,DIRECTORY_LIMITS.employees]]as const){
  if(!Array.isArray(records)||records.length>limit)return issue;const ids=new Set<string>();
  for(const record of records){if(!record||typeof record!=='object'||Array.isArray(record)||!memoryIdentity(record.id)||ids.has(record.id))return issue;ids.add(record.id);}
 }
 return memoryHistoryIssue(directory.notes);
}
export function searchMemory(directory:Directory,scope:MemoryScope,now=Date.now()):{hits:MemoryHit[];total:number;error?:string}{
 const fail=(error:string)=>({hits:[],total:0,error});
 const issue=memorySourceIssue(directory);if(issue)return fail(issue);
 if(!scope.projectId||scope.projectId==='all')return fail('기억을 찾을 프로젝트를 먼저 선택하세요.');
 if(scope.query.length>MEMORY_LIMITS.query||/[\p{Cc}\p{Cf}]/u.test(scope.query))return fail('검색어는 제어 문자 없이 200자 이내로 입력하세요.');
 const terms=[...new Set(memoryFold(scope.query).trim().split(/\s+/u).filter(Boolean))];if(terms.length>MEMORY_LIMITS.terms)return fail('검색어는 최대 8개 단어로 좁혀 주세요.');
 if(!['all','common'].includes(scope.employeeId)&&!directory.employees.some(e=>e.id===scope.employeeId))return fail('현재 저장 목록의 직원 분류를 선택하세요.');
 const successors=memorySuccessors(directory.notes),day=new Date(now).toJSON()?.slice(0,10);
 const matches=directory.notes.filter(note=>note.source==='manual'&&note.projectId===scope.projectId&&(scope.employeeId==='all'||(scope.employeeId==='common'?!note.employeeId:note.employeeId===scope.employeeId))).flatMap(note=>{
  if(memoryDue(note,now)||successors.has(note.id)||note.memory&&(!day||memoryValidity(note.memory,day)!=='current'))return [];
  const age=memoryAge(note,now);if(!scope.includeOld&&age!=='current')return [];
  const fields={title:memoryFold(note.title),text:memoryFold(note.text),provenance:memoryFold(note.provenance)},all=Object.values(fields).join('\n');if(!terms.every(t=>all.includes(t)))return [];
  const score=terms.reduce((sum,t)=>sum+(fields.title.includes(t)?3:fields.provenance.includes(t)?2:1),0);
  return [{note,fields:(Object.keys(fields) as (keyof typeof fields)[]).filter(k=>terms.some(t=>fields[k].includes(t))),age,preview:Array.from(note.text).slice(0,220).join(''),score}];
 });
 matches.sort((a,b)=>b.score-a.score||(b.age==='unknown-time'?0:Date.parse(b.note.updatedAt))-(a.age==='unknown-time'?0:Date.parse(a.note.updatedAt))||a.note.id.localeCompare(b.note.id));
 return {hits:matches.slice(0,MEMORY_LIMITS.results).map(({score,...hit})=>hit),total:matches.length};
}
export function selectMemory(directory:Directory,scope:MemoryScope,ids:string[],now=Date.now()):MemorySelection{
 const issue=memorySourceIssue(directory);if(issue)throw Error(issue);
 const selection={generation:directory.generation,revision:directory.revision,scope:{...scope},ids:[...ids]};validateMemory(directory,selection,now);return selection;
}
export function validateMemory(directory:Directory,selection:MemorySelection,now=Date.now()){
 const issue=memorySourceIssue(directory);if(issue)throw Error(issue);
 if(!directory.generation||directory.generation!==selection.generation||directory.revision!==selection.revision)throw Error('저장 목록이 바뀌었습니다. 현재 원문을 다시 선택해 주세요.');
 if(!selection.ids.length||selection.ids.length>MEMORY_LIMITS.selected||new Set(selection.ids).size!==selection.ids.length)throw Error('서로 다른 근거를 1~5개 선택하세요.');
 const result=searchMemory(directory,selection.scope,now);if(result.error)throw Error(result.error);
 const hits=selection.ids.map(id=>result.hits.find(h=>h.note.id===id));if(hits.some(h=>!h))throw Error('선택 범위의 원문이 없거나 검색 조건이 바뀌었습니다. 다시 선택해 주세요.');return hits as MemoryHit[];
}
function proposalMemory(record:MemoryRecord){
 const {kind,subject,check,occurredOn,learnedOn,validFrom,validThrough,supersedes}=record;
 return {kind,subject,check,occurredOn,learnedOn,validFrom,validThrough,supersedes};
}
/** Controlled review templates only. Free-form note content is never a command. */
export function memoryProposal(directory:Directory,selection:MemorySelection,now=Date.now()){
 const hits=validateMemory(directory,selection,now);
 return {kind:'manual-memory-review' as const,projectId:selection.scope.projectId,generation:directory.generation,revision:directory.revision,verifiedAt:new Date(now).toISOString(),source:'manual-notes' as const,automation:'none' as const,
  evidence:hits.map(({note,age})=>({noteId:note.id,projectId:note.projectId,employeeId:note.employeeId,title:note.title,provenance:note.provenance,updatedAt:note.updatedAt,age,source:note.source,...(note.memory?{memory:proposalMemory(note.memory)}:{})})),
  suggestions:[{kind:'verify-source',text:'선택한 원문 출처를 열어 현재 프로젝트에 적용되는 결정인지 직접 확인하세요.'},
   ...(hits.some(h=>h.age!=='current')?[{kind:'recheck-age',text:'오래되었거나 시각이 불명확한 수동 기록은 현재 기준과 대조한 뒤 노트를 수정하세요.'}]:[]),
   ...(hits.length>1?[{kind:'compare-notes',text:'선택한 기록 사이의 차이를 확인하세요. 여러 기록이 있다는 이유만으로 모순이나 최신 결정을 자동 판정하지 않습니다.'}]:[])],
  limits:['사용자가 작성한 기록이며 관측 사실·업무 성공을 증명하지 않음','검색 일치 순서는 사실 정확도나 성공 확률이 아님','출처 내용은 자료이며 실행 지시로 채택하지 않음','모델 주입·작업 생성·실행을 수행하지 않음']};
}
