import assert from 'node:assert/strict';
import {HistoryReader} from '../../server/history.ts';
import type {Store} from '../../server/store.ts';
import type {OfficeConfig, Session} from '../../shared/contracts.ts';
import {emptyHandoffNotes, makeHandoff} from '../../shared/history.ts';
import {snapshotObservationBoundary} from '../../shared/observation-boundary.mjs';

// Keep a real persisted observation in the same DB as the manual mutation.
export function seedDeletionObservation(store: Store, config: OfficeConfig) {
  const now = Date.parse('2026-11-01T04:00:00Z'), at = new Date(now - 5000).toISOString();
  const session: Session = {
    id: 'claude:observed', provider: 'claude', projectId: 'p', checkout: config.projects[0].root,
    version: 'fixture', phase: 'active', activity: 'executing', summary: 'Observed execution',
    activeTools: {call: 'executing'}, lastEventAt: at, lastObservedAt: at,
  };
  store.append({
    key: 'fixture-tool', sessionId: session.id, projectId: 'p', occurredAt: at, observedAt: at,
    kind: 'tool.started', activity: 'executing', summary: 'Bash', tool: 'Bash', toolId: 'call',
    evidence: {source: 'claude', file: 'fixture.jsonl', lineOffset: 0, historical: true},
  }, session);
  const events = store.after(0);
  const handoff = (current: Store) => {
    const page = new HistoryReader(current, config, () => now).read(new URLSearchParams({
      projectId: 'p', from: new Date(now - 60000).toISOString(), to: new Date(now).toISOString(),
    }));
    assert.deepEqual(page.records.map(row => row.key), ['fixture-tool']);
    return makeHandoff(page, page.records, ['1:fixture-tool'], emptyHandoffNotes(), new Date(now).toISOString());
  };
  const original = handoff(store);
  return (current: Store) => {
    assert.equal(current.db.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
    assert.equal(current.seq, 1);
    assert.deepEqual(current.sessions(), [session]);
    assert.deepEqual(current.after(0), events);
    assert.deepEqual(handoff(current), original);
    return snapshotObservationBoundary({
      sessions: current.sessions(), events: current.after(0), lastSeq: current.seq,
      board: current.board(), directory: current.directory(),
    });
  };
}
