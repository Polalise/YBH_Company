import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {compareReviewSessions,compareSelectedReviewSessions,reviewSessionCandidates} from '../src/history-review-summary.ts';
import {reviewProvenance,reviewSessionTargets} from '../src/history-review-groups.ts';
import {ReviewProvenanceSummary} from '../src/ReviewProvenanceSummary.tsx';
import {ReviewSessionNavigation} from '../src/ReviewSessionNavigation.tsx';
import {ReviewSessionSummary} from '../src/ReviewSessionSummary.tsx';
import type {FrozenHistoryReview,ReviewItem} from '../src/history-review.ts';

const at='2026-11-09T00:00:00.000Z';
/** One item per session ID, in review order. */
const review=(ids:string[],patches:Record<number,Partial<ReviewItem>>={}):FrozenHistoryReview=>({version:1,token:5,anchor:1000,fetchedAt:at,loadedCount:ids.length,selectedCount:ids.length,hasNext:false,
 filters:{projectId:'all',sessionId:'',from:at,to:'2026-11-09T01:00:00.000Z',failuresOnly:false},coverage:{days:30,pageSize:50,scanned:ids.length,scanLimit:5000,skipped:0,periodClamped:false,partialSession:false,byteLimited:false},
 items:ids.map((sessionId,i)=>({seq:ids.length-i,projectId:'p',sessionId,kind:'tool.completed',outcome:'unknown',occurredAt:at,observedAt:at,sourceKind:'rollout',historical:true,partialSession:false,...patches[i]}))});
const hook={kind:'session.ended',sourceKind:'hook'} as const;
const damaged=():FrozenHistoryReview[]=>[
 {...review(['a','b','c']),selectedCount:2},{...review(['a','b','c']),token:-1},review(['a','b','c'],{1:{seq:3}}),review(['a','b','c'],{2:{seq:900}}),
 review(['a','b','c'],{2:{historical:1 as any}}),review(['a','b','c'],{2:{partialSession:'false' as any}}),review(['a','b','c'],{2:{sourceKind:'other' as any}}),review(['a','b','c'],{2:{outcome:'approved' as any}}),
 review(Array.from({length:101},(_,i)=>'s'+i)),
];

test('H7 moves to the nearest row of the same project and session without wrapping',()=>{
 const r=review(['a','b','a','b','a']),before=structuredClone(r);
 assert.deepEqual(reviewSessionTargets(r,2),{available:true,projectId:'p',sessionId:'a',sourceKind:'rollout',count:3,ordinal:2,previous:1,next:5});
 const edge=(index:number)=>{const t=reviewSessionTargets(r,index);assert(t.available);return [t.previous,t.next,t.ordinal];};
 assert.deepEqual([edge(0),edge(4),edge(1)],[[null,3,1],[3,null,3],[null,4,1]]);assert.deepEqual(r,before);
 const single=reviewSessionTargets(review(['a']),0);assert(single.available&&single.count===1&&single.previous===null&&single.next===null);
});

test('H7 never joins the same ID from another project and holds Hook-only or mixed sources',()=>{
 const foreign=review(['a','a','a'],{1:{projectId:'q',sourceKind:'claude'}}),t=reviewSessionTargets(foreign,0);assert(t.available&&t.count===2&&t.next===3&&t.sourceKind==='rollout');
 const alone=reviewSessionTargets(foreign,1);assert(alone.available&&alone.count===1&&alone.sourceKind==='claude'&&alone.previous===null&&alone.next===null);
 const withHook=reviewSessionTargets(review(['a','a'],{1:hook}),1);assert(withHook.available&&withHook.previous===1);
 for(const patch of [{0:hook,1:hook},{1:{sourceKind:'claude'}}] as Record<number,Partial<ReviewItem>>[])assert.deepEqual(reviewSessionTargets(review(['a','a'],patch),0),{available:false,reason:'source'});
 // Another session's ambiguity does not hold this one.
 assert.equal(reviewSessionTargets(review(['a','b','b','a'],{1:{sourceKind:'claude'}}),0).available,true);
});

test('H8 counts only the frozen selection and every split adds up to it',()=>{
 const r=review(['a','b','c','d'],{0:{partialSession:true},1:{sourceKind:'claude',historical:false},2:{...hook,historical:false}});r.loadedCount=500;r.coverage.skipped=1;
 assert.deepEqual(reviewProvenance(r),{available:true,total:4,rollout:2,claude:1,hook:1,restored:2,notRestored:2,partial:1,notPartial:3});
 for(const n of [1,2,50,100]){const p=reviewProvenance(review(Array.from({length:n},(_,i)=>'s'+i),{0:hook}));assert(p.available);assert.deepEqual([p.rollout+p.claude+p.hook,p.restored+p.notRestored,p.partial+p.notPartial],[n,n,n]);}
});

