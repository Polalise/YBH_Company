import {test} from 'node:test';import assert from 'node:assert/strict';
import {sessionEventWindow,SESSION_EVENT_WINDOW_LIMIT} from '../src/session-event-window.ts';
test('received reverse order does not override actual offset instants',()=>{
 const newer={seq:1,occurredAt:'2026-11-09T01:00:00Z'},older={seq:2,occurredAt:'2026-11-09T09:30:00+09:00'};
 assert.deepEqual(sessionEventWindow([newer,older]),[newer,older]);assert.deepEqual(sessionEventWindow([older,newer]),[newer,older]);
});
test('equal instants use descending received sequence without inventing event pairing',()=>{
 const a={seq:1,occurredAt:'2026-11-09T00:00:00Z'},b={seq:2,occurredAt:'2026-11-09T09:00:00+09:00'};assert.deepEqual(sessionEventWindow([a,b]),[b,a]);
});
test('the shared window keeps 35 references without mutating or claiming a complete history',()=>{
 const events=Array.from({length:40},(_,i)=>({seq:i+1,occurredAt:'2026-11-09T00:00:00Z'})),before=structuredClone(events),result=sessionEventWindow(events);
 assert.equal(SESSION_EVENT_WINDOW_LIMIT,35);assert.equal(result.length,35);assert.equal(result[0],events[39]);assert.equal(result[34],events[5]);assert.deepEqual(events,before);
});
test('invalid clocks/sequences and oversized input cannot create an ordered recent window',()=>{
 for(const row of [{seq:1,occurredAt:'2026-02-30T00:00:00Z'},{seq:0,occurredAt:'2026-11-09T00:00:00Z'},{seq:1,occurredAt:{}},{seq:Infinity,occurredAt:'2026-11-09T00:00:00Z'}])assert.deepEqual(sessionEventWindow([row] as any),[]);
 assert.deepEqual(sessionEventWindow(Array(10001).fill({seq:1,occurredAt:'2026-11-09T00:00:00Z'})),[]);
});