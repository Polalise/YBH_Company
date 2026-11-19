import {parsePullRequest,isPreviousGitHubObservation,type GitHubObservation} from './github.ts';
import type {ArtifactFileEvidence} from './artifact-file-evidence.ts';
export interface FilePullRequestEvidence {
 schema:'ybh-file-pr-evidence/v1';url:string;repository:string;
 observedHead?:string;observedBase?:string;checkedAt?:string;previous:boolean;
 headComparison:'same'|'different'|'unknown';headCheckTarget:'linked'|'unconfirmed';headCheckTargetSha?:string;
}
const object=(v:unknown):v is Record<string,any>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const sha=(v:unknown):v is string=>typeof v==='string'&&/^([a-f0-9]{40}|[a-f0-9]{64})$/i.test(v);
const clock=(v:unknown):v is string=>typeof v==='string'&&v.length===24&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
/** Only identity/freshness projection. No check conclusion or task completion is derived. */
export function filePullRequestEvidence(file:ArtifactFileEvidence,url:string,repository:string,value:unknown,now:number):FilePullRequestEvidence|undefined{
 let ref;try{ref=parsePullRequest(url);}catch{return;}
 const expected=(ref.owner+'/'+ref.repository).toLowerCase();if(repository!==expected||!sha(file.head))return;
 const base:FilePullRequestEvidence={schema:'ybh-file-pr-evidence/v1',url:ref.url,repository:expected,previous:true,headComparison:'unknown',headCheckTarget:'unconfirmed'};
 if(!object(value)||value.url!==ref.url||!['ready','error'].includes(value.state)||typeof value.stale!=='boolean'||!object(value.data))return base;
 const data=value.data;if(data.url!==ref.url||data.number!==ref.number||typeof data.repository!=='string'||data.repository.toLowerCase()!==expected||!sha(data.headSha))return base;
 base.observedHead=data.headSha.toLowerCase();if(sha(data.baseSha))base.observedBase=data.baseSha.toLowerCase();if(clock(value.checkedAt))base.checkedAt=value.checkedAt;
 base.previous=!base.checkedAt||isPreviousGitHubObservation(value as unknown as GitHubObservation,false,now);
 base.headComparison=file.head.toLowerCase()===base.observedHead?'same':'different';
 if(Array.isArray(data.checks)&&data.checks.length<=2){const heads=data.checks.filter((t:unknown)=>object(t)&&t.kind==='head');if(heads.length===1&&object(file.headFile)&&file.headFile.state==='same-bytes'&&sha(file.headFile.blob)&&heads[0].verified===true&&sha(heads[0].sha)&&heads[0].sha.toLowerCase()===base.observedHead&&base.headComparison==='same'){base.headCheckTarget='linked';base.headCheckTargetSha=heads[0].sha.toLowerCase();}}
 return base;
}
