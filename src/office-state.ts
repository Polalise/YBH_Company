import type { Activity, Observation, Session } from '../shared/contracts.ts';
import { sessionEventBatch } from './session-events.ts';

const RECENT_ACTIVITY_MS = 120000;

export function recentActivity(session:Session,now=Date.now()){
  if(session.provider==='work')return false;
  const age=now-Date.parse(session.lastEventAt);return age>=0&&age<RECENT_ACTIVITY_MS;
}
// A live turn between tools is observable; its private reasoning is not.
export function processingState(session:Session,now=Date.now(),observing=true):'processing'|'unconfirmed'|undefined{
  if(session.provider==='work'||session.phase!=='active'||session.activity==='input'||Object.keys(session.activeTools).length)return;
  const age=now-Date.parse(session.lastEventAt);if(!Number.isFinite(age)||age<0)return;
  return observing&&recentActivity(session,now)?'processing':'unconfirmed';
}
export function processingMotion(session:Session,time:number,reduced:boolean,now=Date.now(),observing=true){
  const state=processingState(session,now,observing),animate=state==='processing'&&!reduced;
  return {state,tilt:animate?Math.sin(time/900)*.07:0,hand:animate?Math.sin(time/650)*.8:0,dots:[0,1,2].map(i=>animate?(Math.sin(time/320-i*.9)+1)/2:.5)};
}
export function visibleSessions(sessions:Session[],selected:string|null,now=Date.now()){
  return sessions.filter(s=>s.id===selected||(s.phase==='active'&&recentActivity(s,now)));
}
export function actorBob(session:Session,moving:boolean,time:number,reduced:boolean,now=Date.now()){
  if(reduced)return 0;
  if(moving)return Math.sin(time/100)*1.5;
  return session.phase==='active'&&recentActivity(session,now)?Math.sin(time/250)*1.2:0;
}

const requestLabels: Record<Activity, string> = {
  reading: '읽기 요청',
  editing: '수정 요청',
  executing: '실행 요청',
  searching: '조회 요청',
  planning: '계획 요청',
  input: '입력 요청',
  neutral: '도구 요청',
};

const stripStates = {
  unconfirmed: {label:'활동 미확인', symbol:'○'},
  recovering: {label:'기록 재확인 중', symbol:'○'},
  metadata: {label:'실행 미확인', symbol:'○'},
  history: {label:'과거 기록', symbol:'◷'},
  waiting: {label:'대기', symbol:'○'},
  interrupted: {label:'중단 기록', symbol:'■'},
  failed: {label:'마지막 작업 실패', symbol:'!'},
  processing: {label:'요청 처리 중', symbol:'…'},
  input: {label:'입력 요청', symbol:'?'},
  requesting: {label:'도구 요청', symbol:'▸'},
};

type StripState = keyof typeof stripStates;

function stripState(kind: StripState, summary: string, label = stripStates[kind].label) {
  return {kind, label, symbol:stripStates[kind].symbol, summary};
}

export type SessionActivity = ReturnType<typeof stripState> & {recentToolFailure?: true};

function toolEventsInTurn(session: Session, eventTime: number, events: readonly Observation[]) {
  return events.filter(event => (event.kind === 'tool.started' || event.kind === 'tool.completed') &&
    Date.parse(event.occurredAt) <= eventTime &&
    (!session.turnStartedAt || Date.parse(event.occurredAt) >= Date.parse(session.turnStartedAt)) &&
    (!session.turnId || !event.turnId || session.turnId === event.turnId));
}

function failedToolEvents(events: readonly Observation[]) {
  return events.filter(event => event.kind === 'tool.completed' && event.outcome === 'failed');
}

function hasRecentFailure(failures: readonly Observation[], now: number) {
  return failures.some(event => now - Date.parse(event.occurredAt) < RECENT_ACTIVITY_MS);
}

