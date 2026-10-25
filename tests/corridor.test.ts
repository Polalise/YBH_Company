import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findPath,OfficeNavigation} from '../src/office/navigation.ts';
import {CORRIDOR_WIDTH} from '../src/office/world.ts';
test('opposite corridor traffic takes separate right-hand lanes horizontally and vertically',()=>{
 assert.equal(CORRIDOR_WIDTH,2);
 const east=findPath({x:1,y:5.5},{x:15,y:5.5})!,west=findPath({x:15,y:4.5},{x:1,y:4.5})!;
 assert.ok(east.length&&west.length);assert.ok(east.every(p=>p.y===5.5));assert.ok(west.every(p=>p.y===4.5));
 const south=findPath({x:4.5,y:1},{x:4.5,y:21})!,north=findPath({x:5.5,y:21},{x:5.5,y:1})!;
 assert.ok(south.every(p=>p.x===4.5));assert.ok(north.every(p=>p.x===5.5));
});
test('opposite long-distance room changes complete without touching or losing their seat reservations',()=>{
 const nav=new OfficeNavigation();nav.sync([{id:'east',room:'reading'},{id:'west',room:'quota'}]);nav.sync([{id:'east',room:'quota'},{id:'west',room:'reading'}]);
 let min=Infinity;
 for(let i=0;i<2200;i++){nav.step(.04);const [a,b]=[...nav.agents.values()];min=Math.min(min,Math.hypot(a.x-b.x,a.y-b.y));}
 assert.ok(min>=.38);for(const a of nav.agents.values())assert.ok(Math.hypot(a.x-a.goal.x,a.y-a.goal.y)<.001);
});
