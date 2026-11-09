export type Camera={zoom:number;x:number;y:number};
export type CameraFocusScope={selected:string|null;view:string;sessions:readonly {id:string}[];camera:Camera};
export function takeCameraRequest(ref:{current:CameraFocusScope|null}):CameraFocusScope|null {const request=ref.current;ref.current=null;return request;}
export function canFocusSelection(source:readonly {id:string}[],visible:readonly {id:string}[],selected:string|null):boolean {
 return !!selected&&source.filter(s=>s.id===selected).length===1&&visible.filter(s=>s.id===selected).length===1;
}
// A pending explicit request never follows a changed selection, source, view or manual camera.
export function selectionCamera(request:CameraFocusScope,current:CameraFocusScope,visible:readonly {id:string}[],point:{x:number;y:number}|undefined,size:{width:number;height:number}):Camera|null {
 if(request.selected!==current.selected||request.view!==current.view||request.sessions!==current.sessions||request.camera!==current.camera||!canFocusSelection(current.sessions,visible,current.selected)||!point)return null;
 if(![point.x,point.y,size.width,size.height,current.camera.zoom,current.camera.x,current.camera.y].every(Number.isFinite)||size.width<=40||size.height<=100)return null;
 const x=current.camera.x+size.width/2-point.x,y=current.camera.y+size.height/2-point.y;
 return Number.isFinite(x)&&Number.isFinite(y)?{zoom:current.camera.zoom,x:Math.max(-2000,Math.min(2000,x)),y:Math.max(-2000,Math.min(2000,y))}:null;
}
