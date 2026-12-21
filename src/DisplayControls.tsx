import {useState} from 'react';
import {DISPLAY_MODE_KEYS,DISPLAY_POWER_SAVE_KEY,readDisplayPreferences,type DisplayMode,type DisplaySurface} from './display-preference.ts';

export interface DisplayPreferenceControl {
 value:{mode:DisplayMode;powerSave:boolean};
 error:boolean;
 changeMode:(mode:DisplayMode)=>void;
 changePowerSave:(powerSave:boolean)=>void;
}

export function useDisplayPreference(){
 const [settings,setSettings]=useState(()=>{
  try{return readDisplayPreferences(key=>localStorage.getItem(key));}
  catch{return readDisplayPreferences(()=>null);}
 }),[error,setError]=useState(false);
 const save=(key:string,value:string)=>{
  try{localStorage.setItem(key,value);setError(false);}
  catch{setError(true);}
 };
 const changePowerSave=(powerSave:boolean)=>{
  setSettings(current=>({...current,powerSave}));
  save(DISPLAY_POWER_SAVE_KEY,String(powerSave));
 };
 const controls=(surface:DisplaySurface):DisplayPreferenceControl=>({
  value:{mode:settings.modes[surface],powerSave:settings.powerSave},error,changePowerSave,
  changeMode:mode=>{
   setSettings(current=>({...current,modes:{...current.modes,[surface]:mode}}));
   save(DISPLAY_MODE_KEYS[surface],mode);
  },
 });
 return {desktop:controls('desktop'),mobile:controls('mobile')};
}
export function DisplayControls({preference}:{preference:DisplayPreferenceControl}){
 const {value,changeMode,changePowerSave,error}=preference;
 return <section className="display-controls" aria-label="화면과 절전 설정"><label>사무실 표시<select aria-label="사무실 표시" value={value.mode} onChange={e=>changeMode(e.target.value as DisplayMode)}><option value="full">사무실 그림</option><option value="light">가벼운 지도·목록</option><option value="widget">작은 관제</option></select></label><label><input type="checkbox" checked={value.powerSave} onChange={e=>changePowerSave(e.target.checked)}/>절전 표시 · 캐릭터 반복 동작 줄이기</label><p>같은 수신 기록과 선택을 사용합니다. 표시만 바꾸며 작업 상태를 바꾸지 않습니다.</p>{error&&<p role="status">이 브라우저에 설정을 저장하지 못했습니다. 현재 화면에만 적용합니다.</p>}</section>;
}
