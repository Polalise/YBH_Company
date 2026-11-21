export type PageAvailability={active:boolean;reason:'foreground'|'hidden'|'offline';revision:number};
/** Coalesce platform resume bursts; source data and observation clocks are never touched here. */
export class PageResumeGate {
 private timer:ReturnType<typeof setTimeout>|undefined;private disposed=false;private last=0;private revision=0;
 constructor(private available:()=>{hidden:boolean;online:boolean},private changed:(value:PageAvailability)=>void,private clock:()=>number=Date.now){}
 pause(reason:'hidden'|'offline'){clearTimeout(this.timer);this.timer=undefined;if(!this.disposed)this.changed({active:false,reason,revision:this.revision});}
 resume(){if(this.disposed)return;const s=this.available();if(s.hidden||!s.online){this.pause(s.hidden?'hidden':'offline');return;}clearTimeout(this.timer);const wait=Math.max(100,1000-(this.clock()-this.last));this.timer=setTimeout(()=>{this.timer=undefined;const latest=this.available();if(this.disposed)return;if(latest.hidden||!latest.online){this.pause(latest.hidden?'hidden':'offline');return;}this.last=this.clock();this.changed({active:true,reason:'foreground',revision:++this.revision});},wait);}
 dispose(){this.disposed=true;clearTimeout(this.timer);this.timer=undefined;}
}
