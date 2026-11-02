import {HISTORY_DAYS,HISTORY_PAGE_SIZE,HISTORY_PAGE_LIMIT,HISTORY_SCAN_LIMIT,type HistoryPage} from '../shared/history.ts';
export const HISTORY_PAGE_ERROR='과거 활동 응답을 확인하지 못했습니다.';
const integer=(v:unknown,max:number):v is number=>Number.isSafeInteger(v)&&Number(v)>=0&&Number(v)<=max;
function coverage(value:HistoryPage['coverage'],max:number){
 if(!value||Array.isArray(value)||value.days!==HISTORY_DAYS||value.pageSize!==HISTORY_PAGE_SIZE||value.scanLimit!==HISTORY_SCAN_LIMIT||!integer(value.scanned,max)||!integer(value.skipped,value.scanned)||![value.periodClamped,value.partialSession,value.byteLimited].every(v=>typeof v==='boolean'))throw Error(HISTORY_PAGE_ERROR);
}
/** Checks page coverage only; record contents and provenance are not authenticated. */
export function receiveHistoryPage(value:unknown):HistoryPage{
 const page=value as HistoryPage;
 if(!page||!Array.isArray(page.records)||page.records.length>HISTORY_PAGE_SIZE||!page.filters||typeof page.filters!=='object'||Array.isArray(page.filters))throw Error(HISTORY_PAGE_ERROR);
 coverage(page.coverage,HISTORY_SCAN_LIMIT);if(page.records.length>page.coverage.scanned)throw Error(HISTORY_PAGE_ERROR);return page;
}
export function appendHistoryPage(previous:HistoryPage,value:unknown,pages:number):HistoryPage{
 const result=receiveHistoryPage(value);
 if(!integer(pages,HISTORY_PAGE_LIMIT-1)||pages<1||!previous||!Array.isArray(previous.records)||previous.records.length>pages*HISTORY_PAGE_SIZE)throw Error(HISTORY_PAGE_ERROR);
 coverage(previous.coverage,pages*HISTORY_SCAN_LIMIT);
 if(result.anchor!==previous.anchor||JSON.stringify(result.filters)!==JSON.stringify(previous.filters))throw Error('조회 조건이 바뀌었습니다. 새 조회를 적용해 주세요.');
 const scanned=previous.coverage.scanned+result.coverage.scanned,skipped=previous.coverage.skipped+result.coverage.skipped;
 if(!integer(scanned,(pages+1)*HISTORY_SCAN_LIMIT)||!integer(skipped,scanned))throw Error(HISTORY_PAGE_ERROR);
 const key=(record:HistoryPage['records'][number])=>record.seq+':'+record.key,records=[...new Map([...previous.records,...result.records].map(r=>[key(r),r])).values()];
 return {...result,records,coverage:{...result.coverage,scanned,skipped,periodClamped:previous.coverage.periodClamped||result.coverage.periodClamped,partialSession:previous.coverage.partialSession||result.coverage.partialSession,byteLimited:previous.coverage.byteLimited||result.coverage.byteLimited}};
}
