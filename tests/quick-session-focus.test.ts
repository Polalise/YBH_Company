import {test} from 'node:test';import assert from 'node:assert/strict';import type {Session} from '../shared/contracts.ts';import {searchQuickSessions,type QuickSessionContext} from '../src/session-quick-find.ts';import {queueQuickSessionFocus,type QuickSessionFocusHost} from '../src/quick-session-focus.ts';import type {NavigationCancelEvent} from '../src/navigation-focus.ts';
import {projectWorkbenchRows} from '../src/project-workbench.ts';
function fixture(mobile=false){const source=[{id:'s0',provider:'codex',projectId:'p0',title:'first'},{id:'s1',provider:'claude',projectId:'p0',title:'second'}] as Session[],scope={workspace:'F:/fixture',projectId:'all',officeQuery:'',listProvider:'all' as const},ctx:QuickSessionContext={source,listed:source,scope,enabled:true,mobile,composing:false,selectedId:'s0'},target=searchQuickSessions(source,source,scope,'s1').rows[0],trigger={} as HTMLElement,node={} as HTMLElement,other={} as HTMLElement,state={active:trigger as Element|null,focused:true,available:true,found:true,visible:true,blocked:false,prepares:0,focuses:0,scrolls:0},frames=new Map<number,()=>void>(),listeners=new Map<NavigationCancelEvent,(e:Event)=>void>();let seq=0;node.focus=()=>{state.active=node;state.focuses++;};node.scrollIntoView=()=>{state.scrolls++;};const host:QuickSessionFocusHost={frame:cb=>{frames.set(++seq,cb);return seq;},cancelFrame:id=>{frames.delete(id);},listen:(kind,cb)=>{listeners.set(kind,cb);return()=>{listeners.delete(kind);};},active:()=>state.active,focused:()=>state.focused,available:()=>state.available,visible:()=>state.visible,blocked:()=>state.blocked,find:()=>state.found?node:undefined};const prepare=()=>{state.prepares++;ctx.selectedId=target.id;};return {source,ctx,target,trigger,node,other,state,frames,listeners,host,prepare,tick:()=>{const next=frames.entries().next().value;if(next){frames.delete(next[0]);next[1]();}}};}
const request=(f:ReturnType<typeof fixture>)=>queueQuickSessionFocus(f.target,f.trigger,()=>f.ctx,f.prepare,f.host);
test('explicit selection happens once, then matching detail focuses on both surfaces without source mutation',()=>{for(const mobile of [false,true]){const f=fixture(mobile),before=structuredClone(f.source),r=request(f);assert(r.accepted);assert.equal(f.state.prepares,1);assert.equal(f.ctx.selectedId,'s1');assert.equal(f.state.focuses,0);assert.equal(f.listeners.size,8);f.tick();assert.equal(f.state.focuses,1);assert.equal(f.state.scrolls,1);assert.equal(f.state.active,f.node);assert.equal(f.listeners.size,0);assert.deepEqual(f.source,before);r.cancel();assert.equal(f.state.focuses,1);}});
test('invalid source/context/IME/hidden trigger/unfocused initial activation never selects or queues focus',()=>{for(const mode of ['source','list','scope','disabled','ime','hidden','unfocused'] as const){const f=fixture();if(mode==='source')f.ctx.source=[];if(mode==='list')f.ctx.listed=[];if(mode==='scope')f.ctx.scope={...f.ctx.scope,officeQuery:'changed'};if(mode==='disabled')f.ctx.enabled=false;if(mode==='ime')f.ctx.composing=true;if(mode==='hidden')f.state.available=false;if(mode==='unfocused')f.state.focused=false;assert(!request(f).accepted);assert.equal(f.state.prepares,0);assert.equal(f.ctx.selectedId,'s0');assert.equal(f.frames.size,0);assert.equal(f.listeners.size,0);}});
test('detail waits at most two frames and never restores or substitutes a selection when absent',()=>{const f=fixture(true);f.state.found=false;request(f);f.tick();assert.equal(f.frames.size,1);f.state.found=true;f.tick();assert.equal(f.state.focuses,1);const absent=fixture();absent.state.found=false;request(absent);absent.tick();absent.tick();assert.equal(absent.state.focuses,0);assert.equal(absent.ctx.selectedId,'s1');assert.equal(absent.frames.size,0);assert.equal(absent.listeners.size,0);});
test('each existing cancellation event releases only pending focus and preserves the users later selection',()=>{for(const kind of ['pointerdown','focusin','input','beforeinput','compositionstart','resize','blur','visibilitychange'] as const){const f=fixture();request(f);f.ctx.selectedId='user-later';f.state.active=f.other;f.listeners.get(kind)?.({type:kind,target:f.other} as unknown as Event);f.tick();assert.equal(f.ctx.selectedId,'user-later');assert.equal(f.state.active,f.other);assert.equal(f.state.focuses,0,kind);assert.equal(f.state.prepares,1,kind);assert.equal(f.frames.size,0);assert.equal(f.listeners.size,0);}});
test('late source/label/list/scope/connection/surface/focus/IME changes and blocked detail cancel without fallback',()=>{for(const mode of ['source','label','list','scope','disabled','mobile','focus','ime','hidden','unfocused','blocked','invisible','selection'] as const){const f=fixture();request(f);if(mode==='source')f.ctx.source=[];if(mode==='label')f.ctx.source=f.ctx.source.map(s=>s.id==='s1'?{...s,title:'changed'}:s);if(mode==='list')f.ctx.listed=[];if(mode==='scope')f.ctx.scope={...f.ctx.scope,workspace:'F:/new'};if(mode==='disabled')f.ctx.enabled=false;if(mode==='mobile')f.ctx.mobile=true;if(mode==='focus')f.state.active=f.other;if(mode==='ime')f.ctx.composing=true;if(mode==='hidden')f.state.available=false;if(mode==='unfocused')f.state.focused=false;if(mode==='blocked')f.state.blocked=true;if(mode==='invisible')f.state.visible=false;if(mode==='selection')f.ctx.selectedId='s0';f.tick();f.tick();assert.equal(f.state.focuses,0,mode);assert.equal(f.state.prepares,1,mode);assert.equal(f.frames.size,0);assert.equal(f.listeners.size,0);}});
test('explicit cancellation and refused/throwing selection preparation clean up without later focus',()=>{const f=fixture(),r=request(f);r.cancel();r.cancel();f.tick();assert.equal(f.state.focuses,0);assert.equal(f.ctx.selectedId,'s1');assert.equal(f.listeners.size,0);for(const prepare of [()=>false,()=>{throw Error('fixture refusal')}]){const x=fixture(),result=queueQuickSessionFocus(x.target,x.trigger,()=>x.ctx,prepare,x.host);assert(!result.accepted);assert.equal(x.ctx.selectedId,'s0');assert.equal(x.listeners.size,0);assert.equal(x.frames.size,0);}});

