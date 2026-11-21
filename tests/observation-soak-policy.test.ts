import {test} from 'node:test';import assert from 'node:assert/strict';import {readdir} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';import {randomUUID} from 'node:crypto';
import {runShortSoak} from '../scripts/observation-soak.mjs';
test('long soak and unsupported input cannot compile, launch or create evidence output',async()=>{
 const parent=path.join(tmpdir(),'office-no-long-'+randomUUID());for(const durationMs of [0,60001,8*3600000,24*3600000,NaN,Infinity])await assert.rejects(runShortSoak({parent,durationMs}));await assert.rejects(runShortSoak({parent,sessions:11 as 10}));await assert.rejects(readdir(parent));
});
