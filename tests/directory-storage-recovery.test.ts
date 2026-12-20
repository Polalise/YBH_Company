import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { seedDeletionObservation } from './fixtures/deletion-observation.ts';
import path from 'node:path';
import { Store } from '../server/store.ts';
import { createDirectoryEditor } from '../server/directory.ts';
import { BoardError } from '../server/board.ts';
import { searchMemory, selectMemory, validateMemory, type MemoryScope } from '../shared/memory.ts';
import type { OfficeConfig, OfficeBoard, Session } from '../shared/contracts.ts';
import type { Directory } from '../shared/directory.ts';
const scope = (query: string, projectId = 'p'): MemoryScope => ({ projectId, employeeId: 'all', query, includeOld: true });
async function fixture(prefix: string) { const root = await mkdtemp(path.join(tmpdir(), prefix)), db = path.join(root, 'fixture.sqlite'), store = new Store(db); for (const p of ['p', 'q'])
    await mkdir(path.join(root, p)); const config: OfficeConfig = { workspaceRoot: root, projects: ['p', 'q'].map((id, i) => ({ id, name: id, root: path.join(root, id), floor: i + 1, enabled: true, color: '#123456' })), observer: { mode: 'rollout', pollMs: 1000, discoveryMs: 15000, maxSessionsPerProject: 12, maxInitialBytes: 200000 } }; return { root, db, store, config }; }
for (const mode of ['create', 'update'] as const)
    test('selected U009 directory native page quota ' + mode, async (t) => {
        const f = await fixture('office-directory-recovery-'), { root, db, config } = f;
        let store = f.store, peer: Store | undefined, notified = 0;
        const errors: {
            errcode?: number;
            message: string;
        }[] = [], steps: unknown[] = [];
        t.diagnostic(JSON.stringify({ root, mode, nativePageQuota: true, physicalDiskFull: false, preserved: true }));
        try {
            const edit = () => createDirectoryEditor(store, config, () => [], () => notified++), send = (data: unknown) => { const d = store.directory(); return edit()({ generation: d.generation, revision: d.revision, type: 'note.save', data }); };
            const board: OfficeBoard = { revision: 7, tasks: [], collaborations: [] };
            store.saveBoard(board);
            const session: Session = { id: 'observed', projectId: 'p', provider: 'codex', checkout: path.join(root, 'p'), version: 'fixture', phase: 'active', activity: 'reading', summary: 'fixture', lastEventAt: new Date().toISOString(), lastObservedAt: new Date().toISOString(), activeTools: { call: 'reading' } };
            store.save(session);
            send({ projectId: 'p', title: '기존 메모', text: '옛기준', provenance: 'synthetic fixture' });
            send({ projectId: 'q', title: '다른 프로젝트', text: '다른기준', provenance: 'synthetic fixture' });
            const before = store.directory(), old = before.notes.find(n => n.projectId === 'p')!, other = before.notes.find(n => n.projectId === 'q')!, raw = store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data, selected = selectMemory(before, scope('옛기준'), [old.id]);
            await writeFile(path.join(root, 'initial.json'), JSON.stringify({ before, board, session }, null, 2), { flag: 'wx' });
            notified = 0;
            peer = new Store(db);
            assert.deepEqual(peer.directory(), before);
            store.db.exec('CREATE TABLE fixture_capacity(id INTEGER PRIMARY KEY,payload BLOB)');
            const number = (name: string) => Number(Object.values(store.db.prepare('PRAGMA ' + name).get()!)[0]), pages = number('page_count'), size = number('page_size');
            assert(pages * size < 1024 * 1024);
            store.db.prepare('PRAGMA max_page_count=' + pages).get();
            let probe: number | undefined;
            for (let i = 0; i < 256; i++) {
                try {
                    store.db.prepare('INSERT INTO fixture_capacity(payload) VALUES(zeroblob(4096))').run();
                }
                catch (e) {
                    probe = (e as {
                        errcode?: number;
                    }).errcode;
                    break;
                }
            }
            assert.equal(probe, 13);
            const data = { ...(mode === 'update' ? { id: old.id } : {}), projectId: 'p', title: '새 메모', text: '새기준' + '가'.repeat(3997), provenance: 'synthetic fixture' };
            const request = { generation: before.generation, revision: before.revision, type: 'note.save', data };
            for (let i = 0; i < 3; i++) {
                let error: unknown;
                try {
                    edit()(request);
                }
                catch (e) {
                    error = e;
                    errors.push({ errcode: (e as {
                            errcode?: number;
                        }).errcode, message: String(e) });
                }
                assert(error);
                assert.deepEqual(store.directory(), before);
                assert.deepEqual(peer.directory(), before);
                assert.equal(store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data, raw);
                assert.equal(store.db.isTransaction, false);
                assert.equal(notified, 0);
                assert.equal(searchMemory(store.directory(), scope('옛기준')).total, 1);
                assert.equal(searchMemory(store.directory(), scope('새기준')).total, 0);
                validateMemory(store.directory(), selected);
                assert.deepEqual(store.board(), board);
                assert.deepEqual(store.sessions(), [session]);
                assert.equal(store.seq, 0);
                steps.push({ stage: 'quota', attempt: i, revision: store.directory().revision });
                assert.equal((error as {
                    errcode?: number;
                }).errcode, 13, 'automatic rollback must not mask native FULL');
            }
            const raised = pages + 128;
            assert(raised * size < 2 * 1024 * 1024);
            store.db.prepare('PRAGMA max_page_count=' + raised).get();
            store.close();
            store = new Store(db);
            store.db.prepare('PRAGMA max_page_count=' + raised).get();
            assert.deepEqual(store.directory(), before);
            const recovered = edit()(request);
            assert.equal(recovered.generation, before.generation);
            assert.equal(recovered.revision, before.revision + 1);
            assert.equal(notified, 1);
            assert.deepEqual(peer.directory(), JSON.parse(JSON.stringify(recovered)));
            assert.deepEqual(recovered.notes.find(n => n.id === other.id), other);
            assert.equal(searchMemory(recovered, scope('새기준')).total, 1);
            assert.equal(searchMemory(recovered, scope('새기준', 'q')).total, 0);
            assert.equal(searchMemory(recovered, scope('옛기준')).total, mode === 'create' ? 1 : 0);
            assert.throws(() => validateMemory(recovered, selected), /바뀌었습니다/);
            const next = recovered.notes.find(n => n.projectId === 'p' && n.title === '새 메모')!, freshSelection = selectMemory(recovered, scope('새기준'), [next.id]);
            edit()({ generation: recovered.generation, revision: recovered.revision, type: 'note.delete', data: { id: next.id } });
            assert.equal(notified, 2);
            const deleted = store.directory();
            assert.equal(searchMemory(deleted, scope('새기준')).total, 0);
            assert.throws(() => validateMemory(deleted, freshSelection), /바뀌었습니다/);
            assert.deepEqual(deleted.notes.find(n => n.id === other.id), other);
            store.close();
            store = new Store(db);
            assert.deepEqual(store.directory(), deleted);
            assert.equal(searchMemory(store.directory(), scope('새기준')).total, 0);
            assert.deepEqual(store.board(), board);
            assert.deepEqual(store.sessions(), [session]);
            assert.equal(store.seq, 0);
            const files = await Promise.all(['fixture.sqlite', 'fixture.sqlite-wal', 'fixture.sqlite-shm'].map(async (name) => { try {
                return { name, bytes: (await stat(path.join(root, name))).size };
            }
            catch (e) {
                if ((e as NodeJS.ErrnoException).code === 'ENOENT')
                    return { name, bytes: 0 };
                throw e;
            } }));
            assert(files.reduce((n, f) => n + f.bytes, 0) < 8 * 1024 * 1024);
            await writeFile(path.join(root, 'passed.json'), JSON.stringify({ mode, root, errors, pages, pageSize: size, raisedBytes: raised * size, files, notified, rawPreservedOnFailure: true, searchUnchangedOnFailure: true, searchUpdateDeleteAfterReopen: true, otherProjectPreserved: true, boardSessionObservationUnchanged: true, steps, physicalDiskFull: false }, null, 2), { flag: 'wx' });
        }
        catch (error) {
            await writeFile(path.join(root, 'failure.json'), JSON.stringify({ root, mode, error: String(error), errors, steps, directory: store.directory() }, null, 2), { flag: 'wx' });
            throw error;
        }
        finally {
            store.close();
            peer?.close();
        }
    });
