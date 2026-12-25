import {createHash,randomUUID} from 'node:crypto';
import {lstat,realpath,open} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
import type {OfficeBoard,OfficeConfig,OfficeTask,Session} from '../shared/contracts.ts';
import type {ExecutionView} from '../shared/execution.ts';
import {activeRunStates} from '../shared/execution.ts';
import {parsePullRequest,type GitHubObservation} from '../shared/github.ts';
import {TASK_EVIDENCE_LIMITS,type TaskFileEvidence,type EvidenceFile,type TaskEvidenceReport,type EvidenceBlock,type DeclaredFileInterval,evidenceBlockLabels} from '../shared/task-evidence.ts';
import {taskDependencyPreview} from '../src/task-dependencies.ts';
import {fileCheckAnnotations,verifiedHeadChecks} from '../shared/file-check-annotations.ts';
import {hasMatchingSuiteCommit} from './github.ts';
import {Store} from './store.ts';
import {BoardError} from './board.ts';
import {commonGitDir} from './registry.ts';
import {physicalFileIdentity,verifyObservedFileBinding} from './file-work.ts';
import {recordedFileOverlaps} from '../shared/file-work.ts';
import {isolatedGitReadEnvironment} from './git-read-environment.ts';
import {inspectTaskFileDiff} from './task-file-diff.ts';
import type {TaskFileDiffReceipt} from '../shared/task-file-diff.ts';

const exec=promisify(execFile),hash=(v:string|Uint8Array)=>createHash('sha256').update(v).digest('hex');
const identity=(v:unknown,max=300):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
const sha=(v:unknown):v is string=>typeof v==='string'&&/^([a-f0-9]{40}|[a-f0-9]{64})$/.test(v);
function fail(message='파일 근거의 범위·버전·읽기 조건을 확인하지 못했습니다.',status=409):never{throw new BoardError(message,status);}
const plain=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const shape=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).every(k=>keys.includes(k));
type Stored=TaskFileEvidence&{checkout:string};
export interface EvidenceOptions {sessions:()=>Session[];execution:()=>ExecutionView;github?:(taskId:string,force:boolean)=>Promise<GitHubObservation>;changed?:()=>void;now?:()=>number}

