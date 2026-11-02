import {directoryViewIssue} from '../shared/directory-view.ts';
import type {Session,Snapshot} from '../shared/contracts.ts';
import {employeeForSession,type Directory} from '../shared/directory.ts';
export const directoryEditable=(hostname:string)=>hostname==='localhost'||hostname==='127.0.0.1';
export function profileSessions(sessions:Session[],directory:Directory):Session[]{return sessions.map(s=>{const employee=employeeForSession(directory,s);if(employee)return {...s,manualProfile:{id:employee.id,name:employee.name,role:employee.role,source:'manual'}};if(s.manualProfile!==undefined){const {manualProfile,...observed}=s;return observed;}return s;});}
export function mergeDirectorySnapshot(previous:Snapshot|null,next:Snapshot):Snapshot{
 const before=previous?.directory,after=next.directory;
 return previous?.workspaceRoot===next.workspaceRoot&&before&&after&&before.generation===after.generation&&before.revision>after.revision?{...next,directory:before}:next;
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
