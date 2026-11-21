import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import type {OfficeConfig} from '../shared/contracts.ts';
import type {HistoryPage,HistoryFilters} from '../shared/history.ts';
import {historyCacheBody,HISTORY_CACHE_LIMITS as limits} from '../shared/history-cache.ts';
import type {Store} from './store.ts';
import {BoardError} from './board.ts';
import {progressText} from './progress.ts';
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const object=(value:unknown):value is Record<string,any>=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const sha=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const clean=(value:unknown,max=200)=>typeof value==='string'?(progressText('commentary',[value])?.text||'').replace(/\s+/g,' ').slice(0,max):'';
type Ref={projectId:string;sessionId:string};
type Receipt={schema:1;digest:string;sourceVersion:string;anchor:number;anchorMode:'current'|'cursor';expires:number;scope:string;labels:string;refs:Ref[];filters:HistoryFilters};
export class HistoryPageCache{
 private secret=randomBytes(32);
 constructor(private store:Store,private config:OfficeConfig,private now:()=>number=Date.now){}
 private scope(){return sha({workspace:this.config.workspaceRoot,projects:this.config.projects.filter(p=>p.enabled).map(p=>[p.id,p.name,p.root]).sort((a,b)=>a[0].localeCompare(b[0]))});}
 private labels(refs:Ref[]){const get=this.store.db.prepare('SELECT data FROM sessions WHERE id=?');return sha(refs.map(ref=>{let session:any;try{const row=get.get(ref.sessionId) as {data:string}|undefined;session=row&&JSON.parse(row.data);}catch{}return [ref.projectId,ref.sessionId,session?.projectId===ref.projectId?clean(session.title)||ref.sessionId:ref.sessionId,session?.projectId!==ref.projectId||session.historyLimited===true,typeof session?.provider==='string'?session.provider:null];}));}
 issue(page:HistoryPage,expires=this.now()+limits.ttlMs,anchorMode:Receipt['anchorMode']='current'):string|undefined{
  if(!hash(page.sourceVersion)||page.coverage.periodClamped||page.records.length>50)return;
  const refs=[...new Map(page.records.map(e=>[JSON.stringify([e.projectId,e.sessionId]),{projectId:e.projectId,sessionId:e.sessionId}])).values()];
  const receipt:Receipt={schema:1,digest:sha(historyCacheBody(page)),sourceVersion:page.sourceVersion,anchor:page.anchor,anchorMode,expires:Math.min(expires,this.now()+limits.ttlMs),scope:this.scope(),labels:this.labels(refs),refs,filters:page.filters};
  const raw=Buffer.from(JSON.stringify(receipt)).toString('base64url'),token=`${raw}.${createHmac('sha256',this.secret).update(raw).digest('base64url')}`;return token.length<=limits.receiptBytes?token:undefined;
 }
 check(input:unknown):{version:1;valid:boolean}{
  if(!object(input)||!hash(input.expectedVersion)||!hash(input.digest)||typeof input.receipt!=='string'||input.receipt.length>limits.receiptBytes||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(input.receipt))throw new BoardError('캐시 확인의 자료 버전·서명·digest를 확인해 주세요.');
  const own=!this.store.db.isTransaction;if(own)this.store.db.exec('BEGIN');
  try{let version:string;try{version=this.store.historyVersion();}catch{throw new BoardError('보관 자료 버전을 확인하지 못했습니다.',503);}let valid=false;
   const [raw,signature,extra]=input.receipt.split('.'),expected=createHmac('sha256',this.secret).update(raw||'').digest(),actual=Buffer.from(signature||'','base64url');
   if(!extra&&actual.length===expected.length&&timingSafeEqual(expected,actual)){
    let value:Receipt|undefined;try{value=JSON.parse(Buffer.from(raw,'base64url').toString('utf8'));}catch{}
    if(value?.schema===1&&hash(value.digest)&&value.digest===input.digest&&value.sourceVersion===version&&version===input.expectedVersion&&Number.isSafeInteger(value.anchor)&&value.anchor>=0&&value.anchor<=this.store.seq&&(value.anchorMode==='cursor'||value.anchorMode==='current'&&value.anchor===this.store.seq)&&Number.isSafeInteger(value.expires)&&value.expires>=this.now()&&value.expires<=this.now()+limits.ttlMs&&value.scope===this.scope()&&Array.isArray(value.refs)&&value.refs.length<=50&&value.refs.every(r=>object(r)&&typeof r.projectId==='string'&&typeof r.sessionId==='string'&&r.projectId.length<=1000&&r.sessionId.length<=1000)&&object(value.filters)){
     const f=value.filters,from=Date.parse(f.from),to=Date.parse(f.to),allowed=new Set(this.config.projects.filter(p=>p.enabled).map(p=>p.id));
     valid=Number.isFinite(from)&&Number.isFinite(to)&&from<=to&&to-from<=30*86400000&&from>=this.now()-30*86400000&&to<=this.now()&&(f.projectId==='all'||allowed.has(f.projectId))&&value.refs.every(r=>allowed.has(r.projectId)&&(f.projectId==='all'||f.projectId===r.projectId)&&(!f.sessionId||f.sessionId===r.sessionId))&&value.labels===this.labels(value.refs);
    }
   }
   if(own)this.store.db.exec('COMMIT');return {version:1,valid};
  }catch(error){if(own&&this.store.db.isTransaction)this.store.db.exec('ROLLBACK');throw error;}
 }
}
