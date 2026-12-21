import {test} from 'node:test';import assert from 'node:assert/strict';import {createElement} from 'react';import {renderToStaticMarkup} from 'react-dom/server';import type {GitHubObservation} from '../shared/github.ts';import {compareArtifactPR,compareArtifactCheckTarget} from '../src/artifact-pr-comparison.ts';import {ArtifactPullRequestComparison,ArtifactCheckTargetComparison} from '../src/ArtifactPullRequestComparison.tsx';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as React from 'react';
const a='a'.repeat(40),b='b'.repeat(40),url='https://github.com/fixture/office/pull/12',now=Date.parse('2026-11-01T00:00:00Z');
const observation=(head=a):GitHubObservation=>({url,state:'ready',stale:false,checkedAt:new Date(now).toISOString(),attemptedAt:new Date(now).toISOString(),refreshAfter:new Date(now+60000).toISOString(),data:{url,number:12,repository:'fixture/office',headSha:head,baseSha:b,baseBranch:'main',headBranch:'fixture',state:'OPEN',draft:false,merged:false,checks:[],checksState:'passed',review:{decision:null,requested:0,limited:false,currentApprovals:0,previousApprovals:0,changesRequested:0,previousChangesRequested:0}}});
const compare=(artifactVersion:unknown,obs:GitHubObservation|null=observation(),busy=false,clock=now)=>compareArtifactPR({artifactVersion,url,observation:obs,busy,now:clock});
test('full40 strings compare case-insensitively without certifying checks or manual completion',()=>{assert.deepEqual(compare(a.toUpperCase()),{state:'match',previous:false});assert.deepEqual(compare(b),{state:'different',previous:false});const obs=observation();obs.data!.checksState='failed';assert.equal(compare(a,obs).state,'match');});
test('missing, abbreviated, whitespace, document, sha256 and malformed versions remain unknown',()=>{for(const value of [undefined,null,0,{},a.slice(0,7),'v1',a+' ',a+'\n',' '+a,'a'.repeat(64),'g'.repeat(40),''])assert.equal(compare(value).state,'unknown');});
test('missing observation/data and invalid head never invent a comparison',()=>{assert.equal(compare(a,null).reason,'unobserved');const obs=observation();delete obs.data;assert.equal(compare(a,obs).reason,'unobserved');for(const head of ['',a.slice(0,7),a+'\n','g'.repeat(40)])assert.equal(compare(a,observation(head)).reason,'head');});
test('stale, failed, busy, missing/invalid/future timestamps or invalid clock always mark previous',()=>{const original=observation();for(const patch of [{stale:true},{state:'error' as const},{checkedAt:undefined},{checkedAt:'invalid'},{checkedAt:new Date(now+1).toISOString()}])assert.equal(compare(a,{...original,...patch}).previous,true);assert.equal(compare(a,original,true).previous,true);assert.equal(compare(a,original,false,now+59999).previous,false);assert.equal(compare(a,original,false,now+60000).previous,true);assert.equal(compare(a,original,false,NaN).previous,true);});
test('each URL must match the current explicit canonical PR connection',()=>{const obs=observation();assert.equal(compare(a,{...obs,url:url+'3'}).reason,'connection');assert.equal(compare(a,{...obs,data:{...obs.data!,url:url+'3'}}).reason,'connection');assert.equal(compareArtifactPR({artifactVersion:a,url:'https://evil.invalid/x',observation:obs,now}).reason,'connection');assert.equal(compareArtifactPR({artifactVersion:a,url:url+'?tab=checks',observation:obs,now}).reason,'connection');});
test('new head or manual version changes recompute independently without mutating records',()=>{const obs=observation(),before=structuredClone(obs);Object.freeze(obs.data);Object.freeze(obs);assert.equal(compare(a,obs).state,'match');assert.equal(compare(b,obs).state,'different');assert.deepEqual(obs,before);assert.equal(compare(a,observation(b)).state,'different');assert.equal(compare(b,observation(b)).state,'match');});
const render=(artifactVersion:string|undefined,obs:GitHubObservation|null,busy=false)=>renderToStaticMarkup(createElement(ArtifactPullRequestComparison,{artifactVersion,url,observation:obs,busy,now}));
test('shared comparison view uses textual bounded claims, status semantics and escaped manual text',()=>{const html=render(a,observation());assert.match(html,/확인 시각의 head와 문자열 일치/);assert.match(html,/role="status"/);assert.match(html,/파일·commit 존재, 동일 저장소·조상 관계, 권리·검증 통과·완료·배포를 인증하지 않습니다/);const escaped=render('<script>ARTIFACT_CANARY</script>',observation());assert.match(escaped,/&lt;script&gt;ARTIFACT_CANARY/);assert.doesNotMatch(escaped,/<script>|href=|data-comparison-state="match"/);assert.match(render(a,null),/조회한 head 없음/);});
test('previous/failed/busy comparisons never use unqualified observed wording',()=>{for(const [obs,busy] of [[{...observation(),stale:true},false],[{...observation(),state:'error'},false],[observation(),true]] as const){const html=render(a,obs as GitHubObservation,busy);assert.match(html,/이전 조회와의 대조 · 최신 상태 미확인 · head와 문자열 일치/);assert.doesNotMatch(html,/확인 시각의 head와/);}assert.match(render(b,observation()),/head와 버전 다름/);});

