import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Directory } from '../shared/directory.ts';
import type { DirectoryController } from '../src/use-directory.ts';
const bundle = path.resolve('output/p0/u009-directory-view-ssr-' + randomUUID() + '.mjs');
await build({ stdin: { contents: "export {StaffPanel} from './src/StaffPanel.tsx';export {MemoryPanel} from './src/MemoryPanel.tsx';", resolveDir: process.cwd(), loader: 'tsx' }, bundle: true, platform: 'node', format: 'esm', packages: 'external', loader: { '.css': 'empty' }, outfile: bundle, logLevel: 'silent' });
const { StaffPanel, MemoryPanel } = await import(pathToFileURL(bundle).href);
const at = '2026-11-02T00:00:00Z', fixture = (): Directory => ({ generation: 'fixture-generation', revision: 7, employees: [{ id: 'employee', name: 'Manual employee', role: 'manual', species: 'fox', source: 'manual', updatedAt: at }], links: [], notes: [{ id: 'note', projectId: 'p', title: 'Manual note', text: 'synthetic note', provenance: 'fixture', source: 'manual', updatedAt: at }] }), projects = [{ id: 'p', name: 'Fixture', root: 'F:/synthetic', floor: 1, enabled: true, color: '#123456', exists: true, sessionCount: 0 }];
const controller = (directory: Directory) => ({ directory, draft: null, busy: false, canEdit: true, uncertain: false, error: '', feedback: '', conflict: false, refresh: async () => undefined, mutate: async () => false, openEmployee: () => { }, openNote: () => { }, change: () => { }, cancel: () => { }, reopen: () => { }, save: async () => { } } as unknown as DirectoryController);
const staff = (d: Directory) => renderToStaticMarkup(createElement(StaffPanel, { controller: controller(d), projects, sessions: [] }));
test('U009 malformed note display fields do not crash StaffPanel or expose raw objects', t => { t.diagnostic(JSON.stringify({ bundle, synthetic: true, preserved: true })); const d = fixture(); (d.notes[0] as any).title = { PRIVATE_RENDER_CANARY: 'raw' }; let html = ''; assert.doesNotThrow(() => { html = staff(d); }); assert.match(html, /받은 직원·노트 목록을 확인하지 못했습니다/); assert.doesNotMatch(html, /PRIVATE_RENDER_CANARY/); assert.deepEqual((d.notes[0] as any).title, { PRIVATE_RENDER_CANARY: 'raw' }); });
test('U009 malformed list shapes do not become a fabricated visible empty directory', () => { for (const patch of [{ notes: null }, { employees: {} }, { links: [null] }]) {
    const d = { ...fixture(), ...patch } as unknown as Directory;
    let html = '';
    assert.doesNotThrow(() => { html = staff(d); });
    assert.match(html, /목록 표시·편집을 중단/);
    assert.match(html, /hidden=""/);
} });
test('U009 MemoryPanel independently withholds unsafe raw employee display', () => { const d = fixture(); (d.employees[0] as any).name = { PRIVATE_EMPLOYEE_CANARY: 1 }; let html = ''; assert.doesNotThrow(() => { html = renderToStaticMarkup(createElement(MemoryPanel, { controller: controller(d), projects })); }); assert.doesNotMatch(html, /PRIVATE_EMPLOYEE_CANARY|memory-results/); });
test('U009 valid directory remains visible, escaped and immutable in normal SSR', () => { const d = fixture(); d.notes[0].text = '<script>escaped</script>'; const before = structuredClone(d), html = staff(d); assert.match(html, /Manual employee/); assert.match(html, /Manual note/); assert.match(html, /&lt;script&gt;escaped&lt;\/script&gt;/); assert.doesNotMatch(html, /받은 직원·노트 목록을 확인하지 못했습니다/); assert.deepEqual(d, before); });
test('U009 view guard is pure, bounded and accepts valid empty/unknown-time metadata', async () => { const { directoryViewIssue } = await import('../shared/directory-view.ts'); const good = fixture(), before = structuredClone(good); assert.equal(directoryViewIssue(good), undefined); assert.equal(directoryViewIssue({ ...good, employees: [], links: [], notes: [] }), undefined); for (const patch of [{ generation: '' }, { revision: '7' }, { revision: NaN }, { notes: [{ ...good.notes[0], text: { PRIVATE_BODY: 1 } }] }, { notes: [{ ...good.notes[0], provenance: [] }] }, { employees: [{ ...good.employees[0], role: {} }] }, { links: [{ sessionId: 's', employeeId: 'employee', projectId: {}, provider: 'codex', source: 'manual' }] }, { notes: [good.notes[0], { ...good.notes[0], projectId: 'q' }] }])
    assert(directoryViewIssue({ ...good, ...patch } as unknown as Directory)); assert.deepEqual(good, before); for (const updatedAt of [undefined, null, 'unknown']) {
    const d = { ...good, notes: [{ ...good.notes[0], updatedAt }] } as unknown as Directory;
    assert.equal(directoryViewIssue(d), undefined);
    assert.match(staff(d), /시각 미확인/);
} });
test('U009 unsafe source hides editing surface without discarding controller draft or invoking actions', () => {
    const d = fixture(); (d.notes[0] as any).text = { PRIVATE_BODY_CANARY: 1 };
    const c = controller(d);
    c.draft = { kind: 'note', scope: { workspaceRoot: 'fixture', generation: d.generation }, generation: d.generation, revision: 7, dirty: true, value: {
        id: 'note', projectId: 'p', employeeId: '', title: 'PRESERVED_EDITOR_DRAFT', text: 'PRESERVED_TEXT', provenance: 'fixture',
        memoryKind: '', memorySubject: '', memoryCheck: 'reported', occurredOn: '', learnedOn: '',
        validFrom: '', validThrough: '', correction: '', correcting: false, visibility: 'team', forgetOn: '', policyOnly: false,
    } };
    let actions = 0; c.cancel = () => { actions++; }; c.change = () => { actions++; };
    const before = structuredClone(c.draft), html = renderToStaticMarkup(createElement(StaffPanel, { controller: c, projects, sessions: [] }));
    assert.match(html, /hidden=""/); assert.match(html, /PRESERVED_EDITOR_DRAFT/); assert.match(html, /<fieldset disabled=""/);
    assert.doesNotMatch(html, /PRIVATE_BODY_CANARY/); assert.deepEqual(c.draft, before); assert.equal(actions, 0);
});

