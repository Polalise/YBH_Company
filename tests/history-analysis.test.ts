import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,mkdir,writeFile,realpath,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {analyzeRecordedSession} from '../server/history-analysis.ts';
import {observedFileWork,fileWorkBinding} from '../server/file-work.ts';
import {readAnalysisDiagnostics} from '../src/history-analysis-state.ts';
import {HistoryAnalysisDetails} from '../src/HistoryAnalysisDetails.tsx';
import type {Observation,Session} from '../shared/contracts.ts';
const base=Date.UTC(2026,10,22,0,59,50),stamp=(seq:number)=>new Date(base+seq*1000).toISOString(),hash=(s:string)=>createHash('sha256').update(s).digest('hex');
function fixture(){const rows:{seq:number;event:Observation}[]=[];return {rows,add(kind:Observation['kind'],extra:Partial<Observation>={}){const seq=rows.length+1,event:Observation={key:`e-${seq}`,sessionId:'a',projectId:'office',kind,occurredAt:stamp(seq),observedAt:stamp(seq),toolId:`c-${seq}`,turnId:'t',tool:'read',activity:'editing',summary:'PRIVATE_BODY_CANARY',detail:{label:'PRIVATE_BODY_CANARY',targets:[{kind:'file',name:'F:/PRIVATE_PATH_CANARY/source.ts'}]},evidence:{source:kind==='session.ended'||kind==='permission.requested'?'hook':'rollout',file:'F:/PRIVATE_PATH_CANARY/log.jsonl',lineOffset:seq,historical:false},...extra};rows.push({seq,event});return event;},scope(){return {projectId:'office',sessionId:'a',provider:'codex' as const,fromSeq:1,throughSeq:rows.length};},context(){const times=rows.map(r=>r.event.occurredAt).sort();return {recordCount:rows.length,requests:rows.filter(r=>r.event.kind==='tool.started').length,results:rows.filter(r=>r.event.kind==='tool.completed').length,from:times[0],to:times.at(-1)!};}};}

test('analysis uses explicit conditional denominator, sparse UTC bins and same-turn new-request markers without task recovery inference',()=>{
 const f=fixture();f.add('turn.started');f.add('tool.started',{toolId:'a',tool:'read'});f.add('tool.completed',{toolId:'a',tool:'read',outcome:'failed'});f.add('tool.started',{toolId:'b',tool:'apply_patch'});f.add('tool.completed',{toolId:'b',tool:'apply_patch',outcome:'succeeded'});f.add('tool.started',{toolId:'c',tool:'apply_patch'});f.add('tool.completed',{toolId:'c',tool:'apply_patch',outcome:'unknown'});f.add('turn.returned');f.add('turn.started');f.add('tool.started',{toolId:'open',activity:'reading'});
 const before=structuredClone(f.rows),value=analyzeRecordedSession(f.scope(),f.rows);assert.deepEqual(f.rows,before);assert.deepEqual(value.outcomes.successFraction,{numerator:1,denominator:2});assert.equal(value.outcomes.unknown,1);assert.equal(value.outcomes.strictPairs,3);assert.equal(value.outcomes.tools.find(t=>t.tool==='apply_patch')?.pairs,2);assert.equal(value.density.bins.reduce((n,b)=>n+b.results,0),3);assert.equal(value.density.missing,'not-filled');assert.deepEqual(value.followups,{basis:'same-recorded-turn',eligibleFailures:1,unattributedFailures:0,outOfOrderRequests:0,newRequests:1,sameTool:0,changedTool:1,unknownTool:0,reusedCallId:0,unmatchedFailures:0});assert.equal(value.pending.peak,1);assert.equal(value.pending.atEnd,1);assert.equal(value.files.missingProof,3);assert.equal(value.files.fileCount,0);assert.doesNotMatch(JSON.stringify(value),/PRIVATE_BODY_CANARY|PRIVATE_PATH_CANARY|toolId|turnId/);assert.deepEqual(readAnalysisDiagnostics(value,f.context()),value);
 const html=renderToStaticMarkup(createElement(HistoryAnalysisDetails,{data:value}));assert.match(html,/50.0% \(1\/2\)/);assert.match(html,/실제 재시도/);assert.match(html,/실제 동시 실행/);assert.match(html,/수집은 기본 꺼짐/);assert.doesNotMatch(html,/PRIVATE_BODY_CANARY/);
});

test('ambiguous, out-of-order and missing-turn pairs never gain known-result denominator; unknown stays unknown',()=>{
 const f=fixture();f.add('turn.started');f.add('tool.started',{toolId:'dup'});f.add('tool.started',{toolId:'dup'});f.add('tool.completed',{toolId:'dup',outcome:'succeeded'});f.add('tool.started',{toolId:'no-turn',turnId:undefined});f.add('tool.completed',{toolId:'no-turn',turnId:undefined,outcome:'failed'});f.add('tool.completed',{toolId:'orphan',turnId:undefined,outcome:'failed'});f.add('tool.started',{toolId:'unknown'});f.add('tool.completed',{toolId:'unknown',outcome:'unknown'});f.add('turn.returned');
 const value=analyzeRecordedSession(f.scope(),f.rows);assert.equal(value.outcomes.strictPairs,1);assert.equal(value.outcomes.excludedPairs,1);assert.equal(value.outcomes.unknown,1);assert.deepEqual(value.outcomes.successFraction,{numerator:0,denominator:0});assert.equal(value.followups.unattributedFailures,2);assert.deepEqual(readAnalysisDiagnostics(value,f.context()),value);
});