const target=(sha=a)=>({kind:'head' as const,sha,verified:true,limited:false,entries:[]});
const withTargets=(targets:import('../shared/github.ts').CheckTarget[],head=a)=>{const obs=observation(head);obs.data!.checks=targets;return obs;};
test('PC PR caption, checks, review and check list agree with both comparison ages',()=>{
 const file=new URL('../src/PullRequestStatus.tsx',import.meta.url),require=createRequire(file);
 const {outputText}=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}});
 const panel={} as typeof import('../src/PullRequestStatus.tsx');
 // Seed only the panel's local state. SSR runs the real comparison and list components without effects.
 let state:unknown[]=[];
 runInNewContext(outputText,{exports:panel,require:(name:string)=>name==='react'?{...React,useState:()=>React.useState(state.shift())}:name.endsWith('.css')?{}:require(name)});
 const renderPanel=(obs:GitHubObservation|null,busy=false,clock=now)=>{
   state=[obs,busy,false,clock];
   return renderToStaticMarkup(createElement(panel.PullRequestStatus,{taskId:'fixture',url,artifactVersion:a}));
 };
 assert.match(renderPanel(null),/아직 조회하지 않았습니다/);
 const original=withTargets([target()]);
 for(const [patch,busy,clock,previous] of [
   [{},false,now+59999,false],[{},false,now+60000,true],[{},true,now,true],[{stale:true},false,now,true],
   [{state:'error'},false,now,true],[{checkedAt:undefined},false,now,true],[{checkedAt:'invalid'},false,now,true],
   [{checkedAt:new Date(now+1).toISOString()},false,now,true],[{},false,NaN,true],
 ] as const){
   const html=renderPanel({...original,...patch},busy,clock);
   const prefix=previous?'이전 조회 · ':'',age=previous?'previous':'observed';
   const caption=busy?'조회 중 · 기존 결과는 이전 조회입니다.':previous?'마지막 확인 결과 · 최신 상태 미확인':'확인 시각 기준 결과';
   for(const text of [caption,prefix+'수집한 검사 통과',prefix+'리뷰 기록 없음',prefix+'수신 검사 0개 중 0개 표시',
     `data-comparison-age="${age}"`,`data-check-version-age="${age}"`])assert.ok(html.includes(text),`missing ${text} for ${JSON.stringify({patch,busy,clock})}`);
   if(!previous)assert.doesNotMatch(html,/이전 조회 · /);
 }
});
const compareTarget=(artifactVersion:unknown,obs=withTargets([target()]),targetIndex=0,busy=false)=>compareArtifactCheckTarget({artifactVersion,url,observation:obs,targetIndex,busy,now});
test('one verified full SHA head target maps manual version case-insensitively without judging check success',()=>{assert.deepEqual(compareTarget(a.toUpperCase(),withTargets([target(a.toUpperCase())])),{state:'match',previous:false});assert.equal(compareTarget(b).state,'different');});
test('duplicate, absent, unverified, malformed or nonmatching targets remain unknown',()=>{for(const obs of [withTargets([]),withTargets([target(),target()]),withTargets([{...target(),verified:false}]),withTargets([{...target(),verified:'true' as unknown as boolean}]),withTargets([target(b)]),withTargets([target(a+'\n')]),withTargets([target('a'.repeat(64))]),withTargets([{...target(),kind:'other' as 'head'}])])assert.equal(compareTarget(a,obs).state,'unknown');for(const index of [-1,0.5,2,NaN])assert.equal(compareTarget(a,undefined,index).state,'unknown');});
test('new head invalidates previous target until its own target SHA is observed',()=>{assert.equal(compareTarget(a,withTargets([target()],b)).state,'unknown');assert.equal(compareTarget(a,withTargets([target(b)],b)).state,'different');assert.equal(compareTarget(b,withTargets([target(b)],b)).state,'match');});
test('virtual merge targets never become direct artifact checks even when their SHA strings match',()=>{const obs=withTargets([{...target(b),kind:'merge'}]);assert.deepEqual(compareTarget(b,obs),{state:'merge',previous:false});assert.equal(compareTarget(a,withTargets([target(),{...target(b),kind:'merge'}]),1).state,'merge');});
test('target correspondence inherits canonical connection, version and previous-observation restrictions',()=>{assert.equal(compareTarget('v1').state,'unknown');const obs=withTargets([target()]);obs.url=url+'3';assert.equal(compareTarget(a,obs).state,'unknown');for(const patch of [{stale:true},{state:'error' as const},{checkedAt:undefined}])assert.equal(compareTarget(a,{...withTargets([target()]),...patch}).previous,true);assert.equal(compareTarget(a,undefined,0,true).previous,true);});
test('partial, empty and skipped/neutral target evidence stays unchanged and never certifies an artifact',()=>{const obs=withTargets([{...target(),limited:true,entries:[{name:'skipped',status:'COMPLETED',conclusion:'SKIPPED',state:'not-run'},{name:'neutral',status:'COMPLETED',conclusion:'NEUTRAL',state:'not-run'}]}]);obs.data!.checksState='unknown';const before=structuredClone(obs);assert.equal(compareTarget(a,obs).state,'match');assert.deepEqual(obs,before);assert.equal(compareTarget(a,withTargets([target()])).state,'match');});
const renderTarget=(artifactVersion:string,obs:GitHubObservation,busy=false)=>renderToStaticMarkup(createElement(ArtifactCheckTargetComparison,{artifactVersion,url,observation:obs,busy,now,targetIndex:0}));
test('shared target caption is text-only, qualified and noninteractive across current/previous/merge/unknown states',()=>{const html=renderTarget(a,withTargets([target()]));assert.match(html,/수동 버전 문자열과 같은 head 대상/);assert.match(html,/산출물 검증 통과·파일 존재·권리·완료를 뜻하지 않습니다/);assert.doesNotMatch(html,/<button|<input|href=|tabindex=/);assert.match(renderTarget(b,withTargets([target()])),/다른 head 대상/);assert.match(renderTarget(a,withTargets([{...target(b),kind:'merge'}])),/직접 산출물 검사로 연결하지 않음/);assert.match(renderTarget('<script>TARGET_CANARY</script>',withTargets([target()])),/대조 미확인/);assert.doesNotMatch(renderTarget('<script>TARGET_CANARY</script>',withTargets([target()])),/TARGET_CANARY/);assert.match(renderTarget(a,withTargets([target()]),true),/이전 조회와의 대조 · 최신 상태 미확인/);});