test('a workbench row with stored staff whitespace opens its own detail on either surface and rechecks duplicates',()=>{
 for(const mobile of [false,true]){
  const f=fixture(mobile);
  f.source[0].manualProfile={id:'e0',name:'수동 직원',role:'',source:'manual'};
  f.source[1].manualProfile={id:'e1',name:'수동\t\n직원',role:'',source:'manual'};
  const row=projectWorkbenchRows(f.ctx.source,f.ctx.listed,'all').find(session=>session.id==='s1');
  assert(row);
  const target=searchQuickSessions(f.ctx.source,[row],f.ctx.scope,'').rows[0];
  assert.equal(target?.id,'s1');
  assert.equal(target.label,'수동 직원');
  const open=()=>queueQuickSessionFocus(target,f.trigger,()=>f.ctx,()=>{f.state.prepares++;f.ctx.selectedId=target.id;},f.host);
  const duplicate={...row,provider:'codex' as const,projectId:'p1'};
  f.ctx.source=[...f.source,duplicate];
  assert(!open().accepted);
  assert.equal(f.ctx.selectedId,'s0');
  f.ctx.source=f.source;
  assert(open().accepted);
  assert.equal(f.ctx.selectedId,'s1');
  f.ctx.source=[...f.source,duplicate];
  f.tick();
  assert.equal(f.state.focuses,0);
  f.ctx.source=f.source;
  assert(open().accepted);
  f.tick();
  assert.equal(f.state.focuses,1);
  assert.equal(f.ctx.selectedId,'s1');
 }
});
