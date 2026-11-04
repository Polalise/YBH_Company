import type {Session} from '../shared/contracts.ts';
import {publicSessionContext} from '../shared/session-context.mjs';
export function SessionContextDetails({session,observing}:{session:Session;observing:boolean}){
 const context=publicSessionContext(session.context,session.provider);
 return <section className="session-context-details" aria-label="기록 모델·브랜치"><h3>기록 모델·브랜치</h3><p>{observing?'받은 제한 기록 기준':'연결 미확인 · 마지막 받은 제한 기록 기준'} · 현재 실행 모델·현재 Git 브랜치 미확인</p><dl>{([['model','읽은 기록의 모델'],['branch','세션 헤더 브랜치']] as const).map(([field,label])=>{const row=context?.[field];return <div key={field}><dt>{label}</dt><dd>{row?<><code>{row.value}</code><small>출처 {row.source} · 기록 시각 <time dateTime={row.occurredAt}>{row.occurredAt}</time></small></>:'명시 근거 미제공 · 추정하지 않음'}</dd></div>;})}</dl><p>Codex의 읽은 구간에서 확인한 값입니다. 모델은 유효한 기록 시각이 가장 늦은 명시 값, 브랜치는 헤더의 값입니다. 부분·복원 기록일 수 있으며 모델 전환 누락·현재 상태·실제 공급자 실행은 확인하지 못합니다. Claude·Work 및 중복 소스는 미지원·미확인입니다. 활동·완료·비용·권한 근거로 사용하지 않으며 Git·모델을 조회하거나 실행하지 않습니다.</p></section>;
}
