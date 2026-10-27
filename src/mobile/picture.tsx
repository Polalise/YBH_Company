import {useEffect,useRef,useState} from 'react';
import {Users} from 'lucide-react';
export function Picture({src,alt,className,retry,onError}:{src:string;alt:string;className:string;retry:number;onError:()=>void}){
 const [failed,setFailed]=useState(false),element=useRef<HTMLImageElement>(null),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),reported=useRef(false),report=useRef(onError);report.current=onError;
 const fail=()=>{if(reported.current)return;reported.current=true;clearTimeout(timer.current);if(element.current)element.current.src='';setFailed(true);report.current();};
 useEffect(()=>{reported.current=false;setFailed(false);if(element.current?.complete){if(element.current.naturalWidth)return;fail();return;}timer.current=setTimeout(fail,10000);return()=>clearTimeout(timer.current);},[src,retry]);
 return failed?<span className={`${className} mo-picture-fallback`} role={alt?'img':undefined} aria-label={alt||undefined}>{alt&&<Users aria-hidden="true"/>}</span>:<img ref={element} className={className} src={retry?`${src}?retry=${retry}`:src} alt={alt} decoding="async" onLoad={()=>clearTimeout(timer.current)} onError={fail}/>;
}
