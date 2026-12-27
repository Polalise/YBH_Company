import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import type {Session,OfficeBoard} from '../shared/contracts.ts';
import {sessionSpatialEvidence} from '../src/session-spatial-evidence.ts';
import {SessionSpatialEvidence} from '../src/SessionSpatialEvidence.tsx';
import {projectWorkbenchRows} from '../src/project-workbench.ts';
import {ProjectWorkbench} from '../src/ProjectWorkbench.tsx';
import {unknownDeclaredSurface} from '../shared/declared-surface.mjs';
import {sceneSessions} from '../src/office/runtime.ts';
import {sceneCast,waitingSessions} from '../src/mobile/state.ts';
test('workbench scopes public app, CLI and unknown declarations to listed Codex sessions',()=>{
 const app={...unknownDeclaredSurface(),kind:'app',reason:'explicit-pair'} as const;
 const rows=[
  session('app',{declaredExecutionSurface:app}),
  session('cli',{declaredExecutionSurface:{...app,kind:'cli'}}),
  session('unknown',{declaredExecutionSurface:unknownDeclaredSurface('multiple-sources')}),
  session('missing',{title:'Codex Desktop',version:'codex_cli_rs'}),
  session('invalid',{declaredExecutionSurface:{...app,reason:'missing-declaration'}}),
  session('claude',{provider:'claude',declaredExecutionSurface:app}),
  session('work',{provider:'work'}),
 ];
 const source=[...rows,session('hidden',{declaredExecutionSurface:app})];
 assert.deepEqual(projectWorkbenchRows(source,rows,'app').map(s=>s.id),['app']);
 assert.deepEqual(projectWorkbenchRows(source,rows,'cli').map(s=>s.id),['cli']);
 assert.deepEqual(projectWorkbenchRows(source,rows,'unknown').map(s=>s.id),['unknown','missing','invalid']);
 assert.deepEqual(projectWorkbenchRows(source,rows,'all'),rows);
});
test('shared workbench labels declarations and explains the runtime limit',()=>{
 const html=renderToStaticMarkup(createElement(ProjectWorkbench,{source:[],listed:[],composition:{current:false},onSelect:()=>{}}));
 for(const label of ['앱','CLI','미확인'])assert.ok(html.includes('Codex 기록상 선언 · '+label));
 assert.match(html,/실제 앱\/CLI 실행·현재 연결·설치본 귀속을 인증하지 않습니다/);
});
const at='2026-11-22T00:00:00Z',session=(id='s',extra:Partial<Session>={}):Session=>({id,title:'integration review testing team free complete',projectId:'p',provider:'codex',checkout:'fixture',version:'fixture',phase:'active',activity:'editing',summary:'private-canary',lastEventAt:at,lastObservedAt:at,activeTools:{one:'editing',two:'reading'},...extra});
const board=():OfficeBoard=>({revision:3,tasks:[{id:'t',projectId:'p',title:'manual-card',dependsOn:[],ownerSessionId:'s',stage:'review',state:'completed',acceptanceCriteria:[],completionNote:'manual',artifact:{id:'artifact',name:'opaque',version:'v1'},studioSeat:'document',updatedAt:at,source:'manual',revision:2}],collaborations:[{id:'c',projectId:'p',taskId:'t',kind:'meeting',requesterSessionId:'s',reviewerSessionId:'peer',artifactId:'artifact',artifactVersion:'v1',state:'returned',note:'not team',updatedAt:at,source:'manual',revision:1,history:[]}]});
test('phase/activity/manual stage, task cards, tool markers, people and availability remain separate',()=>{const rows=[session(),session('peer')],b=board(),before=structuredClone({rows,b}),m=sessionSpatialEvidence('s',rows,b);assert.equal(m.kind,'ready');if(m.kind!=='ready')return;assert.equal(m.activity,'파일 편집');assert.equal(m.stage,undefined);assert.equal(m.phase,'active');assert.equal(m.room?.id,'editing');assert.equal(m.tools,2);assert.equal(m.taskCount,1);assert.equal(m.completedTasks,1);assert.equal(m.availability,'unknown');assert.equal(m.childLifetime,'unknown');assert.equal(m.collaborations[0].artifactMatch,'same');assert.deepEqual({rows,b},before);});
test('Work names never infer activity/stage/room/team or tool count; manual metadata stays visibly manual',()=>{const s=session('s',{provider:'work',stage:{stage:'production',source:'manual',occurredAt:at}}),m=sessionSpatialEvidence('s',[s],undefined);assert.equal(m.kind,'ready');if(m.kind!=='ready')return;assert.equal(m.room,null);assert.equal(m.tools,null);assert.match(m.activity,/목록 메타데이터/);assert.equal(m.phase,'unknown');assert.equal(m.collaborationCount,null);assert.equal(m.stage?.source,'manual');assert.equal(projectWorkbenchRows([s],[s],'production').length,0);assert.equal(projectWorkbenchRows([s],[s],'metadata').length,1);});
test('stale manual artifact comparison stays different and ambiguous ownership/participants never become a team',()=>{const rows=[session(),session('peer')],b=board();b.tasks[0].artifact!.version='v2';const m=sessionSpatialEvidence('s',rows,b);assert.equal(m.kind==='ready'&&m.collaborations[0].artifactMatch,'different');b.tasks.push({...b.tasks[0]});const ambiguous=sessionSpatialEvidence('s',rows,b);assert.equal(ambiguous.kind==='ready'&&ambiguous.taskCount,null);assert.equal(ambiguous.kind==='ready'&&ambiguous.collaborationCount,null);assert.equal(sessionSpatialEvidence('s',[...rows,rows[0]],b).kind,'unknown');});
test('central index uses explicit stage/outcome only and preserves source/listed provider and project scope',()=>{const rows=[session('review',{stage:{stage:'testing',source:'command',occurredAt:at}}),session('integration',{stage:{stage:'integration',source:'manual',occurredAt:at}}),session('failure',{lastOutcome:'failed'}),session('title-only')],before=structuredClone(rows);assert.deepEqual(projectWorkbenchRows(rows,rows,'review').map(s=>s.id),['review']);assert.deepEqual(projectWorkbenchRows(rows,rows,'integration').map(s=>s.id),['integration']);assert.deepEqual(projectWorkbenchRows(rows,rows,'failure').map(s=>s.id),['failure']);assert.equal(projectWorkbenchRows(rows,rows.slice(1),'review').length,0);assert.equal(projectWorkbenchRows(rows,[{...rows[0],projectId:'other'}],'all').length,0);assert.deepEqual(rows,before);});
test('PC and mobile placement reject duplicate ID copies globally rather than drawing one character twice',()=>{const s=session(),other=session('other',{activity:'reading'}),rows=[s,{...s,activity:'executing' as const},other],now=Date.parse(at)+1000;assert.deepEqual(sceneSessions(rows,'s','all',now).map(r=>r.id),['other']);assert.deepEqual(sceneCast(rows,'s',true,now).map(r=>r.id),['other']);assert.equal(sceneSessions([session('work',{provider:'work'})],null,'all',now).length,0);assert.deepEqual(waitingSessions([session('duplicate',{activity:'neutral',activeTools:{}}),session('duplicate',{activity:'editing'})],null,now),[]);});
test('SSR makes all unknown counts and manual associations explicit without source summary or effects',()=>{const s=session(),html=renderToStaticMarkup(createElement(SessionSpatialEvidence,{sessionId:'s',sessions:[s],board:undefined,events:[],observing:false}));assert.match(html,/가용성 · 자식 수명/);assert.match(html,/人|사람 수/);assert.match(html,/실제 동시 실행 수가 아닙니다/);assert.match(html,/연결 미확인/);assert(!html.includes('private-canary'));});
