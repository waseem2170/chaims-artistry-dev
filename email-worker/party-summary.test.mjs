import {test} from 'node:test';
import assert from 'node:assert/strict';
import {partySummary,bookingEmail} from './worker.mjs';
test('email groups makeup counts and excludes legacy guest names',()=>{
 const people=[{makeup:'guest',name:'Private Guest A'},{makeup:'bridal'},{makeup:'guest',name:'Private Guest B'}];
 assert.equal(partySummary(people),'2 × Guest Makeup\n1 × Bridal Makeup');
 const b={startAt:'2026-12-10T12:00:00Z',name:'Contact',email:'test@example.com',phone:'+32470123456',address:'Test address',people,reservationFee:6000};
 for(const kind of ['request','confirmed','declined','reschedule']){
  const result=bookingEmail(kind,b,'test',{});
  assert.match(result.text,/2 × Guest Makeup/);assert.match(result.html,/1 × Bridal Makeup/);
  assert.doesNotMatch(result.text+result.html,/Private Guest/);
 }
 assert.equal(partySummary([{makeup:'bridal'}]),'1 × Bridal Makeup');
});
