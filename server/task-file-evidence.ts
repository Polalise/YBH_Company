import type {OfficeBoard,OfficeConfig} from '../shared/contracts.ts';
import type {TaskFileEvidence} from '../shared/artifact-file-evidence.ts';
import type {GitHubObservation} from '../shared/github.ts';
import {parsePullRequest} from '../shared/github.ts';
import {filePullRequestEvidence} from '../shared/file-pr-evidence.ts';
import {artifactGitHubRepository} from './artifact-file-evidence.ts';
import {inspectArtifactFile} from './artifact-file-evidence.ts';
import {fileCheckAnnotations} from '../shared/file-check-annotations.ts';
import {inspectArtifactFileDiff} from './artifact-file-diff.ts';
import {BoardError} from './board.ts';
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=300&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
const revision=(v:unknown,min=0)=>Number.isSafeInteger(v)&&Number(v)>=min;
const conflict=()=>new BoardError('작업·산출물 또는 보드 버전이 바뀌었거나 미확인입니다. 최신 자료에서 다시 확인해 주세요.',409);
export class TaskFileInspector {
 private busy=false;
 constructor(private config:OfficeConfig,private board:()=>OfficeBoard,private inspect:typeof inspectArtifactFile=inspectArtifactFile,private options:{github?:{read:(taskId:string,force?:boolean,expected?:{url:string;projectId:string})=>Promise<GitHubObservation>};repository?:typeof artifactGitHubRepository;now?:()=>number;diff?:typeof inspectArtifactFileDiff}={}){}
 private binding(input:Record<string,unknown>):TaskFileEvidence['binding']{
  const board=this.board();if(!board||!revision(board.revision)||board.revision!==input.boardRevision||!Array.isArray(board.tasks)||board.tasks.length>500)throw conflict();
  const rows=board.tasks.filter(t=>t&&t.id===input.taskId);if(rows.length!==1)throw conflict();const task=rows[0];
  if(task.source!=='manual'||!text(task.id)||!text(task.projectId)||!text(task.title)||!revision(task.revision,1)||task.revision!==input.taskRevision||!task.artifact||![task.artifact.id,task.artifact.name,task.artifact.version].every(text)||this.config.projects.filter(p=>p.enabled&&p.id===task.projectId).length!==1||typeof this.config.workspaceRoot!=='string'||!this.config.workspaceRoot)throw conflict();
  if(task.pullRequestUrl!==undefined&&(typeof task.pullRequestUrl!=='string'||task.pullRequestUrl.length>500||/[\p{Cc}\p{Cf}]/u.test(task.pullRequestUrl)))throw conflict();
  return {includePr:input.comparePr===true,...(input.compareDiff===true?{includeDiff:true as const}:{}),selectedCheckout:input.checkout as string,selectedRelativePath:input.relativePath as string,workspaceRoot:this.config.workspaceRoot,boardRevision:board.revision,taskId:task.id,taskRevision:task.revision,projectId:task.projectId,title:task.title,artifact:{id:task.artifact.id,name:task.artifact.name,version:task.artifact.version},...(task.pullRequestUrl?{pullRequestUrl:task.pullRequestUrl}:{})};
 }
 async read(value:unknown):Promise<TaskFileEvidence>{
  if(!object(value)||Object.keys(value).some(k=>!['taskId','taskRevision','boardRevision','checkout','relativePath','comparePr','compareDiff'].includes(k))||(value.comparePr!==undefined&&typeof value.comparePr!=='boolean')||(value.compareDiff!==undefined&&typeof value.compareDiff!=='boolean')||(value.compareDiff===true&&value.comparePr!==true)||!text(value.taskId)||!revision(value.taskRevision,1)||!revision(value.boardRevision)||!text(value.relativePath)||typeof value.checkout!=='string'||value.checkout.length>4096||!value.checkout)throw new BoardError('작업 버전과 명시적 checkout·상대 파일 경로를 확인해 주세요.');
  if(this.busy)throw new BoardError('다른 파일 확인이 진행 중입니다. 완료 후 직접 다시 요청해 주세요.',503);
  const before=this.binding(value);this.busy=true;
  try{
   const version=/^([0-9a-f]{40}|[0-9a-f]{64})$/i.test(before.artifact.version)?before.artifact.version:undefined;
   let file=await this.inspect(this.config,{projectId:before.projectId,checkout:value.checkout,relativePath:value.relativePath,version});
   let pr:TaskFileEvidence['pr'],diff:TaskFileEvidence['diff'],annotations:TaskFileEvidence['annotations'];
   if(before.includePr){
    if(!this.options.github||!before.pullRequestUrl)throw new BoardError('이 작업의 연결한 PR을 함께 확인할 수 없습니다.');
    let ref;try{ref=parsePullRequest(before.pullRequestUrl);}catch{throw new BoardError('연결한 PR 주소를 확인해 주세요.');}
    const repository=(ref.owner+'/'+ref.repository).toLowerCase(),root=this.config.projects.find(p=>p.enabled&&p.id===before.projectId)!.root,readRepository=this.options.repository||artifactGitHubRepository;
    const origins=await Promise.all([readRepository(file.checkout),readRepository(root)]);
    if(origins.some(r=>r!==repository))throw new BoardError('선택 checkout과 등록 프로젝트의 origin이 연결한 PR 저장소와 다릅니다.');
    if(JSON.stringify(this.binding(value))!==JSON.stringify(before))throw conflict();
    const observation=await this.options.github.read(before.taskId,false,{url:before.pullRequestUrl,projectId:before.projectId});
    pr=filePullRequestEvidence(file,before.pullRequestUrl,repository,observation,(this.options.now||Date.now)());if(!pr)throw conflict();
    if(before.includeDiff)diff=await (this.options.diff||inspectArtifactFileDiff)(file,pr);
    const after=await this.inspect(this.config,{projectId:before.projectId,checkout:value.checkout,relativePath:value.relativePath,version});
    const keys=['projectId','checkout','commonGitDir','relativePath','canonicalPath','fileId','repositoryFileId','sha256','bytes','lines','head','headFile','requestedVersion','versionComparison'] as const;
    if(JSON.stringify(keys.map(k=>file[k]))!==JSON.stringify(keys.map(k=>after[k])))throw conflict();
    const checkedOrigins=await Promise.all([readRepository(after.checkout),readRepository(root)]);if(checkedOrigins.some(r=>r!==repository))throw conflict();
    file=after;pr=filePullRequestEvidence(file,before.pullRequestUrl,repository,observation,(this.options.now||Date.now)());if(!pr)throw conflict();if(diff?.state==='ready'&&pr.previous)diff={state:'unavailable',reason:'file-or-pr-unconfirmed'};
    annotations=fileCheckAnnotations(file,pr,observation);
   }
   if(JSON.stringify(this.binding(value))!==JSON.stringify(before))throw conflict();
   return {schema:'ybh-task-file-evidence/v1',binding:before,file,...(pr?{pr}:{}),...(diff?{diff}:{}),...(annotations?{annotations}:{})};
  }catch(error){if(error instanceof BoardError)throw error;throw new BoardError('선택 파일의 로컬 근거를 확인하지 못했습니다. checkout·파일 허용 범위와 Git 상태를 확인해 주세요.');}
  finally{this.busy=false;}
 }
}
