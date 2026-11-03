import { randomUUID } from 'node:crypto';
import type { Collaboration,OfficeBoard,OfficeConfig,OfficeTask,Session } from '../shared/contracts.ts';
import { handoffLabels,stageLabels,studioSeatLabels,taskStateLabels } from '../shared/contracts.ts';
import {parsePullRequest} from '../shared/github.ts';
import {BoardRevisionConflict,type Store} from './store.ts';

export class BoardError extends Error { constructor(message:string,public status=400){super(message);} }
// Each link keeps only its latest manual history entries, so a long-lived link cannot outgrow the board or a request.
export const COLLABORATION_HISTORY_LIMIT=50;
export const BOARD_BYTE_LIMIT=4*1024*1024;
const required=(value:unknown,max=300)=>{if(typeof value!=='string'||!value.trim()||value.length>max)throw new BoardError('필수 입력과 길이를 확인해 주세요.');if(/\p{Cf}/u.test(value))throw new BoardError('식별자에 보이지 않는 형식 제어 문자를 사용할 수 없습니다.');return value.trim();};
const optional=(value:unknown,max=1000)=>value===undefined||value===''?'':required(value,max);
// Normalize display text only; identity fields retain their exact matching semantics.
const cleanText=(value:unknown)=>typeof value==='string'?value.normalize('NFC').replace(/\p{Cf}/gu,''):value;
const text=(value:unknown,max=300)=>required(cleanText(value),max);
const optionalText=(value:unknown,max=1000)=>{const cleaned=cleanText(value);return cleaned===undefined||cleaned===''?'':text(cleaned,max);};
const list=(value:unknown,max=20,display=false)=>{if(!Array.isArray(value)||value.length>max)throw new BoardError('목록 항목 수를 확인해 주세요.');return [...new Set(value.map(v=>display?text(v,500):required(v,500)))];};
const member=<T extends string>(v:unknown,labels:Record<T,string>):T=>{if(typeof v!=='string'||!Object.hasOwn(labels,v))throw new BoardError('지원하지 않는 상태입니다.');return v as T;};
// Per-record versions are manual provenance, not values to coerce or reset.
function recordRevision(previous?:{revision:number},increment=true){
  if(!previous)return 1;const value=previous.revision;
  if(!Number.isSafeInteger(value)||value<1||increment&&value===Number.MAX_SAFE_INTEGER)throw new BoardError('수동 기록 버전을 확인하지 못했습니다. 원본은 유지됩니다. 최신 목록을 확인해 주세요.',409);
  return increment?value+1:value;
}
// Do not coerce unknown legacy counts or discard history without a safe count.
function trimHistory(c:Collaboration){
  const dropped=Math.max(0,c.history.length-COLLABORATION_HISTORY_LIMIT);
  if(!dropped&&c.historyOmitted!==undefined)return c;
  const invalid=()=>{throw new BoardError('수동 인계 보관 수를 확인하지 못했습니다. 원본은 유지됩니다. 최신 목록을 확인해 주세요.',409);};
  let omitted=c.historyOmitted;
  if(omitted===undefined){
    if(!Number.isSafeInteger(c.revision)||c.revision<c.history.length){if(!dropped)return c;return invalid();}
    omitted=c.revision-c.history.length;
  }
  if(!Number.isSafeInteger(omitted)||omitted<0||omitted>Number.MAX_SAFE_INTEGER-dropped)return invalid();
  return dropped||omitted?{...c,history:c.history.slice(-COLLABORATION_HISTORY_LIMIT),historyOmitted:omitted+dropped}:c;
}
// Ambiguous stored identities must never select a first row or collapse duplicates.
function assertBoardIdentities(board:OfficeBoard){
  for(const records of [board.tasks,board.collaborations]){
    const ids=new Set<string>();
    if(!Array.isArray(records))throw new BoardError('수동 보드 식별자를 확인하지 못했습니다. 원본은 유지됩니다. 최신 목록을 확인해 주세요.',409);
    for(const record of records){
      if(!record||typeof record!=='object'||Array.isArray(record)||typeof record.id!=='string'||!record.id||ids.has(record.id))throw new BoardError('수동 보드 식별자를 확인하지 못했습니다. 원본은 유지됩니다. 최신 목록을 확인해 주세요.',409);
      ids.add(record.id);
    }
  }
}
function acyclic(tasks:OfficeTask[],field:'dependsOn'|'parentTaskId'){
  const visiting=new Set<string>(),done=new Set<string>();
  const visit=(id:string)=>{if(visiting.has(id))throw new BoardError('작업 관계에 순환이 있습니다.');if(done.has(id))return;visiting.add(id);const t=tasks.find(t=>t.id===id);for(const next of t?(field==='dependsOn'?t.dependsOn:t.parentTaskId?[t.parentTaskId]:[]):[])visit(next);visiting.delete(id);done.add(id);};
  tasks.forEach(t=>visit(t.id));
}
export function mutateBoard(store:Store,config:OfficeConfig,sessions:Session[],input:unknown):OfficeBoard{
  if(!input||typeof input!=='object')throw new BoardError('변경 내용을 확인해 주세요.');
  const request=input as Record<string,any>,board=store.board();if(!Number.isSafeInteger(request.revision)||request.revision<0||request.revision!==board.revision)throw new BoardError('다른 변경이 먼저 저장되었습니다. 최신 목록을 확인한 뒤 다시 저장해 주세요.',409);
  assertBoardIdentities(board);
  const previousBytes=Buffer.byteLength(JSON.stringify(board));
  const data=request.data;if(!data||typeof data!=='object'||Array.isArray(data))throw new BoardError('입력 형식을 확인해 주세요.');
  if((request.type==='task.save'||request.type==='collaboration.save')&&data.id!==undefined&&typeof data.id!=='string')throw new BoardError('저장 대상 식별자를 확인해 주세요.');
  const at=new Date().toISOString();
  if(request.type==='task.save'){
    const previous=data.id?board.tasks.find(t=>t.id===data.id):undefined;if(data.id&&!previous)throw new BoardError('작업을 찾을 수 없습니다.',404);
    const projectId=required(data.projectId);if(!config.projects.some(p=>p.enabled&&p.id===projectId))throw new BoardError('등록된 프로젝트를 선택해 주세요.');
    if(previous&&previous.projectId!==projectId)throw new BoardError('기존 작업의 프로젝트는 변경할 수 없습니다.');
    const ownerSessionId=optional(data.ownerSessionId),parentTaskId=optional(data.parentTaskId),dependsOn=list(data.dependsOn);
    if(ownerSessionId&&!sessions.some(s=>s.id===ownerSessionId&&s.projectId===projectId)&&ownerSessionId!==previous?.ownerSessionId)throw new BoardError('같은 프로젝트에서 관측된 세션을 선택해 주세요.');
    const id=previous?.id||randomUUID();
    for(const target of [...dependsOn,...(parentTaskId?[parentTaskId]:[])])if(target===id||!board.tasks.some(t=>t.id===target&&t.projectId===projectId))throw new BoardError('같은 프로젝트의 다른 작업만 연결할 수 있습니다.');
    if(data.artifact!==undefined&&(!data.artifact||typeof data.artifact!=='object'||Array.isArray(data.artifact)))throw new BoardError('산출물 입력 형식을 확인해 주세요.');
    const artifact=data.artifact?{id:required(data.artifact.id),name:text(data.artifact.name),version:required(data.artifact.version)}:undefined;
    let pullRequestUrl=previous?.pullRequestUrl;
    if(data.pullRequestUrl!==undefined){try{pullRequestUrl=data.pullRequestUrl===''?undefined:parsePullRequest(data.pullRequestUrl).url;}catch(e){throw new BoardError((e as Error).message);}}
    const task:OfficeTask={id,projectId,title:text(data.title),parentTaskId:parentTaskId||undefined,dependsOn,ownerSessionId:ownerSessionId||undefined,
      stage:member(data.stage,stageLabels),state:member(data.state,taskStateLabels),acceptanceCriteria:list(data.acceptanceCriteria,20,true),completionNote:optionalText(data.completionNote,3000),
      artifact,pullRequestUrl,studioSeat:member(data.studioSeat,studioSeatLabels),updatedAt:at,source:'manual',revision:recordRevision(previous)};
    if(task.state==='completed'&&(!task.acceptanceCriteria.length||!task.completionNote))throw new BoardError('완료 기준과 완료 근거를 기록해 주세요.');
    if(['active','completed'].includes(task.state)&&dependsOn.some(id=>board.tasks.find(t=>t.id===id)?.state!=='completed'))throw new BoardError('선행 작업이 완료되지 않았습니다. 예정 또는 차단으로 기록해 주세요.');
    if(task.ownerSessionId&&['active','blocked'].includes(task.state)&&board.tasks.some(t=>t.id!==id&&t.ownerSessionId===task.ownerSessionId&&['active','blocked'].includes(t.state)))throw new BoardError('이 세션에는 이미 현재 단계로 지정한 작업이 있습니다. 기존 작업을 예정/완료로 바꿔 주세요.');
    if(task.state!=='completed'&&previous?.state==='completed'&&board.tasks.some(t=>t.dependsOn.includes(id)&&['active','completed'].includes(t.state)))throw new BoardError('진행·완료된 후속 작업을 먼저 예정 또는 차단으로 바꿔 주세요.');
    const tasks=[...board.tasks.filter(t=>t.id!==id),task];if(tasks.length>500)throw new BoardError('작업은 최대 500개까지 보관합니다.');acyclic(tasks,'dependsOn');acyclic(tasks,'parentTaskId');board.tasks=tasks;
  }else if(request.type==='task.delete'){
    const id=required(data.id);if(!board.tasks.some(t=>t.id===id))throw new BoardError('작업을 찾을 수 없습니다.',404);
    if(board.tasks.some(t=>t.dependsOn.includes(id)||t.parentTaskId===id)||board.collaborations.some(c=>c.taskId===id))throw new BoardError('연결된 하위·선행 작업과 검토 연결을 먼저 해제해 주세요.');board.tasks=board.tasks.filter(t=>t.id!==id);
  }else if(request.type==='collaboration.save'){
    const previous=data.id?board.collaborations.find(c=>c.id===data.id):undefined;if(data.id&&!previous)throw new BoardError('검토 연결을 찾을 수 없습니다.',404);
    const task=board.tasks.find(t=>t.id===data.taskId);if(!task)throw new BoardError('작업을 찾을 수 없습니다.',404);
    // Stored manual provenance cannot silently migrate project or inherit a current artifact.
    if(previous&&(typeof previous.projectId!=='string'||!previous.projectId||previous.projectId!==task.projectId||typeof previous.artifactId!=='string'||!previous.artifactId||typeof previous.artifactVersion!=='string'||!previous.artifactVersion))throw new BoardError('검토 연결의 프로젝트·산출물 표기를 확인하지 못했습니다. 원본은 유지됩니다. 최신 목록을 확인해 주세요.',409);
    const state=member(data.state,handoffLabels),kind=member(data.kind,{'review-handoff':'검토 의뢰',meeting:'회의 연결'});
    // Existing links retain their artifact identity and can still be closed after removal.
    if(!task.artifact&&(!previous||state!=='closed'))throw new BoardError('작업에 산출물 ID와 버전을 먼저 등록해 주세요.');
    const requesterSessionId=required(data.requesterSessionId),reviewerSessionId=required(data.reviewerSessionId);
    if(requesterSessionId===reviewerSessionId)throw new BoardError('서로 다른 두 세션을 선택해 주세요.');
    for(const id of [requesterSessionId,reviewerSessionId])if(!sessions.some(s=>s.id===id&&s.projectId===task.projectId)&&![previous?.requesterSessionId,previous?.reviewerSessionId].includes(id))throw new BoardError('같은 프로젝트의 관측된 세션만 연결할 수 있습니다.');
    if(!previous&&state!=='prepared')throw new BoardError('새 연결은 검토 의뢰 준비에서 시작합니다.');
    if(previous){
      if(previous.taskId!==task.id||previous.requesterSessionId!==requesterSessionId||previous.reviewerSessionId!==reviewerSessionId||previous.kind!==kind)throw new BoardError('참가자·작업을 바꾸려면 새 연결을 만들어 주세요.');
      const states=Object.keys(handoffLabels);const current=states.indexOf(previous.state),next=states.indexOf(state);
      if(state!==previous.state&&state!=='closed'&&!(next===current+1||previous.state==='recheck'&&state==='delivered'))throw new BoardError('인계 상태를 순서대로 기록해 주세요.');
      if((task.artifact?.id!==previous.artifactId||task.artifact?.version!==previous.artifactVersion)&&state!=='closed')throw new BoardError('산출물 버전이 바뀌었습니다. 기존 연결을 종료하고 새 버전으로 등록해 주세요.');
    }
    const note=optionalText(data.note,3000);if(state!=='prepared'&&!note)throw new BoardError('직접 확인한 전달·검토 결과를 메모해 주세요.');
    if(previous)recordRevision(previous,false);
    // Saving the same state and note again records nothing: no history entry, timestamp or revision.
    if(previous&&previous.state===state&&previous.note===note)return board;
    const link:Collaboration={id:previous?.id||randomUUID(),projectId:task.projectId,taskId:task.id,kind,requesterSessionId,reviewerSessionId,artifactId:previous?previous.artifactId:task.artifact!.id,artifactVersion:previous?previous.artifactVersion:task.artifact!.version,state,note,source:'manual',updatedAt:at,revision:recordRevision(previous),historyOmitted:previous?.historyOmitted,history:[...(previous?.history||[]),{state,note,occurredAt:at}]};
    board.collaborations=[...board.collaborations.filter(c=>c.id!==link.id),link];if(board.collaborations.length>500)throw new BoardError('검토 연결은 최대 500개까지 보관합니다.');
  }else if(request.type==='collaboration.delete'){
    const id=required(data.id);if(!board.collaborations.some(c=>c.id===id))throw new BoardError('검토 연결을 찾을 수 없습니다.',404);board.collaborations=board.collaborations.filter(c=>c.id!==id);
  }else throw new BoardError('지원하지 않는 변경입니다.');
  // Every save trims every link, including ones written before the limit existed or closed and never updated again, so no history outgrows it.
  board.collaborations=board.collaborations.map(trimHistory);
  board.revision++;
  const bytes=Buffer.byteLength(JSON.stringify(board));
  // Existing oversized boards can shrink without an all-or-nothing deletion requirement.
  if(bytes>BOARD_BYTE_LIMIT&&bytes>=previousBytes)throw new BoardError('작업 보드는 최대 4 MiB까지 저장할 수 있습니다. 오래된 작업·검토 연결을 삭제하거나 메모를 줄여 주세요.',413);
  try{store.saveBoard(board,request.revision);}catch(error){if(error instanceof BoardRevisionConflict)throw new BoardError('다른 변경이 먼저 저장되었습니다. 최신 목록을 확인한 뒤 다시 저장해 주세요.',409);throw error;}return board;
}

