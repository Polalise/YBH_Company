import {roomStudySet} from './room-study-set.ts';
import {OfficeAssets,type AssetBatch} from '../src/office/assets.ts';
import {drawSprite,type FurnitureJob} from '../src/office/sprites.ts';
import {roomArchitecture} from '../src/office/architecture.ts';
import {project} from '../src/office/geometry.ts';

type Placement={key:string;x:number;y:number;z?:number;dx?:number;dy?:number;scale?:number;depth?:number;flip?:boolean;role:string};
type Study={id:string;name:string;intent:string;size:[number,number];items:Placement[];actors:[number,number][];notes:string};
const f=(name:string,x:number,y:number,role:string,extra:Partial<Placement>={}):Placement=>({key:`furniture/${name}-v1`,x,y,role,...extra});
function desk(x:number,y:number,reading=false):Placement[]{
 const depth=x+y;
 return [f(reading?'reading-chair-se':'task-chair-se',x-1.5,y+.3,'작업 의자',{depth:depth-.1}),
 f(reading?'reading-desk':'developer-desk',x,y,'작업 책상',{depth}),
 f(reading?'desk-lamp':'monitor',x,y,reading?'독서 조명':'모니터',{dx:20/64,dy:-(reading?72:88)/64,depth:depth+.01}),
 f(reading?'open-book':'keyboard-mouse',x,y,reading?'독서 자료':'입력 장치',{dx:-25/64,dy:-(reading?56:70)/64,depth:depth+.02})];
}
const assembly=(id:string,x:number,y:number):Placement=>({key:`rooms/${id}/assembly-v3`,x,y,role:'기존 가구 조립체 (내부 분리 불가)'});
const plant=(x:number,y:number)=>f('plant',x,y,'식재');
const cabinet=(x:number,y:number)=>f('low-cabinet',x,y,'보조 수납');
const round=(x:number,y:number):Placement[]=>[
 {key:'floor/meeting-chair-front-v1',x:x-1.5,y,role:'미팅 의자',flip:true},
 {key:'floor/meeting-chair-front-v1',x,y:y-1.5,role:'미팅 의자'},
 {key:'floor/meeting-chair-back-v1',x:x+1.2,y,role:'미팅 의자'},
 {key:'floor/meeting-chair-back-v1',x,y:y+1.2,role:'미팅 의자',flip:true},
 {key:'floor/central-round-table-v3',x,y,role:'공동 원탁',depth:x+y-.1,scale:.95},
];
export const studies:Study[]=[
 {id:'reading',name:'자료실',intent:'서가를 뒤로 모으고 두 독서석 사이에 여유를 둔 조용한 자료실',size:[7,5.5],items:[f('low-bookcase',1,1.1,'자료 서가'),f('low-bookcase',3.4,.8,'자료 서가'),...desk(3,3,true),...desk(6,3,true),plant(6.3,.8)],actors:[[1.2,4.8],[5.8,4.8]],notes:'서가 2 · 독서석 2 · 앞쪽 이동 여백'},
 {id:'editing',name:'개발실',intent:'두 작업석을 엇갈리게 놓고 뒤쪽 수납과 앞쪽 통로를 분리',size:[7,5.5],items:[cabinet(1.2,1.3),...desk(3,2),...desk(6,3.6),plant(6.4,.8)],actors:[[1,4.6],[5,4.8]],notes:'개발 작업석 2 · 공용 수납 1 · 교차 시야 확보'},
 {id:'input',name:'사용자 자리',intent:'기존 브리핑 가구와 옆 기록석을 분리한 응대 공간',size:[7.5,6],items:[assembly('input',2.2,2.9),...desk(6.2,4.2,true),plant(6.5,1)],actors:[[1.2,5],[4.3,5.3]],notes:'브리핑 조립체 1 · 독립 기록석 1 · 입구 대기 여백'},
 {id:'planning',name:'회의실',intent:'보드와 회의 테이블을 중심에 두고 입구 쪽을 비운 계획 공간',size:[7,5.5],items:[assembly('planning',2.6,2.8),cabinet(6,2),plant(1,1)],actors:[[1.1,4.6],[4.8,4.9]],notes:'회의 가구 조립체 1 · 보조 수납 · 전면 접근 공간'},
 {id:'searching',name:'정보검색실',intent:'검색 장비 묶음과 별도 자료 확인석을 나눈 조사 공간',size:[7.5,6],items:[assembly('searching',2.2,2.7),...desk(6.3,4.3,true),plant(6.5,1.1)],actors:[[1.2,5],[4.4,5.3]],notes:'검색 조립체 1 · 독립 자료석 1 · 전면 이동 공간'},
 {id:'executing',name:'서버실',intent:'랙 구역과 콘솔 구역을 분리하고 중앙 점검 공간을 확보',size:[8,6.5],items:[f('server-rack',1.2,2,'서버 랙'),f('server-rack',3.5,2,'서버 랙'),...desk(6.8,2),...desk(6.8,4.7),cabinet(1.3,5),cabinet(3.6,5)],actors:[[2,3.6],[4,5.8]],notes:'독립 랙 2 · 콘솔 작업석 2 · 정비 수납 2'},
 {id:'review',name:'검사실',intent:'검사 보드·장비와 별도 재검토석을 나눈 이중 확인 공간',size:[7.5,6],items:[assembly('review',2.2,2.9),...desk(6.3,4.3,true),cabinet(6.1,1.2)],actors:[[1.2,5.1],[4.3,5.3]],notes:'검사 조립체 1 · 독립 재검토석 1 · 수납 1'},
 {id:'testing',name:'실험실',intent:'다기기 재현 장비와 별도 실행석을 나란히 둔 실험 공간',size:[7.5,6],items:[assembly('testing',2.3,3),...desk(6.2,4.2),f('server-rack',6.3,1.4,'테스트 장비 랙')],actors:[[1.1,5.1],[4.3,5.3]],notes:'다기기 조립체 1 · 실행석 1 · 테스트 랙 1'},
 {id:'meeting',name:'공동 미팅룸',intent:'분리된 원탁·의자 네 개와 외곽 기록석으로 만든 공동 검토 공간',size:[8,6.5],items:[...round(3.2,3.4),...desk(7,2.2),f('low-bookcase',1.3,1,'검토 자료'),plant(7.2,5.2)],actors:[[1.2,5.8],[5.2,5.8]],notes:'독립 원탁 1 · 의자 4 · 기록석 1 · 자료 서가'},
 {id:'production',name:'제작 스튜디오',intent:'기존 제작 장비와 편집석을 분리한 두 작업 구역',size:[7.5,6],items:[assembly('production',2.3,3),...desk(6.3,4.3),cabinet(6.3,1.3)],actors:[[1.2,5.1],[4.3,5.3]],notes:'제작 조립체 1 · 독립 편집석 1 · 결과물 수납'},
 {id:'lounge',name:'휴게실',intent:'소파와 커피 테이블을 안쪽에 두고 외곽에 짧은 독서석을 배치',size:[7.5,6],items:[assembly('lounge',1.7,3.2),...desk(6.2,4.5,true),plant(6.5,1.2)],actors:[[1.2,5.1],[4.4,5.4]],notes:'휴게 조립체 1 · 독립 독서석 1 · 전면 진입 여백'},
 {id:'quota',name:'충전실',intent:'휴식 가구와 자료 확인석을 떨어뜨린 조용한 대기 공간',size:[7.5,6],items:[assembly('quota',1.9,3),...desk(6.3,4.4,true),plant(6.4,1)],actors:[[1.1,5.1],[4.4,5.4]],notes:'충전 조립체 1 · 독립 확인석 1 · 상태 표시는 별도'},
];

