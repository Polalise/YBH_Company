import {allSpecies} from './appearance.ts';
import {employeeProfileIssue} from './employee-profile.ts';
import {DIRECTORY_LIMITS,type Directory} from './directory.ts';
import {memoryHistoryIssue} from './memory-record.ts';
export const DIRECTORY_VIEW_ISSUE='받은 직원·노트 목록을 확인하지 못했습니다. 원본과 편집 초안은 유지하며 목록 표시·편집을 중단합니다. 최신 저장 목록을 확인해 주세요.';
const id=(v:unknown)=>typeof v==='string'&&v.length>0&&v.length<=500&&!/[\s\p{Cc}\p{Cf}]/u.test(v);
const text=(v:unknown,max:number,required=false)=>typeof v==='string'&&v.length<=max&&(!required||!!v.trim())&&!/[\p{Cf}\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(v);
// Missing/invalid timestamp strings retain the existing unknown-time meaning.
const time=(v:unknown)=>v==null||typeof v==='string'&&v.length<=100;
export function directoryViewIssue(value:Directory):string|undefined{
 if(!value||!id(value.generation)||!Number.isSafeInteger(value.revision)||value.revision<0)return DIRECTORY_VIEW_ISSUE;
 const groups:[unknown,number,'id'|'sessionId'][]=[[value.employees,DIRECTORY_LIMITS.employees,'id'],[value.links,DIRECTORY_LIMITS.links,'sessionId'],[value.notes,DIRECTORY_LIMITS.notes,'id']];
 for(const [rows,limit,key]of groups){if(!Array.isArray(rows)||rows.length>limit)return DIRECTORY_VIEW_ISSUE;const ids=new Set<string>();for(const row of rows){if(!row||typeof row!=='object'||Array.isArray(row)||!id(row[key])||ids.has(row[key]))return DIRECTORY_VIEW_ISSUE;ids.add(row[key]);}}
 for(const e of value.employees)if(e.source!=='manual'||!text(e.name,80,true)||!text(e.role,200)||!(allSpecies as readonly unknown[]).includes(e.species)||!time(e.updatedAt)||e.profile!==undefined&&employeeProfileIssue(e.profile))return DIRECTORY_VIEW_ISSUE;
 for(const l of value.links)if(l.source!=='manual'||!id(l.employeeId)||!id(l.projectId)||!['codex','claude'].includes(l.provider)||!time(l.updatedAt))return DIRECTORY_VIEW_ISSUE;
 for(const n of value.notes)if(n.source!=='manual'||!id(n.projectId)||n.employeeId!==undefined&&n.employeeId!==''&&!id(n.employeeId)||!text(n.title,120,true)||!text(n.text,4000,true)||!text(n.provenance,300,true)||!time(n.updatedAt))return DIRECTORY_VIEW_ISSUE;
 if(memoryHistoryIssue(value.notes))return DIRECTORY_VIEW_ISSUE;
}
