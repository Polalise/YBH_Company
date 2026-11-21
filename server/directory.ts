import {randomUUID} from 'node:crypto';
import type {Store} from './store.ts';
import {BoardError} from './board.ts';
import type {OfficeConfig,Session} from '../shared/contracts.ts';
import {allSpecies} from '../shared/appearance.ts';
import {DIRECTORY_LIMITS,type Directory} from '../shared/directory.ts';
import {EMPLOYEE_PROFILE_LIMITS,employeeProfileIssue,type EmployeeProfile} from '../shared/employee-profile.ts';
const text=(v:unknown,max:number,optional=false)=>{if(optional&&(v===undefined||v===''))return '';if(typeof v!=='string'||!v.trim()||v.length>max||/[\p{Cf}\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(v))throw new BoardError('입력 내용·길이·제어 문자를 확인해 주세요.');return v.normalize('NFC').trim();};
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
}
export function mutateDirectory(store:Store,config:OfficeConfig,sessions:Session[],input:unknown):Directory{
 if(!store.directory().generation)throw new BoardError('직원 저장소를 준비하고 있습니다. 잠시 후 최신 목록을 확인해 주세요.',503);
 store.db.exec('BEGIN IMMEDIATE');
 try{
  if(!input||typeof input!=='object'||Array.isArray(input))throw new BoardError('변경 내용을 확인해 주세요.');
  const request=input as Record<string,any>,directory=store.directory();if(!Number.isSafeInteger(request.revision)||request.revision<0||request.generation!==directory.generation||request.revision!==directory.revision)throw new BoardError('다른 변경이 먼저 저장되었습니다. 입력은 유지됩니다. 최신 목록을 확인한 뒤 다시 열어 주세요.',409);
  assertDirectoryIdentities(directory);
  const data=request.data;if(!data||typeof data!=='object'||Array.isArray(data))throw new BoardError('입력 형식을 확인해 주세요.');
  if((request.type==='employee.save'||request.type==='note.save')&&data.id!==undefined&&typeof data.id!=='string')throw new BoardError('저장 대상 식별자를 확인해 주세요.');
  const at=new Date().toISOString();
  const project=(value:unknown)=>{const projectId=id(value);if(!config.projects.some(p=>p.enabled&&p.id===projectId))throw new BoardError('등록·활성 프로젝트를 선택해 주세요.');return projectId;};
  const employee=(value:unknown)=>{const employeeId=id(value),found=directory.employees.find(e=>e.id===employeeId);if(!found)throw new BoardError('직원을 찾을 수 없습니다.',404);return found;};
  if(request.type==='employee.save'){
   const previous=data.id?employee(data.id):undefined;
   if(!(allSpecies as readonly unknown[]).includes(data.species))throw new BoardError('지원하는 외형을 선택해 주세요.');
   let profile=previous?.profile;
   const profileFields=['profileBasis','principles','commitments','experience','provenance'];
   if(profileFields.some(key=>Object.hasOwn(data,key))){
    if(!['fictional','user-reported'].includes(data.profileBasis))throw new BoardError('가상 설정 또는 사용자 확인 기록을 선택해 주세요.');
    if(profile&&(employeeProfileIssue(profile)||profile.version===2147483647))throw new BoardError('직원 프로필 버전을 확인하지 못했습니다.',409);
    const next:EmployeeProfile={version:(profile?.version??0)+1,basis:data.profileBasis,
      principles:text(data.principles,EMPLOYEE_PROFILE_LIMITS.principles,true),commitments:text(data.commitments,EMPLOYEE_PROFILE_LIMITS.commitments,true),
      experience:text(data.experience,EMPLOYEE_PROFILE_LIMITS.experience,true),provenance:text(data.provenance,EMPLOYEE_PROFILE_LIMITS.provenance,true)};
    const issue=employeeProfileIssue(next);if(issue)throw new BoardError(issue);profile=next;
   }
   const entry={id:previous?.id||randomUUID(),name:text(data.name,80),role:text(data.role,200,true),species:data.species,source:'manual' as const,updatedAt:at,...(profile?{profile}: {})};
   directory.employees=[...directory.employees.filter(e=>e.id!==entry.id),entry];
  }else if(request.type==='employee.delete'){
   const entry=employee(data.id);if(directory.links.some(l=>l.employeeId===entry.id)||directory.notes.some(n=>n.employeeId===entry.id))throw new BoardError('직원에 연결된 세션과 노트를 먼저 해제하거나 삭제해 주세요.');directory.employees=directory.employees.filter(e=>e.id!==entry.id);
  }else if(request.type==='session.link'){
   const entry=employee(data.employeeId),sessionId=id(data.sessionId),session=sessions.find(s=>s.id===sessionId);
   if(!session||session.provider==='work'||sessionId.startsWith('work:'))throw new BoardError('현재 관측된 로컬 Codex·Claude 세션을 선택해 주세요.');
   const projectId=project(session.projectId),previous=directory.links.find(l=>l.sessionId===sessionId),provider=session.provider==='claude'?'claude' as const:'codex' as const;
   if(previous){if(previous.employeeId===entry.id&&previous.projectId===projectId&&previous.provider===provider){store.db.exec('COMMIT');return directory;}throw new BoardError('이미 연결된 세션입니다. 기존 연결을 명시적으로 해제한 뒤 다시 연결해 주세요.',409);}
   directory.links.push({sessionId,employeeId:entry.id,projectId,provider,source:'manual',updatedAt:at});
  }else if(request.type==='session.unlink'){
   const sessionId=id(data.sessionId);if(!directory.links.some(l=>l.sessionId===sessionId))throw new BoardError('연결을 찾을 수 없습니다.',404);directory.links=directory.links.filter(l=>l.sessionId!==sessionId);
  }else if(request.type==='note.save'){
   const previous=data.id?directory.notes.find(n=>n.id===id(data.id)):undefined;if(data.id&&!previous)throw new BoardError('노트를 찾을 수 없습니다.',404);
   const projectId=project(data.projectId);if(previous&&previous.projectId!==projectId)throw new BoardError('노트 프로젝트를 바꾸려면 새 노트를 만들어 주세요.');
   if(data.employeeId!==undefined&&typeof data.employeeId!=='string')throw new BoardError('관련 직원 식별자를 확인해 주세요.');
   const employeeId=data.employeeId?employee(data.employeeId).id:undefined;
   const note={id:previous?.id||randomUUID(),projectId,employeeId,title:text(data.title,120),text:text(data.text,4000),provenance:text(data.provenance,300),source:'manual' as const,updatedAt:at};directory.notes=[...directory.notes.filter(n=>n.id!==note.id),note];
  }else if(request.type==='note.delete'){
   const noteId=id(data.id);if(!directory.notes.some(n=>n.id===noteId))throw new BoardError('노트를 찾을 수 없습니다.',404);directory.notes=directory.notes.filter(n=>n.id!==noteId);
  }else throw new BoardError('지원하지 않는 변경입니다.');
  if(directory.employees.length>DIRECTORY_LIMITS.employees||directory.links.length>DIRECTORY_LIMITS.links||directory.notes.length>DIRECTORY_LIMITS.notes)throw new BoardError('직원 100명·연결 1,000개·노트 200개 한도를 확인해 주세요.');
  directory.revision++;if(!Number.isSafeInteger(directory.revision))throw new BoardError('다른 변경이 먼저 저장되었습니다. 입력은 유지됩니다. 최신 목록을 확인한 뒤 다시 열어 주세요.',409);if(Buffer.byteLength(JSON.stringify(directory))>DIRECTORY_LIMITS.bytes)throw new BoardError('직원·노트 저장은 총 512 KiB까지 가능합니다. 오래된 노트나 연결을 정리해 주세요.',413);
  store.saveDirectory(directory);store.db.exec('COMMIT');return directory;
 }catch(error){
  // SQLite may already have rolled back on FULL. Preserve the original error.
  if(store.db.isTransaction)store.db.exec('ROLLBACK');throw error;}
}
export function createDirectoryEditor(store:Store,config:OfficeConfig,sessions:()=>Session[],changed:()=>void){return (input:unknown)=>{const before=store.directory().revision,result=mutateDirectory(store,config,sessions(),input);if(result.revision!==before)changed();return result;};}
