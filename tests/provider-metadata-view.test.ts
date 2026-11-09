import {test} from 'node:test';import assert from 'node:assert/strict';import type {Session} from '../shared/contracts.ts';import {providerLabel,sessionLabel} from '../src/mobile/state.ts';import {sessionProviderListLabel} from '../src/session-provider-filter.ts';
const session=(patch:Partial<Session>={}):Session=>({id:'session-id',projectId:'p',checkout:'F:/synthetic',version:'fixture',phase:'unknown',activity:'neutral',summary:'',lastEventAt:'2026-11-09T00:00:00Z',lastObservedAt:'2026-11-09T00:00:00Z',activeTools:{},...patch});
test('missing and damaged provider labels agree with the explicit list filter instead of defaulting to Codex',()=>{for(const provider of [undefined,null,'CODEX','unknown',{},['codex']]){const s=session({provider:provider as any});assert.equal(providerLabel(s),sessionProviderListLabel(provider));assert.match(sessionLabel(s),/^공급자 미확인/);}});

import {sessionProviderMetadata} from '../src/session-provider-metadata.ts';
test('explicit provider families retain literal record versions and distinguish supported inputs from receipts',()=>{
 for(const [provider,name,source] of [['codex','Codex','Codex rollout · 선택 Hooks'],['claude','Claude Code','Claude Code JSONL · 선택 Hooks'],['work','ChatGPT Work','데스크톱 대화 목록']]){
 assert.deepEqual(sessionProviderMetadata({provider,version:'미제공'}),{provider,name,version:'미제공',source});
 assert.equal(sessionProviderMetadata({provider,version:'1.2.3-fixture'}).version,'1.2.3-fixture');
 }
});
test('unknown provider never infers identity or version from other fields',()=>{
 for(const provider of [undefined,null,'CODEX','unknown',{},['codex']]){
 const value={provider,version:'codex-secret',title:'Claude Code',id:'codex-123'};
 assert.deepEqual(sessionProviderMetadata(value),{provider:'unknown',name:'공급자 미확인',version:'버전 미확인',source:'입력 유형 미확인'});
 }
});
test('malformed versions are bounded primitive text without coercion',()=>{
 const explosive={toString(){throw Error('coercion');}};
 for(const version of [null,undefined,1,false,[],explosive,'',' x','x ','a\nb','a\u200bb','a'.repeat(201)])assert.equal(sessionProviderMetadata({provider:'codex',version}).version,'버전 미확인');
 assert.equal(sessionProviderMetadata({provider:'claude',version:'a'.repeat(200)}).version,'a'.repeat(200));
});
test('metadata rendering leaves input and legacy mobile activity classification intact',()=>{
 const value=Object.freeze(session({provider:'codex',version:'fixture'}));
 assert.equal(sessionProviderMetadata(value).version,'fixture');
 assert.equal(value.version,'fixture');
});