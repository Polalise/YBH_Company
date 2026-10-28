export type Point={x:number;y:number};
export type Box=Point&{width:number;height:number};
export type Item=Point&{id:string;key:string;role:string;dx?:number;dy?:number;scale?:number;flip?:boolean;depth?:number;support?:string;pivot?:[number,number]};
export type Obstacle=Box&{id:string};
export type Station={id:string;label:string;at:Point;approach:Point;owner?:string;pose:'type'|'read'|'sit'|'stand';facing:'se'|'sw'|'ne'|'nw';dx?:number;dy?:number};
export type Study={id:string;name:string;intent:string;size:[number,number];items:Item[];obstacles:Obstacle[];stations:Station[];entry:Point;notes:string};
const point=(x:number,y:number)=>({x,y});
function room(id:string,name:string,size:[number,number],intent:string,notes:string):Study{return{id,name,size,intent,notes,items:[],obstacles:[],stations:[],entry:point(.45,size[1]-.3)};}
function add(r:Study,id:string,key:string,x:number,y:number,role:string,extra:Partial<Item>={}){const item={id,key,x,y,role,...extra};r.items.push(item);return item;}
function furniture(r:Study,id:string,name:string,x:number,y:number,role:string,extra:Partial<Item>={}){return add(r,id,`furniture/${name}-v1`,x,y,role,extra);}
function block(r:Study,id:string,x:number,y:number,width:number,height:number){r.obstacles.push({id,x,y,width,height});}
function cabinet(r:Study,id:string,x:number,y:number,books=false){furniture(r,id,books?'low-bookcase':'low-cabinet',x,y,books?'서가':'수납장',books?{scale:.75}:{});block(r,id,x-.3,y-1.0,.6,2.0);}
function plant(r:Study,x:number,y:number){const id='plant-'+r.items.length;furniture(r,id,'plant',x,y,'식재');block(r,id,x-.22,y-.22,.44,.44);}
function board(r:Study,x:number,y:number,label:string){const id='board';add(r,id,'study/mobile-board',x,y,'낮은 작업 높이의 이동식 보드',{scale:.6});block(r,id,x-.72,y-.192,1.44,.384);r.stations.push({id:'board-check',label,at:point(x,y+.45),approach:point(x,y+1.4),pose:'stand',facing:'ne'});}
function desk(r:Study,id:string,x:number,y:number,mode:'read'|'type'|'design'='type'){
 const reading=mode==='read',depth=x+y;
 furniture(r,id,reading?'reading-desk':'developer-desk',x,y,reading?'독서·검토 책상':mode==='design'?'제작 책상':'컴퓨터 책상',{depth});
 block(r,id,x-1.05,y-1.3,1.8,1.3);
 // Centre the chair on the long, open working edge. The native desk/monitor
 // face the near side; their user must face away from the camera (NE).
 const cx=x-.15,cy=y+.6,chair=id+'-chair';
 furniture(r,chair,reading?'contact-chair-reading':'contact-chair-task',cx,cy,'사용 가능한 작업 의자',{flip:true,depth:cx+cy+.02});
 block(r,chair,cx-.34,cy-.34,.68,.68);
 if(mode==='design')add(r,id+'-display','study/pen-display',x,y,'펜 디스플레이와 스타일러스',{dx:-.05,dy:-.65,depth:depth+.01,support:id});
 else{
  furniture(r,id+'-upper',reading?'desk-lamp':'monitor',x,y,reading?'독서 조명':'모니터',{dx:20/64,dy:-(reading?72:88)/64,depth:depth+.01,support:id});
  furniture(r,id+'-lower',reading?'open-book':'keyboard-mouse',x,y,reading?'자료':'키보드·마우스',{dx:reading?-.22:-.06,dy:reading?-.55:-.65,depth:depth+.02,support:id});
 }
 r.stations.push({id,label:reading?'자료 확인':mode==='design'?'펜 디스플레이 제작':'컴퓨터 작업',at:point(cx,cy),approach:point(cx-.8,cy+.05),owner:chair,pose:reading?'read':mode==='design'?'sit':'type',facing:'ne',dx:.25,dy:reading?-.61:-.79});
}
function round(r:Study,x:number,y:number,compact=false){
 // Source bottom-centre was the front edge of the footprint. The measured
 // floor centre is (511.5,600), so chairs share an actual table-centre anchor.
 const half=compact?.6:1.05;
 add(r,'round-table','floor/central-round-table-v3',x,y,compact?'낮은 대기 테이블':'원탁',{scale:compact?.5:.9,pivot:[511.5,600],depth:x+y});
 block(r,'round-table',x-half,y-half,half*2,half*2);
 const seats=[{x:x-1.35,y,front:true,flip:false,facing:'se' as const},{x,y:y-1.35,front:true,flip:true,facing:'sw' as const},{x:x+1.35,y,front:false,flip:false,facing:'nw' as const},{x,y:y+1.35,front:false,flip:true,facing:'ne' as const}];
 for(const [i,s]of seats.entries()){
  const id='round-seat-'+(i+1);add(r,id,'furniture/contact-meeting-stool-v1',s.x,s.y,'등받이에 몸이 가리지 않는 원탁 좌석',{flip:s.flip,depth:s.x+s.y-.02});
  block(r,id,s.x-.3,s.y-.3,.6,.6);
  r.stations.push({id,label:compact?'대기 좌석 '+(i+1):'원탁 자리 '+(i+1),at:point(s.x,s.y),approach:point(x+(s.x-x)*1.6,y+(s.y-y)*1.6),owner:id,pose:'sit',facing:s.facing,dx:0,dy:s.front?-.48:-.59});
 }
}
function loungeSeat(r:Study,id:string,x:number,y:number,flip:boolean,approach:Point){
 add(r,id,'study/lounge-chair',x,y,'안락의자',{flip});block(r,id,x-.4,y-.4,.8,.8);
 r.stations.push({id,label:flip?'대화·대기 좌석 2':'대화·대기 좌석 1',at:point(x,y),approach,owner:id,pose:'sit',facing:flip?'sw':'se',dx:flip?-.06:.06,dy:-.2});
}
function build():Study[]{
 const out:Study[]=[];
 let r=room('reading','자료실',[7.5,6.5],'왼쪽 서가와 두 독서석을 분리하고 중앙 접근로를 확보','독립 서가 2 · 독서석 2 · 서가 접근점');
 cabinet(r,'shelf-1',.8,1.5,true);cabinet(r,'shelf-2',.8,4.1,true);desk(r,'read-1',4.1,2.2,'read');desk(r,'read-2',6.4,4.6,'read');plant(r,6.5,.7);
 r.stations.push({id:'shelf',label:'자료 찾기',at:point(1.35,3.8),approach:point(1.9,4.2),pose:'stand',facing:'nw'});out.push(r);
 r=room('editing','개발실',[7.2,5.8],'엇갈린 두 개발석과 수납 사이에 실제 접근 공간 확보','개발석 2 · 수납 1 · 독립 접근 경로');
 cabinet(r,'storage',.8,1.1);desk(r,'dev-1',3.2,2.3);desk(r,'dev-2',6.4,4);plant(r,6.6,.8);out.push(r);
 r=room('input','사용자 자리',[6.5,5.8],'브리핑 작업석과 지지대가 있는 요청 보드를 분리','브리핑 작업석 · 요청 보드 · 전면 전달 공간');
 desk(r,'briefing',5.4,3.5);board(r,2,1.1,'요청·선택 확인');cabinet(r,'storage',.7,3.5);plant(r,5.7,.7);out.push(r);
 r=room('planning','회의실',[6.8,6.4],'한 중심에 맞춘 원탁 네 자리와 독립 계획 보드','원탁 4석 · 계획 보드 · 각 자리 접근점');
 round(r,3.25,3.45);board(r,5.1,.9,'계획 보드 확인');out.push(r);
 r=room('searching','정보검색실',[6.5,5.8],'검색 키오스크와 참고 서가를 분리한 조사 공간','검색 키오스크 · 참고 서가 · 자료 확인석');
 // The pivot is the front floor edge, not the footprint centre. Keep the
 // plinth behind it so the body can approach the actual touch surface.
 add(r,'kiosk','furniture/contact-kiosk-v1',2,2.3,'측면에서 접근하는 낮은 검색 화면',{scale:.87,flip:true});block(r,'kiosk',1.65,1.9,.42,.6);
 r.stations.push({id:'search',label:'키오스크 검색',at:point(2.32,2),approach:point(2.7,2.8),pose:'stand',facing:'nw'});
 cabinet(r,'reference',5.5,1.5,true);desk(r,'reference-read',5.4,4.4,'read');out.push(r);
 r=room('executing','서버실',[8,6.8],'랙 점검·컴퓨터 작업·정비·모니터링의 여섯 지점을 구분','컴퓨터 2 · 랙 점검 2 · 정비 · 모니터링');
 desk(r,'computer-1',7,2.1);desk(r,'computer-2',7,4.8);
 for(const [i,x]of [1.2,3.6].entries()){
  const id='rack-'+(i+1);furniture(r,id,'server-rack',x,2,'서버 랙');block(r,id,x-.45,1.55,.9,.9);r.stations.push({id,label:'서버 랙 점검 '+(i+1),at:point(x+.7,2),approach:point(x+.9,2.7),pose:'stand',facing:'nw'});
 }
 cabinet(r,'bench',1.2,5);cabinet(r,'console',3.6,5);
 r.items.find(i=>i.id==='bench')!.scale=.5;
 furniture(r,'bench-prop','keyboard-mouse',1.2,5,'정비 입력 장치',{dx:.15,dy:-.03,scale:.65,flip:true,support:'bench',depth:6.21});
 furniture(r,'console-prop','monitor',3.6,5,'모니터링 화면',{dy:-.7,flip:true,support:'console',depth:8.61});
 r.stations.push({id:'bench',label:'정비 작업',at:point(1.75,5),approach:point(2.15,5.4),pose:'stand',facing:'nw'},{id:'console',label:'모니터링',at:point(4.15,5),approach:point(4.55,5.4),pose:'stand',facing:'nw'});out.push(r);
 r=room('review','검사실',[6.3,5.6],'문서 검토석과 체크리스트 보드를 연결한 검사 공간','문서 검토석 · 체크리스트 보드 · 검토 자료 수납');
 desk(r,'review-desk',3.4,3.9,'read');cabinet(r,'review-files',.8,1.4);board(r,4.7,1,'검사 결과 확인');out.push(r);
 r=room('testing','실험실',[7.7,6.4],'재현석과 실행석을 떨어뜨리고 테스트 랙과 결과 보드를 분리','재현석 · 실행석 · 테스트 랙 · 결과 보드');
 desk(r,'reproduce',3.2,2.6);desk(r,'run',6.7,4.6);board(r,5.6,.9,'테스트 결과 확인');
 furniture(r,'test-rack','server-rack',1.1,5,'테스트 랙');block(r,'test-rack',.65,4.55,.9,.9);r.stations.push({id:'rack-check',label:'테스트 랙 접근',at:point(1.8,5),approach:point(2.2,5.5),pose:'stand',facing:'nw'});out.push(r);
 r=room('meeting','공동 미팅룸',[7.2,6.8],'원탁 좌석과 공유 산출물 보드 사이의 이동을 확보','원탁 4석 · 공유 산출물 보드 · 자료 수납');
 round(r,3.3,3.6);board(r,5.7,1,'공유 산출물 확인');cabinet(r,'artifacts',.7,1.5,true);out.push(r);
 r=room('production','제작 스튜디오',[6.8,5.8],'펜 디스플레이 제작석과 독립 전시 보드를 분리','펜 디스플레이 · 전시 보드 · 결과물 수납');
 desk(r,'design-desk',3.7,4,'design');cabinet(r,'outputs',.8,1.4);board(r,5.1,1,'제작물 비교');out.push(r);
 r=room('lounge','휴게실',[6,5.6],'독립 안락의자와 커피 구역만 남긴 대화 공간','안락의자 2 · 낮은 원탁 · 커피 코너');
 loungeSeat(r,'lounge-1',1.85,3.2,false,point(.95,3.2));loungeSeat(r,'lounge-2',3.2,1.85,true,point(3.2,.9));
 add(r,'coffee-table','floor/central-round-table-v3',3.2,3.2,'낮은 커피 테이블',{scale:.55,pivot:[511.5,600]});block(r,'coffee-table',2.55,2.55,1.3,1.3);
 // As with the kiosk, the authored front floor edge bounds the counter.
 add(r,'coffee-station','furniture/contact-coffee-empty-v2',4.8,2,'낮은 커피 코너',{flip:true,scale:.7,depth:6.8});block(r,'coffee-counter',4.4,1.5,.35,.85);
 r.stations.push({id:'coffee',label:'커피 이용',at:point(5.05,1.8),approach:point(5.45,2.7),pose:'stand',facing:'nw'});out.push(r);
 r=room('quota','충전실',[5.5,5.2],'네 명의 표시 정원에 맞춘 대기 좌석과 낮은 테이블','대기 좌석 4 · 낮은 테이블 · 업무 책상 없음');
 round(r,2.65,2.6,true);plant(r,4.8,.9);out.push(r);
 return out;
}
export const studies=build();
export const bodyRadius=.25;
function inside(r:Box,p:Point){return p.x>r.x-bodyRadius&&p.x<r.x+r.width+bodyRadius&&p.y>r.y-bodyRadius&&p.y<r.y+r.height+bodyRadius;}
export function free(r:Study,p:Point,ignore?:string){return p.x>=bodyRadius-1e-7&&p.y>=bodyRadius-1e-7&&p.x<=r.size[0]-bodyRadius+1e-7&&p.y<=r.size[1]-bodyRadius+1e-7&&!r.obstacles.some(b=>b.id!==ignore&&inside(b,p));}
export function clear(r:Study,a:Point,b:Point,ignore?:string){const steps=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/.04);for(let i=0;i<=steps;i++){const t=steps?i/steps:0;if(!free(r,point(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t),ignore))return false;}return true;}
export function route(r:Study,target:Point):Point[]{
 const grid=.1,w=Math.round(r.size[0]/grid)+1,h=Math.round(r.size[1]/grid)+1,key=(p:Point)=>Math.round(p.y/grid)*w+Math.round(p.x/grid),decode=(k:number)=>point((k%w)*grid,Math.floor(k/w)*grid);
 const start=key(r.entry),end=key(target),queue=[start],parents=new Map<number,number>([[start,-1]]);
 for(let i=0;i<queue.length;i++){
  const k=queue[i];if(k===end){const result:Point[]=[];let at=end;while(at!==-1){result.push(decode(at));at=parents.get(at)!;}result.reverse();if(!clear(r,r.entry,result[0])||!clear(r,result.at(-1)!,target))throw Error('Off-grid connector blocked '+r.id);return[r.entry,...result,target];}
  const p=decode(k);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){const q=point(p.x+dx*grid,p.y+dy*grid),next=key(q);if(next<0||next>=w*h||parents.has(next)||!clear(r,p,q))continue;parents.set(next,k);queue.push(next);}
 }
 throw Error(`No route ${r.id} to ${JSON.stringify(target)}`);
}
export function inspectStudy(r:Study){
 const overlaps=[];for(let i=0;i<r.obstacles.length;i++)for(const b of r.obstacles.slice(i+1)){const a=r.obstacles[i];if(a.x<b.x+b.width-1e-7&&a.x+a.width>b.x+1e-7&&a.y<b.y+b.height-1e-7&&a.y+a.height>b.y+1e-7)overlaps.push([a.id,b.id]);}
 const paths=r.stations.map(s=>{const path=route(r,s.approach);if(!clear(r,s.approach,s.at,s.owner))throw Error('Station connector blocked '+r.id+'/'+s.id);return{id:s.id,approach:path,seatConnector:[s.approach,s.at],ignoredOwner:s.owner??null};});
 if(overlaps.length)throw Error('Overlapping footprints '+r.id+': '+JSON.stringify(overlaps));
 for(const b of r.obstacles)if(b.x<0||b.y<0||b.x+b.width>r.size[0]||b.y+b.height>r.size[1])throw Error('Footprint outside room '+r.id+'/'+b.id);
 return{room:r.id,footprints:r.obstacles.length,overlaps,paths};
}
