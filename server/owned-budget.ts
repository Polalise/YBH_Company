import type {Store} from './store.ts';
import {BoardError} from './board.ts';
import {validOwnedBudgetPolicy,type OwnedBudgetPolicy,type OwnedBudgetReport} from '../shared/owned-budget.ts';
type Reservation={id:string;kind:'run'|'meeting';resource_id:string;project_id:string;day:string;started_at:string;run_seconds:number;reserved_seconds:number};
export const isOwnedStorageBusy=(error:unknown)=>{const e=error as {errcode?:number;code?:string};return Number.isSafeInteger(e?.errcode)&&[5,6].includes(e.errcode!&255)||['SQLITE_BUSY','SQLITE_LOCKED'].includes(e?.code||'');};
export class BudgetSchemaUnavailable extends BoardError {constructor(){super('소유 실행 예산 원장 미확인 · 저장소 잠금 해제 뒤 다시 확인합니다.',409);}}
/** Local owned starts only. Reservations never claim provider money or account quota enforcement. */
export class OwnedBudgetManager {
 private retryAt=0;
 constructor(private store:Store,private policy:()=>OwnedBudgetPolicy|undefined,private now:()=>number=Date.now){
  try{this.prepare(false);}catch(error){if(!(error instanceof BudgetSchemaUnavailable))throw error;}
 }
 private prepare(explicit=true){
  try{
   // Read schema presence on every attempt: CREATE may have been rolled back
   // with another transaction. Never cache a phantom ready state.
   const names=this.store.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('office_budget_reservations','office_budget_runs')").all();if(names.length===2)return;
   if(!explicit&&Date.now()<this.retryAt)throw new BudgetSchemaUnavailable();
   this.store.db.exec(`CREATE TABLE IF NOT EXISTS office_budget_reservations(id TEXT PRIMARY KEY,kind TEXT NOT NULL,resource_id TEXT NOT NULL UNIQUE,project_id TEXT NOT NULL,day TEXT NOT NULL,started_at TEXT NOT NULL,run_seconds INTEGER NOT NULL,reserved_seconds INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS office_budget_runs(run_id TEXT PRIMARY KEY,reservation_id TEXT NOT NULL,role INTEGER NOT NULL,started_at TEXT NOT NULL,closed_at TEXT,UNIQUE(reservation_id,role));`);
   this.retryAt=0;
  }catch(error){if(isOwnedStorageBusy(error)){this.retryAt=Date.now()+5000;throw new BudgetSchemaUnavailable();}throw error;}
 }
 private settings(){const p=this.policy();if(p!==undefined&&!validOwnedBudgetPolicy(p))throw new BoardError('실행 예산 정책을 확인할 수 없습니다.',409);return p;}
 private day(){return new Date(this.now()).toISOString().slice(0,10);}
 private reservations(){const rows=this.store.db.prepare('SELECT * FROM office_budget_reservations ORDER BY rowid LIMIT 1001').all() as Reservation[];if(rows.length>1000)throw new BoardError('실행 예산 원장 상한을 확인할 수 없습니다.',409);for(const r of rows)if(!['run','meeting'].includes(r.kind)||!Number.isSafeInteger(r.run_seconds)||r.run_seconds<1||r.run_seconds>120||r.reserved_seconds!==r.run_seconds*(r.kind==='meeting'?2:1)||!/^\d{4}-\d{2}-\d{2}$/.test(r.day)||!Number.isFinite(Date.parse(r.started_at)))throw new BoardError('실행 예산 원장 형식을 확인할 수 없습니다.',409);return rows;}
 report(explicit=true):OwnedBudgetReport {
  this.prepare(explicit);
  const policy=this.settings(),day=this.day(),rows=this.reservations().filter(r=>r.day===day),reserved={runs:rows.filter(r=>r.kind==='run').length,meetings:rows.filter(r=>r.kind==='meeting').length,seconds:rows.reduce((n,r)=>n+r.reserved_seconds,0)},seconds=policy?.runSeconds??120;
  const runs=this.store.db.prepare('SELECT r.started_at,r.closed_at FROM office_budget_runs r JOIN office_budget_reservations b ON b.id=r.reservation_id WHERE b.day=?').all(day) as {started_at:string;closed_at:string|null}[];
  const closed=runs.filter(r=>r.closed_at!==null);let confirmationSeconds=0;for(const r of closed){const elapsed=Date.parse(r.closed_at!)-Date.parse(r.started_at);if(!Number.isFinite(elapsed)||elapsed<0)throw new BoardError('실행 종료 확인 시각을 확인할 수 없습니다.',409);confirmationSeconds+=elapsed/1000;}
  return {version:1,day,configured:!!policy,policy,reserved,runConfirmations:{started:runs.length,closed:closed.length,unconfirmed:runs.length-closed.length,seconds:Math.round(confirmationSeconds)},available:{run:!policy||reserved.runs<policy.dailyRuns&&reserved.seconds+seconds<=policy.dailySeconds,meeting:!policy||reserved.meetings<policy.dailyMeetings&&reserved.seconds+2*seconds<=policy.dailySeconds},money:'not-enforced',source:'owned-start-reservations'};
 }
 assertAvailable(kind:'run'|'meeting'){if(!this.report().available[kind])throw new BoardError(kind==='run'?'오늘 UTC 소유 실행 횟수 또는 예약 시간 예산이 소진됐습니다.':'오늘 UTC 회의 횟수 또는 예약 시간 예산이 소진됐습니다.',409);}
 private reservation(resourceId:string){this.prepare();return this.reservations().find(r=>r.resource_id===resourceId);}
 previewRun(meetingId?:string){if(!meetingId){this.assertAvailable('run');return;}const r=this.reservation(meetingId);if(!r||r.kind!=='meeting')throw new BoardError('회의 시간 예산 예약이 없습니다.',409);this.settings();}
 /** Caller holds BEGIN IMMEDIATE with the corresponding state transition. No await inside. */
 reserve(kind:'run'|'meeting',resourceId:string,projectId:string){
  const previous=this.reservation(resourceId);if(previous){if(previous.kind!==kind||previous.project_id!==projectId)throw new BoardError('실행 예산 예약 범위가 다릅니다.',409);return previous;}
  this.assertAvailable(kind);if(this.reservations().length>=1000)throw new BoardError('실행 예산 원장 상한 1000개입니다.',409);
  const seconds=this.settings()?.runSeconds??120,r:Reservation={id:`${kind}:${resourceId}`,kind,resource_id:resourceId,project_id:projectId,day:this.day(),started_at:new Date(this.now()).toISOString(),run_seconds:seconds,reserved_seconds:seconds*(kind==='meeting'?2:1)};
  this.store.db.prepare('INSERT INTO office_budget_reservations VALUES(?,?,?,?,?,?,?,?)').run(r.id,r.kind,r.resource_id,r.project_id,r.day,r.started_at,r.run_seconds,r.reserved_seconds);return r;
 }
 /** Internal meeting role binding forbids a third role or reuse as a standalone run. */
 startRun(runId:string,projectId:string,meetingId?:string){
  this.prepare();
  const policy=this.settings();
  const existing=this.store.db.prepare('SELECT reservation_id,role FROM office_budget_runs WHERE run_id=?').get(runId) as {reservation_id:string;role:number}|undefined;
  let reservation:Reservation,role=0;
  if(meetingId){const r=this.reservation(meetingId),row=this.store.db.prepare("SELECT data FROM office_meetings WHERE id=? AND state='running'").get(meetingId) as {data:string}|undefined;let meeting:any;try{meeting=JSON.parse(row?.data||'null');}catch{}
   if(!r||r.kind!=='meeting'||r.project_id!==projectId||!meeting||!Array.isArray(meeting.roles)||meeting.roles.length!==2||meeting.roles.filter((v:any)=>v.runId===runId).length!==1)throw new BoardError('회의 발언의 예산 예약 범위를 확인할 수 없습니다.',409);
   role=meeting.roles.findIndex((v:any)=>v.runId===runId);reservation=r;
  }else reservation=this.reserve('run',runId,projectId);
  if(existing){if(existing.reservation_id!==reservation.id||existing.role!==role)throw new BoardError('실행 예산 연결이 다릅니다.',409);return {reservationId:reservation.id,maxRuntimeSeconds:Math.min(reservation.run_seconds,policy?.runSeconds??120),kind:reservation.kind};}
  this.settings();this.store.db.prepare('INSERT INTO office_budget_runs(run_id,reservation_id,role,started_at) VALUES(?,?,?,?)').run(runId,reservation.id,role,new Date(this.now()).toISOString());
  return {reservationId:reservation.id,maxRuntimeSeconds:Math.min(reservation.run_seconds,policy?.runSeconds??120),kind:reservation.kind};
 }
 confirmClosed(runId:string){this.prepare();this.store.db.prepare('UPDATE office_budget_runs SET closed_at=? WHERE run_id=? AND closed_at IS NULL').run(new Date(this.now()).toISOString(),runId);}
}
