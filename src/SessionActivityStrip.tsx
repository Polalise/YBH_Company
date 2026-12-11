import type {Session} from '../shared/contracts.ts';
import type {SessionActivities, SessionActivity} from './office-state.ts';
import {sessionLabel} from './mobile/state.ts';

interface Props {
  sessions: readonly Session[];
  activities: SessionActivities;
  selected: string | null;
  onSelect: (id: string) => void;
}

export function SessionActivityStatus({state}: {state: SessionActivity}) {
  return <span className="session-activity-status" data-kind={state.kind}>
    <span aria-hidden="true">{state.symbol}</span> {state.label}
  </span>;
}

export function SessionActivityStrip({sessions, activities, selected, onSelect}: Props) {
  if (!sessions.length) return null;

  return <ul className="session-activity-strip" aria-label="세션별 활동">
    {sessions.map(session => {
      const state = activities.get(session)!;
      const name = sessionLabel(session);
      return <li key={session.id}>
        <button type="button" aria-pressed={selected === session.id} onClick={() => onSelect(session.id)}>
          <strong title={name}>{name}</strong>
          <SessionActivityStatus state={state}/>
          <small title={state.summary}>{state.summary}</small>
        </button>
      </li>;
    })}
  </ul>;
}

export function SceneSessionList({sessions, activities, selected, onSelect, label, className = ''}: Props & {label: string; className?: string}) {
  if (!sessions.length) return null;
  return <ul className={`office-scene-roster ${className}`} aria-label={label}>
    {sessions.map(session => <li key={session.id}>
      <button type="button" aria-pressed={selected === session.id} onClick={() => onSelect(session.id)}>
        <strong>{sessionLabel(session)}</strong>
        <SessionActivityStatus state={activities.get(session)!}/>
      </button>
    </li>)}
  </ul>;
}
