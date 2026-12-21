import {sessionProvider,sessionProviderListLabel} from './session-provider-filter.ts';

const inputTypes={codex:'Codex rollout',claude:'Claude Code JSONL',work:'데스크톱 대화 목록',unknown:'미확인'};

export function SessionProviderDetails({provider,version}:{provider?:unknown;version?:unknown}){
 const recorded=typeof version==='string'&&version.length<=200&&version.trim()&&!/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(version);
 return <>
  <div><dt>공급자</dt><dd>{sessionProviderListLabel(provider)}</dd></div>
  <div><dt>기록 버전</dt><dd>{recorded?version:'미제공'}</dd></div>
  <div><dt>지원 입력 유형</dt><dd>{inputTypes[sessionProvider(provider)]}</dd></div>
 </>;
}
