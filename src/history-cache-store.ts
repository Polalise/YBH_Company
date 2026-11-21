import type {HistoryPage} from '../shared/history.ts';
import {historyCacheBody,HISTORY_CACHE_LIMITS as limits} from '../shared/history-cache.ts';
import {receiveHistoryPage} from './history-page.ts';

const DB='ybh-history-pages-v1',PAGE='pages',META='meta',MAX_PAGE=1024*1024;
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const object=(value:unknown):value is Record<string,any>=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const integer=(v:unknown,max=Number.MAX_SAFE_INTEGER):v is number=>Number.isSafeInteger(v)&&Number(v)>=0&&Number(v)<=max;
const abort=()=>new DOMException('캐시 채택 권한이 바뀌었습니다.','AbortError');
export async function cacheDigest(value:string){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}
interface Meta {epoch:string;scope:string;version:string}
export interface CacheBinding extends Meta {nonce:number;key:string}
interface Entry extends Meta {key:string;createdAt:number;lastUsedAt:number;bytes:number;page:HistoryPage}
const request=<T>(value:IDBRequest<T>)=>new Promise<T>((resolve,reject)=>{value.onsuccess=()=>resolve(value.result);value.onerror=()=>reject(value.error??Error('캐시 요청 실패'));});
const payload=(value:unknown)=>{const raw=receiveHistoryPage(value);if(!raw.cacheReceipt||!hash(raw.sourceVersion))throw Error('검증 표식 없는 캐시');return {...historyCacheBody(raw),cacheReceipt:raw.cacheReceipt};};
function entry(value:unknown,now:number):Entry|undefined{
 try{if(!object(value)||!hash(value.key)||!hash(value.scope)||!hash(value.version)||typeof value.epoch!=='string'||value.epoch.length>80||!integer(value.createdAt)||!integer(value.lastUsedAt)||value.createdAt>now||value.lastUsedAt>now||now-value.createdAt>limits.ttlMs||!integer(value.bytes,MAX_PAGE))return;
  const page=payload(value.page),bytes=new TextEncoder().encode(JSON.stringify(page)).byteLength;if(bytes!==value.bytes||bytes>MAX_PAGE||page.sourceVersion!==value.version)return;return {key:value.key,scope:value.scope,version:value.version,epoch:value.epoch,createdAt:value.createdAt,lastUsedAt:value.lastUsedAt,bytes,page};
 }catch{return;}
}
const same=(meta:unknown,binding:Meta)=>object(meta)&&meta.epoch===binding.epoch&&meta.scope===binding.scope&&meta.version===binding.version;
export class CacheVerificationUnavailable extends Error{constructor(){super('캐시 버전을 확인하지 못해 이번 조회를 보류했습니다. 캐시를 끄고 새 조회를 적용할 수 있습니다.');}}
/** Explicit opt-in only. Persistent epoch is an IDB write fence, never source/authentication evidence. */
export class HistoryCacheStore{
 private opening?:Promise<IDBDatabase>;private nonce=0;private disposed=false;private disabled=false;private idle?:ReturnType<typeof setTimeout>;private channel?:BroadcastChannel;
 constructor(private notify:(message:string)=>void,private now:()=>number=Date.now){
  if(typeof BroadcastChannel!=='undefined'){this.channel=new BroadcastChannel(DB);this.channel.onmessage=event=>{if(event.data?.kind==='purged'){this.nonce++;this.notify('다른 탭이 캐시를 비워 이전 캐시 응답을 보류합니다.');}};}
 }
 get active(){return !this.disposed&&!this.disabled;}
 matches(binding:CacheBinding){return this.active&&binding.nonce===this.nonce;}
 private valid(nonce:number,signal?:AbortSignal){if(this.disposed||nonce!==this.nonce||signal?.aborted)throw abort();}
 private touch(){if(this.idle)clearTimeout(this.idle);this.idle=setTimeout(()=>{void this.purge('유휴 캐시를 비웠습니다.').catch(()=>{});},limits.idleMs);}
 private db(){
  if(this.disposed||this.disabled||typeof indexedDB==='undefined')return Promise.reject(Error('캐시 저장소 미지원'));
  return this.opening??=new Promise<IDBDatabase>((resolve,reject)=>{
   const opened=indexedDB.open(DB,1);let ended=false;const timer=setTimeout(()=>{ended=true;reject(Error('캐시 저장소 대기 상한'));},2000);
   opened.onupgradeneeded=()=>{const db=opened.result;if(!db.objectStoreNames.contains(PAGE))db.createObjectStore(PAGE,{keyPath:'key'});if(!db.objectStoreNames.contains(META))db.createObjectStore(META);};
   opened.onerror=()=>{clearTimeout(timer);ended=true;reject(opened.error??Error('캐시 저장소 실패'));};
   opened.onsuccess=()=>{clearTimeout(timer);const db=opened.result;if(ended||this.disposed){db.close();if(!ended)reject(abort());return;}ended=true;db.onversionchange=()=>{db.close();this.nonce++;this.disabled=true;this.notify('브라우저 캐시가 바뀌어 네트워크 조회만 사용합니다.');};resolve(db);};
  });
 }
 private async tx<T>(mode:IDBTransactionMode,work:(tx:IDBTransaction)=>Promise<T>):Promise<T>{
  const db=await this.db(),tx=db.transaction([PAGE,META],mode);let timer:ReturnType<typeof setTimeout>;const done=new Promise<void>((resolve,reject)=>{timer=setTimeout(()=>{try{tx.abort();}catch{}},2000);tx.oncomplete=()=>{clearTimeout(timer);resolve();};tx.onabort=()=>{clearTimeout(timer);reject(tx.error??Error('캐시 작업 중단'));};tx.onerror=()=>{};});
  try{const result=await work(tx);await done;return result;}catch(error){try{tx.abort();}catch{}await done.catch(()=>{});throw error;}
 }
 private async bind(workspace:string,version:string,params:URLSearchParams,signal:AbortSignal):Promise<CacheBinding>{
  const nonce=this.nonce;this.valid(nonce,signal);const scope=await cacheDigest(workspace),query=new URLSearchParams(params);query.delete('cache');query.sort();const key=await cacheDigest(JSON.stringify([scope,query.toString()]));this.valid(nonce,signal);
  const meta=await this.tx('readwrite',async tx=>{const metadata=tx.objectStore(META),pages=tx.objectStore(PAGE),old=await request(metadata.get('context'));if(object(old)&&old.scope===scope&&old.version===version&&typeof old.epoch==='string'&&old.epoch.length<=80&&await request(pages.count())<=limits.pages)return old as Meta;const next={scope,version,epoch:crypto.randomUUID()};pages.clear();metadata.put(next,'context');return next;});this.valid(nonce,signal);return {...meta,nonce,key};
 }
 private async get(binding:CacheBinding,signal:AbortSignal){
  const value=await this.tx('readwrite',async tx=>{if(!same(await request(tx.objectStore(META).get('context')),binding))return;const pages=tx.objectStore(PAGE);if(await request(pages.count())>limits.pages){pages.clear();tx.objectStore(META).put({epoch:crypto.randomUUID()},'context');return;}const raw=await request(pages.get(binding.key)),parsed=entry(raw,this.now());if(!parsed||!same(parsed,binding)){if(raw)pages.delete(binding.key);return;}parsed.lastUsedAt=this.now();pages.put(parsed);return parsed.page;});this.valid(binding.nonce,signal);return value;
 }
 async lookup(workspace:string,version:string,params:URLSearchParams,signal:AbortSignal):Promise<{binding?:CacheBinding;page?:HistoryPage}>{
  if(this.disabled||!hash(version))return {};this.touch();let binding:CacheBinding;let verifying=false;
  try{binding=await this.bind(workspace,version,params,signal);const page=await this.get(binding,signal);if(!page){this.notify('캐시 미스 · 현재 서버에서 조회합니다.');return {binding};}
   const digest=await cacheDigest(JSON.stringify(historyCacheBody(page)));this.valid(binding.nonce,signal);
   verifying=true;const response=await fetch('/api/history/cache-check',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json','X-Office-Intent':'manual'},body:JSON.stringify({receipt:page.cacheReceipt,digest,expectedVersion:version}),signal:AbortSignal.any([signal,AbortSignal.timeout(5000)])});
   if([400,403,404,405].includes(response.status)){await response.body?.cancel().catch(()=>{});await this.purge('이 연결은 캐시 검증을 지원하지 않아 네트워크 조회만 사용합니다.').catch(()=>{this.notify('캐시 비우기를 확인하지 못해 캐시 사용을 보류합니다.');});this.disabled=true;return {};}
   if(!response.ok){await response.body?.cancel().catch(()=>{});throw new CacheVerificationUnavailable();}
   const reader=response.body?.getReader();if(!reader)throw new CacheVerificationUnavailable();const chunks:Uint8Array[]=[];let size=0;try{for(;;){const next=await reader.read();if(next.done)break;size+=next.value.byteLength;if(size>8192)throw new CacheVerificationUnavailable();chunks.push(next.value);}}finally{await reader.cancel().catch(()=>{});}const bytes=new Uint8Array(size);let offset=0;for(const part of chunks){bytes.set(part,offset);offset+=part.byteLength;}const result=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));this.valid(binding.nonce,signal);
   if(result?.version!==1||typeof result.valid!=='boolean')throw new CacheVerificationUnavailable();
   if(!result.valid){await this.purge('범위·버전·표시가 달라 캐시를 비우고 새 조회를 적용합니다.');return {binding:await this.bind(workspace,version,params,signal)};}
   const current=await this.tx('readonly',async tx=>same(await request(tx.objectStore(META).get('context')),binding));this.valid(binding.nonce,signal);if(!current)throw abort();this.notify('서버가 범위·버전·표시를 재확인한 페이지 캐시입니다.');return {binding,page};
  }catch(error){if(signal.aborted||error instanceof DOMException&&error.name==='AbortError')throw error;if(verifying||error instanceof CacheVerificationUnavailable){await this.purge('캐시 검증 불가 · 이전 사본을 비웠습니다.').catch(()=>{this.disabled=true;});throw new CacheVerificationUnavailable();}this.disabled=true;this.notify('캐시를 사용할 수 없어 네트워크 조회만 사용합니다.');return {};}
 }
 async put(binding:CacheBinding,page:HistoryPage){
  this.valid(binding.nonce);if(this.disabled||page.sourceVersion!==binding.version||!page.cacheReceipt)return;const clean=payload(page),bytes=new TextEncoder().encode(JSON.stringify(clean)).byteLength;if(bytes>MAX_PAGE)return;
  await this.tx('readwrite',async tx=>{this.valid(binding.nonce);const metadata=tx.objectStore(META),pages=tx.objectStore(PAGE);if(!same(await request(metadata.get('context')),binding))return;this.valid(binding.nonce);if(await request(pages.count())>limits.pages){pages.clear();metadata.put({epoch:crypto.randomUUID()},'context');return;}
   const raw=await request(pages.getAll()),now=this.now(),entries:Entry[]=[];for(const row of raw){const saved=entry(row,now);if(saved&&same(saved,binding)&&saved.key!==binding.key)entries.push(saved);else if(object(row)&&typeof row.key==='string')pages.delete(row.key);}
   entries.sort((a,b)=>a.lastUsedAt-b.lastUsedAt);let total=entries.reduce((n,e)=>n+e.bytes,0);while(entries.length>=limits.pages||total+bytes>limits.bytes){const victim=entries.shift();if(!victim)break;total-=victim.bytes;pages.delete(victim.key);}this.valid(binding.nonce);pages.put({epoch:binding.epoch,scope:binding.scope,version:binding.version,key:binding.key,page:clean,bytes,createdAt:now,lastUsedAt:now});
  });
 }
 /** Synchronously fence in-flight work before starting shared storage invalidation. */
 invalidate(message='자료 범위가 바뀌어 페이지 캐시를 비웁니다.'){this.nonce++;void this.clear(message).catch(()=>{this.disabled=true;this.notify('캐시 비우기를 확인하지 못해 캐시 사용을 보류합니다.');});}
 private async clear(message:string){await this.tx('readwrite',async tx=>{tx.objectStore(PAGE).clear();tx.objectStore(META).put({epoch:crypto.randomUUID()},'context');});this.channel?.postMessage({kind:'purged'});if(!this.disposed)this.notify(message);}
 async purge(message='페이지 캐시를 비웠습니다.'){this.nonce++;await this.clear(message);}
 dispose(){this.nonce++;this.disposed=true;if(this.idle)clearTimeout(this.idle);this.channel?.close();void this.opening?.then(db=>db.close()).catch(()=>{});}
}
