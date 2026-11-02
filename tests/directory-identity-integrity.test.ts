import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Store } from '../server/store.ts';
import { createDirectoryEditor } from '../server/directory.ts';
import { createRequestHandler } from '../server/http.ts';
import { searchMemory, type MemoryScope } from '../shared/memory.ts';
import type { Directory, Employee, ProjectNote, EmployeeLink } from '../shared/directory.ts';
import type { OfficeConfig, Session } from '../shared/contracts.ts';
const at = '2026-11-02T00:00:00Z', person = (id: string): Employee => ({ id, name: 'PRIVATE_EMPLOYEE', role: 'manual', species: 'fox', source: 'manual', updatedAt: at }), note = (id: string, projectId = 'p'): ProjectNote => ({ id, projectId, title: 'PRIVATE_NOTE', text: '합성기준', provenance: 'fixture only', source: 'manual', updatedAt: at }), link = (sessionId: string, projectId = 'p'): EmployeeLink => ({ sessionId, employeeId: 'employee', projectId, provider: 'codex', source: 'manual', updatedAt: at });
const scope = (projectId: string): MemoryScope => ({ projectId, employeeId: 'all', query: '합성', includeOld: true });
for (const type of ['employee.save', 'employee.delete', 'note.save', 'note.delete', 'session.link', 'session.unlink'] as const)
    test('U009 ambiguous directory identity rejects ' + type, async (t) => {
        const root = await mkdtemp(path.join(tmpdir(), 'office-directory-identity-')), db = path.join(root, 'fixture.sqlite'), store = new Store(db), clients = new Set<http.ServerResponse>();
        let changed = 0, port = 0;
        const session: Session = { id: 'session', projectId: 'p', provider: 'codex', checkout: root, version: 'fixture', phase: 'active', activity: 'reading', summary: 'preserve observation', lastEventAt: at, lastObservedAt: at, activeTools: { call: 'reading' } };
        store.save(session);
        store.saveBoard({ revision: 3, tasks: [], collaborations: [] });
        const board = store.board(), sessions = store.sessions();
        const config: OfficeConfig = { workspaceRoot: root, projects: ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }, base = store.directory(), edit = createDirectoryEditor(store, config, () => [session], () => changed++);
        let handler: ReturnType<typeof createRequestHandler>;
        const server = http.createServer((req, res) => handler(req, res));
        await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
        port = (server.address() as any).port;
        assert(![4310, 4311].includes(port));
        handler = createRequestHandler({ port, distRoot: root, snapshot: () => ({} as any), after: () => [], clients, editDirectory: edit });
        const trace: unknown[] = [];
        t.diagnostic(JSON.stringify({ root, type, synthetic: true, preserved: true }));
        try {
            for (const foreign of [false, true]) {
                const d: Directory = { ...base, revision: 7, employees: [person('employee')], notes: [], links: [] };
                if (type.startsWith('employee.'))
                    d.employees.push({ ...person('employee'), name: 'SECOND_PRIVATE_EMPLOYEE' });
                else if (type.startsWith('note.'))
                    d.notes = [note('note'), { ...note('note', foreign ? 'q' : 'p'), text: '다른합성기준' }];
                else
                    d.links = [link('session'), { ...link('session', foreign ? 'q' : 'p'), provider: foreign ? 'claude' : 'codex' }];
                store.saveDirectory(d);
                const raw = store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data, searches = ['p', 'q'].map(p => searchMemory(d, scope(p)));
                await writeFile(path.join(root, 'before-' + foreign + '.json'), String(raw), { flag: 'wx' });
                const data = type === 'employee.save' ? { ...person('employee'), name: 'explicit edit' } : type === 'employee.delete' ? { id: 'employee' } : type === 'note.save' ? { ...note('note'), text: 'explicit edit' } : type === 'note.delete' ? { id: 'note' } : { sessionId: 'session', employeeId: 'employee' };
                const response = await fetch('http://127.0.0.1:' + port + '/api/directory', { method: 'POST', headers: { Origin: 'http://127.0.0.1:' + port, 'X-Office-Intent': 'manual', 'Content-Type': 'application/json' }, body: JSON.stringify({ generation: d.generation, revision: 7, type, data }) }), body = await response.text();
                trace.push({ foreign, status: response.status, body });
                assert.equal(response.status, 409, 'ambiguous stored identities must not collapse or report a first-match no-op');
                assert.doesNotMatch(body, /PRIVATE|employee|session|note/);
                assert.equal(store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data, raw);
                assert.deepEqual(store.directory(), d);
                assert.deepEqual(['p', 'q'].map(p => searchMemory(store.directory(), scope(p))), searches);
                assert.equal(store.db.isTransaction, false);
                assert.equal(changed, 0);
                assert.equal(store.seq, 0);
                assert.deepEqual(store.board(), board);
                assert.deepEqual(store.sessions(), sessions);
                const peer = new Store(db);
                try {
                    assert.deepEqual(peer.directory(), d);
                }
                finally {
                    peer.close();
                }
            }
            await writeFile(path.join(root, 'passed.json'), JSON.stringify({ type, trace, rawAndSearchPreserved: true, changed, synthetic: true }), { flag: 'wx' });
        }
        catch (error) {
            await writeFile(path.join(root, 'failure.json'), JSON.stringify({ type, error: String(error), trace }), { flag: 'wx' });
            throw error;
        }
        finally {
            for (const c of clients)
                c.end();
            server.closeAllConnections();
            await new Promise<void>((resolve, reject) => server.close(e => e ? reject(e) : resolve()));
            store.close();
        }
    });
