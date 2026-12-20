// Explicit bounded Codex/Claude log metadata only. No process, Git or provider lookup.
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=(v,max)=>typeof v==='string'&&v.length>0&&v.length<=max&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
const clock=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v))return;const ms=Date.parse(v),canonical=v.length===20?v.slice(0,-1)+'.000Z':v;if(Number.isFinite(ms)&&new Date(ms).toISOString()===canonical)return canonical;};
const row=(value,source,max)=>{if(!object(value)||value.source!==source||!text(value.value,max))return;const occurredAt=clock(value.occurredAt);return occurredAt?{value:value.value,source,occurredAt}:undefined;};
export function publicSessionContext(value,provider){
 if(!['codex','claude'].includes(provider)||!object(value)||value.schema!=='ybh-session-context/v1'||value.coverage!=='bounded-log-metadata')return;
 const model=row(value.model,provider==='codex'?'turn_context.model':'assistant.message.model',100),branch=row(value.branch,provider==='codex'?'session_meta.git.branch':'transcript.gitBranch',200);if(!model&&!branch)return;
 return {schema:'ybh-session-context/v1',coverage:'bounded-log-metadata',...(model?{model}:{}),...(branch?{branch}:{})};
}
export function sessionContextFromRecord(previous,record){
 const old=publicSessionContext(previous,'codex');if(!object(record)||!object(record.payload))return old;const p=record.payload;
 let model=old?.model,branch=old?.branch;
 if(record.type==='session_meta'){const occurredAt=clock(p.timestamp===undefined?record.timestamp:p.timestamp);if(occurredAt&&object(p.git)&&text(p.git.branch,200))branch={value:p.git.branch,source:'session_meta.git.branch',occurredAt};}
 if(record.type==='turn_context'){const occurredAt=clock(record.timestamp);if(occurredAt&&text(p.model,100)&&(!model||occurredAt>=model.occurredAt))model={value:p.model,source:'turn_context.model',occurredAt};}
 return publicSessionContext({schema:'ybh-session-context/v1',coverage:'bounded-log-metadata',model,branch},'codex');
}

export function sessionContextFromClaudeRecord(previous,record){
 const old=publicSessionContext(previous,'claude');if(!object(record)||!['user','assistant'].includes(record.type)||!text(record.sessionId,1000)||!text(record.cwd,4096))return old;const occurredAt=clock(record.timestamp);if(!occurredAt)return old;
 let model=old?.model,branch=old?.branch;
 if(record.type==='assistant'&&object(record.message)&&record.message.role==='assistant'&&text(record.message.model,100)&&(!model||occurredAt>=model.occurredAt))model={value:record.message.model,source:'assistant.message.model',occurredAt};
 if(text(record.gitBranch,200)&&(!branch||occurredAt>=branch.occurredAt))branch={value:record.gitBranch,source:'transcript.gitBranch',occurredAt};
 return publicSessionContext({schema:'ybh-session-context/v1',coverage:'bounded-log-metadata',model,branch},'claude');
}
