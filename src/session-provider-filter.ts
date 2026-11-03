export const sessionProviderOptions=[['all','전체'],['codex','Codex'],['claude','Claude Code'],['work','ChatGPT Work · 목록'],['unknown','공급자 미확인']] as const;
export type SessionProviderFilter=typeof sessionProviderOptions[number][0];
export const isSessionProviderFilter=(value:unknown):value is SessionProviderFilter=>sessionProviderOptions.some(([id])=>id===value);
// A missing/damaged provider is not evidence for any supported provider.
export const sessionProvider=(value:unknown):Exclude<SessionProviderFilter,'all'>=>value==='codex'||value==='claude'||value==='work'?value:'unknown';
export function filterSessionProviders<T extends {provider?:unknown}>(sessions:readonly T[],filter:SessionProviderFilter):T[]{
 return sessions.filter(session=>filter==='all'||sessionProvider(session.provider)===filter);
}

export const sessionProviderListLabel=(value:unknown)=>{const provider=sessionProvider(value);return provider==='codex'?'Codex':provider==='claude'?'Claude Code':provider==='work'?'ChatGPT Work':'공급자 미확인';};
