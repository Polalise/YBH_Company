import type {Point} from './geometry.ts';

// The authored sleeve-to-floor span is .406u. Never scale a limb to a prop.
export const armLengths={upper:.18,fore:.17};
// Interpolate angle and radius so a reaching paw goes around the shoulder,
// never straight through it (which would flip the elbow at a folded joint).
export function arcReach(shoulder:Point,from:Point,to:Point,t:number):Point{
 const ax=from.x-shoulder.x,ay=from.y-shoulder.y,bx=to.x-shoulder.x,by=to.y-shoulder.y;
 const start=Math.atan2(ay,ax),end=Math.atan2(by,bx),turn=Math.atan2(Math.sin(end-start),Math.cos(end-start));
 const radius=Math.hypot(ax,ay)*(1-t)+Math.hypot(bx,by)*t,angle=start+turn*t;
 return{x:shoulder.x+Math.cos(angle)*radius,y:shoulder.y+Math.sin(angle)*radius};
}
export function solveArm(shoulder:Point,goal:Point,unit:number,side:number){
 const upper=armLengths.upper*unit,fore=armLengths.fore*unit;
 const dx=goal.x-shoulder.x,dy=goal.y-shoulder.y,requested=Math.hypot(dx,dy);
 const distance=Math.max(Math.abs(upper-fore)+unit*.005,Math.min(upper+fore-unit*.005,requested));
 const ux=requested>1e-9?dx/requested:0,uy=requested>1e-9?dy/requested:1;
 const along=(upper*upper-fore*fore+distance*distance)/(2*distance),bend=Math.sqrt(Math.max(0,upper*upper-along*along));
 const hand={x:shoulder.x+ux*distance,y:shoulder.y+uy*distance};
 const elbow={x:shoulder.x+ux*along-uy*bend*side,y:shoulder.y+uy*along+ux*bend*side};
 return{shoulder,elbow,hand,upper:upper/unit,fore:fore/unit,clamped:requested>upper+fore-unit*.005+1e-9,folded:requested<Math.abs(upper-fore)+unit*.005-1e-9};
}
