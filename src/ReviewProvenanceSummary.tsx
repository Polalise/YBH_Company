import {reviewProvenance} from './history-review-groups.ts';
import type {FrozenHistoryReview} from './history-review.ts';
export function ReviewProvenanceSummary({review}:{review:FrozenHistoryReview}){
 const p=reviewProvenance(review);
 return <section className="history-result-summary" aria-label="선택 사본의 출처·복원·부분 구성"><h4>선택 사본의 출처·복원·부분 구성</h4>{p.available?<>
  <p>선택 {p.total}건 · 출처 rollout {p.rollout}건 · claude {p.claude}건 · Hook {p.hook}건</p>
  <p>복원 기록 {p.restored}건 · 수신 기록 {p.notRestored}건</p>
  <p>세션 이력 일부 {p.partial}건 · 부분 표식 없음 {p.notPartial}건</p>
 </>:<p>구성 미확인 · 고정 사본의 형식·중복·순서·표식을 확인할 수 없습니다.</p>}<p>선택한 사본만 집계하므로 선택 편향이 있으며 전체 이력의 구성이 아닙니다. 수신 기록이 현재 활동이라는 뜻도, 부분 표식 없음이 완전한 이력이라는 뜻도 아닙니다. Hook의 실제 세션 귀속은 인증하지 않습니다.</p></section>;
}
