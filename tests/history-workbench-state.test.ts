import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readReplayReport,readAnalysisReport,readContentSearch,readRetentionPreview,reportText,exportReport} from '../src/history-workbench-state.ts';
import {HistoryWorkbenchPanel} from '../src/HistoryWorkbenchPanel.tsx';
import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import type {HistoryController} from '../src/use-history-handoff.ts';
const at='2026-11-22T00:00:00.000Z',version='a'.repeat(64),digest='b'.repeat(64),input={projectId:'office',expectedVersion:version,sessionId:'a',otherSessionId:'b',provider:'codex',otherProvider:'codex',from:at,to:at},common={version:1,sourceVersion:version,generatedAt:at,projectId:'office',from:at,to:at};
const frame={position:0,seq:null,eventKind:null,occurredAt:null,observedAt:null,originalHistorical:null,phase:'unknown',activity:'neutral',pendingToolCount:0,lastOutcome:'not-recorded',stage:'unknown'};
test('replay response is reconstructed from bounded fields and stale or damaged frames cannot become export data',()=>{
 const raw={...common,sessionId:'a',provider:'codex',inputDigest:digest,recordCount:1,frames:[frame,{...frame,position:1,seq:1,eventKind:'turn.started',occurredAt:at,observedAt:at,originalHistorical:true,phase:'active'}],partial:true,raw:'PRIVATE_CANARY'},clean=readReplayReport(raw,input);
 assert.doesNotMatch(JSON.stringify(clean),/PRIVATE_CANARY/);assert.match(reportText(clean),/부분 보관 자료|자료 버전/);
 for(const patch of [{sourceVersion:'c'.repeat(64)},{frames:[frame]},{frames:[frame,{...frame,position:5}]},{frames:[{...frame,phase:'PRIVATE_CANARY'},frame]},{recordCount:1001}])assert.throws(()=>readReplayReport({...raw,...patch},input));
});
test('analysis validates both session identities and reconstructs only bounded comparison fields',()=>{
 const session=(sessionId:string)=>({sessionId,provider:'codex',recordCount:1,requests:0,results:1,pairs:0,failed:0,succeeded:0,unknown:0,ambiguous:0,unpaired:1,failureThenSuccessMarkers:0,restored:1,targets:[{name:'alpha.ts',mentions:1,editingMentions:1,raw:'PRIVATE_CANARY'}],inputDigest:digest}),raw={...common,partial:true,sessions:[session('a'),session('b')],raw:'PRIVATE_CANARY'};
 const clean=readAnalysisReport(raw,input);assert.doesNotMatch(JSON.stringify(clean),/PRIVATE_CANARY/);assert.throws(()=>readAnalysisReport({...raw,sessions:[session('a'),session('a')]},input));assert.throws(()=>readAnalysisReport({...raw,sourceVersion:'c'.repeat(64)},input));
});
test('search results preserve classification/hash/line while rejecting stale source and malformed counts',()=>{
 const raw={...common,generation:digest,hits:[{kind:'document',id:'contract',title:'현재 기준',classification:['현재 기준'],source:'docs/CURRENT_CONTRACT.md',section:'지원',line:1,excerpt:'한글 출처',hash:digest,raw:'PRIVATE_CANARY'}],partial:false,coverage:{documents:1,documentExcluded:0,notes:0,historyLoaded:0,historyMore:false,truncated:false},raw:'PRIVATE_CANARY'};
 assert.doesNotMatch(JSON.stringify(readContentSearch(raw,input)),/PRIVATE_CANARY/);assert.throws(()=>readContentSearch({...raw,sourceVersion:'c'.repeat(64)},input));assert.throws(()=>readContentSearch({...raw,coverage:{...raw.coverage,historyLoaded:-1}},input));
});
test('retention preview is opaque limited data, never client-side authorization',()=>{
 const raw={...common,before:at,count:10,more:false,token:'opaque.signature',expiresAt:at,preserves:['sessions','board','directory','execution','backups'],raw:'PRIVATE_CANARY'};
 assert.doesNotMatch(JSON.stringify(readRetentionPreview(raw,{...input,before:at})),/PRIVATE_CANARY/);for(const patch of [{count:10001},{sourceVersion:digest},{preserves:['board']},{token:'x'.repeat(200001)}])assert.throws(()=>readRetentionPreview({...raw,...patch},{...input,before:at}));
});
test('shared UI remains native, starts no requests on render and keeps legacy connection in a truthful disabled state',t=>{
 let calls=0;t.mock.method(globalThis,'fetch',async()=>{calls++;throw Error('unexpected');});const controller={form:{projectId:'office',sessionId:'a',from:'2026-11-22T00:00',to:'2026-11-22T01:00'},historyVersion:undefined,scopeVersion:0,sourceContextVersion:0,scopeAvailable:true,busy:false} as unknown as HistoryController;
 const html=renderToStaticMarkup(createElement(HistoryWorkbenchPanel,{controller,projects:[{id:'office',name:'Office',root:'fixture',floor:1,color:'#000',enabled:true,exists:true,sessionCount:0}]}));assert.equal(calls,0);assert.match(html,/보관 자료 버전 정보가 없어/);assert.match(html,/보관 영향 미리보기|허용 출처 검색|type="range"/);assert.doesNotMatch(html,/role="application"|autofocus/);
});
test('new history revision metadata is public only as a fixed 64-hex token, never arbitrary injected data',()=>{
 const base:any={workspaceRoot:'fixture',projects:[],sessions:[],events:[],lastSeq:0,observer:{status:'watching'},historyVersion:'PRIVATE_CANARY'};assert.doesNotMatch(JSON.stringify(snapshotObservationBoundary(base)),/PRIVATE_CANARY/);base.historyVersion=version;const clean=snapshotObservationBoundary(base);assert.equal(clean.historyVersion,version);assert.deepEqual(snapshotObservationBoundary(clean),clean);
});


test('portable report formats preserve source version and escape active HTML and spreadsheet formulas',()=>{
 const value=readReplayReport({...common,sessionId:'a',provider:'codex',inputDigest:digest,recordCount:1,frames:[frame,{...frame,position:1,seq:1,eventKind:'turn.started',occurredAt:at,observedAt:at,originalHistorical:false}],partial:true},input);
 value.projectId='=HYPERLINK("https://invalid")<script>alert(1)</script>';
 for(const format of ['json','text','md','csv','html'] as const){const result=exportReport(value,format);assert.match(result.text,new RegExp(version));assert.ok(result.type);}
 assert.doesNotMatch(exportReport(value,'html').text,/<script>/);assert.match(exportReport(value,'html').text,/&lt;script&gt;/);assert.match(exportReport(value,'csv').text,/"'=HYPERLINK/);
});