test('damaged copies hide every count, destination and candidate',()=>{
 for(const [index,r]of damaged().entries()){
  assert.deepEqual(reviewProvenance(r),{available:false},String(index));assert.deepEqual(reviewSessionTargets(r,0),{available:false,reason:'invalid'},String(index));
  assert.deepEqual(reviewSessionCandidates(r),{available:false,reason:'invalid'},String(index));assert.deepEqual(compareSelectedReviewSessions(r,['a','b']),{available:false,reason:'invalid'},String(index));
  const html=renderToStaticMarkup(createElement(ReviewProvenanceSummary,{review:r}));assert.match(html,/구성 미확인/);assert.doesNotMatch(html,/<dd>|\d건/);
 }
 for(const index of [-1,4,.5,NaN,Infinity,'3','0',null,undefined] as any[])assert.deepEqual(reviewSessionTargets(review(['a','b','c','a']),index),{available:false,reason:'invalid'},String(index));
 assert.deepEqual(reviewProvenance(null),{available:false});
});

test('H11 compares two chosen groups in the chosen order; the exact-two comparison is unchanged',()=>{
 const r=review(['a','b','c','a'],{0:{outcome:'failed'},1:{sourceKind:'claude',outcome:'succeeded'},3:hook}),before=structuredClone(r);
 const all=reviewSessionCandidates(r);assert(all.available);assert.deepEqual(all.groups.map(g=>[g.sessionId,g.sourceKind,g.counts.total]),[['a','rollout',2],['b','claude',1],['c','rollout',1]]);
 const chosen=compareSelectedReviewSessions(r,['c','a']);assert(chosen.available);assert.deepEqual(chosen.groups.map(g=>[g.sessionId,g.counts.total,g.counts.failed]),[['c',1,0],['a',2,1]]);
 for(const pair of [['',''],['a',''],['a','a'],['a','missing'],['a ','b']] as [string,string][])assert.deepEqual(compareSelectedReviewSessions(r,pair),{available:false,reason:'selection'});
 for(const pair of [null,undefined,{},[],['a'],['a','b','c'],'ab','a,b',{0:'a',1:'b',length:2},Array(2),[{toString(){throw Error('coercion');}},'b']] as any[])assert.deepEqual(compareSelectedReviewSessions(r,pair),{available:false,reason:'selection'},JSON.stringify(pair));
 assert.deepEqual(compareReviewSessions(r),{available:false,reason:'sessions'});assert.deepEqual(r,before);
 assert.deepEqual(reviewSessionCandidates(review(['a','a'])),{available:false,reason:'sessions'});
});

test('H11 holds the whole choice when even an unchosen group is Hook-only, mixed or from another project',()=>{
 for(const [ids,patch,reason]of [[['a','b','c'],{2:hook},'source'],[['a','b','c','c'],{3:{sourceKind:'claude'}},'source'],[['a','b','c'],{2:{projectId:'q'}},'project']] as [string[],Record<number,Partial<ReviewItem>>,string][]){
  const r=review(ids,patch);assert.deepEqual(compareSelectedReviewSessions(r,['a','b']),{available:false,reason});
  assert.doesNotMatch(renderToStaticMarkup(createElement(ReviewSessionSummary,{review:r,allowed:true})),/<select|<article/);
 }
});

test('locked or unknown states keep the controls mounted but held, and limits stay visible',()=>{
 const nav=(r:FrozenHistoryReview,allowed:boolean)=>renderToStaticMarkup(createElement(ReviewSessionNavigation,{review:r,index:2,allowed,onMove:()=>{throw Error('moved');}}));
 const r=review(['a','b','a','c','a']);assert.equal((nav(r,true).match(/aria-disabled="false"/g)||[]).length,2);
 for(const html of [nav(r,false),nav({...r,token:-1},true)])assert.equal((html.match(/aria-disabled="true"/g)||[]).length,2);
 const chooser=(allowed:boolean)=>renderToStaticMarkup(createElement(ReviewSessionSummary,{review:r,allowed}));
 assert.equal((chooser(true).match(/<select /g)||[]).length,2);assert.doesNotMatch(chooser(true),/<article|disabled=""/);assert.equal((chooser(false).match(/<select[^>]* disabled=""/g)||[]).length,2);
 assert.doesNotMatch(renderToStaticMarkup(createElement(ReviewSessionSummary,{review:review(['a','b']),allowed:true})),/<select/);
 assert.match(renderToStaticMarkup(createElement(ReviewProvenanceSummary,{review:r})),/선택 편향/);
});
