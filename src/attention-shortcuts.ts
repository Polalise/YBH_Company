export interface AttentionOpenOptions {focus?:'navigation'}
export interface AttentionShortcutKey {key:string;ctrlKey:boolean;altKey:boolean;metaKey:boolean;shiftKey:boolean;altGraph:boolean;isComposing:boolean;legacyKeyCode:number;repeat:boolean;defaultPrevented:boolean}
export interface AttentionShortcutContext {focusedButton:boolean;blockedSurface:boolean;composing:boolean;listOpen:boolean;hasTargets:boolean}
/** Logical key only: never physical KeyN/KeyP while another script/IME is active. */
export function attentionShortcutDirection(key:AttentionShortcutKey,context:AttentionShortcutContext):'next'|'previous'|undefined{
 if(!context.focusedButton||context.blockedSurface||context.composing||!context.listOpen||!context.hasTargets||key.defaultPrevented||key.repeat||key.isComposing||key.legacyKeyCode===229||key.ctrlKey||key.altKey||key.metaKey||key.shiftKey||key.altGraph)return;
 if(key.key==='n'||key.key==='N')return 'next';if(key.key==='p'||key.key==='P')return 'previous';
}