test('followup markers stop at turn boundaries and separate ID reuse, unknown tool names and reversed record clocks',()=>{
 const f=fixture();f.add('turn.started');f.add('tool.completed',{toolId:'same',outcome:'failed'});f.add('tool.started',{toolId:'same'});f.add('tool.completed',{toolId:'missing',tool:undefined,outcome:'failed'});f.add('tool.started',{toolId:'next',tool:undefined});f.add('tool.completed',{toolId:'last',outcome:'failed'});f.add('tool.started',{toolId:'reversed',occurredAt:stamp(1)});f.add('turn.returned');f.add('turn.started');f.add('tool.started',{toolId:'after-boundary'});
 const value=analyzeRecordedSession(f.scope(),f.rows);assert.equal(value.outcomes.strictPairs,0);assert.equal(value.outcomes.excludedPairs,1);assert.equal(value.followups.eligibleFailures,3);assert.equal(value.followups.reusedCallId,1);assert.equal(value.followups.unknownTool,1);assert.equal(value.followups.outOfOrderRequests,1);assert.equal(value.followups.unmatchedFailures,1);assert.equal(value.followups.changedTool,0);assert.deepEqual(readAnalysisDiagnostics(value,f.context()),value);
});

test('pending needs an explicit replayable start boundary and preserves excluded-prefix uncertainty',()=>{
 const f=fixture();f.add('tool.started',{toolId:'a'});f.add('tool.completed',{toolId:'a',outcome:'succeeded'});const missing=analyzeRecordedSession(f.scope(),f.rows);assert.equal(missing.pending.status,'unavailable');assert.equal(missing.pending.peak,null);assert.equal(missing.pending.atEnd,null);assert.equal(missing.pending.omittedPrefix,2);assert.deepEqual(readAnalysisDiagnostics(missing,f.context()),missing);
 f.add('turn.started');f.add('tool.started',{toolId:'b'});f.add('tool.started',{toolId:'c'});const suffix=analyzeRecordedSession(f.scope(),f.rows);assert.equal(suffix.pending.status,'partial');assert.equal(suffix.pending.omittedPrefix,2);assert.equal(suffix.pending.usedRecords,3);assert.equal(suffix.pending.peak,2);assert.equal(suffix.pending.atEnd,2);
});

test('physical concentration uses actual isolated file metadata, not basenames, and excludes transplanted/restored/partial proof',async t=>{
 const root=await mkdtemp(path.join(tmpdir(),'office-analysis-files-'));t.after(async()=>{assert(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep));await rm(root,{recursive:true,force:true});});await mkdir(path.join(root,'one'));await mkdir(path.join(root,'two'));const checkout=await realpath(root),one=path.join(checkout,'one','same.ts'),two=path.join(checkout,'two','same.ts');await writeFile(one,'PRIVATE_FILE_BODY');await writeFile(two,'PRIVATE_FILE_BODY');
 const f=fixture(),session:Session={id:'a',projectId:'office',provider:'codex',version:'fixture',checkout,phase:'active',activity:'editing',summary:'',lastEventAt:stamp(1),lastObservedAt:stamp(1),activeTools:{}};
 const add=async(file:string)=>{const event=f.add('tool.started');event.fileWork=await observedFileWork({timestamp:event.occurredAt,payload:{item:{type:'FileChange',id:event.toolId,changes:{[file]:{}}}}},session,event,true);assert(event.fileWork);return event;};
 const first=await add(one),second=await add(two);await add(one);const transplanted=await add(one);transplanted.toolId='different-binding';const partial=await add(one);partial.fileWork={...partial.fileWork!,limited:true};f.add('tool.started');const restored=await add(one);restored.evidence.historical=true;
 const value=analyzeRecordedSession(f.scope(),f.rows);assert.notEqual(first.fileWork!.physicalIdentities[0],second.fileWork!.physicalIdentities[0]);assert.equal(value.files.fileCount,2);assert.equal(value.files.verifiedRows,3);assert.equal(value.files.missingProof,1);assert.equal(value.files.rejectedProof,2);assert.equal(value.files.partialProof,1);assert.equal(value.files.entries[0].requests,2);assert.equal(value.files.currentState,'not-checked');assert.doesNotMatch(JSON.stringify(value),/same\.ts|PRIVATE_FILE_BODY|PRIVATE_BODY_CANARY|PRIVATE_PATH_CANARY/);assert.deepEqual(readAnalysisDiagnostics(value,f.context()),value);
 const before=value.inputDigest;(first.fileWork as any).raw='PRIVATE_UNKNOWN_CANARY';assert.equal(analyzeRecordedSession(f.scope(),f.rows).inputDigest,before);
});