for (const failure of ['constraint', 'commit'] as const)
    test('selected U009 directory active transaction rollback ' + failure, async (t) => {
        const { root, store, config } = await fixture('office-directory-active-'), exec = store.db.exec.bind(store.db);
        let notified = 0;
        const sentinel = Error('synthetic commit failure');
        t.diagnostic(JSON.stringify({ root, failure, synthetic: true, preserved: true }));
        try {
            const before = store.directory(), raw = store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data, edit = createDirectoryEditor(store, config, () => [], () => notified++);
            if (failure === 'constraint')
                store.db.exec("CREATE TRIGGER fixture_reject BEFORE UPDATE ON office_directory WHEN NEW.data LIKE '%reject-native%' BEGIN SELECT RAISE(ABORT,'SYNTHETIC_DIRECTORY_ERROR'); END");
            else
                store.db.exec = sql => { if (sql === 'COMMIT')
                    throw sentinel; return exec(sql); };
            assert.throws(() => edit({ generation: before.generation, revision: before.revision, type: 'note.save', data: { projectId: 'p', title: 'reject-native', text: 'synthetic', provenance: 'fixture' } }), e => failure === 'constraint' ? Number((e as {
                errcode?: number;
            }).errcode) % 256 === 19 : e === sentinel);
            assert.equal(store.db.isTransaction, false);
            assert.deepEqual(store.directory(), before);
            assert.equal(store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data, raw);
            assert.equal(notified, 0);
            store.db.exec = exec;
            const after = edit({ generation: before.generation, revision: before.revision, type: 'note.save', data: { projectId: 'p', title: 'healthy', text: 'synthetic', provenance: 'fixture' } });
            assert.equal(after.revision, before.revision + 1);
            assert.equal(notified, 1);
            assert.equal(store.seq, 0);
            await writeFile(path.join(root, 'passed.json'), JSON.stringify({ failure, rollbackAtomic: true, originalErrorPreserved: true, noFailedNotification: true, nextSaveSucceeded: true }, null, 2), { flag: 'wx' });
        }
        finally {
            store.db.exec = exec;
            store.close();
        }
    });
