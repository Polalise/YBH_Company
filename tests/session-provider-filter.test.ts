import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement,Fragment} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {filterSessionProviders,isSessionProviderFilter,sessionProvider,sessionProviderListLabel} from '../src/session-provider-filter.ts';
import {SessionProviderFilterControl} from '../src/SessionProviderFilterControl.tsx';

test('provider selection is exact metadata, independent of names and free search text',()=>{
 const sessions=Object.freeze([{id:'c',provider:'codex',title:'Claude Code'},{id:'a',provider:'claude',title:'Codex'},{id:'w',provider:'work',title:'Codex Claude'},{id:'u',title:'Codex'}].map(value=>Object.freeze(value)));
 assert.equal(sessionProviderListLabel('claude'),'Claude Code');assert.equal(sessionProviderListLabel('codex'),'Codex');assert.equal(sessionProviderListLabel('work'),'ChatGPT Work');assert.deepEqual(filterSessionProviders(sessions,'claude').map(s=>s.id),['a']);assert.deepEqual(filterSessionProviders(sessions,'codex').map(s=>s.id),['c']);assert.deepEqual(filterSessionProviders(sessions,'work').map(s=>s.id),['w']);assert.deepEqual(filterSessionProviders(sessions,'unknown').map(s=>s.id),['u']);
 const all=filterSessionProviders(sessions,'all');assert.deepEqual(all,sessions);assert.notEqual(all,sessions);assert.equal(all[1],sessions[1]);
});
test('missing, damaged and lookalike provider fields are unknown, not promoted to supported providers',()=>{
 for(const provider of [undefined,null,false,0,{},['codex'],'Codex',' codex','claude ','constructor',Object.prototype.constructor]){assert.equal(sessionProvider(provider),'unknown');assert.equal(sessionProviderListLabel(provider),'공급자 미확인');}
 const damaged=[undefined,null,[],{},0,'Codex'].map((provider,i)=>({id:String(i),provider}));for(const provider of ['codex','claude','work'] as const)assert.deepEqual(filterSessionProviders(damaged,provider),[]);assert.deepEqual(filterSessionProviders(damaged,'unknown'),damaged);
 for(const value of ['all','codex','claude','work','unknown'])assert(isSessionProviderFilter(value));for(const value of ['',null,[],{},'Codex'])assert(!isSessionProviderFilter(value));
});
test('30 mixed sessions retain project/query scope, ordering and object identity without altering selected/manual data',()=>{
 const sessions=Array.from({length:30},(_,i)=>Object.freeze({id:'s'+i,projectId:'p'+i%3,provider:(['codex','claude','work'] as const)[Math.floor(i/3)%3],summary:'same display name'})),input=Object.freeze(sessions),selected=input[0],board=Object.freeze({revision:7,tasks:Object.freeze([])}),before=JSON.stringify({input,selected,board});
 const scoped=input.filter(s=>s.projectId==='p1'&&Number(s.id.slice(1))>=10);const list=filterSessionProviders(scoped,'claude');assert(list.length>0);assert(list.every(s=>s.projectId==='p1'&&s.provider==='claude'));assert(list.every(s=>input.includes(s)));assert.deepEqual(list.map(s=>s.id),scoped.filter(s=>s.provider==='claude').map(s=>s.id));assert(!list.includes(selected));assert.equal(selected,input[0]);assert.equal(JSON.stringify({input,selected,board}),before);
 assert.deepEqual(filterSessionProviders([], 'claude'),[]);assert.deepEqual(filterSessionProviders(input.filter(s=>s.projectId==='p2'),'all'),input.filter(s=>s.projectId==='p2'));
});
test('common control uses native labelled select, describes list scope and does not add live announcements',()=>{
 const render=(value:'all'|'claude')=>createElement(SessionProviderFilterControl,{value,onChange:()=>{},total:30,matched:value==='all'?30:10,detailOutside:value==='claude'});const html=renderToStaticMarkup(createElement(Fragment,null,render('all'),render('claude')));
 assert.equal((html.match(/<select /g)||[]).length,2);assert.match(html,/aria-label="세션 목록 공급자"/);assert.match(html,/목록만 좁히며 장면과 상세는 유지합니다/);assert.match(html,/상세는 목록 조건 밖/);assert.doesNotMatch(html,/aria-live|role="combobox"|role="dialog"|autofocus/i);const descriptions=[...html.matchAll(/aria-describedby="([^"]+)"/g)].map(x=>x[1]);assert.equal(new Set(descriptions).size,2);assert.match(html,/<option value="claude" selected="">/);
});
