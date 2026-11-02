import { test } from 'node:test';
import assert from 'node:assert/strict';
import { employeeForSession, type Directory } from '../shared/directory.ts';
import { profileSessions } from '../src/directory-state.ts';
import type { Session } from '../shared/contracts.ts';
const at = '2026-11-02T00:00:00Z', session: Session = { id: 's', projectId: 'p', provider: 'codex', checkout: 'F:/synthetic', version: 'fixture', phase: 'active', activity: 'reading', summary: 'OBSERVED_SUMMARY', title: 'Observed session', lastEventAt: at, lastObservedAt: at, activeTools: { call: 'reading' }, lastOutcome: 'failed' }, directory = (): Directory => ({ generation: 'fixture-generation', revision: 7, employees: [{ id: 'e', name: 'MANUAL_NAME', role: 'manual role', species: 'fox', source: 'manual', updatedAt: at }], links: [{ sessionId: 's', employeeId: 'e', projectId: 'p', provider: 'codex', source: 'manual', updatedAt: at }], notes: [] });
test('U009 duplicate directory mappings never choose first employee', () => {
    for (const foreign of [false, true]) {
        const d = directory();
        d.links.push({ ...d.links[0], employeeId: 'other', projectId: foreign ? 'q' : 'p', provider: foreign ? 'claude' : 'codex' });
        assert.equal(employeeForSession(d, session), undefined);
    }
    const d = directory();
    d.employees.push({ ...d.employees[0], name: 'SECOND_PRIVATE_NAME' });
    assert.equal(employeeForSession(d, session), undefined);
});
test('U009 stale manual profile is removed from display copy when evidence is unavailable', () => { const raw = { ...session, manualProfile: { id: 'old', name: 'STALE_PRIVATE_NAME', role: 'old role', source: 'manual' as const } }, before = structuredClone(raw), d = directory(); d.links = []; const displayed = profileSessions([raw], d)[0]; assert.equal(displayed.manualProfile, undefined); assert.deepEqual(raw, before); const { manualProfile: ignored, ...observed } = raw; assert.deepEqual(displayed, observed); assert.strictEqual(displayed.activeTools, raw.activeTools); });
test('U009 damaged chosen employee or mapping never becomes profile/appearance evidence', () => {
    for (const patch of [{ source: 'observed' }, { name: 3 }, { name: '' }, { name: 'x'.repeat(81) }, { name: 'bad\u202ename' }, { role: {} }, { role: 'x'.repeat(201) }, { species: 'dragon' }]) {
        const d = directory();
        Object.assign(d.employees[0], patch);
        assert.equal(employeeForSession(d, session), undefined);
    }
    for (const patch of [{ source: 'observed' }, { employeeId: '' }, { employeeId: 3 }, { projectId: 'q' }, { provider: 'claude' }]) {
        const d = directory();
        Object.assign(d.links[0], patch);
        assert.equal(employeeForSession(d, session), undefined);
    }
});
test('U009 damaged scope/version/identity shapes fail closed without coercion or throwing', () => {
    const bad = { toString() { throw Error('coerced'); } };
    for (const patch of [{ generation: '' }, { generation: null }, { revision: -1 }, { revision: NaN }, { revision: .5 }, { revision: Number.MAX_SAFE_INTEGER + 1 }, { employees: null }, { links: {} }, { employees: [null] }, { links: [null] }]) {
        const d = { ...directory(), ...patch } as unknown as Directory;
        assert.equal(employeeForSession(d, session), undefined);
    }
    for (const field of ['id', 'employeeId', 'sessionId'] as const) {
        const d = directory();
        if (field === 'id')
            (d.employees[0] as any).id = bad;
        else
            (d.links[0] as any)[field] = bad;
        assert.equal(employeeForSession(d, session), undefined);
    }
});
test('U009 valid manual projection preserves observation and exact opaque identities', () => {
    const d = directory(), raw = Object.freeze({ ...session, activeTools: Object.freeze({ ...session.activeTools }) }), before = structuredClone(d), result = profileSessions([raw], d)[0];
    assert.strictEqual(employeeForSession(d, raw), d.employees[0]);
    assert.deepEqual(result.manualProfile, { id: 'e', name: 'MANUAL_NAME', role: 'manual role', source: 'manual' });
    for (const key of Object.keys(raw) as (keyof Session)[])
        assert.strictEqual(result[key], raw[key]);
    assert.deepEqual(d, before);
    assert.strictEqual(profileSessions([raw], { ...d, links: [] })[0], raw);
    assert.equal(employeeForSession(d, { ...session, provider: undefined })?.id, 'e');
    assert.equal(employeeForSession(d, { ...session, provider: 'work' }), undefined);
    const work = { ...d, links: [{ ...d.links[0], sessionId: 'work:one' }] };
    assert.equal(employeeForSession(work, { ...session, id: 'work:one', provider: undefined }), undefined);
});
test('U009 profile evidence replacement removes and restores only the derived display fields', () => { const raw = Object.freeze({ ...session, activeTools: Object.freeze({ ...session.activeTools }) }), d = directory(), p1 = profileSessions([raw], d)[0]; assert.equal(p1.manualProfile?.name, 'MANUAL_NAME'); const ambiguous = { ...d, revision: 8, links: [...d.links, { ...d.links[0], projectId: 'q' }] }, p2 = profileSessions([p1], ambiguous)[0]; assert.equal(p2.manualProfile, undefined); assert.deepEqual(p2, raw); const empty = { ...directory(), generation: 'new-generation', links: [] }; assert.deepEqual(profileSessions([p1], empty)[0], raw); const fresh = directory(); fresh.revision = 9; fresh.employees[0].name = 'NEW_MANUAL_NAME'; const p3 = profileSessions([p2], fresh)[0]; assert.equal(p3.manualProfile?.name, 'NEW_MANUAL_NAME'); assert.strictEqual(p3.activeTools, raw.activeTools); assert.equal(employeeForSession(d, { ...session, projectId: 'q' }), undefined); assert.equal(d.employees[0].name, 'MANUAL_NAME'); });
