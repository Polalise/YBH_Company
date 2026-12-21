import type { Session } from '../shared/contracts.ts';
import {floorRoomIds,type FloorRoomId} from './office/world.ts';
import {layoutFor} from './office/layout.ts';
export type OfficeView='all'|'work'|'verification'|'collaboration'|FloorRoomId;
export const officeViewLabels={all:'전체',work:'작업',reading:'자료실',verification:'검증',collaboration:'협업'} as const;
export const roomDefinitions=[
  {id:'reading',name:'자료실',description:'문서와 코드에서 필요한 근거를 확인합니다.',color:'#e7d6bd',views:['work']},
  {id:'planning',name:'회의실',description:'작업 카드로 담당·선행 조건·완료 기준을 정리합니다. 계획 표현이며 실제 참석을 뜻하지 않습니다.',color:'#e1e5f0',views:['work','collaboration']},
  {id:'executing',name:'서버실',description:'일반 명령과 통합·빌드를 확인합니다.',color:'#dbe1e7',views:['verification']},
  {id:'editing',name:'개발실',description:'코드와 파일을 만들고 수정합니다.',color:'#e2e8ef',views:['work']},
  {id:'searching',name:'정보검색실',description:'외부 자료를 찾습니다. 목적 불명인 브라우저 작업도 여기에 표시합니다.',color:'#d9eee6',views:['work']},
  {id:'review',name:'검사실',description:'명확한 정적 검사와 지정한 리뷰를 확인합니다. 검사 통과와 리뷰 승인은 별개입니다.',color:'#f1e5ca',views:['verification']},
  {id:'testing',name:'실험실',description:'테스트·재현·지정한 화면 검증을 확인합니다. 요청과 결과를 구분합니다.',color:'#d5ebe8',views:['verification']},
  {id:'production',name:'제작 스튜디오',description:'지정한 문서·발표·디자인·분석 작업을 표시합니다. Work 제목으로 추측하지 않습니다.',color:'#f1ddd2',views:['work']},
  {id:'meeting',name:'공동 미팅룸',description:'같은 산출물 버전의 검토 의뢰와 참가자 명패를 연결합니다. 실제 메시지 전송은 하지 않습니다.',color:'#dfe0f0',views:['collaboration']},
  {id:'input',name:'사용자 자리',description:'명시적인 질문·선택 요청을 확인합니다. 작업 반환과 검증 완료는 구분합니다.',color:'#e3ecf6',views:['collaboration']},
  {id:'lounge',name:'휴게실',description:'공간을 먼저 준비합니다. 기록의 침묵만으로 직원을 쉬게 배치하지 않습니다.',color:'#e6eadc',views:['work']},
  {id:'quota',name:'충전실',description:'공간을 먼저 준비합니다. 관측된 한도 근거 없이 직원을 이동시키거나 재개를 표시하지 않습니다.',color:'#e4e1ed',views:['work']},
].sort((a,b)=>floorRoomIds.findIndex(id=>id===a.id)-floorRoomIds.findIndex(id=>id===b.id));
export function roomId(session:Pick<Session,'activity'|'stage'>):string{
  if(session.activity==='input')return 'input';
  const stage=session.stage?.stage;
  if(stage==='review'||stage==='testing'||stage==='production')return stage;
  if(stage==='planning')return 'planning';
  if(stage==='research')return 'reading';
  if(stage==='implementation')return 'editing';
  if(stage==='integration')return 'executing';
  if(stage==='reporting')return 'input';
  return session.activity;
}
export function roomsForView(view:OfficeView){return layoutFor(view).rooms.map(placed=>({...roomDefinitions.find(r=>r.id===placed.id)!,...placed})).sort((a,b)=>floorRoomIds.indexOf(a.id)-floorRoomIds.indexOf(b.id));}
