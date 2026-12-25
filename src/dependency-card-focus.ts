import {browserQuickTaskHost,focusQuickTask,type QuickTaskFocusHost} from './quick-task-focus.ts';
import {canFocusDependencyCard,type DependencyCardTarget} from './dependency-card-targets.ts';
import type {QuickTaskContext} from './task-quick-find.ts';
export type DependencyCardFocusHost=QuickTaskFocusHost&{rootMatches:(request:Pick<DependencyCardTarget,'root'>,trigger:HTMLElement)=>boolean};
export function browserDependencyCardHost():DependencyCardFocusHost{return {...browserQuickTaskHost(),rootMatches:(request,trigger)=>{const root=trigger.closest<HTMLElement>('article.task-row'),board=trigger.closest<HTMLElement>('section.task-board');if(!root||!board||!root.parentElement?.classList.contains('task-list'))return false;const matches=[...board.querySelectorAll<HTMLElement>(':scope>.task-list>article.task-row')].filter(n=>n.dataset.taskId===request.root.id);return matches.length===1&&matches[0]===root&&root.id===request.root.scope.idPrefix+'task-'+request.root.id&&root.dataset.taskRevision===String(request.root.taskRevision)&&board.dataset.taskBoardRevision===String(request.root.boardRevision)&&board.dataset.taskView===request.root.scope.projectId;}};}
/** Synchronous explicit focus only: no selection, reveal, editor or pending retry. */
export function focusDependencyCard(request:DependencyCardTarget,trigger:HTMLElement,getCurrent:()=>QuickTaskContext,host:DependencyCardFocusHost=browserDependencyCardHost()){
 const current=getCurrent();return canFocusDependencyCard(request,current)&&host.rootMatches(request,trigger)&&focusQuickTask(request.target,trigger,()=>current,host);
}