function fileNames(input:unknown):string[]{
 if(!Array.isArray(input)||!input.length||input.length>TASK_EVIDENCE_LIMITS.files)fail('상대 파일은 1~20개를 선택해 주세요.',400);
 const files=input as unknown[];
 if(!files.every((p):p is string=>identity(p,1000)&&!/[\\:*?<>|]/.test(p)&&!path.posix.isAbsolute(p)&&p.split('/').every(s=>s!=='.'&&s!=='..'&&s.length>0&&!/[ .]$/.test(s)&&!/^\.git$/i.test(s)&&! /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(s))))fail('프로젝트 안의 일반 상대 파일 경로만 선택할 수 있습니다.',400);
 if(new Set(files.map(p=>process.platform==='win32'?p.toLowerCase():p)).size!==files.length)fail('같은 파일을 중복 선택하지 마세요.',400);
 return [...files].sort();
}
async function git(root:string,args:string[],maxBuffer=8192){
 return (await exec('git',['--no-optional-locks','--no-replace-objects','-c','protocol.allow=never','-c','core.fsmonitor=false','-C',root,...args],{windowsHide:true,timeout:3000,maxBuffer,encoding:'buffer',env:isolatedGitReadEnvironment()})).stdout;
}
async function localGit(root:string){
 try{const partial=await git(root,['config','--get-regexp','^(extensions[.]partialclone|remote[.].*[.]promisor)$']);if(partial.length)fail('부분 clone의 자동 object 조회는 사용하지 않습니다.');}catch(error){if(error instanceof BoardError)throw error;if((error as {code?:number}).code!==1)throw error;}
 const top=(await git(root,['rev-parse','--show-toplevel'])).toString('utf8').trim();if(await realpath(top)!==root)fail('Git checkout 루트에서 파일을 선택해 주세요.');
}
const fileId=physicalFileIdentity;
const statKey=(s:{dev:bigint;ino:bigint;size:bigint;mtimeNs:bigint;ctimeNs:bigint})=>`${s.dev}:${s.ino}:${s.size}:${s.mtimeNs}:${s.ctimeNs}`;
/** Reject path links and read through one descriptor. No source bytes are returned or persisted. */
async function inspectFile(root:string,relative:string,head:string):Promise<EvidenceFile>{
 let current=root;for(const part of relative.split('/')){current=path.join(current,part);const s=await lstat(current);if(s.isSymbolicLink())fail();}
 const absolute=path.join(root,...relative.split('/'));if(await realpath(absolute)!==absolute)fail();
 const before=await lstat(absolute,{bigint:true});if(!before.isFile()||before.size>BigInt(TASK_EVIDENCE_LIMITS.fileBytes)||before.ino===0n)fail('일반 파일·파일 크기·물리 식별자를 확인하지 못했습니다.');
 const handle=await open(absolute,'r');let bytes:Buffer;
 try{const opened=await handle.stat({bigint:true});if(statKey(opened)!==statKey(before))fail();const buffer=Buffer.alloc(Number(before.size)+1);let offset=0;while(offset<buffer.length){const read=await handle.read(buffer,offset,buffer.length-offset,offset);if(!read.bytesRead)break;offset+=read.bytesRead;}bytes=buffer.subarray(0,offset);if(bytes.length!==Number(before.size)||statKey(await handle.stat({bigint:true}))!==statKey(before))fail();}finally{await handle.close();}
 if(statKey(await lstat(absolute,{bigint:true}))!==statKey(before)||await realpath(absolute)!==absolute)fail();
 const sha256=hash(bytes!);let commitBlob:string|undefined,matchesCommit=false;
 try{const tree=(await git(root,['ls-tree','-z',head,'--',':(literal)'+relative])).toString('utf8');const match=/^100(?:644|755) blob ([a-f0-9]{40}|[a-f0-9]{64})\t([^\0]+)\0$/.exec(tree);if(match&&match[2]===relative){commitBlob=match[1];const size=Number((await git(root,['cat-file','-s',commitBlob])).toString().trim());if(Number.isSafeInteger(size)&&size>=0&&size<=TASK_EVIDENCE_LIMITS.fileBytes){const blob=await git(root,['cat-file','blob',commitBlob],TASK_EVIDENCE_LIMITS.fileBytes+1);matchesCommit=hash(blob)===sha256;}}}catch{/* Untracked/unsupported/missing Git blobs remain explicit, never a match. */}
 return {path:relative,sha256,bytes:bytes!.length,identity:fileId(before),commitBlob,matchesCommit};
}
/** Line total of one committed blob. Bytes are counted and dropped. */
async function blobLines(root:string,blob:string){const bytes=await git(root,['cat-file','blob',blob],TASK_EVIDENCE_LIMITS.fileBytes+1);let lines=bytes.length&&bytes[bytes.length-1]!==10?1:0;for(const byte of bytes)if(byte===10)lines++;return lines;}
async function inspect(root:string,files:string[]){
 const rootBefore=await lstat(root,{bigint:true});if(!rootBefore.isDirectory()||rootBefore.isSymbolicLink()||await realpath(root)!==root)fail();
 await localGit(root);const head=(await git(root,['rev-parse','--verify','HEAD^{commit}'])).toString('utf8').trim();if(!sha(head))fail();
 const result:EvidenceFile[]=[];let bytes=0;for(const relative of files){const f=await inspectFile(root,relative,head);bytes+=f.bytes;if(bytes>TASK_EVIDENCE_LIMITS.totalBytes)fail('선택 파일의 합계는 4 MiB 이내여야 합니다.');result.push(f);}
 if(statKey(await lstat(root,{bigint:true}))!==statKey(rootBefore)||(await git(root,['rev-parse','--verify','HEAD^{commit}'])).toString().trim()!==head)fail();
 const checkoutIdentity=hash(`checkout:${root}:${rootBefore.dev}:${rootBefore.ino}`),digest=hash(JSON.stringify({checkoutIdentity,head,files:result}));return {head,checkoutIdentity,digest,files:result};
}

