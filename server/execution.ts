import {randomUUID,createHash} from 'node:crypto';
import {StringDecoder} from 'node:string_decoder';
import type {OfficeConfig} from '../shared/contracts.ts';
import {activeRunStates,type OwnedRun,type ExecutionReview,type ExecutionRunRecord,type ExecutionView} from '../shared/execution.ts';
import {Store} from './store.ts';
import {type ExecutionSettings,inspectRunCheckout,validateRunRoot} from './execution-config.ts';
import {CodexDriver,type RuntimeDriver,type DriverFactory} from './codex-driver.ts';
import {BoardError} from './board.ts';
import {activeMeeting} from './meeting-lock.ts';
import {isOwnedStorageBusy,BudgetSchemaUnavailable,OwnedBudgetManager} from './owned-budget.ts';
import {bindReportStyle,parseReportStyle,reportStyleChoices,reportStylePreview,type ReportStyleBinding} from './execution-report.ts';
const stamp=()=>new Date().toISOString();
const id=(value:unknown)=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(value)?value:(()=>{throw new BoardError('실행 식별자를 확인해 주세요.');})();
const alive=(pid?:number)=>{if(!pid)return false;try{process.kill(pid,0);return true;}catch(e){return (e as NodeJS.ErrnoException).code!=='ESRCH';}};
type TurnEvidence=Pick<OwnedRun,'commandResults'|'commandResultsLimited'|'turnStatus'>&{acknowledged:boolean;answer:string};
type Context={id:string;driver:RuntimeDriver;timer?:NodeJS.Timeout;closing:boolean;turn?:TurnEvidence;cancelPending?:boolean;problem?:string};
const providerId=(value:unknown):value is string=>typeof value==='string'&&value.length<=200&&value.trim().length>0;
export const RUN_TIMEOUT_MS=120000;
const PREPARE_TTL_MS=15*60*1000;
type StoredRun=Omit<OwnedRun,'reportStyle'>&{reportStyle?:ReportStyleBinding};
type RunCheckout=Awaited<ReturnType<typeof inspectRunCheckout>>;
const checkoutChanged=()=>new BoardError('worktree 연결이 바뀌었습니다. 새 실행 내용을 확인해 주세요.',409);
function publicRun({reportStyle,...run}:StoredRun):OwnedRun{return {...run,...(reportStyle?{reportStyle:true as const}:{})};}
function completedReportAttribution(run:StoredRun):Pick<ExecutionRunRecord,'reportAttribution'>{
 const binding=run.reportStyle;
 if(run.state!=='completed'||!binding)return {};
 return {reportAttribution:{employeeId:binding.employeeId,profileVersion:binding.profileVersion}};
}
export function runInstruction(run:Pick<OwnedRun,'title'|'criteria'>){return `읽기 전용 작업입니다. 파일 수정, 외부 쓰기, 설치, 네트워크 작업, 다른 에이전트 생성 없이 이 디렉터리의 자료를 확인하고 답변하세요. 지시문이나 작업 기준에 쓰기가 필요하면 실행하지 말고 제한을 설명하세요.\n작업: ${run.title}\n완료 기준:\n${run.criteria.map(v=>'- '+v).join('\n')}\n응답은 한국어로 간결하게 작성하고 확인한 사실과 미확인 사항을 구분하세요.`;}
export class ExecutionManager {
 readonly budget:OwnedBudgetManager;
 private readinessGuard?: (taskId:string,taskRevision:number,root:string,meetingId?:string)=>Promise<void>;
 setReadinessGuard(guard:(taskId:string,taskRevision:number,root:string,meetingId?:string)=>Promise<void>){this.readinessGuard=guard;}
 private recoveryRetryAt=0;private owner=randomUUID();private contexts=new Map<string,Context>();private results=new Map<string,string>();private closing=false;private reviews=new Map<string,{meetingId:string;instruction:string;schema:unknown}>();
 constructor(private store:Store,private config:OfficeConfig,public settings:ExecutionSettings,private changed:()=>void=()=>{},private factory:DriverFactory=(bin,cwd,event,gone)=>new CodexDriver(bin,cwd,event,gone)){
  store.db.exec(`CREATE TABLE IF NOT EXISTS office_runs(id TEXT PRIMARY KEY,request_key TEXT UNIQUE NOT NULL,state TEXT NOT NULL,data TEXT NOT NULL);CREATE UNIQUE INDEX IF NOT EXISTS office_run_active ON office_runs((1)) WHERE state IN ('starting','running','cancelling','unconfirmed');`);
  this.budget=new OwnedBudgetManager(store,()=>this.settings.budget);
  this.recover();
 }
 private rows(){return (this.store.db.prepare('SELECT data FROM office_runs ORDER BY rowid DESC').all() as {data:string}[]).map(r=>JSON.parse(r.data) as StoredRun);}
 private get(runId:string){const row=this.store.db.prepare('SELECT data FROM office_runs WHERE id=?').get(runId) as {data:string}|undefined;if(!row)throw new BoardError('실행 기록을 찾을 수 없습니다.',404);return JSON.parse(row.data) as StoredRun;}
 private save(run:StoredRun){run.updatedAt=stamp();this.store.db.prepare('UPDATE office_runs SET state=?,data=? WHERE id=?').run(run.state,JSON.stringify({...run,resultAvailable:undefined}),run.id);this.changed();}
 private recover(){if(Date.now()<this.recoveryRetryAt)return;for(const run of this.rows()){if(!activeRunStates.includes(run.state)||this.contexts.has(run.id))continue;
   if(run.owner!==this.owner&&alive(run.ownerPid))continue; // Do not overwrite another live owner's state.
   // Missing worker PID means no RPC dispatch was permitted. Otherwise only
   // absence is proof: a reused/live PID stays quarantined and is never killed.
   if((run.owner===this.owner||!alive(run.ownerPid))&&(!run.workerPid||!alive(run.workerPid))){run.state='stopped';run.note='소유 실행 프로세스 종료 확인 · 원래 결과 미확인 · 자동 재실행하지 않음';}
   else {run.state='unconfirmed';run.note='다른 연결의 소유 실행이 남아 있습니다. 기존 PID를 제어하거나 재전송하지 않습니다.';}
   try{this.save(run);}catch(error){if(!isOwnedStorageBusy(error))throw error;this.recoveryRetryAt=Date.now()+5000;}
  }}
 view():ExecutionView{this.recover();let budget:ExecutionView['budget'],budgetUnavailable=false,budgetReason='';try{budget=this.budget.report(false);}catch(error){if(!(error instanceof BudgetSchemaUnavailable))throw error;budgetUnavailable=true;budgetReason=error.message;}const all=this.rows(),recent=all.slice(0,30),active=all.find(r=>activeRunStates.includes(r.state));if(active&&!recent.some(r=>r.id===active.id)){recent.unshift(active);recent.pop();}const enabled=this.settings.enabled&&!this.closing&&!budgetUnavailable;return {enabled,blockedByMeeting:!!activeMeeting(this.store),reason:budgetUnavailable?budgetReason:this.settings.reason,model:this.settings.model||'Codex 로컬 기본 모델',roots:this.settings.roots,totalRuns:all.length,runs:recent.map(r=>({...publicRun(r),...completedReportAttribution(r),...(activeRunStates.includes(r.state)&&(r.owner!==this.owner||!this.contexts.has(r.id))?{state:'unconfirmed' as const,note:'현재 연결에서 실행의 종료와 제어를 확인할 수 없습니다. 종료 확인 전까지 새 실행을 막습니다.'}:{}),resultAvailable:this.results.has(r.id),controllable:r.owner===this.owner&&this.contexts.has(r.id)})),maxRuntimeSeconds:this.settings.budget?.runSeconds??RUN_TIMEOUT_MS/1000,budget,budgetUnavailable,...(enabled&&this.settings.reportStyleEnabled?{reportStyle:reportStyleChoices(this.store)}:{})};}
 result(runId:string){const run=this.get(runId);const text=this.results.get(runId);if(text===undefined)throw new BoardError('응답 본문은 현재 서버 메모리에 없습니다. 실행 기록에서 보관된 근거를 확인해 주세요.',404);return run.reportStyle?{text,label:'생성된 보고',...completedReportAttribution(run)}:{text};}
 private enabled(){if(!this.settings.enabled||this.closing)throw new BoardError('로컬 실행이 꺼져 있습니다.',403);}
 private reportStyleEnabled(){if(this.settings.reportStyleEnabled!==true)throw new BoardError('보고 말투 실험이 꺼져 있습니다.',403);}
 private expiresAt(run:StoredRun){
  const expiresAt=Date.parse(run.createdAt)+PREPARE_TTL_MS;
  if(!Number.isFinite(expiresAt)||Date.now()>=expiresAt)throw new BoardError('실행 확인이 만료되었습니다. 새로 준비해 주세요.',409);
  return expiresAt;
 }
 private root(run:StoredRun){
  const root=this.settings.roots.find(v=>v.id===run.rootId&&v.path===run.cwd&&v.projectId===run.projectId);
  if(!root)throw new BoardError('허용된 worktree 설정이 바뀌었습니다.',409);
  return root;
 }
 private review(run:StoredRun):ExecutionReview{
  if(!run.reportStyle||run.state!=='prepared')return publicRun(run);
  this.reportStyleEnabled();
  const expiresAt=this.expiresAt(run);
  this.task(run);
  this.root(run);
  if(run.model!==this.settings.model)throw new BoardError('모델 선택 방식이 바뀌었습니다. 새 실행 내용을 확인해 주세요.',409);
  return {...publicRun(run),reportPreview:{...reportStylePreview(this.store,run.id,run.reportStyle),expiresAt:new Date(expiresAt).toISOString()}};
 }
 private async inspectPreparedCheckout(run:StoredRun){
  try{return await inspectRunCheckout(this.root(run),this.config);}catch{throw checkoutChanged();}
 }
 private assertPreparedCheckout(run:StoredRun,checkout?:RunCheckout){
  if(run.reportStyle&&(!checkout||run.reportStyle.checkoutDigest!==checkout.digest||!checkout.isCurrent()))throw checkoutChanged();
 }
 async preview(runId:string){
  this.enabled();
  const run=this.get(id(runId));
  if(!run.reportStyle||run.state!=='prepared')throw new BoardError('확인할 실험 준비를 찾을 수 없습니다.',404);
  this.reportStyleEnabled();this.expiresAt(run);
  const checkout=await this.inspectPreparedCheckout(run);
  const current=this.get(run.id);
  this.enabled();
  if(current.state!=='prepared')throw new BoardError('확인할 실험 준비를 찾을 수 없습니다.',404);
  this.assertPreparedCheckout(current,checkout);
  return this.review(current);
 }
 private task(run:Pick<OwnedRun,'taskId'|'taskRevision'|'projectId'>){const task=this.store.board().tasks.find(t=>t.id===run.taskId&&t.projectId===run.projectId);if(!task||task.revision!==run.taskRevision)throw new BoardError('작업 카드가 바뀌었습니다. 새 실행 내용을 확인해 주세요.',409);if(task.state==='completed'||!task.acceptanceCriteria.length||task.dependsOn.some(id=>this.store.board().tasks.find(t=>t.id===id)?.state!=='completed'))throw new BoardError('완료 기준과 선행 작업 상태를 확인해 주세요.');return task;}
 async mutate(input:unknown){return this.mutateInternal(input);}
 async prepareReview(input:unknown,meetingId:string){if(!this.settings.meetingsEnabled||activeMeeting(this.store)!==meetingId)throw new BoardError('회의 실행 예약을 확인할 수 없습니다.',409);return this.mutateInternal(input,meetingId);}
 // Server-only entry: HTTP never accepts instructions, schema or reservation IDs.
 async startReview(runId:string,meetingId:string,instruction:string,schema:unknown){
  if(!this.settings.meetingsEnabled||activeMeeting(this.store)!==meetingId)throw new BoardError('회의 실행 예약을 확인할 수 없습니다.',409);
  this.reviews.set(runId,{meetingId,instruction,schema});try{return await this.mutateInternal({type:'start',runId},meetingId);}catch(e){this.reviews.delete(runId);throw e;}
 }
 private async mutateInternal(input:unknown,meetingId?:string):Promise<ExecutionReview>{if(!input||typeof input!=='object')throw new BoardError('실행 요청 형식을 확인해 주세요.');const r=input as Record<string,any>;this.enabled();
  if(r.type==='prepare'){
   const requestKey=id(r.requestKey),taskId=id(r.taskId),root=this.settings.roots.find(v=>v.id===r.rootId);if(!root)throw new BoardError('허용된 worktree를 선택해 주세요.');
   let selection:ReturnType<typeof parseReportStyle>|undefined;
   if(r.reportStyle!==undefined){
    if(meetingId)throw new BoardError('회의에는 보고 말투 지침을 사용할 수 없습니다.');
    this.reportStyleEnabled();selection=parseReportStyle(r.reportStyle);
   }
   const reuse=(old:StoredRun)=>{
    if(old.taskId!==taskId||old.rootId!==root.id||old.taskRevision!==r.taskRevision||old.meetingId!==meetingId||
       old.reportStyle?.employeeId!==selection?.employeeId||old.reportStyle?.optionIds.join()!==selection?.optionIds.join())throw new BoardError('같은 요청 키를 다른 실행에 사용할 수 없습니다.',409);
    return old.reportStyle&&old.state==='prepared'?this.preview(old.id):publicRun(old);
   };
   const old=this.rows().find(v=>v.requestKey===requestKey);if(old)return reuse(old);
   this.budget.previewRun(meetingId);const task=this.task({taskId,taskRevision:r.taskRevision,projectId:root.projectId});
   const checkout=await inspectRunCheckout(root,this.config);
   await this.readinessGuard?.(task.id,task.revision,root.path,meetingId);
   this.enabled();this.budget.previewRun(meetingId);
   if(selection)this.reportStyleEnabled();
   const run:StoredRun={id:randomUUID(),requestKey,taskId,taskRevision:task.revision,projectId:task.projectId,title:task.title,criteria:task.acceptanceCriteria,rootId:root.id,cwd:root.path,model:this.settings.model,state:'prepared',createdAt:stamp(),updatedAt:stamp(),note:'아직 Codex를 실행하지 않았습니다.',commandResults:[],...(meetingId?{meetingId}:{}),...(selection?{reportStyle:bindReportStyle(this.store,selection,checkout.digest)}:{})};
   // Recheck after async path resolution. Unique keys handle concurrent tabs.
   this.task(run);this.root(run);this.assertPreparedCheckout(run,checkout);if(this.rows().length>=500)throw new BoardError('실행 기록 보관 상한 500개에 도달했습니다.');
   const preview=this.review(run);
   try{this.store.db.prepare('INSERT INTO office_runs(id,request_key,state,data) VALUES(?,?,?,?)').run(run.id,requestKey,run.state,JSON.stringify(run));}catch{const previous=this.rows().find(v=>v.requestKey===requestKey);if(previous)return reuse(previous);throw new BoardError('실행 준비를 저장하지 못했습니다.',409);}this.changed();return preview;
  }
  const run=this.get(id(r.runId));
  if(r.type==='start'){
   if(run.meetingId!==meetingId)throw new BoardError('회의용 준비 실행을 개별 실행으로 시작할 수 없습니다.',409);
   if(run.state!=='prepared')return publicRun(run);
   const confirm=(current:StoredRun)=>{
    const preview=this.review(current).reportPreview;
    if(r.confirmation!==preview?.confirmation)throw new BoardError('보고 지침 확인값이 일치하지 않습니다. 새 실행 내용을 확인해 주세요.',409);
    return preview?.instruction;
   };
   confirm(run);
   this.budget.previewRun(meetingId);
   this.task(run);this.expiresAt(run);
   let checkout:RunCheckout|undefined;
   if(run.reportStyle){checkout=await this.inspectPreparedCheckout(run);this.assertPreparedCheckout(run,checkout);}
   else await validateRunRoot(this.root(run),this.config);
   await this.readinessGuard?.(run.taskId,run.taskRevision,run.cwd,meetingId);
   let current:StoredRun,reportInstruction:string|undefined;
   this.store.db.exec('BEGIN IMMEDIATE');try{current=this.get(run.id);if(current.state!=='prepared'){this.store.db.exec('ROLLBACK');return publicRun(current);}
    this.enabled();this.task(current);this.expiresAt(current);this.root(current);reportInstruction=confirm(current);
    if(meetingId&&!this.settings.meetingsEnabled)throw new BoardError('회의 실행 설정이 바뀌었습니다.',409);if(meetingId&&!this.store.db.prepare("SELECT id FROM office_meetings WHERE id=? AND state='running'").get(meetingId))throw new BoardError('회의 중단 요청으로 발언 시작을 막았습니다.',409);if(activeMeeting(this.store)&&activeMeeting(this.store)!==meetingId)throw new BoardError('자동 검토 회의가 실행 슬롯을 사용 중입니다.',409);if(this.rows().some(v=>activeRunStates.includes(v.state)))throw new BoardError('동시에 실행할 수 있는 작업은 1개입니다. 종료 확인이 먼저 필요합니다.',409);
    this.assertPreparedCheckout(current,checkout);
    current.budget=this.budget.startRun(current.id,current.projectId,meetingId);current.state='starting';current.owner=this.owner;current.ownerPid=process.pid;current.note='Codex 연결 확인 중';this.save(current);this.store.db.exec('COMMIT');
   }catch(e){this.store.db.exec('ROLLBACK');throw e;}
   void this.launch(current.id,reportInstruction);return publicRun(current);
  }
  if(r.type==='cancel'){
   if(!activeRunStates.includes(run.state))return publicRun(run);const context=this.contexts.get(run.id);if(!context||run.owner!==this.owner)throw new BoardError('현재 연결이 소유한 실행만 중단할 수 있습니다. 종료 확인 상태를 새로고침해 주세요.',409);
   if(!run.cancelRequestedAt){run.cancelRequestedAt=stamp();run.state='cancelling';run.note='중단 요청 중 · 실제 종료 확인 전';this.save(run);void this.cancel(context);}return publicRun(run);
  }
  throw new BoardError('지원하지 않는 실행 요청입니다.');
 }
 private async launch(runId:string,reportInstruction?:string){let ctx:Context|undefined;
  try{const run=this.get(runId),driver=this.factory(this.settings.bin,run.cwd,m=>this.event(runId,m),()=>this.gone(runId));ctx={id:runId,driver,closing:false};this.contexts.set(runId,ctx);
   if(!Number.isSafeInteger(driver.pid)||!driver.pid)throw Error();run.workerPid=driver.pid;this.save(run);
   ctx.timer=setTimeout(()=>{try{const latest=this.get(runId);latest.cancelRequestedAt=stamp();latest.state='cancelling';latest.note='최대 실행 시간 도달 · 중단 요청 중';this.save(latest);}catch{console.error('[office] owned run deadline state unavailable');}void this.cancel(ctx!);},(run.budget?.maxRuntimeSeconds??RUN_TIMEOUT_MS/1000)*1000);
   await Promise.race([driver.ready,new Promise((_,reject)=>{const timer=setTimeout(()=>reject(Error('준비 시간 초과')),15000);timer.unref();})]);
   await driver.request('initialize',{clientInfo:{name:'devspace_office',version:'0.1.0'}});driver.notify('initialized',{});
   const effective=(await driver.request('config/read',{includeLayers:false}))?.config;
   if(!effective||typeof effective!=='object')throw Error('설정 확인 실패');
   const servers=Object.keys(effective.mcp_servers||{});if(servers.some(k=>!/^[a-zA-Z0-9_-]{1,100}$/.test(k)))throw Error('MCP 설정 키 미지원');
   const hooks=Object.fromEntries(Object.keys(effective.hooks||{}).filter(k=>k!=='state').map(k=>[k,[]]));
   const isolatedConfig={mcp_servers:Object.fromEntries(servers.map(k=>[k,{enabled:false}])),notify:[],hooks,web_search:'disabled',features:{apps:false,plugins:false,hooks:false,multi_agent:false}};
   let latest=this.get(runId);if(latest.cancelRequestedAt){await this.finish(ctx);return;}
   const response=await driver.request('thread/start',{cwd:run.cwd,sandbox:'read-only',approvalPolicy:'never',ephemeral:true,...(run.model?{model:run.model}:{}),config:isolatedConfig});
   if(!providerId(response?.thread?.id)||response.sandbox?.type!=='readOnly'||response.sandbox.networkAccess===true||response.approvalPolicy!=='never'||response.cwd.toLowerCase()!==run.cwd.toLowerCase())throw Error('권한 응답 불일치');
   latest=this.get(runId);latest.threadId=response.thread.id;latest.model=typeof response.model==='string'?response.model.slice(0,100):run.model;latest.note='읽기 전용 새 스레드 생성';this.save(latest);
   const inventory=await driver.request('mcpServerStatus/list',{threadId:latest.threadId,limit:100});
   if(!Array.isArray(inventory?.data)||inventory.nextCursor||inventory.data.some((v:any)=>v.runtimeStatus!=='disabled'||Object.keys(v.tools||{}).length))throw Error('외부 도구 차단 확인 실패');
   latest=this.get(runId);if(ctx.closing||latest.cancelRequestedAt){await this.finish(ctx);return;}
   const review=this.reviews.get(runId);
   const text=review?.instruction||(reportInstruction?`${runInstruction(run)}\n\n${reportInstruction}`:runInstruction(run));
   // Notifications can precede the reply. Keep only bounded evidence until the IDs agree.
   ctx.turn={acknowledged:false,answer:'',commandResults:[]};
   const started=await driver.request('turn/start',{threadId:latest.threadId,cwd:run.cwd,approvalPolicy:'never',sandboxPolicy:{type:'readOnly',networkAccess:false},...(review?{outputSchema:review.schema}:{}),input:[{type:'text',text,text_elements:[]}]});
   if(ctx.closing)return;
   latest=this.get(runId);
   if(!providerId(started?.turn?.id)||latest.turnId&&latest.turnId!==started.turn.id){
    ctx.turn=undefined;
    if(latest.turnId){delete latest.turnId;this.save(latest);}
    throw Error('실행 ID 불일치');
   }
   latest.turnId=started.turn.id;ctx.turn.acknowledged=true;
   if(!latest.cancelRequestedAt){latest.state='running';latest.note='관제 앱이 소유한 Codex 실행';}
   this.saveTurn(ctx,latest);if(latest.cancelRequestedAt)void this.cancel(ctx);
  }catch{if(ctx){if(!ctx.closing){ctx.problem='Codex 연결·권한 또는 실행 상태 저장 실패 · 재전송하지 않음';try{const latest=this.get(runId);latest.note=ctx.problem;this.save(latest);}catch{/* Cleanup must not depend on another successful write. */}}await this.finish(ctx);}else{try{const run=this.get(runId);run.state='failed';run.note='실행 프로세스를 만들지 못했습니다.';this.save(run);}catch{console.error('[office] owned run launch state unavailable');}}}
 }
 private saveTurn(ctx:Context,run:StoredRun){
  const turn=ctx.turn;if(!turn?.acknowledged)return;
  run.commandResults=turn.commandResults;run.commandResultsLimited=turn.commandResultsLimited;
  if(turn.turnStatus){run.turnStatus=turn.turnStatus;run.note='Codex 종료 이벤트 수신 · 소유 프로세스 정리 중';}
  this.save(run);
  if(turn.turnStatus)void this.finish(ctx);
 }
 private event(runId:string,m:any){const ctx=this.contexts.get(runId);if(!ctx?.turn||ctx.closing||ctx.turn.turnStatus)return;const run=this.get(runId),p=m.params;if(!p||!run.threadId||p.threadId!==run.threadId)return;
  if(m.method==='turn/started'&&providerId(p.turn?.id)){if(run.turnId&&run.turnId!==p.turn.id)return;run.turnId=p.turn.id;run.state=run.cancelRequestedAt?'cancelling':'running';this.save(run);}
  if(!run.turnId)return;
  const turn=ctx.turn;
  if(m.method==='item/completed'&&p.turnId===run.turnId){const item=p.item;if(item?.type==='agentMessage'&&item.phase!=='commentary'&&typeof item.text==='string')turn.answer=new StringDecoder('utf8').write(Buffer.from(item.text).subarray(0,8192));
   if(item?.type==='commandExecution'&&typeof item.id==='string'&&item.id.length<=200&&!turn.commandResults.some(v=>v.id===item.id)){if(turn.commandResults.length<20)turn.commandResults.push({id:item.id,exitCode:Number.isSafeInteger(item.exitCode)?item.exitCode:null});else turn.commandResultsLimited=true;this.saveTurn(ctx,run);}}
  if(m.method==='turn/completed'&&p.turn?.id===run.turnId&&['completed','failed','interrupted'].includes(p.turn.status)){turn.turnStatus=p.turn.status;this.saveTurn(ctx,run);}
 }
 private async cancel(ctx:Context){if(ctx.closing||ctx.cancelPending)return;ctx.cancelPending=true;try{const run=this.get(ctx.id);if(run.threadId&&run.turnId){try{await ctx.driver.request('turn/interrupt',{threadId:run.threadId,turnId:run.turnId});}catch{/* No retry of ambiguous control. */}if(ctx.closing)return;await new Promise(resolve=>setTimeout(resolve,1000));}}catch{/* Even unavailable state must not keep the owned worker alive. */}finally{if(!ctx.closing)await this.finish(ctx);}}
 private async finish(ctx:Context){if(ctx.closing)return;ctx.closing=true;clearTimeout(ctx.timer);let confirmed=false;try{confirmed=await ctx.driver.close();}catch{/* Retain the global slot if closure cannot be confirmed. */}try{const run=this.get(ctx.id);
  const turn=ctx.turn?.acknowledged?ctx.turn:undefined,final=turn?.turnStatus;
  run.state=confirmed?(final||(ctx.problem?'failed':'stopped')):'unconfirmed';run.note=confirmed?(final==='completed'?'응답 반환 확인 · 테스트 통과·작업 완료는 별도':final==='interrupted'?'Codex 중단 이벤트와 프로세스 종료 확인':final==='failed'?'Codex 실패 이벤트와 프로세스 종료 확인':ctx.problem||'소유 프로세스 종료 확인 · 모델 결과 미확인'):'소유 프로세스 종료 미확인 · 새 실행 차단';
  if(confirmed&&turn?.answer){run.resultHash=createHash('sha256').update(turn.answer).digest('hex');this.results.set(run.id,turn.answer);while(this.results.size>20)this.results.delete(this.results.keys().next().value!);}this.save(run);if(confirmed)this.budget.confirmClosed(run.id);
  }catch{console.error('[office] owned run final state unavailable; no replay');}finally{this.contexts.delete(ctx.id);this.reviews.delete(ctx.id);}
 }
 private gone(runId:string){const ctx=this.contexts.get(runId);if(ctx&&!ctx.closing)void this.finish(ctx);}
 async stop(){this.closing=true;await Promise.all([...this.contexts.values()].map(c=>this.finish(c)));}
}
