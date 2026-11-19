import {validFileCheckAnnotations} from '../shared/file-check-annotations.ts';
import {validArtifactFileDiff} from '../shared/artifact-file-diff.ts';
import {parsePullRequest} from '../shared/github.ts';
import type {OfficeTask} from '../shared/contracts.ts';
import type {TaskFileEvidence} from '../shared/artifact-file-evidence.ts';
const object=(v:unknown):v is Record<string,any>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown,max=4096):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\p{Cc}\p{Cf}]/u.test(v);
const count=(v:unknown,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&Number(v)>=min&&Number(v)<=max;
const sha=(v:unknown)=>typeof v==='string'&&/^([0-9a-f]{40}|[0-9a-f]{64})$/.test(v),hash=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
export function taskFileScope(workspace:string,revision:number,task:OfficeTask):string|undefined{
 if(!text(workspace)||!count(revision)||!task||task.source!=='manual'||!count(task.revision,1)||![task.id,task.projectId,task.title,task.artifact?.id,task.artifact?.name,task.artifact?.version].every(v=>text(v,300)))return;
 return JSON.stringify({workspaceRoot:workspace,boardRevision:revision,taskId:task.id,taskRevision:task.revision,projectId:task.projectId,title:task.title,artifact:{id:task.artifact!.id,name:task.artifact!.name,version:task.artifact!.version},...(task.pullRequestUrl?{pullRequestUrl:task.pullRequestUrl}:{})});
}
export function receiveTaskFileEvidence(value:unknown,scope:string,selected:{checkout:string;relative:string;comparePr?:boolean;compareDiff?:boolean}):TaskFileEvidence{
 const fail=()=>new Error('파일 확인 응답의 작업·버전·형식을 확인하지 못했습니다.');
 if(!object(value)||value.schema!=='ybh-task-file-evidence/v1'||!object(value.binding)||!object(value.file))throw fail();
 const b=value.binding,f=value.file;const actual=JSON.stringify({workspaceRoot:b.workspaceRoot,boardRevision:b.boardRevision,taskId:b.taskId,taskRevision:b.taskRevision,projectId:b.projectId,title:b.title,artifact:b.artifact,...(b.pullRequestUrl?{pullRequestUrl:b.pullRequestUrl}:{})});
 if(actual!==scope||b.includePr!==!!selected.comparePr||!!b.includeDiff!==!!selected.compareDiff||b.selectedCheckout!==selected.checkout||b.selectedRelativePath!==selected.relative||f.schema!=='ybh-artifact-file-evidence/v1'||f.basis!=='explicit-local-inspection'||f.projectId!==b.projectId||![f.checkout,f.commonGitDir,f.relativePath,f.canonicalPath].every(v=>text(v))||![f.fileId,f.repositoryFileId,f.sha256].every(hash)||!sha(f.head)||!count(f.bytes,1,32768)||!count(f.lines,1,1500)||!object(f.headFile)||!['same-bytes','different-bytes','not-in-head','unsupported-mode'].includes(f.headFile.state)||!text(f.inspectedAt,24)||!Number.isFinite(Date.parse(f.inspectedAt))||new Date(f.inspectedAt).toISOString()!==f.inspectedAt)throw fail();
 if(['same-bytes','different-bytes'].includes(f.headFile.state)&&!sha(f.headFile.blob))throw fail();
 const expected=/^([0-9a-f]{40}|[0-9a-f]{64})$/i.test(b.artifact.version)?b.artifact.version.toLowerCase():undefined;
 if(f.requestedVersion!==expected||f.versionComparison!==(expected?(expected===f.head?'same-head':'different-head'):'unprovided')||!Array.isArray(f.limitations)||f.limitations.length>16||!f.limitations.every((v:unknown)=>text(v,100))||!f.limitations.includes('not-pr-or-ci-verification'))throw fail();
 if(selected.comparePr){
  let ref;try{ref=parsePullRequest(b.pullRequestUrl);}catch{throw fail();}const pr=value.pr;
  if(!object(pr)||pr.schema!=='ybh-file-pr-evidence/v1'||pr.url!==ref.url||pr.repository!==(ref.owner+'/'+ref.repository).toLowerCase()||typeof pr.previous!=='boolean'||!['same','different','unknown'].includes(pr.headComparison)||!['linked','unconfirmed'].includes(pr.headCheckTarget))throw fail();
  if(pr.checkedAt!==undefined&&(typeof pr.checkedAt!=='string'||pr.checkedAt.length!==24||!Number.isFinite(Date.parse(pr.checkedAt))||new Date(pr.checkedAt).toISOString()!==pr.checkedAt))throw fail();
  if((!pr.previous&&!pr.checkedAt)||(pr.observedHead!==undefined&&!sha(pr.observedHead))||(pr.observedBase!==undefined&&!sha(pr.observedBase)))throw fail();
  if(pr.headComparison!==(pr.observedHead?(pr.observedHead===f.head.toLowerCase()?'same':'different'):'unknown'))throw fail();
  if(pr.headCheckTarget==='linked'&&(f.headFile.state!=='same-bytes'||pr.headComparison!=='same'||pr.headCheckTargetSha!==pr.observedHead))throw fail();
 }else if(Object.hasOwn(value,'pr'))throw fail();
 if(selected.compareDiff){if(!selected.comparePr||!validArtifactFileDiff(value.diff,value.file as unknown as TaskFileEvidence['file'],value.pr))throw fail();}else if(Object.hasOwn(value,'diff'))throw fail();
 if(value.annotations!==undefined&&(!selected.comparePr||!validFileCheckAnnotations(value.annotations,value.file as unknown as TaskFileEvidence['file'],value.pr)))throw fail();
 return value as unknown as TaskFileEvidence;
}

export async function taskFileResponse(response:Pick<Response,'ok'|'status'|'json'>,scope:string,selected:{checkout:string;relative:string;comparePr?:boolean;compareDiff?:boolean}):Promise<TaskFileEvidence>{
 if(!response.ok)throw Error(response.status===409?'작업·보드 버전이 바뀌었습니다. 최신 자료에서 다시 확인해 주세요.':response.status===403?'로컬 관제 화면에서만 파일을 확인할 수 있습니다.':response.status===503?'파일 확인을 지금 제공할 수 없습니다. 완료 후 직접 다시 요청해 주세요.':'선택 파일을 확인하지 못했습니다. 경로·파일 허용 범위와 Git 상태를 확인해 주세요.');
 let value:unknown;try{value=await response.json();}catch{throw Error('파일 확인 응답을 읽지 못했습니다. 직접 다시 요청해 주세요.');}
 return receiveTaskFileEvidence(value,scope,selected);
}
