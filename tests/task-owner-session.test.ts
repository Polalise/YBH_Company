import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {isValidElement, type ReactElement, type ReactNode} from 'react';
import ts from 'typescript';
import type {OfficeBoard, OfficeTask, Project, Session} from '../shared/contracts.ts';
import type {TaskBoard} from '../src/TaskBoard.tsx';

const taskBoardUrl = new URL('../src/TaskBoard.tsx', import.meta.url);
const source = ts.transpileModule(readFileSync(taskBoardUrl, 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2023},
}).outputText;
const now = '2026-01-01T00:00:00.000Z';
const project = (id: string): Project => ({
  id, name: id, root: id, floor: 0, enabled: true, color: '', exists: true, sessionCount: 0,
});
const session = (id: string): Session => ({
  id, projectId: 'p0', provider: 'codex', title: '같은 관측 제목', checkout: '', version: '',
  phase: 'unknown', activity: 'neutral', summary: '', lastEventAt: now, lastObservedAt: now, activeTools: {},
  manualProfile: {id: 'employee-1', name: '연결 직원', role: '', source: 'manual'},
});
const given = session('session-first-4444');
const alternative = session('session-second-4444');
const task: OfficeTask = {
  id: 'task', projectId: given.projectId, ownerSessionId: given.id, title: '작업', stage: 'planning',
  state: 'pending', dependsOn: [], acceptanceCriteria: [], completionNote: '', studioSeat: 'document',
  updatedAt: now, source: 'manual', revision: 1,
};

type Element = ReactElement<{
  children?: ReactNode;
  name?: string;
  value?: string;
  onClick?: () => void;
  onChange?: (event: {target: {value: string}}) => void;
  onSubmit?: (event: {preventDefault(): void; currentTarget: {isConnected: boolean; data: FormData}}) => Promise<void>;
}>;

function elements(node: ReactNode): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<Element['props']>(node)) return [];
  return [node, ...elements(node.props.children)];
}

function visibleText(node: ReactNode): string {
  if (Array.isArray(node)) return node.map(visibleText).join('');
  if (isValidElement<Element['props']>(node)) return visibleText(node.props.children);
  return typeof node === 'string' ? node : '';
}

function mount(sessions: Session[], idPrefix = '') {
  let board: OfficeBoard = {revision: 1, tasks: [task], collaborations: []};
  const selected: string[] = [];
  const requests: {type: string; revision: number; data: {title: string; ownerSessionId: string}}[] = [];
  const hooks: unknown[] = [];
  let index = 0;
  const react = {
    useState(initial: unknown) {
      const slot = index++;
      hooks[slot] ??= initial;
      return [hooks[slot], (value: unknown) => { hooks[slot] = value; }];
    },
    useRef(initial: unknown) {
      const slot = index++;
      return hooks[slot] ??= {current: initial};
    },
  };
  // Shallow-render the real board and run its event handlers with fixture form data.
  const require = createRequire(taskBoardUrl);
  const output = {} as {TaskBoard: typeof TaskBoard};
  runInNewContext(source, {
    exports: output,
    require(name: string) {
      if (name === 'react') return react;
      if (name.endsWith('.tsx')) return {[name.slice(2, -4)]: () => null};
      return require(name);
    },
    FormData: function (form: {data: FormData}) { return form.data; },
    fetch: async (_url: string, options: {body: string}) => {
      const request: typeof requests[number] = JSON.parse(options.body);
      requests.push(request);
      board = {
        ...board, revision: board.revision + 1,
        tasks: [{...board.tasks[0], ...request.data, ownerSessionId: request.data.ownerSessionId || undefined, revision: board.revision + 1}],
      };
      return Response.json(board);
    },
  });
  const render = () => {
    index = 0;
    return elements(output.TaskBoard({
      board, projects: [project('p0'), project('p1')], sessions, projectId: 'all', idPrefix,
      onChange: async () => {}, onSelect: id => selected.push(id), workspaceScope: 'fixture',
    }));
  };
  const ownerSelect = () => render().find(node => node.type === 'select' && node.props.name === 'ownerSessionId')!;
  return {
    render, ownerSelect, selected, requests,
    update(next: Session[]) { sessions = next; },
    edit() { render().find(node => node.type === 'button' && visibleText(node) === '수정')!.props.onClick!(); },
    async save() {
      const data = new FormData();
      for (const [key, value] of Object.entries({title: '수정한 작업 제목', stage: 'planning', state: 'pending', studioSeat: 'document'})) {
        data.set(key, value);
      }
      // Pass the collected fields from the select alongside the edited title.
      data.set('ownerSessionId', ownerSelect().props.value!);
      await render().find(node => node.type === 'form')!.props.onSubmit!({
        preventDefault() {}, currentTarget: {data, isConnected: true},
      });
    },
  };
}

for (const idPrefix of ['', 'mobile-']) {
  test(`${idPrefix || 'desktop'} board shows employee, observed title and full ID for same-name sessions`, () => {
    const view = mount([given, alternative], idPrefix);
    const label = (s: Session) => `연결 직원 · Codex · 같은 관측 제목 · ${s.id}`;
    view.render().find(node => node.type === 'button' && visibleText(node) === label(given))!.props.onClick!();
    assert.deepEqual(view.selected, [given.id]);
    view.edit();
    assert.deepEqual(
      elements(view.ownerSelect()).filter(node => node.type === 'option').map(visibleText),
      ['미배정', label(given), label(alternative)],
    );
  });
}

for (const [caseName, next] of [
  ['project move', [{...given, projectId: 'p1'}, alternative]],
  ['same-project duplicate', [given, {...given}, alternative]],
  ['cross-project duplicate', [given, {...given, projectId: 'p1'}, alternative]],
  ['omitted session', [alternative]],
] as const) {
  test(`${caseName} keeps the saved owner through unrelated edits and requires explicit replacement or clearing`, async () => {
    const view = mount([given, alternative]);
    view.edit();
    assert.equal(view.ownerSelect().props.value, given.id);
    view.update([...next]);
    const fallback = `담당 세션 미확인 · ${given.id}`;
    assert.ok(view.render().some(node => node.type === 'p' && visibleText(node) === `담당: ${fallback}`));
    assert.ok(!view.render().some(node => node.type === 'button' && visibleText(node).includes(given.id)));
    const assertFallbackSelected = () => {
      const select = view.ownerSelect();
      assert.equal(select.props.value, given.id);
      const options = elements(select).filter(node => node.type === 'option' && node.props.value === given.id);
      assert.deepEqual(options.map(visibleText), [fallback]);
    };
    assertFallbackSelected();
    await view.save();
    assert.equal(view.requests[0].data.title, '수정한 작업 제목');
    assert.equal(view.requests[0].data.ownerSessionId, given.id);

    for (const choice of ['', alternative.id]) {
      view.edit();
      if (!choice) assertFallbackSelected();
      view.ownerSelect().props.onChange!({target: {value: choice}});
      await view.save();
      assert.equal(view.requests.at(-1)!.data.ownerSessionId, choice);
    }
  });
}
