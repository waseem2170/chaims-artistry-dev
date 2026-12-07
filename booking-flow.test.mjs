import test from 'node:test';
import assert from 'node:assert/strict';
import {validDraft} from './assets/booking-draft.mjs';
import {closureHasStarts,unavailableDates} from './assets/calendar-closures.mjs';
test('email return only restores an unexpired matching booking draft',()=>{
 const selection={date:'2026-12-20',hour:11},draft={...selection,version:1,savedAt:1000,fields:{name:'Customer',phone:'+32470123456',street:'Example Street 1',postcode:'2000',city:'Antwerp',country:'BE'},people:[{makeup:'guest'}]};
 assert.ok(validDraft(draft,selection,2000));
 assert.equal(validDraft({...draft,fields:{...draft.fields,name:''}},selection,2000),false);
 assert.equal(validDraft(draft,{...selection,hour:12},2000),false);
 assert.equal(validDraft(draft,selection,1000+86400000),false);
 assert.equal(validDraft({...draft,people:[{makeup:'unknown'}]},selection,2000),false);
});
test('continuous Monday–Friday block disables Monday too, leaving Friday evening',()=>{
 const hours=(start,end)=>Array.from({length:end-start+1},(_,i)=>start+i);
 const closures=new Map([['Monday',{hours:hours(9,24)}],['Tuesday',{fullDay:true,hours:hours(0,24)}],['Friday',{hours:hours(0,17)}]]);
 assert.deepEqual([...unavailableDates(closures)],['Monday','Tuesday']);
 assert.equal(closureHasStarts(closures.get('Friday')),true);
});
test('separate daily work blocks leave evenings consistently available',()=>{
 const work={hours:[9,10,11,12,13,14,15,16,17]};
 assert.equal(closureHasStarts(work,60),true);
 assert.equal(closureHasStarts({hours:[...work.hours,18,19]},60),false);
 assert.equal(closureHasStarts(undefined,270),true);
});