export async function renderStudies(studySet=studies){
 const selectedStudies=roomStudySet('v1',studySet);
 const keys=[...new Set([...selectedStudies.flatMap(s=>s.items.map(p=>p.key)),
 'floor/oak-room-floor-v1','floor/wall-axis-ne-v1','floor/wall-axis-nw-v1',
 'characters/cat/idle-front-v3','characters/rabbit/idle-front-v3'])];
 const batch:AssetBatch=await new OfficeAssets(undefined,'/office-assets/full-v3').batch(keys,'2x');
 if(batch.errors.size)throw Error(JSON.stringify([...batch.errors]));
 const reports=[];
 for(const [index,study]of selectedStudies.entries()){
  for(const occupied of [false,true]){
   const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=1200;
   document.body.append(canvas);canvas.dataset.room=study.id;canvas.dataset.occupied=String(occupied);
   const ctx=canvas.getContext('2d')!;
   ctx.fillStyle='#faf8f4';ctx.fillRect(0,0,1600,1200);
   ctx.fillStyle='#85745e';ctx.font='500 18px sans-serif';ctx.fillText(`YBH WORKS / ASSET LAYOUT ${String(index+1).padStart(2,'0')}`,75,64);
   ctx.fillStyle='#302f2a';ctx.font='600 44px sans-serif';ctx.fillText(study.name,75,127);
   ctx.fillStyle='#716e66';ctx.font='22px sans-serif';ctx.fillText(study.intent,75,170);
   const [width,height]=study.size,unit=Math.min(112,1300/((width+height)*Math.cos(Math.PI/6)));
   const origin={x:800-(width-height)*Math.cos(Math.PI/6)*unit/2,y:325};
   const p=(x:number,y:number,z=0)=>{const q=project({x,y,z},unit);return{x:origin.x+q.x,y:origin.y+q.y};};
   // Architectural material mapping is shared with the live renderer. Open
   // front/right edges are intentional cutaways; no invented doorway picture.
   const jobs:FurnitureJob[]=roomArchitecture(ctx,batch,p,{id:'planning',x:0,y:0,width,height});
   const drawn:{key:string;left:number;top:number;right:number;bottom:number}[]=[];
   for(const item of study.items){
    const sprite=batch.sprites.get(item.key)!;const at=p(item.x,item.y,item.z??0);
    at.x+=(item.dx??0)*unit;at.y+=(item.dy??0)*unit;
    jobs.push({depth:item.depth??item.x+item.y,draw:()=>{
     const b=drawSprite(ctx,sprite,at,unit*(item.scale??1),item.flip);
     drawn.push({key:item.key,left:b.x,top:b.y,right:b.x+b.width,bottom:b.y+b.height});
    }});
   }
   if(occupied)for(const [i,seat]of study.actors.entries()){
    const sprite=batch.sprites.get(`characters/${i?'rabbit':'cat'}/idle-front-v3`)!;
    jobs.push({depth:seat[0]+seat[1],draw:()=>{drawSprite(ctx,sprite,p(...seat),unit);}});
   }
   jobs.sort((a,b)=>a.depth-b.depth).forEach(job=>job.draw());
   ctx.strokeStyle='#ded9cf';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(75,1080);ctx.lineTo(1525,1080);ctx.stroke();
   ctx.fillStyle='#4c5044';ctx.font='500 23px sans-serif';ctx.fillText(study.notes,75,1125);
   ctx.font='18px sans-serif';ctx.fillStyle='#878278';
   ctx.fillText(occupied?'배치 확인용 직원 예시 · 실제 세션/상태 아님':'실제 PNG 에셋 합성 · 직원 없는 가구 배치',75,1160);
   ctx.textAlign='right';ctx.fillText(`${width} × ${height} u / 30°`,1525,1160);ctx.textAlign='left';
   if(!occupied)reports.push({id:study.id,placements:study.items.length,bounds:drawn,clipped:drawn.filter(b=>b.left<35||b.right>1565||b.top<210||b.bottom>1050)});
  }
 }
 return {keys,studies:selectedStudies,reports};
}

Object.assign(window,{renderStudies});
