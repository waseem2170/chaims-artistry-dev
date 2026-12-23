import {test} from 'node:test'
import assert from 'node:assert/strict'
import {studioCost} from './assets/studio-cost.mjs'

test('aggregate estimated costs without rounding individual renders',()=>{
 const first={studioUses:2,studioCostMicros1:55230,studioCostMicros2:55370}
 assert.equal(studioCost([first]),'2 renders · Est. $0.111')
 assert.equal(studioCost([first,{studioUses:1,studioCostMicros1:54400}]),'3 renders · Est. $0.165')
})
test('unknown costs stay explicit and unreserved slots never count',()=>{
 assert.equal(studioCost([]),'')
 assert.equal(studioCost([{studioUses:1,studioCostMicros2:55000}]),'1 render · Cost unavailable')
 assert.equal(studioCost([{studioUses:2,studioCostMicros2:55000}]),'2 renders · Est. $0.055 for 1 of 2')
})
