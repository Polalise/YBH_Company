import {useMemo} from 'react';
import type {Observation, Session} from '../shared/contracts.ts';
import {sessionActivity, sessionActivityEvidence} from './office-state.ts';
import {sessionLabel} from './mobile/state.ts';
import {useObservationClock} from './mobile/use-mobile.ts';

interface Props {
  sessions: readonly Session[];
  source: readonly Session[];
  events?: readonly Observation[];
  selected: string | null;
  observing: boolean;
  onSelect: (id: string) => void;
}

export function SessionActivityStrip({sessions, source, events, selected, observing, onSelect}: Props) {
  const now = useObservationClock();
  const evidence = useMemo(() => sessionActivityEvidence(source, events ?? []), [source, events]);
  if (!sessions.length) return null;

  return <ul className="session-activity-strip" aria-label="세션별 활동">
    {sessions.map(session => {
      const state = sessionActivity(session, observing, now, evidence.get(session.id) ?? []);
      const name = session.title || sessionLabel(session);
      return <li key={session.id}>
        <button type="button" aria-pressed={selected === session.id} onClick={() => onSelect(session.id)}>
          <strong title={name}>{name}</strong>
          <span className="session-activity-status" data-kind={state.kind}>
            <span aria-hidden="true">{state.symbol}</span> {state.label}
          </span>
          <small title={state.summary}>{state.summary}</small>
        </button>
      </li>;
    })}
  </ul>;
}
