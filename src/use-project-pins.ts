import {useCallback,useRef,useState} from 'react';
import {emptyProjectPins,reconcileProjectPins,toggleProjectPin,canOpenProjectPin,type ProjectPinSnapshot} from './project-pins.ts';
export function useProjectPins(){
 const current=useRef(emptyProjectPins()),[state,setState]=useState(current.current);
 const clear=useCallback(()=>{current.current=emptyProjectPins();setState(current.current);},[]);
 const receive=useCallback((snapshot:ProjectPinSnapshot)=>{current.current=reconcileProjectPins(current.current,snapshot);setState(current.current);},[]);
 const toggle=useCallback((id:string,snapshot:ProjectPinSnapshot|undefined)=>{current.current=toggleProjectPin(current.current,id,snapshot);setState(current.current);},[]);
 const canOpen=useCallback((id:string,snapshot:ProjectPinSnapshot|undefined)=>canOpenProjectPin(current.current,id,snapshot),[]);
 return {state,clear,receive,toggle,canOpen};
}
export type ProjectPinsController=ReturnType<typeof useProjectPins>;
