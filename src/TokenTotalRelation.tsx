import type {TokenUsage} from '../shared/usage.ts';
import type {TokenSampleScope} from './TokenPartRelations.tsx';
import {tokenTotalRelation} from './token-total-relation.ts';
const labels={equal:'숫자상 같음',different:'숫자상 다름',unknown:'미확인'};
export function TokenTotalRelation({value,scope}:{value?:TokenUsage;scope:TokenSampleScope}){
 const model=tokenTotalRelation(value);
 return <section className="usage-token-relations usage-token-total" aria-label={scope+' 합계 숫자 대조'}><h4>{scope} 합계 숫자 대조</h4><p>보고 입력 + 보고 출력 ↔ 보고 합계: {labels[model.state]}</p>{model.state==='unknown'&&<p>{model.reason==='overflow'?'더한 값이 정확한 정수 표시 범위를 벗어나 대조를 보류합니다.':'세 숫자 중 미제공·형식 미확인 값이 있습니다.'}</p>}<p className="usage-caption">같은 표본의 명시 숫자 세 개만 대조합니다. 캐시 입력·추론 출력은 다시 더하지 않으며 누계·마지막 요청·다른 세션을 합치지 않습니다. 원래 값을 보정하지 않고 합계 정의·현재 사용량·청구·실한도·완료를 인증하지 않습니다.</p></section>;
}