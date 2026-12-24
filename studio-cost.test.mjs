import {test} from 'node:test'
import assert from 'node:assert/strict'
import {studioCost} from './assets/studio-cost.mjs'
test('session totals include more than three renders and flag missing estimates',()=>{
 assert.equal(studioCost([]),'')
 assert.equal(studioCost([0]),'1 render · Cost unavailable')
 assert.equal(studioCost([55000,55000]),'2 renders · Est. $0.11')
 assert.equal(studioCost([55000,null,55000,55000]),'4 renders · Est. $0.165 for 3 of 4')
})
