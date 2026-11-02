import type { Collaboration,OfficeBoard } from '../shared/contracts.ts';
import {stageLabels,taskStateLabels,studioSeatLabels,handoffLabels} from '../shared/contracts.ts';

export const boardMutationBody=(type:string,data:unknown,revision:number)=>JSON.stringify({type,data,revision});

// Only the fields the server reads for a link update. History stays on the server, so the request does not grow with every update.
export function linkUpdatePayload(link:Collaboration,state:string,note:string){
  const {id,taskId,kind,requesterSessionId,reviewerSessionId}=link;
  return {id,taskId,kind,requesterSessionId,reviewerSessionId,state,note};
}

export const BOARD_NETWORK_ERROR='관찰기 연결을 확인해 주세요.';
const statusMessages:Record<number,string>={
  403:'로컬 화면에서만 수정할 수 있습니다. 127.0.0.1 또는 localhost 주소로 연 화면에서 다시 시도해 주세요.',
  413:'입력이 너무 큽니다. 메모나 목록을 줄여 다시 저장해 주세요.',
  500:'저장 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
};
const fallbackMessage='저장하지 못했습니다. 다시 시도해 주세요.';
// Message for a failed /api/board reply: the server's own JSON error when there is one, otherwise a fixed text per status.
export function boardErrorMessage(status:number,contentType:string|null|undefined,body:string):string{
  if(contentType?.split(';')[0].trim().toLowerCase()==='application/json'){
    try{const parsed:unknown=JSON.parse(body);const error=parsed&&typeof parsed==='object'?(parsed as {error?:unknown}).error:undefined;if(typeof error==='string'&&error.trim())return error;}
    catch{/* A malformed JSON body falls back to the status text. */}
  }
  return statusMessages[status]||fallbackMessage;
}

// Check render-critical known shapes only. Unknown-safe handoff history metadata stays untouched.
const ackRecord=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const ackText=(v:unknown):v is string=>typeof v==='string';
const ackId=(v:unknown):v is string=>ackText(v)&&v.length>0;
const ackOptionalText=(v:unknown)=>v===undefined||ackText(v);
const ackList=(v:unknown)=>Array.isArray(v)&&v.every(ackText);
const ackMember=(v:unknown,labels:object)=>ackText(v)&&Object.hasOwn(labels,v);
const ackRevision=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>=1;
function displayableBoardReceipt(board:OfficeBoard){
 for(const rows of [board.tasks,board.collaborations]){const ids=new Set<string>();for(const row of rows){if(!ackRecord(row)||!ackId(row.id)||ids.has(row.id))return false;ids.add(row.id);}}
 for(const t of board.tasks){
  if(!ackId(t.projectId)||!ackText(t.title)||!ackList(t.dependsOn)||!ackList(t.acceptanceCriteria)||!ackText(t.completionNote)||!ackOptionalText(t.ownerSessionId)||!ackOptionalText(t.parentTaskId)||!ackOptionalText(t.pullRequestUrl)||!ackMember(t.stage,stageLabels)||!ackMember(t.state,taskStateLabels)||!ackMember(t.studioSeat,studioSeatLabels)||t.source!=='manual'||!ackRevision(t.revision)||!ackText(t.updatedAt))return false;
  if(t.artifact!==undefined&&(!ackRecord(t.artifact)||!ackText(t.artifact.id)||!ackText(t.artifact.name)||!ackText(t.artifact.version)))return false;
 }
 for(const c of board.collaborations)if(!ackId(c.projectId)||!ackId(c.taskId)||!ackId(c.requesterSessionId)||!ackId(c.reviewerSessionId)||!ackText(c.artifactId)||!ackText(c.artifactVersion)||!['review-handoff','meeting'].includes(c.kind)||!ackMember(c.state,handoffLabels)||!ackText(c.note)||!ackText(c.updatedAt)||c.source!=='manual'||!ackRevision(c.revision))return false;
 return true;
}

export const BOARD_RECEIPT_ERROR='저장 응답의 목록·버전을 확인하지 못했습니다. 작성 중인 입력은 유지됩니다. 최신 목록과 대조해 주세요.';
// Validate display shapes and acknowledgement version correspondence, not content equality or commit authenticity.
export function receiveBoardMutation(value:unknown,request:{type:string;data:unknown;revision:number}):OfficeBoard{
 const fail=()=>{throw new Error(BOARD_RECEIPT_ERROR);};
 if(!Number.isSafeInteger(request.revision)||request.revision<0)return fail();
 if(!value||typeof value!=='object'||Array.isArray(value))return fail();
 const board=value as OfficeBoard;
 if(!Array.isArray(board.tasks)||!Array.isArray(board.collaborations)||!Number.isSafeInteger(board.revision)||board.revision<0)return fail();
 const known=['task.save','task.delete','collaboration.save','collaboration.delete'].includes(request.type);
 const data=request.data as {id?:unknown}|null;
 const noOp=known&&request.type==='collaboration.save'&&!!data&&typeof data==='object'&&typeof data.id==='string'&&!!data.id.trim()&&board.revision===request.revision;
 const advanced=known&&request.revision<Number.MAX_SAFE_INTEGER&&board.revision===request.revision+1;
 if((!noOp&&!advanced)||!displayableBoardReceipt(board))return fail();
 return board;
}
