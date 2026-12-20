import {randomUUID} from 'node:crypto';
import type {Store} from './store.ts';
import {BoardError} from './board.ts';
import type {OfficeConfig,Session} from '../shared/contracts.ts';
import {allSpecies} from '../shared/appearance.ts';
import {DIRECTORY_LIMITS,STAFF_SESSION_RESELECT,employeeForSession,type Directory,type ProjectNote} from '../shared/directory.ts';
import {EMPLOYEE_PROFILE_LIMITS,FICTIONAL_PROFILE_LIMITS,employeeProfileIssue,fictionalProfileText,type EmployeeProfile} from '../shared/employee-profile.ts';
import {MEMORY_CORRECTION_LIMIT,memoryHistoryIssue,memoryRecordIssue,memorySuccessors,type MemoryRecord} from '../shared/memory-record.ts';
import {memoryDue,memoryPolicyIssue,type MemoryPolicy} from '../shared/memory-policy.ts';
import {memoryDirectoryFor} from '../shared/memory-read.ts';
import {searchMemory,type MemoryScope} from '../shared/memory.ts';
const text=(v:unknown,max:number,optional=false)=>{
 if(optional&&(v===undefined||v===''))return '';
 const invalid='입력 내용·길이·제어 문자를 확인해 주세요.';
 if(typeof v!=='string'||v.length>max||/[\p{Cf}\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(v))throw new BoardError(invalid);
 const normalized=v.normalize('NFC').trim();
 if(!normalized||normalized.length>max)throw new BoardError(invalid);
 return normalized;
};
const id=(v:unknown)=>{if(typeof v!=='string'||!v||v.length>500||/[\s\p{Cf}\p{Cc}]/u.test(v))throw new BoardError('식별자를 확인해 주세요.');return v;};
// Refuse ambiguous stored identities before selecting or filtering any record.
function assertDirectoryIdentities(directory:Directory){
 const groups:[unknown,'id'|'sessionId'][]=[[directory.employees,'id'],[directory.notes,'id'],[directory.links,'sessionId']];
 const invalid=()=>{throw new BoardError('직원·노트 식별자를 확인하지 못했습니다. 원본은 유지됩니다. 최신 목록을 확인해 주세요.',409);};
 for(const [records,key]of groups){
  if(!Array.isArray(records))return invalid();const ids=new Set<string>();
  for(const record of records){
   if(!record||typeof record!=='object'||Array.isArray(record))return invalid();const value=record[key];
   if(typeof value!=='string'||!value||ids.has(value))return invalid();ids.add(value);
  }
 }
 for(const e of directory.employees)if(e.profile!==undefined&&employeeProfileIssue(e.profile))return invalid();
 const historyIssue=memoryHistoryIssue(directory.notes);
 if(historyIssue)throw new BoardError(historyIssue,409);
}

function readMemory(data:Record<string,unknown>,previous?:ProjectNote):MemoryRecord{
 const record:MemoryRecord={
  kind:data.memoryKind as MemoryRecord['kind'],
  subject:data.memorySubject as MemoryRecord['subject'],
  check:data.memoryCheck as MemoryRecord['check'],
  learnedOn:data.learnedOn as string,
 };
 for(const field of ['occurredOn','validFrom','validThrough'] as const){
  if(data[field]!==undefined&&data[field]!=='')record[field]=data[field] as string;
 }
 if(previous){
  record.supersedes=previous.id;
  record.correction=text(data.correction,MEMORY_CORRECTION_LIMIT);
 }
 const issue=memoryRecordIssue(record);
 if(issue)throw new BoardError(issue);
 return record;
}

function noteSeries(notes:ProjectNote[],noteId:string){
 const byId=new Map(notes.map(note=>[note.id,note]));
 let note=byId.get(noteId);
 if(!note)throw new BoardError('노트를 찾을 수 없습니다.',404);
 const successors=memorySuccessors(notes);
 while(note.memory?.supersedes)note=byId.get(note.memory.supersedes)!;
 const series=new Set([note.id]);
 for(let next=successors.get(note.id);next;next=successors.get(next.id))series.add(next.id);
 return series;
}

function readPolicy(value:unknown,employeeId:string|undefined,now:number):MemoryPolicy{
 const issue=memoryPolicyIssue(value,employeeId);if(issue)throw new BoardError(issue);
 const {visibility,forgetOn}=value as MemoryPolicy;
 if(forgetOn&&Date.parse(forgetOn)<=now)throw new BoardError('현재 이후의 UTC 삭제 예정일을 선택해 주세요.');
 return {visibility,...(forgetOn?{forgetOn}:{})};
}

export function expireDirectoryMemory(store:Store,now=Date.now()){
 const due=(directory:Directory)=>Array.isArray(directory.notes)&&directory.notes.some(note=>note&&memoryDue(note,now));
 if(!due(store.directory()))return false;
 store.db.exec('BEGIN IMMEDIATE');
 try{
  const directory=store.directory();
  assertDirectoryIdentities(directory);
  const notes=directory.notes.filter(note=>!memoryDue(note,now));
  const changed=notes.length!==directory.notes.length;
  if(changed){directory.notes=notes;bumpRevision(directory);store.saveDirectory(directory);}
  store.db.exec('COMMIT');return changed;
 }catch(error){if(store.db.isTransaction)store.db.exec('ROLLBACK');throw error;}
}

// Caller supplies the current server-owned observation, never a claimed employee in a request body.
export function searchEmployeeMemory(store:Store,config:OfficeConfig,session:Session,scope:MemoryScope,now=Date.now()){
 const directory=store.directory(),employee=employeeForSession(directory,session);
 if(!employee||scope.projectId!==session.projectId||!config.projects.some(p=>p.enabled&&p.id===session.projectId))return {hits:[],total:0};
 return searchMemory(memoryDirectoryFor(directory,{kind:'employee',projectId:session.projectId,employeeId:employee.id},now),scope,now);
}

function bumpRevision(directory:Directory){
 directory.revision++;
 if(!Number.isSafeInteger(directory.revision))throw new BoardError('다른 변경이 먼저 저장되었습니다. 입력은 유지됩니다. 최신 목록을 확인한 뒤 다시 열어 주세요.',409);
}
export function mutateDirectory(store:Store,config:OfficeConfig,sessions:Session[],input:unknown):Directory{
 if(!store.directory().generation)throw new BoardError('직원 저장소를 준비하고 있습니다. 잠시 후 최신 목록을 확인해 주세요.',503);
 store.db.exec('BEGIN IMMEDIATE');
 try{
  if(!input||typeof input!=='object'||Array.isArray(input))throw new BoardError('변경 내용을 확인해 주세요.');
  const request=input as Record<string,any>,directory=store.directory();if(!Number.isSafeInteger(request.revision)||request.revision<0||request.generation!==directory.generation||request.revision!==directory.revision)throw new BoardError('다른 변경이 먼저 저장되었습니다. 입력은 유지됩니다. 최신 목록을 확인한 뒤 다시 열어 주세요.',409);
  assertDirectoryIdentities(directory);
  const data=request.data;if(!data||typeof data!=='object'||Array.isArray(data))throw new BoardError('입력 형식을 확인해 주세요.');
  if((request.type==='employee.save'||request.type==='note.save'||request.type==='note.correct')&&data.id!==undefined&&typeof data.id!=='string')throw new BoardError('저장 대상 식별자를 확인해 주세요.');
  const now=Date.now(),at=new Date(now).toISOString();
  const project=(value:unknown)=>{const projectId=id(value);if(!config.projects.some(p=>p.enabled&&p.id===projectId))throw new BoardError('등록·활성 프로젝트를 선택해 주세요.');return projectId;};
  const employee=(value:unknown)=>{const employeeId=id(value),found=directory.employees.find(e=>e.id===employeeId);if(!found)throw new BoardError('직원을 찾을 수 없습니다.',404);return found;};
  if(request.type==='employee.save'){
   const previous=data.id?employee(data.id):undefined;
   if(!(allSpecies as readonly unknown[]).includes(data.species))throw new BoardError('지원하는 외형을 선택해 주세요.');
   let profile=previous?.profile;
   const profileFields=['profileBasis','principles','commitments','experience','provenance'];
   const editsProfile=profileFields.some(key=>Object.hasOwn(data,key));
   const fictionalFields=['personality','speakingStyle'] as const;
   if(editsProfile||fictionalFields.some(key=>Object.hasOwn(data,key))){
    if(editsProfile&&!['fictional','user-reported'].includes(data.profileBasis))throw new BoardError('가상 설정 또는 사용자 확인 기록을 선택해 주세요.');
    if(profile&&(employeeProfileIssue(profile)||profile.version===2147483647))throw new BoardError('직원 프로필 버전을 확인하지 못했습니다.',409);
    const next:EmployeeProfile={...profile,version:(profile?.version??0)+1,basis:profile?.basis??'user-reported',
      principles:profile?.principles??'',commitments:profile?.commitments??'',experience:profile?.experience??'',provenance:profile?.provenance??''};
    if(editsProfile)Object.assign(next,{basis:data.profileBasis,
      principles:text(data.principles,EMPLOYEE_PROFILE_LIMITS.principles,true),commitments:text(data.commitments,EMPLOYEE_PROFILE_LIMITS.commitments,true),
      experience:text(data.experience,EMPLOYEE_PROFILE_LIMITS.experience,true),provenance:text(data.provenance,EMPLOYEE_PROFILE_LIMITS.provenance,true)});
    for(const key of fictionalFields){
     if(!Object.hasOwn(data,key))continue;
     const value=data[key];
     if(!fictionalProfileText(value,FICTIONAL_PROFILE_LIMITS[key]))throw new BoardError('가상 설정은 각각 200자 이내의 한 줄로 입력해 주세요.');
     const normalized=value.normalize('NFC').trim();
     if(normalized)next[key]=normalized;else delete next[key];
    }
    const issue=employeeProfileIssue(next);if(issue)throw new BoardError(issue);profile=next;
   }
   const entry={id:previous?.id||randomUUID(),name:text(data.name,80),role:text(data.role,200,true),species:data.species,source:'manual' as const,updatedAt:at,...(profile?{profile}: {})};
   directory.employees=[...directory.employees.filter(e=>e.id!==entry.id),entry];
  }else if(request.type==='employee.delete'){
   const entry=employee(data.id);if(directory.links.some(l=>l.employeeId===entry.id)||directory.notes.some(n=>n.employeeId===entry.id))throw new BoardError('직원에 연결된 세션과 노트를 먼저 해제하거나 삭제해 주세요.');directory.employees=directory.employees.filter(e=>e.id!==entry.id);
  }else if(request.type==='session.link'){
   const entry=employee(data.employeeId),sessionId=id(data.sessionId);
   const matches=sessions.filter(s=>s.id===sessionId),session=matches[0];
   const provider=session?.provider===undefined?'codex':session.provider;
   if(matches.length!==1||sessionId.startsWith('work:')||(provider!=='codex'&&provider!=='claude')||
      data.projectId!==session.projectId||data.provider!==provider)throw new BoardError(STAFF_SESSION_RESELECT,409);
   const projectId=project(session.projectId),previous=directory.links.find(l=>l.sessionId===sessionId);
   if(previous){if(previous.employeeId===entry.id&&previous.projectId===projectId&&previous.provider===provider){store.db.exec('COMMIT');return directory;}throw new BoardError('이미 연결된 세션입니다. 기존 연결을 명시적으로 해제한 뒤 다시 연결해 주세요.',409);}
   directory.links.push({sessionId,employeeId:entry.id,projectId,provider,source:'manual',updatedAt:at});
  }else if(request.type==='session.unlink'){
   const sessionId=id(data.sessionId);if(!directory.links.some(l=>l.sessionId===sessionId))throw new BoardError('연결을 찾을 수 없습니다.',404);directory.links=directory.links.filter(l=>l.sessionId!==sessionId);
  }else if(request.type==='note.save'||request.type==='note.correct'){
   const correcting=request.type==='note.correct';
   const previous=data.id?directory.notes.find(n=>n.id===id(data.id)):undefined;
   if((data.id||correcting)&&!previous)throw new BoardError('노트를 찾을 수 없습니다.',404);
   const projectId=project(data.projectId);if(previous&&previous.projectId!==projectId)throw new BoardError('노트 프로젝트를 바꾸려면 새 노트를 만들어 주세요.');
   if(data.employeeId!==undefined&&typeof data.employeeId!=='string')throw new BoardError('관련 직원 식별자를 확인해 주세요.');
   const employeeId=data.employeeId?employee(data.employeeId).id:undefined;
   if(previous&&memoryDue(previous,now))throw new BoardError('보존 기간이 종료된 기억입니다.',409);
   let memory:MemoryRecord|undefined,policy=previous?.policy;
   if(correcting){
    if(!previous?.memory||memorySuccessors(directory.notes).has(previous.id))throw new BoardError('대체되지 않은 유형 지정 노트만 정정할 수 있습니다.',409);
    if((previous.employeeId||undefined)!==employeeId)throw new BoardError('정정하는 노트는 기존 직원 분류를 유지해야 합니다.');
    memory=readMemory(data,previous);
    if(memory.learnedOn<previous.memory.learnedOn)throw new BoardError('정정 내용을 알게 된 날짜는 원래 기록보다 빠를 수 없습니다.');
    if(data.policy!==undefined)throw new BoardError('정정 이력의 공개·보존 범위는 기억 정책에서 변경해 주세요.');
   }else{
    if(previous?.memory)throw new BoardError('유형을 지정한 노트는 새 정정을 작성해 주세요.',409);
    if(data.memoryKind!==undefined&&data.memoryKind!=='')memory=readMemory(data);
    if(data.policy!==undefined)policy=readPolicy(data.policy,employeeId,now);
    else if(!previous)policy={visibility:'team'};
    if(policy){const issue=memoryPolicyIssue(policy,employeeId);if(issue)throw new BoardError(issue);}
   }
   const note:ProjectNote={id:correcting?randomUUID():previous?.id||randomUUID(),projectId,employeeId,
    title:text(data.title,120),text:text(data.text,4000),provenance:text(data.provenance,300),source:'manual',updatedAt:at,...(memory?{memory}:{}),...(policy?{policy}:{})};
   directory.notes=[...directory.notes.filter(n=>n.id!==note.id),note];
  }else if(request.type==='note.policy'){
   const noteId=id(data.id),series=noteSeries(directory.notes,noteId);
   const note=directory.notes.find(entry=>entry.id===noteId)!;
   project(note.projectId);
   if(memoryDue(note,now))throw new BoardError('보존 기간이 종료된 기억입니다.',409);
   const policy=readPolicy(data.policy,note.employeeId,now);
   directory.notes=directory.notes.map(entry=>series.has(entry.id)?{...entry,policy}:entry);
  }else if(request.type==='note.delete'||request.type==='note.delete-series'){
   const removed=noteSeries(directory.notes,id(data.id));
   if(request.type==='note.delete'&&removed.size!==1)throw new BoardError('정정 연결이 있는 노트는 정정 이력 전체 삭제를 선택해 주세요.',409);
   directory.notes=directory.notes.filter(entry=>!removed.has(entry.id));
  }else throw new BoardError('지원하지 않는 변경입니다.');
  if(directory.employees.length>DIRECTORY_LIMITS.employees||directory.links.length>DIRECTORY_LIMITS.links||directory.notes.length>DIRECTORY_LIMITS.notes)throw new BoardError('직원 100명·연결 1,000개·노트 200개 한도를 확인해 주세요.');
  bumpRevision(directory);if(Buffer.byteLength(JSON.stringify(directory))>DIRECTORY_LIMITS.bytes)throw new BoardError('직원·노트 저장은 총 512 KiB까지 가능합니다. 오래된 노트나 연결을 정리해 주세요.',413);
  store.saveDirectory(directory);store.db.exec('COMMIT');return directory;
 }catch(error){
  // SQLite may already have rolled back on FULL. Preserve the original error.
  if(store.db.isTransaction)store.db.exec('ROLLBACK');throw error;}
}
export function createDirectoryEditor(store:Store,config:OfficeConfig,sessions:()=>Session[],changed:()=>void){return (input:unknown)=>{const before=store.directory().revision,result=mutateDirectory(store,config,sessions(),input);if(result.revision!==before)changed();return result;};}
