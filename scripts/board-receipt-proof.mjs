const refuse=()=>{throw Error('Board receipt fixture proof refused');};
const modes={nested:['task-null','task-title','criteria-null','link-note','valid'],retry:['abort','json','ack-refresh','detached-ack']};
export const BOARD_PROOF_CASES=Object.freeze(Object.entries(modes).flatMap(([family,modes])=>[false,true].flatMap(mobile=>modes.map(mode=>Object.freeze({family,mobile,mode})))));
/** Numeric projection only. This checks consistency, not the origin or age of the supplied records. */
export function sanitizeBoardReceiptFixtureProof(records,runId){
 if(typeof runId!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(runId)||!Array.isArray(records)||records.length!==18)return refuse();
 const cases=records.map((r,i)=>{const c=BOARD_PROOF_CASES[i],retry=c.family==='retry'&&['abort','json'].includes(c.mode),revisions=retry?[0,0,0,1]:c.family==='nested'&&c.mode!=='valid'?[0,0]:[0],statuses=retry?[200,409,409,200]:revisions.length===2?[200,409]:[200],tasks=retry?2:1;
  if(!r||r.case!==i+1||r.fixtureId!==runId||r.synthetic!==true||r.seq!==0||!Array.isArray(r.sessions)||r.sessions.length!==0||!Array.isArray(r.board?.tasks)||r.board.tasks.length!==tasks||r.board.revision!==tasks||r.notifications!==tasks||!Array.isArray(r.requests)||r.requests.length!==revisions.length)return refuse();
  const requests=r.requests.map((q,n)=>{const before=n===0?0:1,after=n===0?1:statuses[n]===200?2:1;if(!q||q.before!==before||q.after!==after||q.status!==statuses[n]||q.requestRevision!==revisions[n])return refuse();return {before,requestRevision:q.requestRevision,after,status:q.status};});
  return {case:i+1,...c,seq:0,sessionCount:0,taskCount:tasks,notifications:tasks,requests};
 });
 return {schema:'ybh-board-receipt-fixture-proof/v1',runId,synthetic:true,cases,assurance:'sanitized consistency of supplied records; not source authentication'};
}
