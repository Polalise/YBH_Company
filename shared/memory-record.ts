import type {ProjectNote} from './directory.ts';

export const memoryKinds={
 working:'작업 중',episodic:'일화',semantic:'지식',procedural:'절차',shared:'공유',social:'사회',
} as const;
export const memorySubjects={event:'사건',observation:'관찰',interpretation:'해석',relationship:'관계'} as const;
export const memoryChecks={reported:'제보 · 미확인',verified:'사용자가 출처를 직접 확인'} as const;
export const MEMORY_CORRECTION_LIMIT=300;

export interface MemoryRecord {
 kind:keyof typeof memoryKinds;
 subject:keyof typeof memorySubjects;
 check:keyof typeof memoryChecks;
 occurredOn?:string;
 learnedOn:string;
 validFrom?:string;
 validThrough?:string;
 supersedes?:string;
 correction?:string;
}

function calendarDay(value:unknown):value is string{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000'))return false;
 const at=new Date(value);
 return Number.isFinite(at.getTime())&&at.toISOString().slice(0,10)===value;
}

export function memoryRecordIssue(record:MemoryRecord):string|undefined{
 if(!record||typeof record!=='object'||Array.isArray(record)||
  typeof record.kind!=='string'||!Object.hasOwn(memoryKinds,record.kind)||
  typeof record.subject!=='string'||!Object.hasOwn(memorySubjects,record.subject)||
  typeof record.check!=='string'||!Object.hasOwn(memoryChecks,record.check))return '기억 유형·내용 분류·출처 확인 상태를 선택해 주세요.';
 if(!calendarDay(record.learnedOn)||[record.occurredOn,record.validFrom,record.validThrough].some(day=>day!==undefined&&!calendarDay(day)))return '알게 된 날짜와 입력한 날짜를 확인해 주세요.';
 if(record.occurredOn&&record.occurredOn>record.learnedOn||record.validFrom&&record.validThrough&&record.validFrom>record.validThrough)return '발생일은 알게 된 날짜보다 늦을 수 없고 유효 시작일은 종료일보다 늦을 수 없습니다.';
 if(record.supersedes===undefined&&record.correction===undefined)return;
 if(typeof record.supersedes!=='string'||!record.supersedes||
  typeof record.correction!=='string'||!record.correction.trim()||record.correction.length>MEMORY_CORRECTION_LIMIT||
  /[\p{Cf}\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(record.correction))return '정정할 노트와 정정 사유를 확인해 주세요.';
}

export function memorySuccessors(notes:readonly ProjectNote[]){
 const successors=new Map<string,ProjectNote>();
 for(const note of notes){
  const previous=note.memory?.supersedes;
  if(previous!==undefined)successors.set(previous,note);
 }
 return successors;
}

export function memoryHistoryIssue(notes:readonly ProjectNote[]):string|undefined{
 const issue='기억의 날짜·출처 상태 또는 정정 이력을 확인하지 못했습니다.';
 const byId=new Map(notes.map(note=>[note.id,note])),successors=memorySuccessors(notes);
 let links=0;
 for(const note of notes){
  const record=note.memory;
  if(record===undefined)continue;
  if(memoryRecordIssue(record))return issue;
  if(record.supersedes===undefined)continue;
  links++;
  const previous=byId.get(record.supersedes);
  if(!previous?.memory||previous.projectId!==note.projectId||
   (previous.employeeId||'')!==(note.employeeId||'')||record.learnedOn<previous.memory.learnedOn)return issue;
 }
 if(links!==successors.size)return issue;
 let visited=0;
 for(const note of notes){
  if(note.memory?.supersedes!==undefined)continue;
  for(let next:ProjectNote|undefined=note;next;next=successors.get(next.id))visited++;
 }
 if(visited!==notes.length)return issue;
}

export function memoryValidity(record:MemoryRecord|undefined,day:string){
 if(record?.validFrom&&day<record.validFrom)return 'pending';
 if(record?.validThrough&&day>record.validThrough)return 'expired';
 return 'current';
}