test('worst bounded physical input stops output at20 and tool output at20 without losing population coverage',()=>{
 const f=fixture();for(let i=0;i<1000;i++){const e=f.add('tool.started');e.fileWork={schema:'ybh-file-work/v1',scope:'local-observed-target',checkoutIdentity:hash('checkout'),physicalIdentities:Array.from({length:20},(_,n)=>hash(`${i}:${n}`)),eventBinding:fileWorkBinding(e),checkedAt:e.observedAt,basis:'absolute-target',limited:false};}
 const value=analyzeRecordedSession(f.scope(),f.rows);assert.equal(value.files.fileCount,20000);assert.equal(value.files.entries.length,20);assert.equal(value.files.truncated,true);assert.equal(value.files.verifiedRows,1000);assert.deepEqual(readAnalysisDiagnostics(value,f.context()),value);
 const tools=fixture();tools.add('turn.started');for(let i=0;i<499;i++){tools.add('tool.started',{toolId:`pair-${i}`,tool:`tool-${i}`});tools.add('tool.completed',{toolId:`pair-${i}`,tool:`tool-${i}`,outcome:'succeeded'});}tools.add('turn.returned');const many=analyzeRecordedSession(tools.scope(),tools.rows);assert.equal(many.outcomes.toolKinds,499);assert.equal(many.outcomes.tools.length,20);assert.equal(many.outcomes.truncated,true);assert.equal(many.outcomes.successFraction.denominator,499);assert.deepEqual(readAnalysisDiagnostics(many,tools.context()),many);
});

test('client reconstructs only allowed detail fields and rejects false denominators, fabricated zeros and damaged physical coverage',()=>{
 const f=fixture();f.add('turn.started');f.add('tool.started',{toolId:'a'});f.add('tool.completed',{toolId:'a',outcome:'failed'});const value=analyzeRecordedSession(f.scope(),f.rows),raw={...value,raw:'PRIVATE_RESPONSE_CANARY',pending:{...value.pending,raw:'PRIVATE_RESPONSE_CANARY'}};assert.doesNotMatch(JSON.stringify(readAnalysisDiagnostics(raw,f.context())),/PRIVATE_RESPONSE_CANARY/);
 for(const mutate of [(v:any)=>v.outcomes.successFraction.denominator=0,(v:any)=>v.outcomes.succeeded=2,(v:any)=>v.pending.peak=null,(v:any)=>v.files.fileCount=1,(v:any)=>v.files.missingProof=0,(v:any)=>v.density.bins[0].results=0,(v:any)=>v.followups.unmatchedFailures=0]){const bad=structuredClone(value);mutate(bad);assert.throws(()=>readAnalysisDiagnostics(bad,f.context()));}
});


test('UTC density keeps only observed result hours and does not fabricate zero bins for gaps',()=>{
 const f=fixture(),early=new Date(Date.UTC(2026,10,22,0,1)).toISOString(),late=new Date(Date.UTC(2026,10,22,3,1)).toISOString();f.add('tool.completed',{occurredAt:early,observedAt:early,outcome:'failed'});f.add('tool.completed',{occurredAt:late,observedAt:late,outcome:'succeeded'});const value=analyzeRecordedSession(f.scope(),f.rows);assert.deepEqual(value.density.bins.map(b=>b.hour),['2026-11-22T00:00:00.000Z','2026-11-22T03:00:00.000Z']);assert.equal(value.density.bins.reduce((n,b)=>n+b.failed,0),1);assert.deepEqual(readAnalysisDiagnostics(value,f.context()),value);
});


test('logical pending remains bounded and exact for1000 recorded rows without claiming measured concurrency',()=>{
 const f=fixture();f.add('turn.started');for(let i=0;i<999;i++)f.add('tool.started');const value=analyzeRecordedSession(f.scope(),f.rows);assert.equal(value.pending.peak,999);assert.equal(value.pending.atEnd,999);assert.equal(value.pending.usedRecords,1000);assert.equal(value.pending.basis,'stored-seq-logical-projection');assert.deepEqual(readAnalysisDiagnostics(value,f.context()),value);
});


test('redacted or truncated names remain unknown rather than falsely matching the same tool kind',()=>{
 const f=fixture();f.add('turn.started');f.add('tool.started',{toolId:'a',tool:'api_key=sk-privatecanaryvalue'});f.add('tool.completed',{toolId:'a',tool:'api_key=sk-privatecanaryvalue',outcome:'failed'});f.add('tool.started',{toolId:'b',tool:'api_key=sk-otherprivatecanary'});const value=analyzeRecordedSession(f.scope(),f.rows);assert.equal(value.followups.unknownTool,1);assert.equal(value.followups.sameTool,0);assert.equal(value.outcomes.tools[0].tool,'도구명 미확인');assert.doesNotMatch(JSON.stringify(value),/sk-private|sk-otherprivate/);assert.deepEqual(readAnalysisDiagnostics(value,f.context()),value);
});
