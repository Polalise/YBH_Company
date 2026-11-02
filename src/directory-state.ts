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
