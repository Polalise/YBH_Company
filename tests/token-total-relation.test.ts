import type {Session} from '../shared/contracts.ts';import {UsageDetails} from '../src/UsageDetails.tsx';
import {test} from 'node:test';import assert from 'node:assert/strict';import {createElement} from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {tokenTotalRelation as check} from '../src/token-total-relation.ts';import {TokenTotalRelation} from '../src/TokenTotalRelation.tsx';
test('same explicit input output and total compare exactly including all reported zeroes',()=>{assert.deepEqual(check({input:100,output:20,total:120}),{state:'equal'});assert.deepEqual(check({input:0,output:0,total:0}),{state:'equal'});assert.deepEqual(check({input:0,output:7,total:7}),{state:'equal'});});
test('larger and smaller reported totals are differences without correction or reconstructed outputs',()=>{for(const total of [0,119,121,999])assert.deepEqual(check({input:100,output:20,total}),{state:'different'});});
test('cache and reasoning are never counted again even when their reported values exceed parents',()=>{for(const parts of [{cachedInput:80,reasoningOutput:4},{cachedInput:999,reasoningOutput:999},{cachedInput:NaN,reasoningOutput:Infinity}])assert.deepEqual(check({input:100,output:20,total:120,...parts}),{state:'equal'});});
test('missing counts are unknown and never filled from reported total or subset values',()=>{for(const v of [{},{input:1,output:2},{input:1,total:3},{output:2,total:3},{cachedInput:1,reasoningOutput:2,total:3}])assert.deepEqual(check(v),{state:'unknown',reason:'field'});});
test('absent array primitive and null samples have an explicit unknown sample reason',()=>{for(const v of [undefined,null,[],[1,2,3],true,0,'120'])assert.deepEqual(check(v),{state:'unknown',reason:'sample'});});
test('invalid negative fractional nonfinite approximate or coercible fields never participate',()=>{for(const bad of [-1,.5,NaN,Infinity,-Infinity,Number.MAX_SAFE_INTEGER+1,'0',false,null,{},[]])for(const field of ['input','output','total'])assert.deepEqual(check({input:1,output:2,total:3,[field]:bad}),{state:'unknown',reason:'field'});});
test('exact safe integer boundary is accepted while an overflowing addition stays unknown instead of different',()=>{const m=Number.MAX_SAFE_INTEGER;assert.deepEqual(check({input:m,output:0,total:m}),{state:'equal'});assert.deepEqual(check({input:m-1,output:1,total:m}),{state:'equal'});assert.deepEqual(check({input:m,output:1,total:m}),{state:'unknown',reason:'overflow'});assert.deepEqual(check({input:m,output:m,total:m}),{state:'unknown',reason:'overflow'});});
test('inherited values do not become explicit reported fields',()=>{const v=Object.create({input:1,output:2,total:3});assert.deepEqual(check(v),{state:'unknown',reason:'field'});v.input=1;v.output=2;assert.deepEqual(check(v),{state:'unknown',reason:'field'});v.total=3;assert.deepEqual(check(v),{state:'equal'});});
test('accessor fields are refused without invoking arbitrary getters',()=>{for(const field of ['input','output','total']){let reads=0;const v={input:1,output:2,total:3};Object.defineProperty(v,field,{get(){reads++;throw Error('PRIVATE_GETTER');}});assert.deepEqual(check(v),{state:'unknown',reason:'field'});assert.equal(reads,0);}});
test('unrelated metadata and subset getters are not read or echoed',()=>{const v={input:1,output:2,total:3};for(const name of ['cachedInput','reasoningOutput','file','body','source'])Object.defineProperty(v,name,{get(){throw Error('PRIVATE_EXTRA');}});assert.deepEqual(check(v),{state:'equal'});assert(!JSON.stringify(check(v)).includes('PRIVATE'));});
test('hostile descriptor traps fail closed instead of escaping to the renderer',()=>{const v=new Proxy({},{getOwnPropertyDescriptor(){throw Error('PRIVATE_TRAP');}});assert.deepEqual(check(v),{state:'unknown',reason:'field'});});
test('cumulative and last-request samples remain independent and frozen bytes stay unchanged',()=>{const cumulative=Object.freeze({input:100,output:20,total:121,body:'PRIVATE'}),last=Object.freeze({input:1,output:2,total:3}),before=JSON.stringify({cumulative,last});assert.deepEqual(check(cumulative),{state:'different'});assert.deepEqual(check(last),{state:'equal'});assert.equal(JSON.stringify({cumulative,last}),before);assert.deepEqual(Object.keys(check(cumulative)),['state']);});
test('bounded numeric cross product agrees with exact BigInt arithmetic without losing integer precision',()=>{const values=[0,1,2,100,Number.MAX_SAFE_INTEGER-1,Number.MAX_SAFE_INTEGER];for(const input of values)for(const output of values)for(const total of values){const sum=BigInt(input)+BigInt(output),expected=sum>BigInt(Number.MAX_SAFE_INTEGER)?{state:'unknown',reason:'overflow'}:{state:sum===BigInt(total)?'equal':'different'};assert.deepEqual(check({input,output,total}),expected);}});
test('shared SSR labels each sample and does not reveal numbers or extra private fields',()=>{const html=renderToStaticMarkup(createElement(TokenTotalRelation,{value:{input:101,output:20,total:999,file:'PRIVATE'} as any,scope:'누계 표본'}));assert.match(html,/누계 표본 합계 숫자 대조/);assert.match(html,/숫자상 다름/);assert.doesNotMatch(html,/PRIVATE|101|999|<button|<input|aria-live|role="alert"/);});
test('last-request unknown and overflow labels stay distinct from numeric mismatch',()=>{const render=(value:any)=>renderToStaticMarkup(createElement(TokenTotalRelation,{value,scope:'마지막 요청 표본'}));assert.match(render({input:1,total:2}),/마지막 요청 표본 합계 숫자 대조/);assert.match(render({input:1,total:2}),/미제공·형식 미확인/);assert.match(render({input:Number.MAX_SAFE_INTEGER,output:1,total:1}),/정확한 정수 표시 범위/);assert.doesNotMatch(render(undefined),/숫자상 다름|숫자상 같음/);});
test('usage details compare the cumulative and last-request samples separately only for a Codex rollout sample',()=>{
 const at=new Date().toISOString(),usage={source:'codex-rollout',status:'reported',occurredAt:at,observedAt:at,file:'fixture',lineOffset:0,tokens:{input:100,output:20,total:121},lastTokens:{input:1,output:2,total:3}};
 const session={id:'s',projectId:'p',provider:'codex',checkout:'fixture',version:'fixture',phase:'active',activity:'neutral',summary:'',lastEventAt:at,lastObservedAt:at,activeTools:{},usage};
 const render=(value:unknown)=>renderToStaticMarkup(createElement(UsageDetails,{session:value as Session,observing:true}));
 const html=render(session);
 assert.match(html,/누계 표본 합계 숫자 대조<\/h4><p>[^<]*: 숫자상 다름/);assert.match(html,/마지막 요청 표본 합계 숫자 대조<\/h4><p>[^<]*: 숫자상 같음/);
 for(const other of [{...session,provider:'claude'},{...session,usage:{...usage,source:'other'}}])assert.doesNotMatch(render(other),/합계 숫자 대조/);
});
test('a revoked proxy sample stays unknown instead of throwing',()=>{const {proxy,revoke}=Proxy.revocable({input:1,output:2,total:3},{});revoke();assert.equal(check(proxy).state,'unknown');});
const sampleAt=new Date().toISOString();
const renderSamples=(tokens:unknown,lastTokens:unknown)=>renderToStaticMarkup(createElement(UsageDetails,{observing:true,session:{id:'s',projectId:'p',provider:'codex',checkout:'fixture',version:'fixture',phase:'active',activity:'neutral',summary:'',lastEventAt:sampleAt,lastObservedAt:sampleAt,activeTools:{},usage:{source:'codex-rollout',status:'reported',occurredAt:sampleAt,observedAt:sampleAt,file:'fixture',lineOffset:0,tokens,lastTokens}} as unknown as Session}));
const tokenRows=(html:string)=>[...html.matchAll(/<dl class="usage-tokens">(.*?)<\/dl>/g)].map(list=>[...list[1].matchAll(/<dd>(.*?)<\/dd>/g)].map(cell=>cell[1]));
const good={input:1000,cachedInput:800,output:20,reasoningOutput:4,total:1020},shown=['1,000','800','20','4','1,020'],names=['input','cachedInput','output','reasoningOutput','total'];
test('both displayed samples keep valid reported counts, real zeroes and missing fields distinct',()=>{
 assert.deepEqual(tokenRows(renderSamples(good,{input:0,total:0})),[shown,['0','미제공','미제공','미제공','0']]);
 assert.deepEqual(tokenRows(renderSamples(undefined,{...good,total:undefined})),[Array(5).fill('미제공'),[...shown.slice(0,4),'미제공']]);
});
test('damaged or inherited counts show as unconfirmed in either sample without hiding valid siblings',()=>{
 for(const [index,name] of names.entries()){
  const expected=shown.map((text,i)=>i===index?'미확인':text),{[name as 'total']:_,...rest}=good;
  const damaged=[-3,.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'777',null,{},[]].map(value=>({...good,[name]:value}) as unknown);
  damaged.push(Object.assign(Object.create({[name]:777}),rest));
  for(const value of damaged){assert.deepEqual(tokenRows(renderSamples(value,good)),[expected,shown]);assert.deepEqual(tokenRows(renderSamples(good,value)),[shown,expected]);}
 }
});
test('token getters are never invoked while rendering either sample and part comparison ignores them',()=>{
 for(const [index,name] of names.entries())for(const side of [0,1]){
  let reads=0;const value={...good};Object.defineProperty(value,name,{enumerable:true,get(){reads++;throw Error('PRIVATE_GETTER');}});
  const html=side?renderSamples(good,value):renderSamples(value,good);
  assert.equal(tokenRows(html)[side][index],'미확인');assert.equal(reads,0);assert.doesNotMatch(html,/PRIVATE/);
 }
 const part=renderSamples(Object.assign(Object.create({cachedInput:1}),{input:5,output:2,reasoningOutput:1}),good);
 assert.match(part,/누계 표본 부분값 숫자 대조<\/h4><p>[^<]*: 미확인<\/p><p>[^<]*: 숫자상 이내/);
});
test('unreadable whole samples render as unconfirmed',()=>{
 const {proxy,revoke}=Proxy.revocable({...good},{});revoke();
 const trapped=new Proxy({},{getOwnPropertyDescriptor(){throw Error('PRIVATE_TRAP');}});
 for(const value of [proxy,trapped,null,[],'777'])assert.deepEqual(tokenRows(renderSamples(value,good)),[Array(5).fill('미확인'),shown]);
});