export function sessionActivity(session: Session, observing: boolean, now: number, events: readonly Observation[]): SessionActivity {
  if (session.provider === 'work') return stripState('metadata', '대화 목록 메타데이터');
  if (session.projectionRecovery) return stripState('recovering', '작업 대상 미확인');
  if (!observing) return stripState('unconfirmed', '관찰기 연결 확인 대기');
  const eventTime = Date.parse(session.lastEventAt);
  if (!Number.isFinite(eventTime) || eventTime > now) return stripState('unconfirmed', '활동 시각 미확인');
  if (!recentActivity(session, now)) return stripState('history', '최근 2분 내 활동 기록 없음');
  if (session.phase === 'interrupted') return stripState('interrupted', '요청 중단이 기록됨');
  if (session.phase === 'returned') {
    const waiting = stripState('waiting', '응답 반환이 기록됨');
    if (session.lastOutcome === 'failed' && hasRecentFailure(failedToolEvents(toolEventsInTurn(session, eventTime, events)), now)) {
      return {...waiting, recentToolFailure:true};
    }
    return waiting;
  }
  if (session.phase !== 'active') return stripState('unconfirmed', '작업 근거 미제공');

  const toolEvents = toolEventsInTurn(session, eventTime, events);
  const tools = Object.entries(session.activeTools);
  // Wrapper calls are omitted from activeTools. A current input request takes
  // precedence over pending native calls without treating the wrapper as another tool.
  const current = toolEvents.findLast(event => Date.parse(event.occurredAt) === eventTime);
  const wrapper = session.provider === 'codex' && current?.tool === 'exec';
  const inputRequest = current?.activity === 'input';
  if (current?.kind === 'tool.started' && current.activity === session.activity &&
    ((wrapper && inputRequest) || (!tools.length && (wrapper || inputRequest)))) {
    return stripState(inputRequest ? 'input' : 'requesting',
      current.detail?.targets.length ? current.detail.label : '대상 미제공', requestLabels[current.activity]);
  }
  const input = tools.some(([,activity]) => activity === 'input');
  if (tools.length > 1) {
    const kinds = [...new Set(tools.map(([,activity]) => requestLabels[activity]))].join(' · ');
    return stripState(input ? 'input' : 'requesting', kinds, input ? `입력 요청 · 도구 ${tools.length}개` : `도구 요청 ${tools.length}개`);
  }
  if (tools.length === 1) {
    const [[toolId,activity]] = tools;
    const last = toolEvents.filter(event => event.toolId === toolId)
      .reduce<Observation | undefined>((latest,event) => !latest || Date.parse(event.occurredAt) >= Date.parse(latest.occurredAt) ? event : latest, undefined);
    const detail = last?.kind === 'tool.started' && last.activity === activity ? last.detail : undefined;
    const summary = detail?.targets.length ? detail.label : '대상 미제공';
    return stripState(input ? 'input' : 'requesting', summary, input ? requestLabels.input : requestLabels[activity]);
  }
  if (session.lastOutcome === 'failed') {
    const failures = failedToolEvents(toolEvents);
    if (!failures.length) return stripState('unconfirmed', '마지막 작업 근거 미제공');
    if (hasRecentFailure(failures, now)) {
      return stripState('failed', '도구 실패가 기록됨');
    }
  }
  if (processingState(session, now, observing) === 'processing') return stripState('processing', '도구 사이 · 작업 대상 미확인');
  return stripState('unconfirmed', '작업 근거 미제공');
}

export function sessionActivityEvidence(sessions: readonly Session[], events: readonly Observation[]) {
  const evidence = new Map<string, Observation[]>();
  const {owned,isDuplicate} = sessionEventBatch(sessions, events);
  for (const event of owned) {
    if (isDuplicate(event)) continue;
    const history = evidence.get(event.sessionId) ?? [];
    history.push(event);
    evidence.set(event.sessionId, history);
  }
  return evidence;
}

export type SessionActivities = ReadonlyMap<Session, SessionActivity>;

export function sessionActivities(sessions: readonly Session[], observing: boolean, now: number,
  evidence: ReadonlyMap<string, readonly Observation[]>): SessionActivities {
  return new Map(sessions.map(session => [session, sessionActivity(session, observing, now, evidence.get(session.id) ?? [])]));
}
