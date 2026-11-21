import type {Snapshot} from './contracts.ts';

export const snapshotKeys=['workspaceRoot','historyVersion','projects','sessions','events','lastSeq','observer','board','directory'] as const satisfies readonly (keyof Snapshot)[];
type VersionedSnapshot={revision:number;snapshot:Snapshot};
type Delta={base:number;revision:number;changes:Partial<Snapshot>;removed:string[]};
const revision=(value:number)=>Number.isSafeInteger(value)&&value>0;
const object=(value:unknown)=>value!==null&&typeof value==='object'&&!Array.isArray(value);

function validSnapshot(value:Snapshot) {
  return object(value)&&typeof value.workspaceRoot==='string'&&Array.isArray(value.sessions)&&
    Array.isArray(value.projects)&&Array.isArray(value.events)&&object(value.observer)&&
    Number.isSafeInteger(value.lastSeq)&&value.lastSeq>=0&&(value.historyVersion===undefined||typeof value.historyVersion==='string'&&/^[a-f0-9]{64}$/.test(value.historyVersion));
}

export function readBaseline(data:string):VersionedSnapshot {
  const next=JSON.parse(data) as VersionedSnapshot;
  if (!revision(next.revision)||!validSnapshot(next.snapshot)) throw Error('Invalid stream baseline');
  return next;
}

export function applySnapshotDelta(previous:VersionedSnapshot|undefined,data:string):VersionedSnapshot {
  const patch=JSON.parse(data) as Delta;
  if (!previous||patch.base!==previous.revision||!revision(patch.revision)||patch.revision<=patch.base||
      !object(patch.changes)||!Array.isArray(patch.removed)||
      Object.keys(patch.changes).some(key=>!snapshotKeys.some(known=>known===key))||
      patch.removed.some(key=>key!=='board'&&key!=='directory'&&key!=='historyVersion')) throw Error('Snapshot stream needs a new baseline');
  const snapshot={...previous.snapshot,...patch.changes};
  for (const key of patch.removed) delete snapshot[key as 'board'|'directory'|'historyVersion'];
  if(!validSnapshot(snapshot)||snapshot.workspaceRoot!==previous.snapshot.workspaceRoot) throw Error('Invalid snapshot delta');
  return {revision:patch.revision,snapshot};
}
