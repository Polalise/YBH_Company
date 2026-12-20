import {isDeepStrictEqual} from 'node:util';
import type {Snapshot} from '../shared/contracts.ts';
import {snapshotKeys} from '../shared/snapshot-delta.ts';

export function eventFrame(seq:number, event:string, data:unknown) {
  return `id: ${seq}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

// A slow peer can skip publications. Compare with the state selected for its
// preceding frame, and share the encoding among peers with the same base.
export class Publication {
  private full?:string;
  private deltas=new WeakMap<Publication,string>();
  constructor(readonly revision:number, readonly state:Snapshot) {}
  frameAfter(base?:Publication) {
    if (!base || base.state.workspaceRoot!==this.state.workspaceRoot) {
      return this.full??=eventFrame(this.state.lastSeq,'baseline',{revision:this.revision,snapshot:this.state});
    }
    const cached=this.deltas.get(base);
    if (cached) return cached;
    const changes:Partial<Snapshot>={}, removed:string[]=[];
    for (const key of snapshotKeys) {
      if (base.state[key]===this.state[key]) continue;
      if (this.state[key]===undefined) removed.push(key);
      else Object.assign(changes,{[key]:this.state[key]});
    }
    const frame=eventFrame(this.state.lastSeq,'delta',{base:base.revision,revision:this.revision,changes,removed});
    this.deltas.set(base,frame);
    return frame;
  }
}

export class SnapshotPublisher {
  private previous?:Publication;
  capture(publicState:Snapshot) {
    const state={...publicState};
    for (const key of snapshotKeys) {
      const value=publicState[key], previous=this.previous?.state[key];
      // Collector-owned objects may be mutated in place after this call.
      if (value!==undefined) Object.assign(state,{[key]:isDeepStrictEqual(value,previous)?previous:structuredClone(value)});
    }
    this.previous=new Publication((this.previous?.revision??0)+1,state);
    return this.previous;
  }
}
