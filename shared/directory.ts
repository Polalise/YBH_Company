import type {Species} from './appearance.ts';
import type {Session} from './contracts.ts';
export interface Employee {id:string;name:string;role:string;species:Species;source:'manual';updatedAt:string}
export interface EmployeeLink {sessionId:string;employeeId:string;projectId:string;provider:'codex'|'claude';source:'manual';updatedAt:string}
export interface ProjectNote {id:string;projectId:string;employeeId?:string;title:string;text:string;provenance:string;source:'manual';updatedAt:string}
export interface Directory {generation:string;revision:number;employees:Employee[];links:EmployeeLink[];notes:ProjectNote[]}
export const EMPTY_DIRECTORY:Directory={generation:'',revision:0,employees:[],links:[],notes:[]};
export const DIRECTORY_LIMITS={employees:100,links:1000,notes:200,bytes:512*1024} as const;
export function employeeForSession(directory:Directory,session:Session){
 const link=directory.links.find(l=>l.sessionId===session.id&&l.projectId===session.projectId&&l.provider===(session.provider||'codex'));
 return link?directory.employees.find(e=>e.id===link.employeeId):undefined;
}
