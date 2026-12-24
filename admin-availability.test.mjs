import {test} from 'node:test'
import assert from 'node:assert/strict'
import {monthDays,busyRanges} from './assets/admin-availability.mjs'
test('Monday-first calendar handles December rollover and leap days',()=>{
 assert.equal(monthDays('2026-12-24').leading,1)
 assert.equal(monthDays('2026-12-31',1).month,'2027-01')
 assert.equal(monthDays('2028-03-31',-1).days.length,29)
})
test('busy ranges combine overlapping bookings and closures without client information',()=>{
 const date='2026-12-24'
 const b={status:'confirmed',date,hour:13,durationMinutes:90}
 assert.deepEqual(busyRanges({hours:[12,13,16]},[b,{...b,hour:9,status:'declined'}],date),['12:00 – 14:30','16:00 – 17:00'])
 assert.deepEqual(busyRanges({fullDay:true},[],date),['All day'])
 assert.deepEqual(busyRanges(null,[],date),[])
})
