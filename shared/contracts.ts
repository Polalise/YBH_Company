import type {ObserverHealth} from './observer-health.mjs';
import type {ObservationSupport,SessionObservation} from './observation-support.ts';
import type {Directory} from './directory.ts';

import type {UsageSample,QuotaError} from './usage.ts';
export type Activity = 'reading'|'editing'|'executing'|'searching'|'planning'|'input'|'neutral';
export type Phase = 'unknown'|'active'|'returned'|'interrupted';
export type Outcome = 'succeeded'|'failed'|'unknown';
export interface WorkTarget { kind:'file'|'web'; name:string; url?:string }
export type WorkStage = 'planning'|'research'|'implementation'|'production'|'review'|'testing'|'integration'|'reporting'|'unknown';
export interface StageAssignment { stage:WorkStage; source:'command'|'manual'; occurredAt:string; taskId?:string }
export interface WorkDetail { stage?:WorkStage; label:string; targets:WorkTarget[]; limited?:boolean }
export interface ProjectConfig { id:string; name:string; root:string; floor:number; enabled:boolean; color:string; workProjectIds?:string[]; repositoryFileIdentity?:boolean }
export interface OfficeConfig { workspaceRoot:string; projects:ProjectConfig[]; observer:{mode:'rollout';pollMs:number;discoveryMs:number;maxSessionsPerProject:number;maxSubagentSessionsPerProject?:number;maxInitialBytes:number;backup?:{enabled?:boolean;intervalMs?:number;keep?:number}} }
export type StorageIssue='integrity-corrupt'|'integrity-unavailable'|'backup-blocked'|'backup-failed'|'backup-disk-full'|'backup-permission'|'backup-busy'|'backup-timeout'|'backup-prune-failed'|'backup-shrunk';
// Fixed codes, counts and times only: this reaches the browser and the phone relay, so it carries no paths or raw errors.
export interface StorageState { integrity:'pending'|'ok'|'corrupt'|'unavailable'|'disabled'; backup:'pending'|'ok'|'failed'|'blocked'|'disabled'; issues:StorageIssue[]; generations:number|null; lastCheckAt?:string; lastCheckDurationMs?:number; lastBackupAttemptAt?:string; lastBackupAt?:string; lastBackupDurationMs?:number }
export interface AgentProgress { kind:'reasoning-summary'|'commentary'; text:string; limited?:boolean }
export interface Observation { sourceStreamId?:string; fileWork?:import('./file-work.ts').ObservedFileWork; key:string; sessionId:string; projectId:string; occurredAt:string; observedAt:string; usage?:UsageSample; quotaError?:QuotaError; kind:'usage.observed'|'quota.exceeded'|'agent.progress'|'session.observed'|'permission.requested'|'session.ended'|'turn.started'|'turn.returned'|'turn.interrupted'|'tool.started'|'tool.completed'; activity:Activity; summary:string; progress?:AgentProgress; detail?:WorkDetail; tool?:string; toolId?:string; outcome?:Outcome; turnId?:string; evidence:{source:'rollout'|'claude'|'hook'; file:string; lineOffset:number; historical:boolean; occurredAtSource?:'recorded'|'observed'} }
export interface Session { declaredExecutionSurface?:import('./declared-surface.mjs').DeclaredSurface; context?:import('./session-context.mjs').SessionContext; observation?:SessionObservation[]; usage?:UsageSample; quotaError?:QuotaError; manualProfile?:{id:string;name:string;role:string;source:'manual'}; id:string; provider?:'codex'|'claude'|'work'; title?:string; stage?:StageAssignment; projectId:string; parentSessionId?:string; checkout:string; version:string; phase:Phase; activity:Activity; summary:string; lastEventAt:string; lastObservedAt:string; activeTools:Record<string,Activity>; lastOutcome?:Outcome; turnId?:string; turnStartedAt?:string; historyLimited?:boolean; projectionRecovery?:{source:string;untilOffset:number;untilAt:string} }
export interface Project extends ProjectConfig { exists:boolean; commonGitDir?:string; sessionCount:number }
export interface HookObserverState {inputAdapter?:import('./input-adapters.mjs').HookAdapterState;status:"disabled"|"watching"|"error";accepted:number;rejected:number;pending:number;lastPollAt?:string;error?:string}
export interface Snapshot { historyVersion?:string; directory?:Directory; board?:OfficeBoard; workspaceRoot:string; projects:Project[]; sessions:Session[]; events:(Observation & {seq:number})[]; lastSeq:number; observer:{storage?:StorageState;health?:ObserverHealth;support?:ObservationSupport[];hooks?:HookObserverState;work?:{status:'watching'|'unavailable'|'error';sessions:number;error?:string;stale?:boolean;lastSuccessAt?:string};mode:'rollout';status:'starting'|'watching'|'error';lastPollAt?:string;error?:string;files:number;parseErrors:number;unsupported:number;codexHome:string;scope:string} }
export const activityLabels:Record<Activity,string>={reading:'자료 확인',editing:'파일 편집',executing:'명령 실행',searching:'정보 조회',planning:'계획 작성',input:'입력 요청',neutral:'활동 확인'};

export const stageLabels:Record<WorkStage,string>={planning:'기획·작업 분해',research:'자료 조사',implementation:'구현',production:'산출물 제작',review:'검토·정적 검사',testing:'테스트·재현',integration:'통합·빌드',reporting:'결과 전달',unknown:'단계 미지정'};
export type TaskState='pending'|'active'|'blocked'|'completed';
export const taskStateLabels:Record<TaskState,string>={pending:'예정',active:'진행 지정',blocked:'차단',completed:'완료 기록'};
export type StudioSeat='document'|'slides'|'design'|'analysis';
export const studioSeatLabels:Record<StudioSeat,string>={document:'문서 편집석',slides:'발표 제작석',design:'디자인석',analysis:'분석석'};
export interface OfficeTask { id:string; projectId:string; title:string; parentTaskId?:string; dependsOn:string[]; ownerSessionId?:string; stage:WorkStage; state:TaskState; acceptanceCriteria:string[]; completionNote:string; artifact?:{id:string;name:string;version:string}; pullRequestUrl?:string; studioSeat:StudioSeat; updatedAt:string; source:'manual'; revision:number }
export type HandoffState='prepared'|'delivered'|'reviewing'|'returned'|'incorporated'|'recheck'|'closed';
export const handoffLabels:Record<HandoffState,string>={prepared:'검토 의뢰 준비',delivered:'전달 확인 기록',reviewing:'검토 진행 기록',returned:'결과 반환 기록',incorporated:'수정 반영 기록',recheck:'재검토 요청 기록',closed:'종료 기록'};
export interface Collaboration { id:string;projectId:string;taskId:string;kind:'review-handoff'|'meeting';requesterSessionId:string;reviewerSessionId:string;artifactId:string;artifactVersion:string;state:HandoffState;note:string;updatedAt:string;source:'manual';revision:number;historyOmitted?:number;history:{state:HandoffState;note:string;occurredAt:string}[] }
export interface OfficeBoard { tasks:OfficeTask[]; collaborations:Collaboration[]; revision:number }
