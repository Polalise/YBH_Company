import type { Collaboration } from '../shared/contracts.ts';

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
