import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {snapshotObservationBoundary} from '../shared/observation-boundary.mjs';
import {observerHealth} from '../shared/observer-health.mjs';
import {storageNotice} from '../src/observer-health-view.ts';
import {ObserverHealthPanel} from '../src/ObserverHealthPanel.tsx';
import {MobileStorageNotice} from '../src/mobile/MobileStorageNotice.tsx';
const at='2026-11-09T00:00:00.000Z';
const state=(patch:object={})=>({integrity:'ok',backup:'failed',issues:['backup-failed'],generations:3,lastCheckAt:at,lastCheckDurationMs:0,...patch});
const snapshot=(storage:unknown):any=>({workspaceRoot:'F:/fixture',projects:[],sessions:[],events:[],lastSeq:0,observer:{mode:'rollout',status:'watching',files:0,parseErrors:0,unsupported:0,health:{schema:'ybh-observer-health/v1',scope:'bounded-observation-metadata',local:{},hooks:{},catalog:{}},storage}});
const mobile=(input:any)=>renderToStaticMarkup(createElement(MobileStorageNotice,{snapshot:input}));
const panel=(input:any)=>renderToStaticMarkup(createElement(ObserverHealthPanel,{snapshot:input}));
const assertWithheld=(storage:unknown)=>{
 const input=snapshot(storage),shown=snapshotObservationBoundary(input);
 assert.equal(shown.observer.storage,undefined);assert.equal(shown.observer.health.storage.state,'unknown');
 for(const view of [input,shown]){assert.equal(observerHealth(view).storage.state,'unknown');assert.equal(storageNotice(view),undefined);assert.equal(mobile(view),'');assert.match(panel(view),/DB 저장소 · 미확인/);}
};
test('any key outside the allowed set withholds the whole storage state, including its warnings',()=>{
 for(const extra of [{path:'STORAGE_CANARY'},{error:''},{nested:{raw:'STORAGE_CANARY'}},{extra:undefined},JSON.parse('{"__proto__":{"raw":"STORAGE_CANARY"}}')]){
  const storage=Object.defineProperties(state(),Object.getOwnPropertyDescriptors(extra));
  assertWithheld(storage);assert.doesNotMatch(JSON.stringify(snapshotObservationBoundary(snapshot(storage))),/CANARY|backup-failed/);
 }
 assertWithheld(state({integrity:'corrupt',backup:'blocked',issues:['integrity-corrupt'],path:'STORAGE_CANARY'}));
 assertWithheld(state({[Symbol('extra')]:1}));
});
test('public storage keeps only known codes, counts and UTC times without changing the input',()=>{
 const input=snapshot(state({issues:['backup-failed','STORAGE_CANARY'],lastBackupAttemptAt:at,lastBackupAt:at,lastBackupDurationMs:5})),before=structuredClone(input),shown=snapshotObservationBoundary(input);
 assert.deepEqual(shown.observer.storage,state({lastBackupAttemptAt:at,lastBackupAt:at,lastBackupDurationMs:5}));assert.doesNotMatch(JSON.stringify(shown),/CANARY/);assert.deepEqual(input,before);
});
test('a malformed issue container is withheld and cannot crash either screen',()=>{
 for(const issues of [undefined,null,{},'STORAGE_CANARY',1,{includes:'STORAGE_CANARY'}])assertWithheld(state({issues}));
});
test('unknown integrity, backup or container is withheld rather than shown as normal',()=>{
 for(const storage of [null,[],{},'STORAGE_CANARY',state({integrity:'healthy'}),state({backup:'success'}),state({integrity:['ok']})])assertWithheld(storage);
});
test('unreadable own fields are withheld instead of throwing',()=>{
 const revoked=Proxy.revocable([],{});revoked.revoke();
 assertWithheld(state({issues:revoked.proxy}));
 assertWithheld(Object.defineProperty(state(),'issues',{get(){throw Error('STORAGE_CANARY');}}));
});
test('counts and clocks are checked one by one',()=>{
 const shown=snapshotObservationBoundary(snapshot(state({generations:'3',lastCheckDurationMs:-1,lastCheckAt:['STORAGE_CANARY'],lastBackupAt:'2026-02-30T00:00:00.000Z',lastBackupAttemptAt:at,lastBackupDurationMs:1.5})));
 assert.deepEqual(shown.observer.storage,{integrity:'ok',backup:'failed',issues:['backup-failed'],generations:null,lastBackupAttemptAt:at});
 assert.equal(snapshotObservationBoundary(snapshot(state({generations:0}))).observer.storage.generations,0);
});
test('known warnings survive unknown codes on both screens',()=>{
 for(const [patch,level,health] of [
  [{integrity:'corrupt',backup:'blocked',issues:['integrity-corrupt','backup-blocked','STORAGE_CANARY','backup-blocked']},'alert','corrupt'],
  [{backup:'ok',issues:['backup-shrunk',{raw:'STORAGE_CANARY'}]},'alert','attention'],
  [{backup:'ok',issues:['backup-prune-failed']},'status','attention'],
 ] as const){
  const shown=snapshotObservationBoundary(snapshot(state(patch)));
  assert.equal(storageNotice(shown)?.level,level);assert.match(mobile(shown),new RegExp('role="'+level+'"'));assert.equal(observerHealth(shown).storage.state,health);assert.doesNotMatch(JSON.stringify(shown),/CANARY/);
 }
});
test('issue lists are read up to 32 codes and longer lists are withheld',()=>{
 const shown=snapshotObservationBoundary(snapshot(state({issues:[...Array(31).fill('STORAGE_CANARY'),'backup-failed']})));
 assert.deepEqual(shown.observer.storage.issues,['backup-failed']);assert.equal(storageNotice(shown)?.level,'status');
 assertWithheld(state({issues:Array(33).fill('backup-failed')}));
});
test('snapshots without storage stay without storage',()=>{
 const input=snapshot(undefined);delete input.observer.storage;
 assert.equal(Object.hasOwn(snapshotObservationBoundary(input).observer,'storage'),false);
});
