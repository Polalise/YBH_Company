import type {Session,Snapshot} from '../shared/contracts.ts';
import {employeeForSession,type Directory} from '../shared/directory.ts';
export const directoryEditable=(hostname:string)=>hostname==='localhost'||hostname==='127.0.0.1';
export function profileSessions(sessions:Session[],directory:Directory):Session[]{return sessions.map(s=>{const employee=employeeForSession(directory,s);return employee?{...s,manualProfile:{id:employee.id,name:employee.name,role:employee.role,source:'manual'}}:s;});}
export function mergeDirectorySnapshot(previous:Snapshot|null,next:Snapshot):Snapshot{
 const before=previous?.directory,after=next.directory;
 return previous?.workspaceRoot===next.workspaceRoot&&before&&after&&before.generation===after.generation&&before.revision>after.revision?{...next,directory:before}:next;
}
