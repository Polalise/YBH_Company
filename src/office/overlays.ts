import type {Point,Rect} from './geometry.ts';

export function overlaps(a:Rect,b:Rect,gap=4):boolean{
  return a.x<b.x+b.width+gap&&a.x+a.width+gap>b.x&&a.y<b.y+b.height+gap&&a.y+a.height+gap>b.y;
}
// Search a bounded screen-space grid; never put a caption over a silhouette.
// A leader preserves ownership when a crowded room needs a displaced caption.
export function placeOverlay(anchor:Point,width:number,height:number,blocked:Rect[],bounds:Rect):Rect|null{
  for(let radius=0;radius<Math.max(bounds.width,bounds.height);radius+=8){
    const offsets=radius===0?[{x:0,y:0}]:[{x:0,y:radius},{x:radius,y:0},{x:-radius,y:0},{x:0,y:-radius},
      {x:radius,y:radius},{x:-radius,y:radius},{x:radius,y:-radius},{x:-radius,y:-radius}];
    for(const d of offsets){const r={x:anchor.x-width/2+d.x,y:anchor.y-height/2+d.y,width,height};
      if(r.x>=bounds.x&&r.y>=bounds.y&&r.x+width<=bounds.x+bounds.width&&r.y+height<=bounds.y+bounds.height&&!blocked.some(b=>overlaps(r,b)))return r;
    }
  }
  return null;
}

// Names stay attached to the floor. Offscreen or occluded names are omitted,
// never dragged to an unrelated screen edge or a free spot in another room.
export function anchoredOverlay(anchor:Point,width:number,height:number,blocked:Rect[],bounds:Rect):Rect|null{
  const r={x:anchor.x-width/2,y:anchor.y-height/2,width,height};
  return r.x<bounds.x||r.y<bounds.y||r.x+width>bounds.x+bounds.width||r.y+height>bounds.y+bounds.height||blocked.some(b=>overlaps(r,b))?null:r;
}
