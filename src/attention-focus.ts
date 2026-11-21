import {canOpenAttention} from './attention-navigation.ts';
import type {AttentionIncident} from './attention-state.ts';
import type {Session} from '../shared/contracts.ts';
import {browserNavigationHost,type NavigationFocusHost,type NavigationSurface} from './navigation-focus.ts';

export interface AttentionFocusTarget {id:string;sessionId:string;projectId:string;kind:string;workspace:string;surface:NavigationSurface}
export interface AttentionFocusContext {workspace:string;surface:NavigationSurface;incident:AttentionIncident|null;retained:readonly AttentionIncident[];sessions:readonly Pick<Session,'id'|'projectId'|'provider'>[];composing:boolean}
export type AttentionFocusHost=Pick<NavigationFocusHost,'frame'|'cancelFrame'|'listen'|'active'|'focused'|'visible'|'blocked'>&{find:(target:AttentionFocusTarget)=>HTMLElement|undefined};
export function currentAttentionFocus(target:AttentionFocusTarget,current:AttentionFocusContext){
 const incident=current.incident,retained=current.retained.filter(i=>i.id===target.id);
 return !!target.workspace&&target.workspace===current.workspace&&target.surface===current.surface&&!current.composing&&!!incident&&incident.id===target.id&&incident.sessionId===target.sessionId&&incident.projectId===target.projectId&&incident.kind===target.kind&&retained.length===1&&retained[0].sessionId===target.sessionId&&retained[0].projectId===target.projectId&&retained[0].kind===target.kind&&canOpenAttention(retained[0],current.sessions);
}
export function browserAttentionFocusHost():AttentionFocusHost{
 const host=browserNavigationHost();return {...host,find:target=>{
  const root=document.querySelector(target.surface==='mobile'?'.mobile-office':'.app'),nodes=[...(root?.querySelectorAll<HTMLElement>('.attention-evidence')||[])];if(nodes.length!==1)return;
  const node=nodes[0];return node.tagName==='SECTION'&&node.getAttribute('tabindex')==='-1'&&node.dataset.attentionIncident===target.id&&node.dataset.attentionSession===target.sessionId&&host.visible(node)&&!host.blocked(node)?node:undefined;
 }};
}
/** One explicit open, never a responsive/snapshot focus restoration. */
export function queueAttentionEvidenceFocus(target:AttentionFocusTarget,origin:Element|null,getCurrent:()=>AttentionFocusContext,host:AttentionFocusHost=browserAttentionFocusHost()){
 if(!origin||!host.focused()||host.active()!==origin||!currentAttentionFocus(target,getCurrent()))return {accepted:false,cancel:()=>{}};
 let done=false,frame=0,attempts=0;const stops:(()=>void)[]=[];
 const cancel=()=>{if(done)return;done=true;if(frame)host.cancelFrame(frame);for(const stop of stops)stop();};
 for(const kind of ['pointerdown','focusin','input','beforeinput','compositionstart','resize','blur','visibilitychange'] as const)stops.push(host.listen(kind,cancel));
 const step=()=>{frame=0;if(done)return;if(!host.focused()||host.active()!==origin||!currentAttentionFocus(target,getCurrent())){cancel();return;}const node=host.find(target);if(!node&&++attempts<2){frame=host.frame(step);return;}cancel();if(node&&host.visible(node)&&!host.blocked(node)){node.focus({preventScroll:true});node.scrollIntoView({block:'nearest',behavior:'instant'});}};
 frame=host.frame(step);return {accepted:true,cancel};
}
