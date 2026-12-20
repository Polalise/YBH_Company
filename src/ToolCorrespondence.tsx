import {useMemo} from 'react';
import type {Observation,Session} from '../shared/contracts.ts';
import {toolCorrespondence} from './tool-correspondence-state.ts';
const reasons={provider:'공급자·세션 소유 범위 미확인 · Work 목록은 호출 사건을 제공하지 않습니다.',recovery:'기록 투영 복구 중 · 대응 미확인',limit:'받은 자료의 집계 범위 초과 · 대응 미확인',shape:'호출 기록의 순번·형식 미확인',duplicate:'사건 key 또는 보관 순번 중복 · 대응 미확인'};
export function ToolCorrespondence({session,events,observing}:{session:Session;events:Observation[];observing:boolean}){
 const model=useMemo(()=>toolCorrespondence(session,events),[session,events]);
 return <section className="tool-request-summary" aria-label="받은 호출·결과 대응"><h3>받은 호출·결과 대응</h3><p>프로젝트·세션·공급자가 같은 최근 일부 자료만 대조합니다. 전체 이력이나 현재 호출의 완전성은 미확인입니다.</p>
 <p>{observing?'관제 화면 연결 수신 중':'관제 화면 연결 미확인 · 마지막 받은 자료'} · 공급자 프로세스 생존·실제 도구 실행은 미확인</p>
 {model.kind==='unknown'?<p>{reasons[model.reason]}</p>:<>
 <p>요청 기록 {model.requests}개 · 결과 기록 {model.results}개 · 기록 복원 {model.historical}개 · 수신 기록 {model.received}개</p>
 {model.fromSeq===null?<p>받은 범위에 호출 기록 없음 · 실행 없음·완료 판정 아님</p>:<p>호출 기록 보관 순번 {model.fromSeq}–{model.throughSeq} · 중간 누락·앞뒤 잘림 가능</p>}
 <dl><div><dt>같은 보관 호출 ID 표기 대응</dt><dd>{model.pairs}쌍</dd></div><div><dt>요청만 있음</dt><dd>{model.startOnly}개</dd></div><div><dt>결과만 있음</dt><dd>{model.resultOnly}개</dd></div><div><dt>중복·턴 충돌로 모호한 ID 묶음</dt><dd>{model.ambiguousGroups}개 · {model.ambiguousRows}행</dd></div><div><dt>결과가 요청보다 앞선 보관 순번</dt><dd>{model.resultBeforeStartPairs}쌍</dd></div><div><dt>양쪽 명시 턴 ID도 같은 대응</dt><dd>{model.pairsWithMatchingRecordedTurnIds}쌍</dd></div><div><dt>호출 ID 미확인</dt><dd>{model.unidentified}행</dd></div><div><dt>턴 ID 미확인</dt><dd>{model.unknownTurn}행</dd></div></dl>
 <details><summary>대응의 의미와 결과 표식</summary><p>대응 결과에 보고된 성공 {model.pairedResults.succeeded}개 · 실패 {model.pairedResults.failed}개 · 결과 미확인 {model.pairedResults.unknown}개. 결과 수신·보고된 성공은 실제 검증 성공이나 업무 완료가 아닙니다.</p><p>같은 ID가 반복되거나 턴이 충돌하면 합치지 않습니다. 누락은 부분 수집·잘림으로 생길 수 있으며, 순번 역전은 실제 인과 순서를 인증하지 않습니다. 보관 호출 ID에는 기존 어댑터의 대체 식별자가 포함될 수 있습니다.</p></details>
 </>}
 <details><summary>공급자·원본·진행 설명의 경계</summary><p>관제 연결은 이 화면과 관찰기의 연결입니다. 응답 반환·프로세스 생존·실제 호출 성공·업무 완료는 서로 다른 근거가 필요합니다. 공급자 설치 버전과 전체 기록 형식 호환은 미확인입니다.</p><p>공개 진행 설명은 같은 소유 범위에서 별도로 표시하며, 명시된 턴 ID만 대조합니다. wrapper는 조건·지역 바인딩이 없는 정적 요청 목적만 참고하며 내부 호출 횟수나 실제 실행으로 세지 않습니다. 인용문·메타 사본·비공개 분석을 새 호출이나 공개 진행으로 수집하지 않습니다.</p></details>
 </section>;
}
