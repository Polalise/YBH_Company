import test from 'node:test';
import assert from 'node:assert/strict';
import {SnapshotOrder} from '../src/snapshot-order.ts';

test('an uninterrupted refresh applies once',()=>{
  const order=new SnapshotOrder(),refresh=order.beginRefresh();
  assert.equal(order.acceptRefresh(refresh),true);
  assert.equal(order.acceptRefresh(refresh),false);
});
test('every received snapshot supersedes an in-flight refresh without comparing server counters',()=>{
  const order=new SnapshotOrder();
  for(const update of ['activity','same-seq observer error','Work-only','projection recovery','lower-seq restart']){
    const refresh=order.beginRefresh();order.received();
    assert.equal(order.acceptRefresh(refresh),false,update);
    assert.equal(order.acceptRefresh(order.beginRefresh()),true,update+' subsequent refresh');
  }
});
test('the most recently started refresh wins even when HTTP responses finish in reverse order',()=>{
  const order=new SnapshotOrder(),older=order.beginRefresh(),newer=order.beginRefresh();
  assert.equal(order.acceptRefresh(newer),true);
  assert.equal(order.acceptRefresh(older),false);
  const first=order.beginRefresh();order.beginRefresh();
  assert.equal(order.acceptRefresh(first),false,'newer request also invalidates an older response that arrives first');
});
test('connection cleanup invalidates old GETs before a replacement bootstrap or SSE arrives',()=>{
  const order=new SnapshotOrder(),previous=order.beginRefresh();order.invalidate();
  assert.equal(order.acceptRefresh(previous),false);
  order.received();assert.equal(order.acceptRefresh(order.beginRefresh()),true);
});
