import type {TokenUsage} from '../shared/usage.ts';
import {tokenPartRelations} from './token-part-relations.ts';
export type TokenSampleScope='누계 표본'|'마지막 요청 표본';
const labels={within:'숫자상 이내',exceeds:'숫자상 초과',unknown:'미확인'};
export function TokenPartRelations({value,scope}:{value?:TokenUsage;scope:TokenSampleScope}){
 const model=tokenPartRelations(value);
 return <section className="usage-token-relations" aria-label={scope+' 부분값 숫자 대조'}><h4>{scope} 부분값 숫자 대조</h4><p>캐시 입력 ↔ 보고 입력: {labels[model.cachedInput]}</p><p>추론 출력 ↔ 보고 출력: {labels[model.reasoningOutput]}</p><p className="usage-caption">같은 표본의 두 숫자만 대조합니다. 누계·다른 요청을 더하거나 원래 값을 보정하지 않습니다. 합계 구성·현재 사용량·청구·실한도·완료를 인증하지 않습니다.</p></section>;
}
