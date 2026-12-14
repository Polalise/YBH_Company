import {allSpecies,type Species} from './appearance.ts';
import type {Session} from './contracts.ts';
import {employeeProfileIssue,type EmployeeProfile} from './employee-profile.ts';
import type {MemoryRecord} from './memory-record.ts';
import type {MemoryPolicy} from './memory-policy.ts';
export interface Employee {id:string;name:string;role:string;species:Species;source:'manual';updatedAt:string;profile?:EmployeeProfile}
export interface EmployeeLink {sessionId:string;employeeId:string;projectId:string;provider:'codex'|'claude';source:'manual';updatedAt:string}
export type EmployeeLinkInput=Pick<EmployeeLink,'employeeId'|'sessionId'|'projectId'|'provider'>;
export const STAFF_SESSION_RESELECT='관측 세션을 확인할 수 없거나 프로젝트·공급자가 바뀌었습니다. 연결할 세션을 다시 선택해 주세요.';
export interface ProjectNote {id:string;projectId:string;employeeId?:string;title:string;text:string;provenance:string;source:'manual';updatedAt:string;memory?:MemoryRecord;policy?:MemoryPolicy}
export interface Directory {generation:string;revision:number;employees:Employee[];links:EmployeeLink[];notes:ProjectNote[]}
export const EMPTY_DIRECTORY:Directory={generation:'',revision:0,employees:[],links:[],notes:[]};
export const DIRECTORY_LIMITS={employees:100,links:1000,notes:200,bytes:512*1024} as const;
const identity=(value:unknown):value is string=>typeof value==='string'&&value.length>0&&value.length<=500&&!/[\s\p{Cc}\p{Cf}]/u.test(value);
const profileText=(value:unknown,max:number,required=false):value is string=>typeof value==='string'&&value.length<=max&&(!required||!!value.trim())&&!/[\p{Cf}\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value);
export function employeeForSession(directory:Directory,session:Session){
 if(!directory||!identity(directory.generation)||!Number.isSafeInteger(directory.revision)||directory.revision<0||!Array.isArray(directory.links)||directory.links.length>DIRECTORY_LIMITS.links||!Array.isArray(directory.employees)||directory.employees.length>DIRECTORY_LIMITS.employees)return;
 if(!session||!identity(session.id)||session.id.startsWith('work:')||!identity(session.projectId))return;
 // Preserve the existing legacy Codex default only when provider is absent.
 const provider=session.provider===undefined?'codex':session.provider;if(provider!=='codex'&&provider!=='claude')return;
 if(directory.links.some(l=>!l||typeof l!=='object'||Array.isArray(l)||!identity(l.sessionId))||directory.employees.some(e=>!e||typeof e!=='object'||Array.isArray(e)||!identity(e.id)))return;
 // sessionId is globally unique in the manual linking contract, not per project/provider.
 const links=directory.links.filter(l=>l.sessionId===session.id);if(links.length!==1)return;const link=links[0];
 if(link.source!=='manual'||link.projectId!==session.projectId||link.provider!==provider||!identity(link.employeeId))return;
 const employees=directory.employees.filter(e=>e.id===link.employeeId);if(employees.length!==1)return;const employee=employees[0];
 if(employee.source!=='manual'||!profileText(employee.name,80,true)||!profileText(employee.role,200)||!(allSpecies as readonly unknown[]).includes(employee.species)||employee.profile!==undefined&&employeeProfileIssue(employee.profile))return;
 return employee;
}
