import type {GitHubObservation} from '../shared/github.ts';
import {compareArtifactPR,compareArtifactCheckTarget} from './artifact-pr-comparison.ts';
const reasons={unobserved:'조회한 head 없음',connection:'PR 연결 미확인',version:'수동 버전이 완전한 40자리 Git SHA가 아님',head:'조회한 head가 완전한 40자리 Git SHA가 아님'};
export function ArtifactPullRequestComparison({artifactVersion,url,observation,busy,now}:{artifactVersion?:string;url:string;observation?:GitHubObservation|null;busy:boolean;now:number}){
 const model=compareArtifactPR({artifactVersion,url,observation,busy,now});
 const caption=model.state==='unknown'?'대조 미확인 · '+reasons[model.reason!]:model.state==='match'?'head와 문자열 일치':'head와 버전 다름';
 return <section className="pr-artifact-comparison" aria-label="산출물 버전과 PR head 문자열 대조" data-comparison-state={model.state} data-comparison-age={model.previous?'previous':'observed'}><h5>수동 산출물 버전 · 문자열 대조</h5><p role="status">{model.previous?'이전 조회와의 대조 · 최신 상태 미확인 · ':model.state==='unknown'?'':'확인 시각의 '}{caption}</p><p className="pr-caption">수동 버전 <code>{typeof artifactVersion==='string'?artifactVersion.slice(0,300):'미기록'}</code></p><p className="pr-caption">문자열만 비교합니다. 파일·commit 존재, 동일 저장소·조상 관계, 권리·검증 통과·완료·배포를 인증하지 않습니다.</p></section>;
}

export function ArtifactCheckTargetComparison({artifactVersion,url,observation,busy,now,targetIndex}:{artifactVersion?:string;url:string;observation?:GitHubObservation|null;busy:boolean;now:number;targetIndex:number}){
 const model=compareArtifactCheckTarget({artifactVersion,url,observation,busy,now,targetIndex});
 const caption=model.state==='match'?'수동 버전 문자열과 같은 head 대상':model.state==='different'?'수동 버전 문자열과 다른 head 대상':model.state==='merge'?'가상 merge 검사 · 직접 산출물 검사로 연결하지 않음':'검사 대상 대조 미확인';
 return <div className="pr-check-comparison" data-check-version-state={model.state} data-check-version-age={model.previous?'previous':'observed'}><p className="pr-caption">{model.previous?'이전 조회와의 대조 · 최신 상태 미확인 · ':'확인 시각 기준 · '}{caption}</p><p className="pr-caption">검사 대상의 문자열 대응만 표시합니다. 산출물 검증 통과·파일 존재·권리·완료를 뜻하지 않습니다.</p></div>;
}
