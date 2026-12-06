import test from 'node:test';
import assert from 'node:assert/strict';
import {busyDays,mergeBusy,fetchBusyEvents,BUSY_SOURCE} from './busy.mjs';
const event=(start,end,extra={})=>({start:{dateTime:start},end:{dateTime:end},...extra});
test('busy events round outward and include travel, free/cancelled/owned events do not block',()=>{
 const busy=event('2026-12-07T09:30:00+01:00','2026-12-07T17:00:00+01:00');
 const result=busyDays([busy,{...busy,transparency:'transparent'},{...busy,status:'cancelled'},event('2026-12-08T09:00:00+01:00','2026-12-08T10:00:00+01:00',{extendedProperties:{private:{chaimsProject:'p'}}})],'p','2026-12-01','2027-01-01');
 assert.deepEqual(result.get('2026-12-07'),[9,10,11,12,13,14,15,16,17]);assert.equal(result.size,1);
});
test('all-day exclusive ends and expanded recurring events across DST',()=>{
 const result=busyDays([{start:{date:'2026-03-28'},end:{date:'2026-03-30'}},event('2026-03-30T09:00:00+02:00','2026-03-30T17:00:00+02:00',{recurringEventId:'work'})],'p','2026-03-01','2026-04-01');
 assert.equal(result.get('2026-03-28').length,25);assert.equal(result.get('2026-03-29').length,25);assert.deepEqual(result.get('2026-03-30'),[9,10,11,12,13,14,15,16,17]);
});
test('removed events preserve other blocks, including legacy full days',()=>{
 assert.deepEqual(mergeBusy({blocks:{vacation:[9,10],[BUSY_SOURCE]:[12,13]},hours:[9,10,12,13]},null).hours,[9,10]);
 assert.equal(mergeBusy({blocks:{[BUSY_SOURCE]:[9]},hours:[9]},null),null);
 assert.equal(mergeBusy({fullDay:true},[9]).hours.length,25);
});
test('all pages must succeed before replacement snapshot is returned',async t=>{
 let calls=0;t.mock.method(globalThis,'fetch',async url=>{calls++;assert.equal(new URL(url).searchParams.get('singleEvents'),'true');return calls===1?Response.json({items:[],nextPageToken:'next'}):new Response('',{status:503});});
 await assert.rejects(fetchBusyEvents('cal','secret','2026-12-01','2027-12-01'),/read failed/);assert.equal(calls,2);
});
