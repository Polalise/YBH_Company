import type {Snapshot} from './contracts.ts';

export const snapshotKeys=['workspaceRoot','historyVersion','projects','sessions','events','lastSeq','observer','board','directory'] as const satisfies readonly (keyof Snapshot)[];
type VersionedSnapshot={revision:number;snapshot:Snapshot};
type Delta={base:number;revision:number;changes:Partial<Snapshot>;removed:string[]};
const revision=(value:number)=>Number.isSafeInteger(value)&&value>0;
const object=(value:unknown)=>value!==null&&typeof value==='object'&&!Array.isArray(value);

export function isSnapshotEnvelope(value:unknown):value is Snapshot {
  if(!object(value))return false;const snapshot=value as Snapshot;
  return typeof snapshot.workspaceRoot==='string'&&Array.isArray(snapshot.sessions)&&
    Array.isArray(snapshot.projects)&&Array.isArray(snapshot.events)&&object(snapshot.observer)&&
    Number.isSafeInteger(snapshot.lastSeq)&&snapshot.lastSeq>=0&&(snapshot.historyVersion===undefined||typeof snapshot.historyVersion==='string'&&/^[a-f0-9]{64}$/.test(snapshot.historyVersion));
}

export function readBaseline(data:string):VersionedSnapshot {
  const next=JSON.parse(data) as VersionedSnapshot;
  if (!revision(next.revision)||!isSnapshotEnvelope(next.snapshot)) throw Error('Invalid stream baseline');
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
  if(!isSnapshotEnvelope(snapshot)||snapshot.workspaceRoot!==previous.snapshot.workspaceRoot) throw Error('Invalid snapshot delta');
  return {revision:patch.revision,snapshot};
}
