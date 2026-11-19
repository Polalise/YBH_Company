import type {CheckAnnotations,CheckAnnotationPosition} from '../shared/file-check-annotations.ts';
import {redactPublicText} from './progress.ts';
const object=(v:unknown):v is Record<string,any>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const sha=(v:unknown):v is string=>typeof v==='string'&&/^([a-f0-9]{40}|[a-f0-9]{64})$/i.test(v);
const count=(v:unknown,min=0)=>Number.isSafeInteger(v)&&Number(v)>=min;
/** Bounded metadata only. No annotation body, title, URL, raw details, or query pagination. */
export function normalizeCheckAnnotations(node:unknown,commitSha:unknown):CheckAnnotations|undefined{
 if(!object(node)||!sha(commitSha)||!sha(node.checkSuite?.commit?.oid)||node.checkSuite.commit.oid.toLowerCase()!==commitSha.toLowerCase())return;
 const c=node.annotations;if(!object(c)||!Array.isArray(c.nodes)||!count(c.totalCount)||c.totalCount<c.nodes.length||typeof c.pageInfo?.hasNextPage!=='boolean')return;
 let limited=c.pageInfo.hasNextPage||c.nodes.length>5||c.totalCount!==c.nodes.length;
 const entries:CheckAnnotationPosition[]=[];
 for(const row of c.nodes.slice(0,5)){
  const p=row?.path,start=row?.location?.start?.line,end=row?.location?.end?.line;
  if(typeof p!=='string'||!p||p.length>300||/[\p{Cc}\p{Cf}\\:]/u.test(p)||p.split('/').some((part:string)=>!part||part==='.'||part==='..')||redactPublicText(p)!==p||!count(start,1)||!count(end,start)||!['NOTICE','WARNING','FAILURE'].includes(row?.annotationLevel)){limited=true;continue;}
  entries.push({path:p,startLine:start,endLine:end,level:row.annotationLevel});
 }
 return {sha:commitSha.toLowerCase(),total:c.totalCount,limited,entries};
}
