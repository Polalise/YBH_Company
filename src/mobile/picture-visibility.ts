// Lazy images that sit off-screen or inside a display:none panel never start loading, so the 10 second load timeout
// must only begin once the browser can actually fetch them. 1250px matches the distance at which browsers start lazy loads.
export const LAZY_ROOT_MARGIN='1250px';
type Observe={new(callback:(entries:{isIntersecting:boolean}[])=>void,options?:{rootMargin?:string}):{observe(el:Element):void;disconnect():void}};
/** Runs `start` once `el` is near the viewport and returns a cleanup that releases the observer and whatever `start` returned. Without an observer (or element) it starts immediately. */
export function startWhenVisible(el:Element|null|undefined,start:()=>()=>void,Observer:Observe|undefined=(globalThis as {IntersectionObserver?:Observe}).IntersectionObserver):()=>void{
 if(!el||!Observer)return start();
 let stop:(()=>void)|undefined,done=false;
 const observer=new Observer(entries=>{if(done||!entries.some(e=>e.isIntersecting))return;done=true;observer.disconnect();stop=start();},{rootMargin:LAZY_ROOT_MARGIN});
 observer.observe(el);
 return()=>{done=true;observer.disconnect();stop?.();stop=undefined;};
}
