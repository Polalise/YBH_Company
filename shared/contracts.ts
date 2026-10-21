export type Activity = 'reading'|'editing'|'executing'|'searching'|'planning'|'input'|'neutral';
export type Phase = 'unknown'|'active'|'returned'|'interrupted';
export type Outcome = 'succeeded'|'failed'|'unknown';
export interface WorkTarget { kind:'file'|'web'; name:string; url?:string }
export interface WorkDetail { label:string; targets:WorkTarget[]; limited?:boolean }
export interface ProjectConfig { id:string; name:string; root:string; floor:number; enabled:boolean; color:string }
export interface OfficeConfig { workspaceRoot:string; projects:ProjectConfig[]; observer:{mode:'rollout';pollMs:number;discoveryMs:number;maxSessionsPerProject:number;maxInitialBytes:number} }
export interface Observation { key:string; sessionId:string; projectId:string; occurredAt:string; observedAt:string; kind:'session.observed'|'turn.started'|'turn.returned'|'turn.interrupted'|'tool.started'|'tool.completed'; activity:Activity; summary:string; detail?:WorkDetail; tool?:string; toolId?:string; outcome?:Outcome; turnId?:string; evidence:{source:'rollout'|'claude'; file:string; lineOffset:number; historical:boolean} }
export interface Session { id:string; provider?:'codex'|'claude'; projectId:string; parentSessionId?:string; checkout:string; version:string; phase:Phase; activity:Activity; summary:string; lastEventAt:string; lastObservedAt:string; activeTools:Record<string,Activity>; lastOutcome?:Outcome; turnId?:string; historyLimited?:boolean }
export interface Project extends ProjectConfig { exists:boolean; commonGitDir?:string; sessionCount:number }
export interface Snapshot { workspaceRoot:string; projects:Project[]; sessions:Session[]; events:(Observation & {seq:number})[]; lastSeq:number; observer:{mode:'rollout';status:'starting'|'watching'|'error';lastPollAt?:string;error?:string;files:number;parseErrors:number;unsupported:number;codexHome:string;scope:string} }
export const activityLabels:Record<Activity,string>={reading:'자료 확인',editing:'파일 편집',executing:'명령 실행',searching:'정보 조회',planning:'계획 작성',input:'입력 요청',neutral:'활동 확인'};
