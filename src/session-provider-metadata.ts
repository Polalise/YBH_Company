import {sessionProvider,sessionProviderListLabel} from './session-provider-filter.ts';
// These describe supported input families, not receipts that an input is active.
export function sessionProviderMetadata(session:{provider?:unknown;version?:unknown}){
 const provider=sessionProvider(session.provider),name=sessionProviderListLabel(session.provider);
 const raw=session.version;
 const version=provider!=='unknown'&&typeof raw==='string'&&raw.length>0&&raw.length<=200&&raw===raw.trim()&&!/[\p{Cc}\p{Cf}]/u.test(raw)?raw:'버전 미확인';
 const source=provider==='codex'?'Codex rollout · 선택 Hooks':provider==='claude'?'Claude Code JSONL · 선택 Hooks':provider==='work'?'데스크톱 대화 목록':'입력 유형 미확인';
 return {provider,name,version,source};
}