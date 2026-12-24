import {test} from 'node:test'
import assert from 'node:assert/strict'
import {describe,restore} from './atelier/recipe.mjs'
import {looks,preset} from './atelier/looks.js?v=atelier48'

test('every preset and custom settings survive the booking round trip',()=>{
 for(const [i] of looks.entries()){
  const look=preset(i)
  for(const s of [look,{...look,lip:'#abc123',gloss:64,placement:'lifted',coverage:0,strength:0,glitterAmount:88,lowerLashes:1}]){
   const line=describe(s,'guest')
   assert.ok(line.length<1000)
   assert.equal(describe(restore(line+'\nSome extra booking notes'),'guest'),line)
  }
 }
 const matched={...preset(3),name:'Matched look',matchId:2}
 assert.equal(restore(describe(matched,'bridal')).index,3)
})
test('matched bookings predating named bases keep their Rose Satin default',()=>{
 const legacy=restore('Atelier · guest · Matched look · Intensity 72%')
 assert.equal(looks[legacy.index][0],'Rose Satin')
 assert.equal(legacy.strength,72)
})
test('malformed booking text cannot inject arbitrary editor options',()=>{
 assert.equal(restore('Some notes'),null)
 assert.equal(restore('Atelier · guest · unknown'),null)
 const s=restore('Atelier · guest · Plum Veil · Intensity 101% · Foundation constructor 90% · Lips pink 100%')
 assert.equal(s.strength,50)
 assert.equal(s.foundation,'Match')
 assert.equal(s.lip,preset(looks.findIndex(([name])=>name==='Plum Veil')).lip)
})

import {draftCode,draftLink,readDraft} from './atelier/draft.mjs'
test('Lite codes and links restore exact settings for every look',()=>{
 for(const [i] of looks.entries()){
  const recipe=describe({...preset(i),gloss:64,placement:'sun'},'bridal')
  assert.equal(readDraft(draftCode(recipe)),recipe)
  assert.equal(readDraft(draftLink(recipe)),recipe)
 }
})
test('invalid codes and added instructions are refused',()=>{
 const recipe=describe(preset(),'guest')
 for(const v of ['CA1-abc','x'.repeat(5000),draftCode(recipe+' · added instructions'),draftCode(recipe.replace('64%','invalid').replace('50%','300%'))])assert.equal(readDraft(v),null)
})

test('Pro colour and brush changes survive review and invalidate previous renders',()=>{
 const base=preset(2)
 const edits={foundation:'Honey',foundationHex:'#a06141',gelTint:'#123456',glossTint:'#eedddd',powderTint:'#994322',concealerTint:'#af5827',liner:'#197799',mascaraTint:'#141212',browTint:'#775544',highlightTint:'#ffeedd',contourTint:'#833819',bronzeTint:'#d59977',spread:0,height:100}
 for(const [key,value] of Object.entries(edits)){
  assert.notEqual(describe({...base,[key]:value},'guest'),describe(base,'guest'))
 }
 const note=describe({...base,...edits},'guest')
 const result=restore(note)
 for(const [key,value] of Object.entries(edits))assert.equal(result[key],value)
 assert.equal(describe(result,'guest'),note)
 assert.equal(restore(note.replace('Blush height 100%','Blush height 175%')).height,undefined)
})

test('a dark product HEX survives review and invalid HEX never becomes foundation',()=>{
 const line=describe({...preset(),foundation:'#412819'},'guest')
 assert.equal(restore(line).foundation,'#412819')
 assert.equal(restore(line.replace('#412819','#12xx12')).foundation,'Match')
})

import {exposureCorrection} from './assets/finish.js'
import {foundationRGB} from './atelier/looks.js'
test('custom foundation preserves swatch depth and finishing only counters excess brightness',()=>{
 assert.deepEqual(foundationRGB([192,168,132],'#502919'),[80,41,25])
 assert.equal(exposureCorrection(94,90),0)
 assert.equal(exposureCorrection(94,99),0)
 assert.equal(exposureCorrection(0,99),0)
 assert.equal(exposureCorrection(95,180),.4)
 assert.equal(Math.round((1-exposureCorrection(95,125))*125),98)
})
