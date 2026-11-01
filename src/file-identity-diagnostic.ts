import type {Observation,Session} from '../shared/contracts.ts';
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
/** Existing display metadata only: never compare, join or resolve any file/checkout strings. */
export function fileIdentityDiagnostic(sessionId:string,sessions:readonly Session[],events:readonly Observation[],observing:boolean){
 const matches=id(sessionId)?sessions.filter(s=>s?.id===sessionId):[],session=matches.length===1?matches[0]:undefined;
 const selection=!session||!id(session.projectId)?'unconfirmed':session.provider==='work'?'metadata-only':['codex','claude'].includes(session.provider||'')?'listed':'unconfirmed';
 const fileRecord=selection==='listed'&&events.some(e=>e?.sessionId===sessionId&&e.projectId===session!.projectId&&['tool.started','tool.completed'].includes(e.kind)&&e.evidence?.source===(session!.provider==='claude'?'claude':'rollout')&&Array.isArray(e.detail?.targets)&&e.detail.targets.some(t=>t?.kind==='file'&&typeof t.name==='string'&&t.name.trim().length>0&&!/[\p{Cc}\p{Cf}]/u.test(t.name)));
 return {selection,targetEvidence:selection!=='listed'?'unavailable':fileRecord?'display-only':'not-observed',connection:observing?'received-snapshot':'connection-unconfirmed',fileIdentity:'unknown',checkoutAtEvent:'unknown',verifiedInterval:'absent',overlap:'not-evaluated'} as const;
}