test('U009 directory identity namespaces and equal names preserve normal edits and deletes', async (t) => { const root = await mkdtemp(path.join(tmpdir(), 'office-directory-identity-valid-')), store = new Store(path.join(root, 'fixture.sqlite')); t.diagnostic(JSON.stringify({ root, preserved: true })); try {
    const d: Directory = { ...store.directory(), revision: 7, employees: [person('shared'), person('other')], notes: [note('shared')], links: [] };
    store.saveDirectory(d);
    const config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'p', root, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
    let changed = 0;
    const edit = createDirectoryEditor(store, config, () => [], () => changed++), send = (type: string, data: unknown) => edit({ ...store.directory(), type, data });
    send('note.save', { ...note('shared'), text: '정정합성' });
    assert.equal(searchMemory(store.directory(), scope('p')).total, 1);
    send('note.delete', { id: 'shared' });
    assert.equal(searchMemory(store.directory(), scope('p')).total, 0);
    send('employee.delete', { id: 'shared' });
    assert.equal(store.directory().employees[0].id, 'other');
    assert.equal(changed, 3);
    assert.equal(store.directory().revision, 10);
    await writeFile(path.join(root, 'passed.json'), JSON.stringify({ sameNamesAndSeparateNamespaces: true, explicitEditsDeletes: true }), { flag: 'wx' });
}
finally {
    store.close();
} });
test('U009 invalid directory identity shapes roll back and preserve raw records', async (t) => { const root = await mkdtemp(path.join(tmpdir(), 'office-directory-identity-shape-')), store = new Store(path.join(root, 'fixture.sqlite')); t.diagnostic(JSON.stringify({ root, preserved: true, synthetic: true })); try {
    const base = store.directory(), config: OfficeConfig = { workspaceRoot: root, projects: [{ id: 'p', name: 'p', root, floor: 1, enabled: true, color: '#123456' }], observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } };
    let changed = 0;
    const edit = createDirectoryEditor(store, config, () => [], () => changed++), cases = [{ employees: null }, { notes: {} }, { links: null }, { employees: [null] }, { notes: [{ ...note('n'), id: undefined }] }, { employees: [{ ...person('e'), id: 2 }] }, { notes: [{ ...note('n'), id: '' }] }, { links: [{ ...link('s'), sessionId: undefined }] }, { links: [{ ...link('s'), sessionId: 2 }] }, { links: [[]] }];
    for (let i = 0; i < cases.length; i++) {
        store.saveDirectory({ ...base, ...cases[i] } as unknown as Directory);
        const before = store.directory(), raw = store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data;
        await writeFile(path.join(root, 'before-' + i + '.json'), String(raw), { flag: 'wx' });
        assert.throws(() => edit({ generation: base.generation, revision: 0, type: 'note.save', data: note('new') }), e => e instanceof Error && 'status' in e && e.status === 409);
        assert.equal(store.db.isTransaction, false);
        assert.equal(store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data, raw);
        assert.deepEqual(store.directory(), before);
        assert.equal(changed, 0);
        assert.equal(store.seq, 0);
    }
    await writeFile(path.join(root, 'passed.json'), JSON.stringify({ cases: cases.length, rawPreserved: true, changed }), { flag: 'wx' });
}
finally {
    store.close();
} });
