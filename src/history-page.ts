import {HISTORY_DAYS,HISTORY_PAGE_SIZE,HISTORY_PAGE_LIMIT,HISTORY_SCAN_LIMIT,isHistoryKindSource,type HistoryPage} from '../shared/history.ts';
import {HISTORY_CACHE_LIMITS} from '../shared/history-cache.ts';
export const HISTORY_PAGE_ERROR='과거 활동 응답을 확인하지 못했습니다.';
const integer=(v:unknown,max:number):v is number=>Number.isSafeInteger(v)&&Number(v)>=0&&Number(v)<=max;
function coverage(value:HistoryPage['coverage'],max:number){
 if(!value||Array.isArray(value)||value.days!==HISTORY_DAYS||value.pageSize!==HISTORY_PAGE_SIZE||value.scanLimit!==HISTORY_SCAN_LIMIT||!integer(value.scanned,max)||!integer(value.skipped,value.scanned)||![value.periodClamped,value.partialSession,value.byteLimited].every(v=>typeof v==='boolean'))throw Error(HISTORY_PAGE_ERROR);
}
const text=(v:unknown,max:number,required=false):v is string=>typeof v==='string'&&v.length<=max&&(!required||v.length>0);
const identity=(v:unknown,max=1000):v is string=>text(v,max,true)&&!/[\p{Cc}\p{Cf}]/u.test(v);
const time=(v:unknown):v is string=>text(v,40,true)&&Number.isFinite(Date.parse(v));
function display(page:HistoryPage,maxRecords:number){
 const fail=()=>{throw Error(HISTORY_PAGE_ERROR);},f=page.filters;
 if(page.sourceVersion!==undefined&&(typeof page.sourceVersion!=='string'||!/^[a-f0-9]{64}$/.test(page.sourceVersion)))return fail();
 if(page.cacheReceipt!==undefined&&(!text(page.cacheReceipt,HISTORY_CACHE_LIMITS.receiptBytes,true)||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(page.cacheReceipt)))return fail();
 if(!integer(page.anchor,Number.MAX_SAFE_INTEGER)||!time(page.fetchedAt)||!f||!identity(f.projectId)||!text(f.sessionId,1000)||!time(f.from)||!time(f.to)||typeof f.failuresOnly!=='boolean'||(page.nextCursor!==undefined&&!text(page.nextCursor,5000,true))||!Array.isArray(page.records)||page.records.length>maxRecords)return fail();
 const seqs=new Set<number>(),keys=new Set<string>();
 for(const e of page.records){
  if(!e||typeof e!=='object'||Array.isArray(e)||!integer(e.seq,page.anchor)||e.seq<1||!identity(e.key)||seqs.has(e.seq)||keys.has(e.key)||!identity(e.projectId)||!identity(e.sessionId)||!text(e.projectName,200)||!text(e.sessionName,1000)||!time(e.occurredAt)||!time(e.observedAt)||!['reading','editing','executing','searching','planning','input','neutral'].includes(e.activity)||(e.outcome!==undefined&&!['succeeded','failed','unknown'].includes(e.outcome))||(e.tool!==undefined&&!text(e.tool,100))||(e.toolId!==undefined&&!identity(e.toolId))||typeof e.partialSession!=='boolean')return fail();
  seqs.add(e.seq);keys.add(e.key);const source=e.source;
  if(!source||typeof source!=='object'||Array.isArray(source)||!isHistoryKindSource(e.kind,source.kind)||!text(source.file,200,true)||!integer(source.byteOffset,Number.MAX_SAFE_INTEGER)||typeof source.historical!=='boolean'||!Array.isArray(e.targets)||e.targets.length>3)return fail();
  for(const target of e.targets)if(!target||typeof target!=='object'||Array.isArray(target)||!['file','web'].includes(target.kind)||!text(target.name,200)||(target.url!==undefined&&!text(target.url,32768)))return fail();
 }
}
/** Checks display shapes and coverage; never authenticates record contents or provenance. */
export function receiveHistoryPage(value:unknown):HistoryPage{
 const page=value as HistoryPage;
 if(!page||!Array.isArray(page.records)||page.records.length>HISTORY_PAGE_SIZE||!page.filters||typeof page.filters!=='object'||Array.isArray(page.filters))throw Error(HISTORY_PAGE_ERROR);
 coverage(page.coverage,HISTORY_SCAN_LIMIT);if(page.records.length>page.coverage.scanned)throw Error(HISTORY_PAGE_ERROR);display(page,HISTORY_PAGE_SIZE);return page;
}
export function appendHistoryPage(previous:HistoryPage,value:unknown,pages:number):HistoryPage{
 const result=receiveHistoryPage(value);
 if(!integer(pages,HISTORY_PAGE_LIMIT-1)||pages<1||!previous||!Array.isArray(previous.records)||previous.records.length>pages*HISTORY_PAGE_SIZE)throw Error(HISTORY_PAGE_ERROR);
 coverage(previous.coverage,pages*HISTORY_SCAN_LIMIT);display(previous,pages*HISTORY_PAGE_SIZE);
 if(result.sourceVersion!==previous.sourceVersion)throw Error('보관 자료 버전이 바뀌었습니다. 새 조회를 적용해 주세요.');
 if(result.anchor!==previous.anchor||JSON.stringify(result.filters)!==JSON.stringify(previous.filters))throw Error('조회 조건이 바뀌었습니다. 새 조회를 적용해 주세요.');
 const scanned=previous.coverage.scanned+result.coverage.scanned,skipped=previous.coverage.skipped+result.coverage.skipped;
 if(!integer(scanned,(pages+1)*HISTORY_SCAN_LIMIT)||!integer(skipped,scanned))throw Error(HISTORY_PAGE_ERROR);
 const key=(record:HistoryPage['records'][number])=>record.seq+':'+record.key,records=[...new Map([...previous.records,...result.records].map(r=>[key(r),r])).values()];
 const merged:HistoryPage={...result,records,coverage:{...result.coverage,scanned,skipped,periodClamped:previous.coverage.periodClamped||result.coverage.periodClamped,partialSession:previous.coverage.partialSession||result.coverage.partialSession,byteLimited:previous.coverage.byteLimited||result.coverage.byteLimited}};
 delete merged.cacheReceipt;display(merged,(pages+1)*HISTORY_PAGE_SIZE);return merged;
}
