import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchMemory, selectMemory, memoryProposal, type MemoryScope } from '../shared/memory.ts';
import type { Directory } from '../shared/directory.ts';
const now = Date.parse('2026-11-02T00:00:00Z'), at = new Date(now).toISOString(), scope: MemoryScope = { projectId: 'p', employeeId: 'all', query: '배', includeOld: true }, fixture = (): Directory => ({ generation: 'fixture-generation', revision: 7, employees: [{ id: 'e', name: 'Same name', role: 'manual', species: 'fox', source: 'manual', updatedAt: at }], links: [], notes: [{ id: 'note', projectId: 'p', employeeId: 'e', title: '배포 결정', text: '합성 배포 검증', provenance: 'fixture source', source: 'manual', updatedAt: at }] });
test('U019 duplicate note IDs block search across query/project boundaries', () => { for (const projectId of ['p', 'q']) {
    const d = fixture();
    d.notes.push({ ...d.notes[0], projectId, title: 'PRIVATE_DUPLICATE_TITLE', text: 'PRIVATE_DUPLICATE_BODY' });
    const r = searchMemory(d, scope, now);
    assert(r.error, 'ambiguous identity must not become a successful result');
    assert.deepEqual(r.hits, []);
    assert.doesNotMatch(JSON.stringify(r), /PRIVATE|note|fixture source/);
    assert.throws(() => selectMemory(d, scope, ['note'], now));
} });
test('U019 duplicate introduced at same revision revokes first-match proposal', () => { const d = fixture(), selection = selectMemory(d, scope, ['note'], now); d.notes.push({ ...d.notes[0], text: 'PRIVATE_CHANGED_BODY' }); assert.throws(() => memoryProposal(d, selection, now)); });
test('U019 unsafe source versions cannot be promoted into a verified selection', () => { for (const patch of [{ revision: undefined }, { revision: '7' }, { revision: -1 }, { revision: .5 }, { revision: Number.MAX_SAFE_INTEGER + 1 }, { generation: 7 }]) {
    const d = { ...fixture(), ...patch } as unknown as Directory;
    assert(searchMemory(d, scope, now).error);
    assert.throws(() => selectMemory(d, scope, ['note'], now));
} });
test('U019 ambiguous employee classification never selects first identity', () => { const d = fixture(); d.employees.push({ ...d.employees[0], name: 'PRIVATE_SECOND_EMPLOYEE' }); for (const employeeId of ['all', 'common', 'e']) {
    const r = searchMemory(d, { ...scope, employeeId }, now);
    assert(r.error);
    assert.deepEqual(r.hits, []);
    assert.doesNotMatch(JSON.stringify(r), /PRIVATE/);
} });
test('U019 damaged identity/list shapes and over-cap collections fail closed without source repair', () => { const bad = { toString() { throw Error('coerced'); } }; for (const patch of [{ notes: null }, { employees: {} }, { notes: [null] }, { notes: [{ ...fixture().notes[0], id: bad }] }, { employees: [{ ...fixture().employees[0], id: '' }] }, { notes: Array.from({ length: 201 }, (_, i) => ({ ...fixture().notes[0], id: 'n' + i })) }]) {
    const d = { ...fixture(), ...patch } as unknown as Directory;
    assert.doesNotThrow(() => { const r = searchMemory(d, scope, now); assert(r.error); assert.deepEqual(r.hits, []); });
} });
test('U019 valid unique notes preserve literal Korean AND, browsing, source refs and unknown timestamps', () => { const d = fixture(); d.notes.push({ ...d.notes[0], id: 'other', projectId: 'q', text: 'FOREIGN_PRIVATE' }); d.employees.push({ ...d.employees[0], id: 'other', name: 'Same name' }); const before = structuredClone(d), r = searchMemory(d, { ...scope, query: '배 검증'.normalize('NFD') }, now); assert.equal(r.error, undefined); assert.equal(r.total, 1); assert.strictEqual(r.hits[0].note, d.notes[0]); assert.equal(searchMemory(d, { ...scope, query: '.*' }, now).total, 0); assert.equal(searchMemory(d, { ...scope, query: '' }, now).total, 1); const s = selectMemory(d, scope, ['note'], now), p = memoryProposal(d, s, now); assert.equal(p.automation, 'none'); assert.equal(p.revision, 7); assert.doesNotMatch(JSON.stringify(p), /FOREIGN_PRIVATE|합성 배포 검증/); assert.deepEqual(d, before); const unknown = { ...d, notes: [{ ...d.notes[0], updatedAt: 'unknown' }] }; assert.equal(searchMemory(unknown, scope, now).hits[0].age, 'unknown-time'); });
