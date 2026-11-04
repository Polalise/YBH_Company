import type {Session} from '../shared/contracts.ts';
import {sessionTimes,type ReceivedTime} from './session-times.ts';
const reasons={missing:'시각 미제공',invalid:'시각 형식 미확인',provider:'공급자 필드 미확인',session:'세션 참조 미확인',metadata:'목록에서 턴 시작 시각 미제공',turn:'보관된 턴 ID·상태 대응 미확인',recovery:'복구 표식 확인 중 · 턴 시작 대응 미확인'};
function Stamp({value}:{value:ReceivedTime}){return value.kind==='time'?<time dateTime={value.iso}>{value.iso.replace('T',' ').replace('Z',' UTC')}</time>:<span>{reasons[value.reason]}</span>;}
export function SessionTimes({session,observing}:{session:Session;observing:boolean}){
 const model=sessionTimes(session);
 return <section className="session-times" aria-label="받은 시각 정보"><h3>받은 시각 정보</h3>{!observing&&<p>연결 미확인 · 마지막 받은 자료</p>}<dl><div><dt>보관된 턴 시작</dt><dd><Stamp value={model.start}/></dd></div><div><dt>{model.kind==='catalog'?'대화 목록 갱신':'보관된 기록 시각'}</dt><dd><Stamp value={model.event}/></dd></div><div><dt>{model.kind==='catalog'?'목록 자료 수신':'자료 수신'}</dt><dd><Stamp value={model.received}/></dd></div></dl>{model.kind==='catalog'&&<p>목록 메타데이터의 갱신·수신 시각입니다. 메시지 작성·도구 실행 시각은 확인하지 못합니다.</p>}{model.kind==='local'&&<p>기록 발견·시각 복구의 보조 값이 포함될 수 있습니다. 전체 사건의 최종 시각은 미확인입니다.</p>}{model.partial&&<p>초기 수집이 일부인 세션 · 앞선 시작과 사건이 누락됐을 수 있습니다.</p>}{model.recovery&&model.kind==='local'&&<p>복구 표식 확인 중 · 받은 시각만 표시합니다.</p>}{model.orderUnconfirmed&&<p>시각 순서 대응 미확인 · 개별 시각을 그대로 구분해 표시합니다.</p>}<p className="session-times-caption">UTC · 밀리초 단위 표기. 받은 필드의 시각이며 시계 정확도·전체 이력·현재 실행·작업 시간·완료를 인증하지 않습니다.</p></section>;
}
