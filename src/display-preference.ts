export type DisplayMode='full'|'light'|'widget';
export interface DisplayPreference {version:1;mode:DisplayMode;powerSave:boolean}
export const DISPLAY_PREFERENCE_KEY='devspace-office-display/v1';
export const DEFAULT_DISPLAY:DisplayPreference={version:1,mode:'full',powerSave:false};
export function readDisplayPreference(raw:string|null):DisplayPreference {if(raw===null||raw.length>1024)return {...DEFAULT_DISPLAY};try{const p=JSON.parse(raw);if(p&&Object.keys(p).sort().join(',')==='mode,powerSave,version'&&p.version===1&&['full','light','widget'].includes(p.mode)&&typeof p.powerSave==='boolean')return p;}catch{}return {...DEFAULT_DISPLAY};}
