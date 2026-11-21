import {useState} from 'react';
import {DISPLAY_PREFERENCE_KEY,DEFAULT_DISPLAY,readDisplayPreference,type DisplayPreference} from './display-preference.ts';
export function useDisplayPreference(){
 const [value,setValue]=useState(()=>{try{return readDisplayPreference(localStorage.getItem(DISPLAY_PREFERENCE_KEY));}catch{return {...DEFAULT_DISPLAY};}}),[error,setError]=useState(false);
 return {value,error,change:(next:DisplayPreference)=>{setValue(next);try{localStorage.setItem(DISPLAY_PREFERENCE_KEY,JSON.stringify(next));setError(false);}catch{setError(true);}}};
}
export function DisplayControls({preference}:{preference:ReturnType<typeof useDisplayPreference>}){
 const {value,change,error}=preference;
 return <section className="display-controls" aria-label="화면과 절전 설정"><label>사무실 표시<select aria-label="사무실 표시" value={value.mode} onChange={e=>change({...value,mode:e.target.value as DisplayPreference['mode']})}><option value="full">사무실 그림</option><option value="light">가벼운 지도·목록</option><option value="widget">작은 관제</option></select></label><label><input type="checkbox" checked={value.powerSave} onChange={e=>change({...value,powerSave:e.target.checked})}/>절전 표시 · 캐릭터 반복 동작 줄이기</label><p>같은 수신 기록과 선택을 사용합니다. 표시만 바꾸며 작업 상태를 바꾸지 않습니다.</p>{error&&<p role="status">이 브라우저에 설정을 저장하지 못했습니다. 현재 화면에만 적용합니다.</p>}</section>;
}
