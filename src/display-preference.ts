export type DisplayMode='full'|'light'|'widget';
export interface DisplayPreference {version:1;mode:DisplayMode;powerSave:boolean}
export type DisplaySurface='desktop'|'mobile';
export const DISPLAY_PREFERENCE_KEY='devspace-office-display/v1';
export const DISPLAY_MODE_KEYS:Record<DisplaySurface,string>={
 desktop:DISPLAY_PREFERENCE_KEY+':desktop',
 mobile:DISPLAY_PREFERENCE_KEY+':mobile',
};
export const DISPLAY_POWER_SAVE_KEY=DISPLAY_PREFERENCE_KEY+':power-save';
export const DEFAULT_DISPLAY:DisplayPreference={version:1,mode:'full',powerSave:false};
const isDisplayMode=(mode:unknown):mode is DisplayMode=>mode==='full'||mode==='light'||mode==='widget';

export function readDisplayPreference(raw:string|null):DisplayPreference {
 if(raw!==null&&raw.length<=1024)try{
  const record=JSON.parse(raw);
  if(record?.version===1&&Object.keys(record).sort().join(',')==='mode,powerSave,version'&&
     isDisplayMode(record.mode)&&typeof record.powerSave==='boolean')return record;
 }catch{/* Use the default on invalid saved settings. */}
 return {...DEFAULT_DISPLAY};
}

export function readDisplayPreferences(read:(key:string)=>string|null){
 const legacy=readDisplayPreference(read(DISPLAY_PREFERENCE_KEY));
 const desktop=read(DISPLAY_MODE_KEYS.desktop),mobile=read(DISPLAY_MODE_KEYS.mobile),powerSave=read(DISPLAY_POWER_SAVE_KEY);
 return {
  modes:{desktop:isDisplayMode(desktop)?desktop:legacy.mode,mobile:isDisplayMode(mobile)?mobile:legacy.mode},
  powerSave:powerSave==='true'||(powerSave!=='false'&&legacy.powerSave),
 };
}
