import type {OfficeBoard,Session,Observation} from '../shared/contracts.ts';
import {activityLabels,stageLabels} from '../shared/contracts.ts';
import {roomId,roomDefinitions} from './rooms.ts';
import {summarizeToolRequests} from './tool-request-summary.ts';
import {manualReviewArtifact} from './manual-review-artifact.ts';
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=1000&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
const revision=(v:unknown,min=0)=>Number.isSafeInteger(v)&&Number(v)>=min;
export function sessionSpatialEvidence(sessionId:string,sessions:readonly Session[],board:OfficeBoard|undefined,events:readonly Observation[]=[]){
 const matches=id(sessionId)&&sessions.length<=5000?sessions.filter(s=>s?.id===sessionId):[],session=matches.length===1?matches[0]:undefined;
 if(!session||!id(session.projectId)||!['codex','claude','work'].includes(session.provider||''))return {kind:'unknown' as const};
 const local=session.provider!=='work',stage=session.stage&&Object.hasOwn(stageLabels,session.stage.stage)&&['command','manual'].includes(session.stage.source)&&Number.isFinite(Date.parse(session.stage.occurredAt))?session.stage:undefined,tools=summarizeToolRequests(session);
 const location=local&&!session.projectionRecovery?roomId({activity:session.activity,stage}):undefined;
 const room=roomDefinitions.find(r=>r.id===location);
 const boardReady=!!board&&revision(board.revision)&&Array.isArray(board.tasks)&&board.tasks.length<=500&&Array.isArray(board.collaborations)&&board.collaborations.length<=500;
 const tasks=boardReady?board.tasks.filter(t=>t?.ownerSessionId===sessionId):[],taskIds=new Set<string>();let tasksKnown=boardReady;
 for(const t of tasks){if(!id(t.id)||taskIds.has(t.id)||board!.tasks.filter(r=>r?.id===t.id).length!==1||t.projectId!==session.projectId||t.source!=='manual'||!revision(t.revision,1)||!['pending','active','blocked','completed'].includes(t.state))tasksKnown=false;taskIds.add(t.id);}
 let collaborationsKnown=boardReady;const collaborations=boardReady?board.collaborations.filter(c=>c&&(c.requesterSessionId===sessionId||c.reviewerSessionId===sessionId)).flatMap(c=>{
  const artifact=manualReviewArtifact(board,c),participants=[c.requesterSessionId,c.reviewerSessionId];if(artifact.state==='unknown'||c.projectId!==session.projectId||participants[0]===participants[1]||!participants.every(p=>id(p)&&sessions.filter(s=>s?.id===p).length===1&&sessions.some(s=>s.id===p&&s.projectId===c.projectId))){collaborationsKnown=false;return [];}
  return [{id:c.id,taskId:c.taskId,kind:c.kind,state:c.state,artifactId:c.artifactId,artifactVersion:c.artifactVersion,artifactMatch:artifact.state,participants,revision:c.revision}];
 }):[];
 const ends=local&&Array.isArray(events)&&events.length<=10000?events.filter(e=>e&&e.sessionId===sessionId&&e.projectId===session.projectId&&e.kind==='session.ended'&&e.evidence?.source==='hook'&&Number.isFinite(Date.parse(e.occurredAt))):[];
 const lastEnd=ends.toSorted((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt))[0];
 return {kind:'ready' as const,sessionId,projectId:session.projectId,provider:session.provider!,activity:local&&Object.hasOwn(activityLabels,session.activity)?activityLabels[session.activity]:'목록 메타데이터 · 활동 미관측',stage,phase:local&&['active','returned','interrupted','unknown'].includes(session.phase)?session.phase:'unknown',availability:'unknown' as const,childLifetime:'unknown' as const,room:room?{id:room.id,name:room.name}:null,tools:tools.kind==='retained'?tools.total:null,taskCount:tasksKnown?tasks.length:null,completedTasks:tasksKnown?tasks.filter(t=>t.state==='completed').length:null,collaborations,collaborationCount:collaborationsKnown?collaborations.length:null,lastSessionEnd:lastEnd?{at:lastEnd.occurredAt,historical:lastEnd.evidence.historical}:null,partial:session.historyLimited===true||!!session.projectionRecovery};
}