export class TaskEvidenceManager {
 private pending=new Set<string>();
 // Commit IDs from the last explicit check only. Line comparison reuses them and never starts a GitHub read.
 private pulls=new Map<string,{url:string;head:string;base:string;checkedAt:number}>();
 constructor(private store:Store,private config:OfficeConfig,private options:EvidenceOptions){
  store.db.exec('CREATE TABLE IF NOT EXISTS office_task_evidence(task_id TEXT PRIMARY KEY,data TEXT NOT NULL);CREATE TABLE IF NOT EXISTS office_file_intervals(id TEXT PRIMARY KEY,data TEXT NOT NULL);');
 }
 private now(){return this.options.now?.()??Date.now();}
 private stamp(){return new Date(this.now()).toISOString();}
 private task(id:unknown,revision?:unknown){
  if(!identity(id))fail('작업 ID를 확인해 주세요.',400);const board=this.store.board(),tasks=board.tasks.filter(t=>t.id===id);
  if(tasks.length!==1||!Number.isSafeInteger(board.revision)||board.revision<0)fail('작업 카드 식별자를 확인하지 못했습니다.');const task=tasks[0];
  if(task.source!=='manual'||!Number.isSafeInteger(task.revision)||task.revision<1||!identity(task.projectId)||!this.config.projects.some(p=>p.enabled&&p.id===task.projectId))fail();
  if(revision!==undefined&&revision!==task.revision)fail('작업 카드가 바뀌었습니다. 최신 카드에서 다시 확인하세요.');return {board,task};
 }
 private read(id:string):Stored|undefined {
  const row=this.store.db.prepare('SELECT data FROM office_task_evidence WHERE task_id=?').get(id) as {data:string}|undefined;if(!row)return;
  try{
   const r:unknown=JSON.parse(row.data),digest=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v),clock=(v:unknown)=>typeof v==='string'&&v.length<=30&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
   if(!plain(r)||r.version!==1||r.taskId!==id||!identity(r.id)||!identity(r.projectId)||!identity(r.checkoutSessionId,1000)||!Number.isSafeInteger(r.taskRevision)||Number(r.taskRevision)<1||!identity(r.checkout,4096)||!sha(r.head)||!digest(r.digest)||!digest(r.checkoutIdentity)||!clock(r.checkedAt)||typeof r.requireGate!=='boolean'||!plain(r.artifact)||!identity(r.artifact.id)||!identity(r.artifact.version)||!Array.isArray(r.files)||!r.files.every(f=>plain(f)&&identity(f.path,1000)&&digest(f.identity)&&digest(f.sha256)&&typeof f.matchesCommit==='boolean'&&Number.isSafeInteger(f.bytes)&&Number(f.bytes)>=0&&Number(f.bytes)<=TASK_EVIDENCE_LIMITS.fileBytes&&(f.commitBlob===undefined||sha(f.commitBlob))))fail();
   fileNames(r.files.map((f:Record<string,unknown>)=>f.path));const files=(r.files as EvidenceFile[]).map(f=>({path:f.path,sha256:f.sha256,bytes:f.bytes,identity:f.identity,commitBlob:f.commitBlob,matchesCommit:f.matchesCommit}));
   if(files.reduce((n,f)=>n+f.bytes,0)>TASK_EVIDENCE_LIMITS.totalBytes||hash(JSON.stringify({checkoutIdentity:r.checkoutIdentity,head:r.head,files}))!==r.digest)fail();
   if(r.review!==undefined&&(!plain(r.review)||!identity(r.review.collaborationId)||!Number.isSafeInteger(r.review.collaborationRevision)||Number(r.review.collaborationRevision)<1||!digest(r.review.digest)||!clock(r.review.confirmedAt)))fail();
   return {...r,files} as unknown as Stored;
  }catch{fail('저장된 파일 근거를 확인하지 못했습니다. 원본은 유지됩니다.');}
 }
 private put(row:Stored){this.store.db.prepare('INSERT INTO office_task_evidence(task_id,data) VALUES(?,?) ON CONFLICT(task_id) DO UPDATE SET data=excluded.data').run(row.taskId,JSON.stringify(row));this.options.changed?.();}
 private public(row:Stored):TaskFileEvidence {return {version:1,id:row.id,taskId:row.taskId,taskRevision:row.taskRevision,projectId:row.projectId,artifact:{id:row.artifact.id,version:row.artifact.version},checkoutSessionId:row.checkoutSessionId,checkoutIdentity:row.checkoutIdentity,head:row.head,files:row.files.map(f=>({path:f.path,sha256:f.sha256,bytes:f.bytes,identity:f.identity,commitBlob:f.commitBlob,matchesCommit:f.matchesCommit})),digest:row.digest,checkedAt:row.checkedAt,requireGate:row.requireGate,...(row.review?{review:{collaborationId:row.review.collaborationId,collaborationRevision:row.review.collaborationRevision,digest:row.review.digest,confirmedAt:row.review.confirmedAt}}:{})};}
 private scopeSignature(projectId:string){const view=this.options.execution();return JSON.stringify([this.store.board().revision,this.options.sessions().filter(s=>s.projectId===projectId).map(s=>[s.id,s.provider,s.projectId,s.checkout,s.turnId,s.activeTools]),view.enabled,view.roots,view.budgetUnavailable,view.budget,view.blockedByMeeting,view.runs.filter(r=>activeRunStates.includes(r.state)).map(r=>[r.id,r.state])]);}
 private intervals(){
  const rows=this.store.db.prepare('SELECT data FROM office_file_intervals ORDER BY rowid DESC LIMIT ?').all(TASK_EVIDENCE_LIMITS.intervals+1) as {data:string}[];if(rows.length>TASK_EVIDENCE_LIMITS.intervals)fail('파일 구간 보관 상한을 확인하지 못했습니다.');
  try{return rows.map(r=>{const i=JSON.parse(r.data);if(!plain(i)||!identity(i.id)||!identity(i.taskId)||!identity(i.projectId)||!identity(i.sessionId,1000)||!identity(i.captureId)||!identity(i.digest)||i.source!=='manual-declaration'||typeof i.startedAt!=='string'||!Number.isFinite(Date.parse(i.startedAt))||i.endedAt!==undefined&&(typeof i.endedAt!=='string'||!Number.isFinite(Date.parse(i.endedAt)))||!Array.isArray(i.fileIdentities)||!i.fileIdentities.length||i.fileIdentities.length>20||!i.fileIdentities.every(f=>typeof f==='string'&&/^[a-f0-9]{64}$/.test(f)))fail();return {id:i.id,taskId:i.taskId,projectId:i.projectId,sessionId:i.sessionId,captureId:i.captureId,digest:i.digest,fileIdentities:[...i.fileIdentities],startedAt:i.startedAt,...(i.endedAt?{endedAt:i.endedAt}:{}),source:'manual-declaration' as const};});}catch{fail('저장된 파일 구간을 확인하지 못했습니다. 원본은 유지됩니다.');}
 }
 private async checkout(task:OfficeTask,sessionId:unknown){
  if(!identity(sessionId,1000))fail('checkout을 확인할 세션을 선택해 주세요.',400);const sessions=this.options.sessions().filter(s=>s.id===sessionId);if(sessions.length!==1)fail();const s=sessions[0];
  if(s.projectId!==task.projectId||!['codex','claude'].includes(s.provider||'')||!identity(s.checkout,4096)||task.ownerSessionId&&task.ownerSessionId!==s.id)fail('같은 프로젝트의 지정 세션 checkout만 사용할 수 있습니다.');
  if(s.checkout.startsWith('\\\\')||path.resolve(s.checkout).split(path.sep).some(p=>p.toLowerCase()==='.git'))fail('로컬 checkout 폴더만 선택할 수 있습니다.');
  const root=await realpath(s.checkout),project=this.config.projects.find(p=>p.enabled&&p.id===task.projectId)!;
  const [a,b]=await Promise.all([commonGitDir(root),commonGitDir(project.root)]);if(!a||a!==b)fail('등록 프로젝트와 checkout의 Git 저장소가 일치하지 않습니다.');return root;
 }
 private ownMeeting(id:string|undefined,task:OfficeTask){if(!id)return false;try{const rows=this.store.db.prepare("SELECT id,state,data FROM office_meetings WHERE state IN ('running','cancelling','unconfirmed')").all() as {id:string;state:string;data:string}[];if(rows.length!==1||rows[0].id!==id||rows[0].state!=='running')return false;const m=JSON.parse(rows[0].data),reservation=this.store.db.prepare("SELECT resource_id FROM office_budget_reservations WHERE resource_id=? AND kind='meeting' AND project_id=?").get(id,task.projectId);return !!reservation&&m.taskId===task.id&&m.taskRevision===task.revision&&m.projectId===task.projectId;}catch{return false;}}
 // The third argument is server-internal and is never accepted from HTTP input.
 async report(taskId:string,checkFiles=false,internalMeetingId?:string):Promise<TaskEvidenceReport>{
  const {task,board}=this.task(taskId),row=this.read(task.id),blocks:EvidenceBlock[]=[],execution=this.options.execution(),scope=this.scopeSignature(task.projectId);let fresh=false;
  if(!row)blocks.push('capture-required');else{
   if(row.taskRevision!==task.revision)blocks.push('task-changed');
   if(!task.artifact||row.artifact.id!==task.artifact.id||row.artifact.version!==task.artifact.version)blocks.push('artifact-changed');
   if(checkFiles)try{const checkout=await this.checkout(task,row.checkoutSessionId);if(checkout!==row.checkout)throw Error();const current=await inspect(checkout,fileNames(row.files.map(f=>f.path)));fresh=current.digest===row.digest;if(!fresh)blocks.push('files-changed');}catch{blocks.push('files-changed');}
  }
  const dependencies=taskDependencyPreview(board,task.id);
  if(dependencies.state==='unknown')blocks.push('dependency-unknown');else if(dependencies.state==='incomplete')blocks.push('dependency-unfinished');
  const review=row?.review,link=review&&board.collaborations.find(c=>c.id===review.collaborationId);
  const reviewConfirmed=!!(row&&review&&review.digest===row.digest&&link&&board.collaborations.filter(c=>c.id===link.id).length===1&&link.revision===review.collaborationRevision&&link.source==='manual'&&link.taskId===task.id&&link.projectId===task.projectId&&link.artifactId===task.artifact?.id&&link.artifactVersion===task.artifact?.version&&link.state==='incorporated'&&link.requesterSessionId!==link.reviewerSessionId&&link.note);
  if(!reviewConfirmed)blocks.push('review-unconfirmed');
  let checks:TaskEvidenceReport['checks']={state:'unknown'},annotations:TaskEvidenceReport['annotations'];
  // The explicit dry-run uses the existing observer's query/cache/budget, never force or a new query kind.
  if(checkFiles)this.pulls.delete(task.id);
  if(checkFiles&&row&&task.pullRequestUrl&&this.options.github)try{
   const observation=await this.options.github(task.id,false),data=observation.data,at=Date.parse(observation.checkedAt||'');
   const url=parsePullRequest(task.pullRequestUrl).url;
   if(observation.state==='ready'&&!observation.stale&&Number.isFinite(at)&&at<=this.now()&&observation.url===url&&data?.url===url&&sha(data.headSha)&&sha(data.baseSha)){if(this.pulls.size>=100)this.pulls.delete(this.pulls.keys().next().value!);this.pulls.set(task.id,{url,head:data.headSha,base:data.baseSha,checkedAt:at});}
   if(observation.state==='ready'&&!observation.stale&&Number.isFinite(at)&&at<=this.now()&&this.now()-at<60000&&observation.url===url&&data?.url===url&&data.headSha===row.head&&row.files.every(f=>f.matchesCommit)){
    const heads=data.checks.filter(c=>c.kind==='head');if(heads.length===1&&heads[0].verified&&!heads[0].limited&&heads[0].sha===row.head&&heads[0].entries.length){const entries=heads[0].entries;checks={state:entries.some(c=>c.state==='failed')?'failed':entries.every(c=>c.state==='passed')?'passed':'unknown',head:row.head,checkedAt:observation.checkedAt,url};}
   }
   const target=fresh&&observation.state==='ready'&&!observation.stale&&Number.isFinite(at)&&at<=this.now()&&this.now()-at<60000&&observation.url===url&&data?.url===url?verifiedHeadChecks(data,row.head):undefined;
   if(target){const linked:NonNullable<typeof annotations>=[];for(const file of row.files)if(file.matchesCommit&&file.commitBlob){const received=fileCheckAnnotations(file.path,Infinity,target,hasMatchingSuiteCommit);linked.push(received.entries.length?fileCheckAnnotations(file.path,await blobLines(row.checkout,file.commitBlob),target,hasMatchingSuiteCommit):received);}annotations=linked;}
  }catch{/* Unavailable evidence stays unknown; it cannot authorize execution. */}
  if(checks.state!=='passed')blocks.push('checks-unconfirmed');
  const ownMeeting=this.ownMeeting(internalMeetingId,task);if(internalMeetingId&&!ownMeeting)fail('회의 실행 예약의 범위가 바뀌었습니다.');
  if(execution.budgetUnavailable)blocks.push('budget-unconfirmed');else if(!execution.enabled)blocks.push('execution-disabled');if(execution.blockedByMeeting&&!ownMeeting||execution.runs.some(r=>activeRunStates.includes(r.state)))blocks.push('slot-busy');
  if(!ownMeeting&&execution.budget?.available.run===false)blocks.push('budget-unavailable');
  if(task.state==='completed')blocks.push('task-completed');if(!task.acceptanceCriteria.length)blocks.push('criteria-empty');
  if(!row||!execution.roots.some(r=>r.projectId===task.projectId&&r.path===row.checkout))blocks.push('root-unavailable');
  const intervals=this.intervals().filter(i=>i.projectId===task.projectId),own=intervals.filter(i=>i.taskId===task.id).slice(0,100),active=intervals.filter(i=>!i.endedAt),mine=active.filter(i=>i.taskId===task.id),overlaps:TaskEvidenceReport['overlaps']=[];
  for(const interval of active.filter(i=>i.taskId!==task.id)){const matches=new Set(mine.flatMap(i=>i.fileIdentities.filter(f=>interval.fileIdentities.includes(f))));if(matches.size)overlaps.push({intervalId:interval.id,otherTaskId:interval.taskId,otherSessionId:interval.sessionId,fileCount:matches.size,source:'manual-declaration'});}
  const sourceRows=this.store.recent(2000),sourceSessions=this.options.sessions(),checkoutIds=new Map<string,string>();
  if(checkFiles&&row){const relevant=new Set(sourceRows.filter(e=>e.projectId===task.projectId&&e.fileWork).map(e=>e.sessionId));for(const s of sourceSessions.filter(s=>s.projectId===task.projectId&&relevant.has(s.id)).slice(0,100))try{const root=await this.checkout({...task,ownerSessionId:undefined},s.id),stat=await lstat(root,{bigint:true});if(stat.isDirectory()&&!stat.isSymbolicLink())checkoutIds.set(s.id,hash(`checkout:${root}:${stat.dev}:${stat.ino}`));}catch{/* Missing, ambiguous or changed checkout does not create an interval. */}}
  const observedFiles=recordedFileOverlaps(sourceRows,task.projectId,sourceSessions.map(s=>({...s,checkoutIdentity:checkoutIds.get(s.id)})),row?.checkoutSessionId||'',row?.files.map(f=>f.identity)||[],row?.checkoutIdentity,verifyObservedFileBinding);
  const current=this.task(task.id,task.revision);if(current.board.revision!==board.revision||JSON.stringify(this.read(task.id))!==JSON.stringify(row)||scope!==this.scopeSignature(task.projectId)||internalMeetingId&&!this.ownMeeting(internalMeetingId,task))fail('대조 중 보드·세션·실행 조건 또는 파일 근거가 바뀌었습니다. 다시 확인하세요.');
  return {version:1,taskId:task.id,taskRevision:task.revision,boardRevision:board.revision,checkedAt:this.stamp(),capture:row?this.public(row):undefined,fresh,blocks:[...new Set(blocks)],eligible:checkFiles&&fresh&&!blocks.length,gateEnabled:row?.requireGate===true,checks,...(annotations?{annotations}:{}),review:reviewConfirmed?'confirmed-manual':'unconfirmed',intervals:own,overlaps:overlaps.slice(0,100),observedOverlap:'unevaluated',observedFiles,limits:TASK_EVIDENCE_LIMITS};
 }
 async mutate(input:unknown):Promise<TaskEvidenceReport>{
  if(!plain(input)||!identity(input.taskId))fail('작업 ID를 확인해 주세요.',400);const taskId=input.taskId;
  if(this.pending.has(taskId)||this.pending.size>=2)fail('파일 근거를 확인 중입니다. 같은 요청을 자동 재전송하지 마세요.');this.pending.add(taskId);
  try{return await this.mutateInternal(input);}finally{this.pending.delete(taskId);}
 }
 /** Read-only positions for one captured file; the stored evidence, board and report shape stay unchanged. */
 async fileLines(input:unknown):Promise<TaskFileDiffReceipt>{
  if(!plain(input)||!shape(input,['type','taskId','taskRevision','captureId','path'])||input.type!=='file-lines'||!identity(input.taskId)||!Number.isSafeInteger(input.taskRevision)||!identity(input.captureId)||!identity(input.path,1000))fail('파일 근거 요청을 확인해 주세요.',400);
  const taskId=input.taskId;if(this.pending.has(taskId)||this.pending.size>=2)fail('파일 근거를 확인 중입니다. 같은 요청을 자동 재전송하지 마세요.');this.pending.add(taskId);
  try{
   const {task,board}=this.task(taskId,input.taskRevision),row=this.read(taskId),file=row?.files.find(f=>f.path===input.path);
   if(!row||row.id!==input.captureId||!file||row.taskRevision!==task.revision||row.artifact.id!==task.artifact?.id||row.artifact.version!==task.artifact?.version)fail('파일 근거가 바뀌었습니다. 다시 확인하세요.');
   const receipt=(diff:TaskFileDiffReceipt['diff']):TaskFileDiffReceipt=>({version:1,taskId,taskRevision:task.revision,captureId:row.id,path:file.path,diff});
   const confirmedPull=()=>{const pull=this.pulls.get(taskId),age=pull?this.now()-pull.checkedAt:-1;return pull&&age>=0&&age<60000&&task.pullRequestUrl&&pull.url===parsePullRequest(task.pullRequestUrl).url&&pull.head===row.head?pull:undefined;};
   const pull=confirmedPull();if(!pull||!file.matchesCommit)return receipt({state:'unavailable',reason:'file-or-pr-unconfirmed'});
   const names=fileNames(row.files.map(f=>f.path)),unchanged=async()=>{const root=await this.checkout(task,row.checkoutSessionId);if(root!==row.checkout||(await inspect(root,names)).digest!==row.digest)fail('확인한 파일·checkout·HEAD가 바뀌었습니다. 다시 확인하세요.');};
   await unchanged();const diff=await inspectTaskFileDiff(git,row.checkout,{path:file.path,head:row.head,headBlob:file.commitBlob,observedBase:pull.base});await unchanged();
   if(this.task(taskId,task.revision).board.revision!==board.revision||JSON.stringify(this.read(taskId))!==JSON.stringify(row))fail('대조 중 보드 또는 파일 근거가 바뀌었습니다. 다시 확인하세요.');
   return receipt(confirmedPull()===pull?diff:{state:'unavailable',reason:'file-or-pr-unconfirmed'});
  }finally{this.pending.delete(taskId);}
 }
 private async mutateInternal(input:unknown):Promise<TaskEvidenceReport>{
  if(!plain(input)||!shape(input,['type','taskId','taskRevision','sessionId','paths','captureId','collaborationId','enabled','intervalId']))fail('파일 근거 요청을 확인해 주세요.',400);
  const {task}=this.task(input.taskId,input.taskRevision);if(input.taskRevision===undefined)fail('카드 버전을 확인해 주세요.',400);
  if(input.type==='capture'){
   if(!task.artifact||!identity(task.artifact.id)||!identity(task.artifact.version))fail('산출물 ID와 버전을 먼저 저장해 주세요.',400);
   const files=fileNames(input.paths),checkout=await this.checkout(task,input.sessionId),captured=await inspect(checkout,files);this.task(task.id,task.revision);
   const old=this.read(task.id);if(!old&&Number((this.store.db.prepare('SELECT COUNT(*) AS count FROM office_task_evidence').get() as {count:number}).count)>=500)fail('파일 근거 보관 상한500개에 도달했습니다.');this.put({version:1,id:randomUUID(),taskId:task.id,taskRevision:task.revision,projectId:task.projectId,artifact:{id:task.artifact.id,version:task.artifact.version},checkoutSessionId:input.sessionId as string,checkout,...captured,checkedAt:this.stamp(),requireGate:old?.requireGate===true});
  }else if(input.type==='refresh')return this.report(task.id,true);
  else if(input.type==='interval-end'){
   const intervals=this.intervals().filter(i=>i.id===input.intervalId&&i.taskId===task.id);if(intervals.length!==1)fail('작업 구간을 확인하지 못했습니다.');const interval=intervals[0];if(!interval.endedAt){interval.endedAt=this.stamp();this.store.db.prepare('UPDATE office_file_intervals SET data=? WHERE id=?').run(JSON.stringify(interval),interval.id);}
  }else{
   const row=this.read(task.id);if(!row||input.captureId!==row.id)fail('파일 근거가 바뀌었습니다. 다시 확인하세요.');
   const same=row.taskRevision===task.revision&&row.artifact.id===task.artifact?.id&&row.artifact.version===task.artifact?.version;
   if(!same&&!(input.type==='gate'&&input.enabled===false))fail('카드 또는 산출물이 바뀌었습니다. 다시 확인하세요.');
   if(input.type==='forget'){
    this.store.db.prepare('DELETE FROM office_task_evidence WHERE task_id=?').run(task.id);for(const interval of this.intervals().filter(i=>i.taskId===task.id))this.store.db.prepare('DELETE FROM office_file_intervals WHERE id=?').run(interval.id);this.options.changed?.();
   }else if(input.type==='gate'){
    if(typeof input.enabled!=='boolean')fail('실행 게이트 설정을 확인해 주세요.',400);row.requireGate=input.enabled;this.put(row);
   }else if(input.type==='review'){
    const report=await this.report(task.id,true);if(!report.fresh||this.read(task.id)?.id!==row.id)fail('파일 근거가 바뀌어 현재 검토를 연결하지 않았습니다.');
    const links=this.store.board().collaborations.filter(c=>c.id===input.collaborationId);if(links.length!==1)fail('수동 검토 연결을 확인하지 못했습니다.');const c=links[0];
    if(c.source!=='manual'||c.taskId!==task.id||c.projectId!==task.projectId||c.artifactId!==task.artifact?.id||c.artifactVersion!==task.artifact?.version||c.state!=='incorporated'||!identity(c.note,3000)||c.requesterSessionId===c.reviewerSessionId||!Number.isSafeInteger(c.revision)||c.revision<1)fail('같은 산출물 버전의 수동 수정 반영 기록을 선택해 주세요.');
    this.task(task.id,task.revision);row.review={collaborationId:c.id,collaborationRevision:c.revision,digest:row.digest,confirmedAt:this.stamp()};this.put(row);
   }else if(input.type==='interval-start'){
    const report=await this.report(task.id,true);if(!report.fresh||this.read(task.id)?.id!==row.id)fail('파일 근거가 바뀌어 작업 구간을 시작하지 않았습니다.');const intervals=this.intervals();
    if(intervals.length>=TASK_EVIDENCE_LIMITS.intervals)fail('작업 구간 보관 상한1000개에 도달했습니다.');if(intervals.some(i=>i.taskId===task.id&&!i.endedAt))fail('이 작업의 명시 구간이 이미 열려 있습니다.');
    const interval:DeclaredFileInterval={id:randomUUID(),taskId:task.id,projectId:task.projectId,sessionId:row.checkoutSessionId,captureId:row.id,digest:row.digest,fileIdentities:row.files.map(f=>f.identity),startedAt:this.stamp(),source:'manual-declaration'};this.store.db.prepare('INSERT INTO office_file_intervals(id,data) VALUES(?,?)').run(interval.id,JSON.stringify(interval));
   }else fail('지원하지 않는 파일 근거 요청입니다.',400);
  }
  return this.report(task.id,true);
 }
 async assertExecution(taskId:string,taskRevision:number,root:string,internalMeetingId?:string){
  if(this.pending.has(taskId))fail('파일 근거 확인 중에는 실행을 시작하지 않습니다.');
  const row=this.read(taskId);if(!row?.requireGate)return;
  if(row.taskRevision!==taskRevision||row.checkout!==root)fail('근거 게이트의 작업·checkout이 실행 준비와 다릅니다.');
  const report=await this.report(taskId,true,internalMeetingId);if(!report.eligible)fail('실행 근거 게이트: '+report.blocks.map(r=>evidenceBlockLabels[r]).join(' '));
  const final=await inspect(row.checkout,fileNames(row.files.map(f=>f.path)));if(final.digest!==row.digest||this.store.board().revision!==report.boardRevision||JSON.stringify(this.read(taskId))!==JSON.stringify(row))fail('실행 직전 파일 또는 검토 근거가 바뀌었습니다.');
 }
}