test('U044 a same-revision expiry projection cannot render an open draft again',t=>{
    const deadline='2026-12-01',cutoff=Date.parse(deadline),d=fixture();
    d.notes[0].policy={visibility:'team',forgetOn:deadline};
    const c=controller(d);
    const render=()=>renderToStaticMarkup(createElement(StaffPanel,{controller:c,projects,sessions:[]}));
    c.draft={kind:'note',scope:{workspaceRoot:'fixture',generation:d.generation},generation:d.generation,revision:d.revision,dirty:true,sourceForgetOn:deadline,value:{
        id:'note',projectId:'p',employeeId:'',title:'EXPIRED_EDITOR_TITLE',text:'EXPIRED_EDITOR_BODY',provenance:'fixture',
        memoryKind:'',memorySubject:'',memoryCheck:'reported',occurredOn:'',learnedOn:'',validFrom:'',validThrough:'',
        correction:'',correcting:false,visibility:'team',forgetOn:'2099-01-01',policyOnly:false,
    }};
    const now=t.mock.method(Date,'now',()=>cutoff-1);
    assert.match(render(),/EXPIRED_EDITOR_BODY/);
    now.mock.mockImplementation(()=>cutoff);
    assert.doesNotMatch(render(),/EXPIRED_EDITOR_TITLE|EXPIRED_EDITOR_BODY/);
    c.directory={...d,notes:[]};
    now.mock.mockImplementation(()=>cutoff-1);
    assert.doesNotMatch(render(),/EXPIRED_EDITOR_TITLE|EXPIRED_EDITOR_BODY/);
    c.draft.value.id=undefined;
    assert.match(render(),/EXPIRED_EDITOR_BODY/);
});