test('selected U009 note.delete rolls back after UPDATE, reopens, survives BUSY and retries the original revision', async (t) => {
    const { root, db, store, config } = await fixture('office-directory-delete-rollback-');
    let current = store, notifications = 0;
    const edit = () => createDirectoryEditor(current, config, () => [], () => notifications++);
    const privateText = 'NOTE_DELETE_PRIVATE_CANARY';
    t.diagnostic(JSON.stringify({ root, syntheticCommitFailure: true }));
    try {
        const checkObservation = seedDeletionObservation(current, config);
        const initial = current.directory();
        edit()({ generation: initial.generation, revision: initial.revision, type: 'note.save', data: { projectId: 'p', title: 'Fixture note', text: privateText, provenance: 'Synthetic fixture' } });
        const before = current.directory();
        const request = { generation: before.generation, revision: before.revision, type: 'note.delete', data: { id: before.notes[0].id } };
        const fault = Error('Synthetic failure after directory UPDATE');
        const exec = current.db.exec.bind(current.db);
        current.db.exec = sql => {
            if (sql === 'COMMIT') {
                assert(current.db.isTransaction);
                const row = current.db.prepare('SELECT data FROM office_directory WHERE id=1').get();
                assert.equal(typeof row?.data, 'string');
                const pending = JSON.parse(row!.data as string);
                assert.equal(pending.revision, before.revision + 1);
                assert.deepEqual(pending.notes, []);
                throw fault;
            }
            return exec(sql);
        };
        try {
            assert.throws(() => edit()(request), error => error === fault);
        }
        finally {
            current.db.exec = exec;
        }
        assert.equal(notifications, 1);
        assert.equal(current.db.isTransaction, false);
        assert.deepEqual(current.directory(), before);
        current.close();
        current = new Store(db);
        assert.deepEqual(current.directory(), before);
        checkObservation(current);
        const locker = new DatabaseSync(db);
        try {
            current.db.exec('PRAGMA busy_timeout=25');
            locker.exec('BEGIN IMMEDIATE');
            assert.throws(() => edit()(request), error => (error as { errcode?: number }).errcode === 5);
            assert.equal(current.db.isTransaction, false);
            assert.deepEqual(current.directory(), before);
            assert.equal(notifications, 1);
        }
        finally {
            if (locker.isTransaction) locker.exec('ROLLBACK');
            locker.close();
        }
        checkObservation(current);
        const deleted = edit()(request);
        assert.deepEqual(deleted, { ...before, revision: before.revision + 1, notes: [] });
        assert.throws(() => edit()(request), error => error instanceof BoardError && error.status === 409);
        assert.equal(notifications, 2);
        assert.deepEqual(current.directory(), deleted);
        current.close();
        current = new Store(db);
        assert.deepEqual(current.directory(), deleted);
        const snapshot = checkObservation(current);
        assert.deepEqual(snapshot.directory, deleted);
        assert(!JSON.stringify(snapshot).includes(privateText));
    }
    finally {
        current.close();
    }
});
test('directory refuses missing and unsafe manual revisions without repairing legacy data', async (t) => {
    const { root, store, config } = await fixture('office-directory-legacy-');
    let notified = 0;
    const edit = createDirectoryEditor(store, config, () => [], () => notified++), trace: unknown[] = [];
    t.diagnostic(JSON.stringify({ root, synthetic: true, preserved: true, case: 'legacy-revision' }));
    try {
        const base = store.directory();
        for (const revision of [undefined, null, -1, '0', 0.5, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1]) {
            store.saveDirectory({ ...base, revision } as unknown as Directory);
            const before = store.directory(), raw = store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data;
            let error: unknown;
            try {
                edit({ generation: before.generation, revision, type: 'note.save', data: { projectId: 'p', title: 'manual', text: 'synthetic', provenance: 'fixture' } });
            }
            catch (e) {
                error = e;
            }
            trace.push({ revision: revision ?? 'missing/null', error: String(error), after: store.directory() });
            assert(error instanceof BoardError && error.status === 409);
            assert.equal(store.db.prepare('SELECT data FROM office_directory WHERE id=1').get()?.data, raw);
            assert.deepEqual(store.directory(), before);
            assert.equal(notified, 0);
        }
        await writeFile(path.join(root, 'passed.json'), JSON.stringify({ invalidCases: 7, rawDataPreserved: true, notifications: 0, trace }, null, 2), { flag: 'wx' });
    }
    catch (error) {
        await writeFile(path.join(root, 'failure.json'), JSON.stringify({ error: String(error), trace }, null, 2), { flag: 'wx' });
        throw error;
    }
    finally {
        store.close();
    }
});
