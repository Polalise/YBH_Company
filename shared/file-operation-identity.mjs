const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=v=>typeof v==='string'&&v.length>0&&v.length<=300&&!/[\p{Cc}\p{Cf}]/u.test(v);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const clock=v=>typeof v==='string'&&v.length===24&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
/** Ingest-time path resolution evidence, never execution-time identity, ownership or an active interval. */
export function publicFileOperationIdentity(value,event){
 if(!object(value)||!object(event)||value.schema!=='ybh-file-operation-identity/v1'||value.basis!=='explicit-record-path-at-ingest'||event.kind!=='tool.started'||event.activity!=='editing'||!((event.evidence?.source==='claude'&&['Edit','Write','MultiEdit'].includes(event.tool))||(event.evidence?.source==='rollout'&&event.tool==='apply_patch'))||event.evidence?.historical!==false||!clock(event.occurredAt)||!clock(event.observedAt)||!clock(value.resolvedAt)||typeof value.limited!=='boolean')return;
 for(const key of ['eventKey','sessionId','projectId'])if(!text(value[key])||value[key]!==event[key==='eventKey'?'key':key])return;
 const occurred=Date.parse(event.occurredAt),observed=Date.parse(event.observedAt),resolved=Date.parse(value.resolvedAt);
 if(observed<occurred||resolved<observed||resolved-occurred>30000||!Array.isArray(value.files)||value.files.length<1||value.files.length>3)return;
 const files=[],seen=new Set();for(const row of value.files){if(!object(row)||![row.fileId,row.repositoryFileId,row.checkoutId].every(hash)||seen.has(row.fileId))return;seen.add(row.fileId);files.push({fileId:row.fileId,repositoryFileId:row.repositoryFileId,checkoutId:row.checkoutId});}
 return {schema:'ybh-file-operation-identity/v1',basis:'explicit-record-path-at-ingest',eventKey:value.eventKey,sessionId:value.sessionId,projectId:value.projectId,resolvedAt:value.resolvedAt,limited:value.limited,files};
}
export function publicFileOperationEvent(event){
 if(!object(event)||!Object.hasOwn(event,'fileOperationIdentity')&&!Object.hasOwn(event,'sourceStreamId'))return event;
 const {fileOperationIdentity,sourceStreamId,...rest}=event,clean=publicFileOperationIdentity(fileOperationIdentity,event);
 const stream=hash(sourceStreamId)&&['claude','rollout'].includes(event.evidence?.source)&&event.evidence?.historical===false&&['tool.started','tool.completed'].includes(event.kind)&&clock(event.occurredAt)&&clock(event.observedAt)?sourceStreamId:undefined;
 return {...rest,...(stream?{sourceStreamId:stream}:{}),...(clean?{fileOperationIdentity:clean}:{})};
}