// The edit entry point the HTTP server uses: a saved change is announced to open views, a refused one is not.
export function createBoardEditor(store:Store,config:OfficeConfig,sessions:()=>Session[],changed:()=>void){
  return (input:unknown)=>{const before=store.board().revision,board=mutateBoard(store,config,sessions(),input);if(board.revision!==before)changed();return board;};
}

export function projectStages(sessions:Session[],board:OfficeBoard):Session[]{
  const identity=(v:unknown,max=300):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
  const revision=(v:unknown,min=0)=>Number.isSafeInteger(v)&&Number(v)>=min;
  const tasks=revision(board?.revision)&&Array.isArray(board?.tasks)&&board.tasks.length<=500?board.tasks:undefined;
  const sessionCounts=new Map<string,number>(),taskCounts=new Map<string,number>();
  for(const s of sessions)if(identity(s.id,1000))sessionCounts.set(s.id,(sessionCounts.get(s.id)||0)+1);
  for(const t of tasks||[])if(t&&identity(t.id))taskCounts.set(t.id,(taskCounts.get(t.id)||0)+1);
  return sessions.map(s=>{
    // A previous display projection is not fresh manual ownership evidence.
    let observed=s;if(s.stage?.source==='manual'){observed={...s};delete observed.stage;}
    if(!tasks||!identity(s.id,1000)||!identity(s.projectId)||sessionCounts.get(s.id)!==1)return observed;
    const assigned=tasks.filter(t=>t&&typeof t==='object'&&!Array.isArray(t)&&t.ownerSessionId===s.id);
    if(assigned.some(t=>!identity(t.id)||!identity(t.projectId)||t.projectId!==s.projectId||t.source!=='manual'||!revision(t.revision,1)||!['pending','active','blocked','completed'].includes(t.state)||taskCounts.get(t.id)!==1))return observed;
    const current=assigned.filter(t=>t.state==='active'||t.state==='blocked');if(current.length!==1)return observed;
    const task=current[0];
    if(typeof task.stage!=='string'||!Object.hasOwn(stageLabels,task.stage)||typeof task.updatedAt!=='string'||!task.updatedAt||task.updatedAt.length>40||!Number.isFinite(Date.parse(task.updatedAt)))return observed;
    return {...observed,stage:{stage:task.stage,source:'manual',occurredAt:task.updatedAt,taskId:task.id}};
  });
}
