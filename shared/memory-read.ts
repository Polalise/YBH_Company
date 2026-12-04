import type {Directory} from './directory.ts';
import {memoryDue} from './memory-policy.ts';
import {memoryHistoryIssue} from './memory-record.ts';

export type MemoryReader={kind:'operator'}|{kind:'remote'}|{kind:'employee';projectId:string;employeeId:string};

export function memoryDirectoryFor(directory:Directory,reader:MemoryReader,now=Date.now()):Directory{
 const notes=directory.notes;
 if(!Array.isArray(notes)||notes.some(note=>!note||typeof note.id!=='string')||
  new Set(notes.map(note=>note.id)).size!==notes.length||memoryHistoryIssue(notes))return {...directory,notes:[]};
 return {...directory,notes:notes.filter(note=>{
  if(memoryDue(note,now))return false;
  if(reader.kind==='operator')return true;
  const visibility=note.policy?.visibility??'public';
  if(reader.kind==='remote')return visibility==='public';
  return note.projectId===reader.projectId&&(visibility!=='private'||note.employeeId===reader.employeeId);
 })};
}
