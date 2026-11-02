import type {FrozenHistoryReview} from './history-review.ts';
import {reviewFailureTargets} from './history-review-failures.ts';
export function ReviewFailureNavigation({review,index,allowed,onMove}:{review:FrozenHistoryReview;index:number;allowed:boolean;onMove:(position:number)=>void}){
 const targets=reviewFailureTargets(review,index),previous=allowed===true&&targets.available?targets.previous:null,next=allowed===true&&targets.available?targets.next:null;
 return <section className="history-review-failures" aria-label="선택 사본의 도구 실패 표식 찾기"><h4>선택 사본의 도구 실패 표식 찾기</h4>{targets.available?<p>사본의 도구 실패 표식 {targets.count}건 · 현재 위치를 제외하고 기존 조회 결과 순서에서 찾습니다.</p>:<p>실패 위치 미확인 · 고정 사본의 형식·중복·범위를 확인할 수 없습니다.</p>}<div className="history-review-actions"><button type="button" aria-disabled={previous===null} onClick={()=>{if(previous!==null)onMove(previous);}}>이전 실패 표식 근거</button><button type="button" aria-disabled={next===null} onClick={()=>{if(next!==null)onMove(next);}}>다음 실패 표식 근거</button></div><p>선택 사본의 명시적 도구 실패 기록만 찾습니다. 이동 대상 없음은 전체 실패 부재가 아니며 현재 장애·업무 실패·재시도·복구를 판정하지 않습니다.</p></section>;
}
