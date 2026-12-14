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

export function SessionListName({session, label = sessionLabel(session)}: {session: Session; label?: string}) {
  const profile = session.manualProfile;
  const role = profile?.role.trim();
  if (!profile || !role) return label;

  return <span className="session-list-identity">
    <span title={profile.name}>{profile.name}</span>{' '}
    <span className="session-list-role" title={role}>· {role}</span>
  </span>;
}

export function SessionListReference({session, showWithoutRole = false}: {session: Session; showWithoutRole?: boolean}) {
  if (!session.manualProfile) return null;
  const suffix = session.id.slice(-6);
  const role = session.manualProfile.role.trim();
  if (!role && !showWithoutRole) return null;
  const reference = (role
    ? ['수동 프로필', suffix, session.title, providerLabel(session)]
    : [session.title, providerLabel(session), suffix]).filter(Boolean).join(' · ');
  return <small className={role ? 'session-list-reference' : undefined} title={reference}>{reference}</small>;
}

export function SessionActivityStatus({state}: {state: SessionActivity}) {
  return <span className="session-activity-status" data-kind={state.kind}>
    <span aria-hidden="true">{state.symbol}</span> {state.label}
  </span>;
}

export function SessionActivityStrip({sessions, activities, selected, onSelect, species}: Props & {species:(id:string)=>Species}) {
  if (!sessions.length) return null;

  return <ul className="session-activity-strip" aria-label="세션별 활동">
    {sessions.map(session => {
      const state = activities.get(session)!;
      const name = sessionLabel(session);
      const appearance = session.manualProfile ? species(session.id) : undefined;
      return <li key={session.id}>
        <button type="button" data-session-id={session.id} data-species={appearance} aria-pressed={selected === session.id} onClick={() => onSelect(session.id)}>
          {appearance ? <>
            <span className="session-activity-person">
              <img src={portraitUrl(appearance,true)} alt={appearanceNames[appearance]} width={24} height={24} loading="lazy"/>
              <strong title={name}><SessionListName session={session} label={name}/></strong>
            </span>
            <SessionListReference session={session} showWithoutRole/>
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
        <strong><SessionListName session={session}/></strong>
        <SessionListReference session={session} showWithoutRole/>
        <SessionActivityStatus state={activities.get(session)!}/>
      </button>
    </li>)}
  </ul>;
}
