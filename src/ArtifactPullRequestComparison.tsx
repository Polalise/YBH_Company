import type {GitHubObservation} from '../shared/github.ts';
import {compareArtifactPR} from './artifact-pr-comparison.ts';
const reasons={unobserved:'조회한 head 없음',connection:'PR 연결 미확인',version:'수동 버전이 완전한 40자리 Git SHA가 아님',head:'조회한 head가 완전한 40자리 Git SHA가 아님'};
export function ArtifactPullRequestComparison({artifactVersion,url,observation,busy,now}:{artifactVersion?:string;url:string;observation?:GitHubObservation|null;busy:boolean;now:number}){
 const model=compareArtifactPR({artifactVersion,url,observation,busy,now});
 const caption=model.state==='unknown'?'대조 미확인 · '+reasons[model.reason!]:model.state==='match'?'head와 문자열 일치':'head와 버전 다름';
 return <section className="pr-artifact-comparison" aria-label="산출물 버전과 PR head 문자열 대조" data-comparison-state={model.state} data-comparison-age={model.previous?'previous':'observed'}><h5>수동 산출물 버전 · 문자열 대조</h5><p role="status">{model.previous?'이전 조회와의 대조 · 최신 상태 미확인 · ':model.state==='unknown'?'':'확인 시각의 '}{caption}</p><p className="pr-caption">수동 버전 <code>{typeof artifactVersion==='string'?artifactVersion.slice(0,300):'미기록'}</code></p><p className="pr-caption">문자열만 비교합니다. 파일·commit 존재, 동일 저장소·조상 관계, 권리·검증 통과·완료·배포를 인증하지 않습니다.</p></section>;
}
