export interface PaletteShortcut {key:string;ctrlKey:boolean;metaKey:boolean;altKey:boolean;shiftKey:boolean;repeat:boolean;isComposing:boolean;keyCode?:number;defaultPrevented?:boolean;getModifierState?:(key:string)=>boolean}
export function blocksPaletteEscape(event:Pick<PaletteShortcut,'key'|'isComposing'|'keyCode'>,composing:boolean):boolean {return event.key==='Escape'&&(composing||event.isComposing||event.keyCode===229);}
export function opensCommandPalette(event:PaletteShortcut,context:{active:boolean;enabled:boolean;composing:boolean;editable:boolean;blocked:boolean}):boolean {
 return context.active&&context.enabled&&!context.composing&&!context.editable&&!context.blocked&&!event.defaultPrevented&&!event.getModifierState?.('AltGraph')&&!event.isComposing&&event.keyCode!==229&&!event.repeat&&!event.altKey&&!event.shiftKey&&(event.ctrlKey!==event.metaKey)&&event.key.toLowerCase()==='k';
}
