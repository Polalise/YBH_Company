import {parsePullRequest,validCheckAnnotations,type GitHubAnnotation} from './github.ts';
export const FILE_ANNOTATION_LIMIT=20;
export interface FileCheckAnnotations {path:string;limited:boolean;entries:{check:string;startLine:number;endLine:number;level:GitHubAnnotation['level']}[]}
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const only=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).every(k=>keys.includes(k));
const sha=(v:unknown):v is string=>typeof v==='string'&&/^([a-f0-9]{40}|[a-f0-9]{64})$/.test(v);
const clean=(v:unknown,max=300):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\p{Cc}\p{Cf}]/u.test(v);
const line=(v:unknown,min:number,max:number)=>Number.isSafeInteger(v)&&Number(v)>=min&&Number(v)<=max;
/** The only verified head target of one PR reading. Two head targets are ambiguous, so neither is used. */
export function verifiedHeadChecks(data:unknown,head:string):{limited:boolean;entries:unknown[]}|undefined{
 if(!object(data)||!sha(head)||data.headSha!==head||!Array.isArray(data.checks))return;
 const heads=(data.checks as unknown[]).filter(v=>object(v)&&v.kind==='head') as Record<string,unknown>[];if(heads.length!==1)return;
 const [target]=heads;if(target.verified!==true||target.sha!==head||typeof target.limited!=='boolean'||!Array.isArray(target.entries)||target.entries.length>100)return;
 return {limited:target.limited,entries:target.entries};
}
/** Positions on exactly this path inside its real lines. Anything not provably from this head only marks the result as partial. */
export function fileCheckAnnotations(path:string,lines:number,target:{limited:boolean;entries:unknown[]},suiteMatches:(check:object)=>boolean):FileCheckAnnotations{
 const entries:FileCheckAnnotations['entries']=[];let limited=target.limited;
 for(const check of target.entries){
  if(!object(check)||!clean(check.name)||!suiteMatches(check)||typeof check.annotationsLimited!=='boolean'||!validCheckAnnotations(check.annotations)){limited=true;continue;}
  limited||=check.annotationsLimited;
  for(const row of check.annotations)if(row.path===path){if(row.endLine>lines||entries.length>=FILE_ANNOTATION_LIMIT){limited=true;continue;}entries.push({check:check.name,startLine:row.startLine,endLine:row.endLine,level:row.level});}
 }
 return {path,limited,entries};
}
/** Client boundary: only captured HEAD-identical files, once each. A line needs at least one byte, so bytes bound the line numbers. */
export function validFileCheckAnnotations(value:unknown,files:readonly {path:string;bytes:number;matchesCommit:boolean}[]):value is FileCheckAnnotations[]{
 return Array.isArray(value)&&value.length<=files.length&&new Set(value.map(v=>object(v)?v.path:undefined)).size===value.length&&value.every(v=>{
  if(!object(v)||!only(v,['path','limited','entries'])||typeof v.limited!=='boolean'||!Array.isArray(v.entries)||v.entries.length>FILE_ANNOTATION_LIMIT)return false;
  const file=files.find(f=>f.path===v.path);if(!file?.matchesCommit)return false;
  return v.entries.every((e:unknown)=>object(e)&&only(e,['check','startLine','endLine','level'])&&clean(e.check)&&line(e.startLine,1,file.bytes)&&line(e.endLine,Number(e.startLine),file.bytes)&&['NOTICE','WARNING','FAILURE'].includes(e.level as string));
 });
}
export function annotationLineUrl(pullRequestUrl:unknown,head:string,path:string,startLine:number,endLine:number):string|undefined{
 if(!sha(head)||!clean(path,1000)||path.includes('\\')||path.split('/').some(p=>!p||p==='.'||p==='..')||!line(startLine,1,10000000)||!line(endLine,startLine,10000000))return;
 try{const ref=parsePullRequest(pullRequestUrl);return `https://github.com/${ref.owner}/${ref.repository}/blob/${head}/${path.split('/').map(encodeURIComponent).join('/')}#L${startLine}${endLine===startLine?'':'-L'+endLine}`;}catch{return;}
}
