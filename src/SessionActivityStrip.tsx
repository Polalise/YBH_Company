import type {Session} from '../shared/contracts.ts';
import {appearanceNames,type Species} from '../shared/appearance.ts';
import type {SessionActivities, SessionActivity} from './office-state.ts';
import {portraitUrl,providerLabel,sessionLabel} from './mobile/state.ts';

interface Props {
  sessions: readonly Session[];
  activities: SessionActivities;
  selected: string | null;
  onSelect: (id: string) => void;
}

function referenceTitle(title: Session['title']) {
  if (typeof title !== 'string') return '';
  const clean = title.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').trim();
  const points = Array.from(clean);
  return points.length > 100 ? points.slice(0, 99).join('') + '…' : clean;
}

export function sessionReference(session: Session, rows: readonly Pick<Session, 'id'>[] = []) {
  const suffix = Array.from(session.id).slice(-6).join('');
  const collision = suffix !== session.id && rows.some(row => row.id !== session.id && row.id.endsWith(suffix));
  return [referenceTitle(session.title), providerLabel(session), collision ? session.id : suffix].filter(Boolean).join(' · ');
}

export function SessionActivityStatus({state}: {state: SessionActivity}) {
  return <span className="session-activity-status" data-kind={state.kind}>
    <span aria-hidden="true">{state.symbol}</span> {state.label}
  </span>;
}

export function SessionManualRole({session}: {session: Session}) {
  const role = session.manualProfile?.role.trim();
  if (!role) return null;

  const label = `설정 역할 · ${role}`;
  return <span className="session-manual-role" title={label}>{label}</span>;
}

export function SessionActivityStrip({sessions, activities, selected, onSelect, species}: Props & {species:(id:string)=>Species}) {
  if (!sessions.length) return null;

  return <ul className="session-activity-strip" aria-label="세션별 활동">
    {sessions.map(session => {
      const state = activities.get(session)!;
      const name = sessionLabel(session);
      const appearance = session.manualProfile ? species(session.id) : undefined;
      const reference = sessionReference(session);
      return <li key={session.id}>
        <button type="button" data-session-id={session.id} data-species={appearance} aria-pressed={selected === session.id} onClick={() => onSelect(session.id)}>
          {appearance ? <>
            <span className="session-activity-person">
              <img src={portraitUrl(appearance,true)} alt={appearanceNames[appearance]} width={24} height={24} loading="lazy"/>
              <strong title={name}>{name}</strong>
            </span>
            <SessionManualRole session={session}/>
            <small title={reference}>{reference}</small>
          </> : <strong title={name}>{name}</strong>}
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
      <button type="button" data-session-id={session.id} aria-pressed={selected === session.id} onClick={() => onSelect(session.id)}>
        <strong>{sessionLabel(session)}</strong>
        {session.manualProfile && <small>{sessionReference(session)}</small>}
        <SessionActivityStatus state={activities.get(session)!}/>
      </button>
    </li>)}
  </ul>;
}
