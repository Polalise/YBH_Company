import { randomUUID } from 'node:crypto';
import type { Collaboration,OfficeBoard,OfficeConfig,OfficeTask,Session } from '../shared/contracts.ts';
import { handoffLabels,stageLabels,studioSeatLabels,taskStateLabels } from '../shared/contracts.ts';
import type { Store } from './store.ts';

export class BoardError extends Error { constructor(message:string,public status=400){super(message);} }
// Each link keeps only its latest manual history entries, so a long-lived link cannot outgrow the board or a request.
export const COLLABORATION_HISTORY_LIMIT=50;
const required=(value:unknown,max=300)=>{if(typeof value!=='string'||!value.trim()||value.length>max)throw new BoardError('필수 입력과 길이를 확인해 주세요.');return value.trim();};
const optional=(value:unknown,max=1000)=>value===undefined||value===''?'':required(value,max);
const list=(value:unknown,max=20)=>{if(!Array.isArray(value)||value.length>max)throw new BoardError('목록 항목 수를 확인해 주세요.');return [...new Set(value.map(v=>required(v,500)))];};
const member=<T extends string>(v:unknown,labels:Record<T,string>):T=>{if(typeof v!=='string'||!Object.hasOwn(labels,v))throw new BoardError('지원하지 않는 상태입니다.');return v as T;};
function acyclic(tasks:OfficeTask[],field:'dependsOn'|'parentTaskId'){
  const visiting=new Set<string>(),done=new Set<string>();
  const visit=(id:string)=>{if(visiting.has(id))throw new BoardError('작업 관계에 순환이 있습니다.');if(done.has(id))return;visiting.add(id);const t=tasks.find(t=>t.id===id);for(const next of t?(field==='dependsOn'?t.dependsOn:t.parentTaskId?[t.parentTaskId]:[]):[])visit(next);visiting.delete(id);done.add(id);};
  tasks.forEach(t=>visit(t.id));
}
export function mutateBoard(store:Store,config:OfficeConfig,sessions:Session[],input:unknown):OfficeBoard{
  if(!input||typeof input!=='object')throw new BoardError('변경 내용을 확인해 주세요.');
  const request=input as Record<string,any>,board=store.board();if(request.revision!==board.revision)throw new BoardError('다른 변경이 먼저 저장되었습니다. 최신 목록을 확인한 뒤 다시 저장해 주세요.',409);
  const data=request.data;if(!data||typeof data!=='object'||Array.isArray(data))throw new BoardError('입력 형식을 확인해 주세요.');
  const at=new Date().toISOString();
  if(request.type==='task.save'){
    const previous=data.id?board.tasks.find(t=>t.id===data.id):undefined;if(data.id&&!previous)throw new BoardError('작업을 찾을 수 없습니다.',404);
    const projectId=required(data.projectId);if(!config.projects.some(p=>p.enabled&&p.id===projectId))throw new BoardError('등록된 프로젝트를 선택해 주세요.');
    if(previous&&previous.projectId!==projectId)throw new BoardError('기존 작업의 프로젝트는 변경할 수 없습니다.');
    const ownerSessionId=optional(data.ownerSessionId),parentTaskId=optional(data.parentTaskId),dependsOn=list(data.dependsOn);
    if(ownerSessionId&&!sessions.some(s=>s.id===ownerSessionId&&s.projectId===projectId)&&ownerSessionId!==previous?.ownerSessionId)throw new BoardError('같은 프로젝트에서 관측된 세션을 선택해 주세요.');
    const id=previous?.id||randomUUID();
    for(const target of [...dependsOn,...(parentTaskId?[parentTaskId]:[])])if(target===id||!board.tasks.some(t=>t.id===target&&t.projectId===projectId))throw new BoardError('같은 프로젝트의 다른 작업만 연결할 수 있습니다.');
    const artifact=data.artifact?{id:required(data.artifact.id),name:required(data.artifact.name),version:required(data.artifact.version)}:undefined;
    const task:OfficeTask={id,projectId,title:required(data.title),parentTaskId:parentTaskId||undefined,dependsOn,ownerSessionId:ownerSessionId||undefined,
      stage:member(data.stage,stageLabels),state:member(data.state,taskStateLabels),acceptanceCriteria:list(data.acceptanceCriteria),completionNote:optional(data.completionNote,3000),
      artifact,studioSeat:member(data.studioSeat,studioSeatLabels),updatedAt:at,source:'manual',revision:(previous?.revision||0)+1};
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
    const note=optional(data.note,3000);if(state!=='prepared'&&!note)throw new BoardError('직접 확인한 전달·검토 결과를 메모해 주세요.');
    // Saving the same state and note again records nothing: no history entry, timestamp or revision.
    if(previous&&previous.state===state&&previous.note===note)return board;
    const link:Collaboration={id:previous?.id||randomUUID(),projectId:task.projectId,taskId:task.id,kind,requesterSessionId,reviewerSessionId,artifactId:previous?.artifactId||task.artifact!.id,artifactVersion:previous?.artifactVersion||task.artifact!.version,state,note,source:'manual',updatedAt:at,revision:(previous?.revision||0)+1,history:[...(previous?.history||[]),{state,note,occurredAt:at}]};
    board.collaborations=[...board.collaborations.filter(c=>c.id!==link.id),link];if(board.collaborations.length>500)throw new BoardError('검토 연결은 최대 500개까지 보관합니다.');
  }else if(request.type==='collaboration.delete'){
    const id=required(data.id);if(!board.collaborations.some(c=>c.id===id))throw new BoardError('검토 연결을 찾을 수 없습니다.',404);board.collaborations=board.collaborations.filter(c=>c.id!==id);
  }else throw new BoardError('지원하지 않는 변경입니다.');
  // Every save trims every link, including ones written before the limit existed or closed and never updated again, so no history outgrows it.
  board.collaborations=board.collaborations.map(c=>Array.isArray(c.history)&&c.history.length>COLLABORATION_HISTORY_LIMIT?{...c,history:c.history.slice(-COLLABORATION_HISTORY_LIMIT)}:c);
  board.revision++;store.saveBoard(board);return board;
}

// The edit entry point the HTTP server uses: a saved change is announced to open views, a refused one is not.
export function createBoardEditor(store:Store,config:OfficeConfig,sessions:()=>Session[],changed:()=>void){
  return (input:unknown)=>{const board=mutateBoard(store,config,sessions(),input);changed();return board;};
}

export function projectStages(sessions:Session[],board:OfficeBoard):Session[]{
  return sessions.map(s=>{const task=board.tasks.find(t=>t.ownerSessionId===s.id&&t.projectId===s.projectId&&['active','blocked'].includes(t.state));return task?{...s,stage:{stage:task.stage,source:'manual',occurredAt:task.updatedAt,taskId:task.id}}:s;});
}
