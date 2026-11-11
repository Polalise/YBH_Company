import type {ArtifactFileEvidence} from './artifact-file-evidence.ts';
import type {FilePullRequestEvidence} from './file-pr-evidence.ts';
export interface CheckAnnotationPosition {path:string;startLine:number;endLine:number;level:'NOTICE'|'WARNING'|'FAILURE'}
export interface CheckAnnotations {sha:string;total:number;limited:boolean;entries:CheckAnnotationPosition[]}
export type FileCheckAnnotations={state:'unavailable'}|{state:'ready';head:string;fileBlob:string;relativePath:string;checkedAt:string;limited:boolean;entries:{check:string;startLine:number;endLine:number;level:CheckAnnotationPosition['level']}[]};
const object=(v:unknown):v is Record<string,any>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const sha=(v:unknown):v is string=>typeof v==='string'&&/^([a-f0-9]{40}|[a-f0-9]{64})$/.test(v);
const count=(v:unknown,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&Number(v)>=min&&Number(v)<=max;
const clean=(v:unknown,max=300):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\p{Cc}\p{Cf}]/u.test(v);
const clock=(v:unknown):v is string=>typeof v==='string'&&v.length===24&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
export function validCheckAnnotations(v:unknown):v is CheckAnnotations {
 return object(v)&&sha(v.sha)&&count(v.total)&&typeof v.limited==='boolean'&&Array.isArray(v.entries)&&v.entries.length<=5&&v.total>=v.entries.length&&v.entries.every(e=>object(e)&&clean(e.path)&&!e.path.includes('\\')&&!e.path.includes(':')&&e.path.split('/').every((p:string)=>p&&p!=='.'&&p!=='..')&&count(e.startLine,1)&&count(e.endLine,e.startLine)&&['NOTICE','WARNING','FAILURE'].includes(e.level))&&(!v.limited?v.total===v.entries.length:true);
}
export function fileCheckAnnotations(file:ArtifactFileEvidence,pr:FilePullRequestEvidence,observation:unknown):FileCheckAnnotations {
 if(file.headFile.state!=='same-bytes'||pr.previous||pr.headComparison!=='same'||pr.headCheckTarget!=='linked'||!sha(file.headFile.blob)||!clock(pr.checkedAt)||!object(observation)||!object(observation.data)||(typeof observation.data.headSha!=='string'||observation.data.headSha.toLowerCase()!==file.head)||!Array.isArray(observation.data.checks))return {state:'unavailable'};
 const heads=observation.data.checks.filter((v:unknown)=>object(v)&&v.kind==='head');if(heads.length!==1)return {state:'unavailable'};
 const target=heads[0];if(target.verified!==true||typeof target.sha!=='string'||target.sha.toLowerCase()!==file.head||typeof target.limited!=='boolean'||!Array.isArray(target.entries)||target.entries.length>100)return {state:'unavailable'};
 const entries:Extract<FileCheckAnnotations,{state:'ready'}>['entries']=[];let limited=target.limited;
 for(const check of target.entries){
  if(!object(check)||!clean(check.name)||!validCheckAnnotations(check.annotations)||check.annotations.sha!==file.head){limited=true;continue;}
  limited ||= check.annotations.limited;
  for(const row of check.annotations.entries)if(row.path===file.relativePath){if(row.endLine>file.lines||entries.length>=20){limited=true;continue;}entries.push({check:check.name,startLine:row.startLine,endLine:row.endLine,level:row.level});}
 }
 return {state:'ready',head:file.head,fileBlob:file.headFile.blob,relativePath:file.relativePath,checkedAt:pr.checkedAt,limited,entries};
}
export function validFileCheckAnnotations(v:unknown,file:ArtifactFileEvidence,pr:FilePullRequestEvidence):v is FileCheckAnnotations {
 if(!object(v))return false;if(v.state==='unavailable')return Object.keys(v).length===1;
 return v.state==='ready'&&!pr.previous&&pr.headComparison==='same'&&pr.headCheckTarget==='linked'&&file.headFile.state==='same-bytes'&&v.head===file.head&&v.fileBlob===file.headFile.blob&&v.relativePath===file.relativePath&&v.checkedAt===pr.checkedAt&&clock(v.checkedAt)&&typeof v.limited==='boolean'&&Array.isArray(v.entries)&&v.entries.length<=20&&v.entries.every(e=>object(e)&&clean(e.check)&&count(e.startLine,1,file.lines)&&count(e.endLine,e.startLine,file.lines)&&['NOTICE','WARNING','FAILURE'].includes(e.level));
}
