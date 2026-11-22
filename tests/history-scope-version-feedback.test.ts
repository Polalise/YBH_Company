import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {HistoryScopeGuard} from '../src/history-workspace-scope.ts';

// Execute the actual controller functions, not a second implementation of their policy.
const lines=fs.readFileSync(new URL('../src/use-history-handoff.ts',import.meta.url),'utf8').split(/\r?\n/);
const functions=['const invalidateHistory=','const receiveScope='].map(prefix=>{
 const line=lines.find(value=>value.trimStart().startsWith(prefix));assert(line);return line;
}).join('\n');
function controller(version:string|undefined,pending=false,hasData=true){
 const state={cache:hasData?'retained':null as string|null,selected:hasData?['row']:[],pages:hasData?1:0,manual:'manual',feedback:'',aborts:0};
 const guard=new HistoryScopeGuard();guard.receive('A');
 const context:any={sourceVersionRef:{current:version},hasVersionRef:{current:!!version},notesVersionRef:{current:undefined},hasScopeData:{current:hasData},pending:{current:pending?{abort(){state.aborts++;}}:null},generation:{current:0},reviewToken:{current:0},reviewAllowed:{current:true},cacheStore:{current:null},guard,invalidateReview(){},setHistoryVersion(){},setSourceContextVersion(){},setCache(value:string|null){state.cache=value;},setSelected(value:string[]){state.selected=value;},setPages(value:number){state.pages=value;},setBusy(){},setError(){},setFeedback(value:string){state.feedback=value;},setReview(){},setReviewIndex(){},setReviewError(){},setScopeVersion(){}};
 vm.createContext(context);vm.runInContext(ts.transpileModule(functions+'\nglobalThis.receive=receiveScope;',{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText,context,{timeout:1000});
 return {state,receive:(scope:unknown,next?:string)=>context.receive(scope,next)};
}
test('simultaneous real-shaped version/scope transition clears evidence and accurately preserves only manual notes',()=>{
 const c=controller('a'.repeat(64),true);c.receive('B','b'.repeat(64));assert.equal(c.state.cache,null);assert.equal(c.state.selected.length,0);assert.equal(c.state.pages,0);assert.equal(c.state.manual,'manual');assert.equal(c.state.aborts,1);assert.match(c.state.feedback,/資料|자료 버전/);assert.match(c.state.feedback,/결과·선택을 무효화/);assert.doesNotMatch(c.state.feedback,/결과·선택·수동 메모는 보존/);
 c.receive('A','a'.repeat(64));assert.equal(c.state.cache,null);assert.equal(c.state.manual,'manual');
});
test('legacy unknown-to-unknown scope transitions retain page, selection and manual notes across A-B-A/unknown',()=>{
 const c=controller(undefined);for(const scope of ['B','A',undefined,'A']){c.receive(scope);assert.equal(c.state.cache,'retained');assert.equal(c.state.selected.length,1);assert.equal(c.state.manual,'manual');assert.match(c.state.feedback,/결과·선택·수동 메모는 보존/);}
});
test('same scope new version keeps existing invalidation behavior; pending-only simultaneous change uses pre-invalidation evidence',()=>{
 const same=controller('a'.repeat(64));same.receive('A','b'.repeat(64));assert.equal(same.state.cache,null);assert.match(same.state.feedback,/이전 조회·검색·재생 근거를 비웠/);
 const pending=controller('a'.repeat(64),true,false);pending.receive('B','b'.repeat(64));assert.equal(pending.state.aborts,1);assert.match(pending.state.feedback,/자료 버전/);assert.equal(pending.state.manual,'manual');
});
