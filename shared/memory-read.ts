import type {Directory} from './directory.ts';
import {memoryDue} from './memory-policy.ts';
import {memoryHistoryIssue} from './memory-record.ts';

export type MemoryReader={kind:'operator';includeFictionalProfile?:boolean}|{kind:'remote'}|{kind:'employee';projectId:string;employeeId:string};

export function memoryDirectoryFor(directory:Directory,reader:MemoryReader,now=Date.now()):Directory{
 // Legacy operator views keep access to their notes but receive the old profile shape.
 const fullProfile=reader.kind==='operator'&&reader.includeFictionalProfile;
 const employees=fullProfile||!Array.isArray(directory.employees)?directory.employees:directory.employees.map(employee=>{
  if(!employee?.profile)return employee;
  const {personality,speakingStyle,...profile}=employee.profile;
  return {...employee,profile};
 });
 const notes=directory.notes;
 if(!Array.isArray(notes)||notes.some(note=>!note||typeof note.id!=='string')||
  new Set(notes.map(note=>note.id)).size!==notes.length||memoryHistoryIssue(notes))return {...directory,employees,notes:[]};
 return {...directory,employees,notes:notes.filter(note=>{
  if(memoryDue(note,now))return false;
  if(reader.kind==='operator')return true;
  const visibility=note.policy?.visibility??'public';
  if(reader.kind==='remote')return visibility==='public';
  return note.projectId===reader.projectId&&(visibility!=='private'||note.employeeId===reader.employeeId);
 })};
}
