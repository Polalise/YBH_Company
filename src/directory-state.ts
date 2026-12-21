import {directoryViewIssue} from '../shared/directory-view.ts';
import type {Session,Snapshot} from '../shared/contracts.ts';
import {employeeForSession,type Directory,type Employee} from '../shared/directory.ts';
import {memoryDue} from '../shared/memory-policy.ts';
import {uniqueSceneSessions} from './scene-identity.ts';
export const directoryEditable=(hostname:string)=>hostname==='localhost'||hostname==='127.0.0.1';
export type DirectoryScope={workspaceRoot:string;generation:string};
export function matchesDirectoryScope(scope:DirectoryScope|undefined,snapshot:Snapshot|null){
 return !!scope&&scope.workspaceRoot===snapshot?.workspaceRoot&&scope.generation===snapshot.directory?.generation;
}
export function directoryResponseSnapshot(current:Snapshot|null,scope:DirectoryScope,next:Directory):Snapshot|undefined{
 if(!current||!matchesDirectoryScope(scope,current)||next.generation!==scope.generation)return;
 return {...current,directory:next};
}
export function confirmsDirectoryRefresh(scope:DirectoryScope,next:Directory,snapshot:Snapshot){
 // Generation IDs are unordered. The directory GET alone cannot confirm the workspace or a replacement.
 return snapshot.workspaceRoot===scope.workspaceRoot&&snapshot.directory?.generation===next.generation&&!directoryViewIssue(snapshot.directory);
}
export function linkedSessionEmployees(sessions:Session[],directory:Directory){
 const employees=new Map<string,Employee>();
 for(const session of uniqueSceneSessions(sessions)){
  const employee=employeeForSession(directory,session);
  if(employee)employees.set(session.id,employee);
 }
 return employees;
}

export function profileSessions(sessions:Session[],directory:Directory,employees=linkedSessionEmployees(sessions,directory)):Session[]{
 return sessions.map(session=>{
  const employee=employees.get(session.id);
  if(!employee&&session.manualProfile===undefined)return session;
  // Filter before copying values so unsupported usage getters are never evaluated.
  const fields=Object.getOwnPropertyDescriptors(session);
  delete fields.manualProfile;
  if(session.provider!=='codex'){delete fields.usage;delete fields.quotaError;}
  const observed:Session=Object.defineProperties({} as Session,fields);
  if(employee)observed.manualProfile={id:employee.id,name:employee.name,role:employee.role,source:'manual'};
  return observed;
 });
}
export function mergeDirectorySnapshot(previous:Snapshot|null,next:Snapshot,now=Date.now()):Snapshot{
 const before=previous?.directory,after=next.directory;
 if(!after)return next;
 const sameStore=previous?.workspaceRoot===next.workspaceRoot&&before?.generation===after.generation;
 const current=sameStore&&before.revision>after.revision?before:after;
 if(directoryViewIssue(current))return current===after?next:{...next,directory:current};
 // Server reads can remove expired notes before the durable revision advances.
 const visible=sameStore&&before.revision===after.revision&&!directoryViewIssue(before)?new Set(before.notes.map(note=>note.id)):undefined;
 const notes=current.notes.filter(note=>!memoryDue(note,now)&&(!visible||visible.has(note.id)));
 const directory=notes.length===current.notes.length?current:{...current,notes};
 return directory===after?next:{...next,directory};
}

export function noteDraftUnavailable(directory:Directory,source:{id?:string;generation:string;revision:number;forgetOn?:string},now=Date.now()){
 if(!source.id)return false;
 if(source.forgetOn&&Date.parse(source.forgetOn)<=now)return true;
 if(directory.generation!==source.generation||directory.revision<source.revision||directoryViewIssue(directory))return false;
 const note=directory.notes.find(note=>note.id===source.id);
 return !note||memoryDue(note,now);
}

export function directoryMemoryVersion(directory:Directory){
 return JSON.stringify([directory.generation,directory.revision,directory.notes.map(note=>note.id).sort()]);
}

// A complete HTTP response is not proof of a usable saved directory.
export function receiveDirectory(value:unknown):Directory{
 if(directoryViewIssue(value as Directory))throw Error('저장 응답을 확인하지 못했습니다.');
 return value as Directory;
}

// Correspondence to the request version, not authentication of saved contents.
export function receiveDirectoryMutation(value:unknown,request:{generation:string;revision:number;type:string}):Directory{
 const saved=receiveDirectory(value);
 if(saved.generation!==request.generation||!Number.isSafeInteger(request.revision)||request.revision<0||
  saved.revision!==request.revision+1&&!(request.type==='session.link'&&saved.revision===request.revision))throw Error('저장 응답을 확인하지 못했습니다.');
 return saved;
}
