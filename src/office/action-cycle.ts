import type {Session} from '../../shared/contracts.ts';
import type {Station} from './layout.ts';
import {recentActivity} from '../office-state.ts';
import {contactBinding,type ContactAction} from './contact-rig.ts';

export type WorkMode='wait'|'view'|'operate';
export type WorkPhase='idle'|'scan'|'reach'|'contact'|'check'|'return'|'release'|'brew'|'take'|'hold';
export type WorkFrame={mode:WorkMode;phase:WorkPhase;action:ContactAction|'monitor';label:string;reach:number;book:number;cup:number;reaction:number;look:number;progress:number};
const verbs:Record<ContactAction|'monitor',string>={type:'입력 중',read:'자료 읽는 중',draw:'그리는 중',board:'보드 작성 중',shelf:'자료 찾는 중',rack:'랙 점검 중',search:'검색 화면 조작 중',coffee:'커피 준비 중',monitor:'화면 확인 중'};
export function workMode(session:Session,station:Station,observing=true):WorkMode{
 const eligible=observing&&session.phase==='active'&&recentActivity(session)&&Object.keys(session.activeTools).length>0;
 if(!eligible)return 'wait';
 if(station.id==='console'||station.use==='read'||session.activity==='input')return 'view';
 return contactBinding('',station)?'operate':'wait';
}
const smooth=(t:number)=>{const n=Math.max(0,Math.min(1,t));return n*n*(3-2*n);};
export function workSeed(id:string){let hash=2166136261;for(const c of id)hash=Math.imul(hash^c.charCodeAt(0),16777619);return hash>>>0;}
export function workFrame(action:ContactAction|'monitor',mode:WorkMode,seconds:number,reduced=false,seed=0):WorkFrame{
 const f:WorkFrame={mode,phase:'idle',action,label:mode==='wait'?'대기 · 활동 확인 대기':`${mode==='view'?'열람':'조작'} · ${verbs[action]}`,reach:0,book:0,cup:0,reaction:0,look:0,progress:0};
 if(mode==='wait')return f;
 if(mode==='view'){f.label='열람 · '+(action==='board'?'보드 확인 중':action==='read'||action==='shelf'?'자료 읽는 중':'화면 확인 중');f.phase='scan';f.reach=reduced?.62:.62*smooth(Math.max(0,Math.sin(seconds*.65)));f.look=reduced?0:Math.sin(seconds*.85)*.045;f.reaction=reduced?.35:(Math.sin(seconds*.7)+1)/2;return f;}
 if(reduced)return{...f,phase:'contact',reach:1,reaction:.35};
 const duration=(action==='shelf'?7.4:action==='coffee'?8.2:action==='rack'?4.5:action==='board'?4.8:3.6)*(1+(seed%7)*.025),t=(seconds%duration)/duration;
 f.progress=t;f.look=Math.sin(seconds*.9)*.018;
 if(action==='shelf'){
  if(t<.15){f.phase='reach';f.reach=smooth(t/.15);}
  else if(t<.32){f.phase='contact';f.reach=1;f.book=smooth((t-.15)/.17);}
  else if(t<.65){f.phase='check';f.reach=1;f.book=1;f.look=Math.sin(seconds*1.2)*.04;}
  else if(t<.85){f.phase='return';f.reach=1;f.book=1-smooth((t-.65)/.2);}
  else{f.phase='release';f.reach=1-smooth((t-.85)/.15);}
 }else if(action==='coffee'){
  if(t<.12){f.phase='reach';f.reach=smooth(t/.12);}
  else if(t<.24){f.phase='contact';f.reach=1;f.reaction=(Math.sin(seconds*12)+1)/2;}
  else if(t<.55){f.phase='brew';f.reach=1-smooth((t-.24)/.12);f.reaction=(t-.24)/.31;}
  else if(t<.6){f.phase='take';f.reach=smooth((t-.55)/.05);}
  else if(t<.7){f.phase='take';f.reach=1;f.cup=smooth((t-.6)/.1);}
  else if(t<.83){f.phase='hold';f.reach=1;f.cup=1;}
  else if(t<.94){f.phase='return';f.reach=1;f.cup=1-smooth((t-.83)/.11);}
  else{f.phase='release';f.reach=1-smooth((t-.94)/.06);}
 }else{
  if(t<.2){f.phase='reach';f.reach=smooth(t/.2);}
  else if(t<.5){f.phase='contact';f.reach=1;f.reaction=(Math.sin(seconds*13)+1)/2;}
  else if(t<.7){f.phase='release';f.reach=1-smooth((t-.5)/.2);}
  else{f.phase='check';f.reaction=.15;f.look=Math.sin(seconds*1.1)*.04;}
 }
 if(action==='shelf'&&f.phase==='check')f.label='열람 · 꺼낸 자료 읽는 중';
 if(action==='shelf'&&f.phase==='return')f.label='조작 · 자료 되돌려 놓는 중';
 if(action==='coffee'&&f.phase==='brew')f.label='조작 · 커피 추출 기다리는 중';
 if(action==='coffee'&&['take','hold','return'].includes(f.phase))f.label='조작 · 컵 확인 중';
 return f;
}
export class WorkClocks{
 private clocks=new Map<string,{key:string;seconds:number}>();
 sample(id:string,key:string,dt:number,animate:boolean){let c=this.clocks.get(id);if(!c||c.key!==key){c={key,seconds:0};this.clocks.set(id,c);}if(animate)c.seconds+=Math.max(0,Math.min(.05,dt));return c.seconds;}
 retain(ids:Set<string>){for(const id of this.clocks.keys())if(!ids.has(id))this.clocks.delete(id);}
}
