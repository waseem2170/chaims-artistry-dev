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
