import {test} from 'node:test'
import {describe} from '../atelier/recipe.mjs'
import {preset} from '../atelier/looks.js'
import assert from 'node:assert/strict'
import worker from './worker.mjs'
import {validToken,jwk} from '../email-worker/app-check-fixture.mjs'

const origin='https://waseem2170.github.io'
const env={OPENAI_API_KEY:'test-only'}
const file=new Blob([Uint8Array.of(255,216,255),new Uint8Array(120)],{type:'image/jpeg'})
function request(consent='yes',overrides={},extra={}){
 const body=new FormData()
 body.append('before',file,'private-name.jpg')
 body.append('after',file,'private-name.jpg')
 body.append('consent',consent)
 body.append('notes','Never forward')
 for(const [key,value] of Object.entries(extra))body.set(key,value)
 return new Request('https://worker.test/preview',{method:'POST',headers:{Origin:origin,Authorization:'Bearer fake','X-Firebase-AppCheck':validToken,...overrides},body})
}
function setup(t,{enabled=true,usage,error,status=429}={}){
 const edits=[],writes=[]
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(url.includes('/jwks'))return Response.json({keys:[jwk]})
  if(url.includes('accounts:lookup'))return Response.json({users:[{emailVerified:true,localId:'owner'}]})
  if(url.includes('owners/owner'))return Response.json({fields:{enabled:{booleanValue:enabled}}})
  if(url.includes('/bookings/'))writes.push(url)
  if(url==='https://api.openai.com/v1/images/edits'){
   edits.push(options)
   return error?Response.json({error},{status}):Response.json({usage,data:[{b64_json:'/9j/AA=='}]})
  }
  throw Error('Unexpected request')
 })
 return {edits,writes}
}
test('missing configuration, session, origin, consent or attestation cannot spend',async t=>{
 const {edits,writes}=setup(t)
 for(const [req,settings,status] of [[request(),{},503],[request('yes',{Authorization:''}),env,401],[request('yes',{Origin:'https://test.invalid'}),env,403],[request('no'),env,400],[request('yes',{'X-Firebase-AppCheck':''}),env,403]]){
  assert.equal((await worker.fetch(req,settings)).status,status)
 }
 assert.deepEqual([edits.length,writes.length],[0,0])
})
test('disabled owners cannot render',async t=>{
 const {edits}=setup(t,{enabled:false})
 assert.equal((await worker.fetch(request(),env)).status,403)
 assert.equal(edits.length,0)
})
test('standalone render sends only renamed JPEGs and fixed instructions',async t=>{
 const {edits,writes}=setup(t)
 const result=await worker.fetch(request(),env)
 assert.equal(result.status,200)
 assert.equal(result.headers.get('Cache-Control'),'no-store')
 assert.deepEqual(writes,[])
 const {body,headers}=edits[0]
 assert.deepEqual([...body.keys()],['image[]','image[]','model','quality','size','output_format','prompt'])
 assert.deepEqual(body.getAll('image[]').map(f=>f.name),['before.jpg','after.jpg'])
 const prompt=body.get('prompt')
 assert.match(prompt,/entire background unchanged/)
 assert.match(prompt,/Never lighten a dark foundation/)
 assert.match(prompt,/real cosmetics/)
 assert.match(prompt,/Keep exposure, white balance/)
})
for(const [status,code,expected] of [[400,'billing_hard_limit_reached','quota'],[429,'insufficient_quota','quota'],[429,'rate_limit_exceeded','busy'],[500,'internal_error',null]]){
 test('handles '+code+' without exposing provider details',async t=>{
  const {writes}=setup(t,{status,error:{code,message:'private'}})
  const result=await worker.fetch(request(),env)
  assert.equal(result.status,expected?429:502)
  if(expected)assert.deepEqual(await result.json(),{error:expected})
  assert.deepEqual(writes,[])
 })
}
test('readiness advertises standalone adjustments',async()=>{
 const response=await worker.fetch(new Request('https://worker.test/ready',{headers:{Origin:origin}}),env)
 assert.deepEqual(await response.json(),{ready:true,adjustments:true,standalone:true,recipe:true,codes:false,usage:false})
})
const usage={input_tokens_details:{text_tokens:1000,image_tokens:1000},input_tokens:2000,output_tokens:1400,total_tokens:3400}
test('estimate uses distinct text, image and output prices without writing to bookings',async t=>{
 const {edits,writes}=setup(t,{usage})
 const response=await worker.fetch(request('yes',{},{adjustment:'Softer lashes',aspect:'0.5625'}),env)
 assert.equal(response.status,200)
 assert.equal(response.headers.get('X-Studio-Cost-Micros'),'55000')
 assert.match(response.headers.get('Access-Control-Expose-Headers'),/X-Studio-Cost-Micros/)
 assert.deepEqual(writes,[])
 assert.match(edits[0].body.get('prompt'),/Keep all other makeup and framing unchanged.*Softer lashes/)
 assert.doesNotMatch(edits[0].body.get('prompt'),/Never forward|private-name/)
 const [w,h]=edits[0].body.get('size').split('x').map(Number)
 assert.ok(Math.abs(w/h-.5625)<.01&&w%16===0&&h%16===0&&w*h<=1024*1536)
})
test('unknown token breakdown leaves the cost unknown',async t=>{
 const {writes}=setup(t,{usage:{total_tokens:6000}})
 const response=await worker.fetch(request(),env)
 assert.equal(response.status,200)
 assert.equal(response.headers.has('X-Studio-Cost-Micros'),false)
 assert.equal(writes.length,0)
})
test('reject excessive adjustment text before spending',async t=>{
 const {writes,edits}=setup(t)
 const response=await worker.fetch(request('yes',{},{adjustment:'x'.repeat(601)}),env)
 assert.equal(response.status,400)
 assert.equal(writes.length+edits.length,0)
})

import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {billingMonth,monthlyUsage,recordUsage} from './usage.mjs'
test('the usage endpoint requires an owner and records only successful render totals',async t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec(readFileSync(new URL('usage.sql',import.meta.url),'utf8'))
 db.exec('INSERT INTO studio_budget VALUES(1,20000000)')
 const settings={...env,STUDIO_USAGE:{prepare:sql=>({bind:(...args)=>({
  first:()=>db.prepare(sql).get(...args),run:()=>db.prepare(sql).run(...args)
 })})}}
 const store=settings.STUDIO_USAGE
 setup(t,{usage})
 const req=new Request('https://worker.test/usage',{headers:request().headers})
 const denied=new Request('https://worker.test/usage',{headers:{Origin:origin}})
 assert.equal((await worker.fetch(denied,settings)).status,401)
 const month=billingMonth()
 assert.equal((await worker.fetch(request('no'),settings)).status,400)
 assert.equal((await monthlyUsage(store)).micros,0)
 await Promise.all([worker.fetch(request(),settings),worker.fetch(request('yes',{},{adjustment:'Softer'}),settings)])
 await recordUsage(store,null)
 assert.deepEqual(await (await worker.fetch(req,settings)).json(),{month,limit:20000000,micros:110000,missing:1})
 assert.equal((await monthlyUsage(store,'2099-12')).micros,0)
 assert.equal(billingMonth(new Date('2027-01-01T00:15:00+01:00')),'2026-12')
})
test('unavailable monthly storage never discards a paid image',async t=>{
 setup(t,{usage})
 const res=await worker.fetch(request(),{...env,STUDIO_USAGE:{}})
 assert.equal(res.status,200)
 assert.equal(res.headers.get('X-Studio-Usage-Incomplete'),'true')
})

const darkLook=describe({...preset(2),foundation:'#502919',coverage:88,concealerTint:'#602b15',glitterAmount:0},'guest')
test('the prompt carries the validated recipe and retains previous changes',async t=>{
 const {edits}=setup(t)
 for(const recipe of [darkLook+'\nPrivate note',darkLook.replace('#502919','#ggg999'),'bad']){
  assert.equal((await worker.fetch(request('yes',{},{recipe}),env)).status,400)
 }
 assert.equal((await worker.fetch(request('yes',{},{recipe:darkLook,rendered:'yes',adjustment:'Softer lashes'}),env)).status,200)
 assert.equal(edits.length,1)
 const prompt=edits[0].body.get('prompt')
 assert.match(prompt,/Foundation #502919 88%/)
 assert.match(prompt,/Concealer tint #602b15/)
 assert.match(prompt,/Glitter #\w{6} 0%/)
 assert.match(prompt,/Keep its earlier makeup changes/)
 assert.match(prompt,/Softer lashes/)
 assert.doesNotMatch(prompt,/guest|Private note|Never forward/)
})
test('numbers transfer settings only, require owner to read and expire',async t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 const settings={STUDIO_USAGE:{prepare:sql=>({
  run:()=>db.prepare(sql).run(),bind:(...args)=>({
   first:()=>db.prepare(sql).get(...args),run:()=>db.prepare(sql).run(...args)
  })
 })}}
 const {edits}=setup(t)
 const send=(path,value,owner=false,token=validToken)=>{
  const body=new FormData(),headers={Origin:origin,'X-Firebase-AppCheck':token}
  body.set(path==='draft'?'recipe':'code',value)
  if(owner)headers.Authorization='Bearer fake'
  return worker.fetch(new Request('https://worker.test/'+path,{method:'POST',headers,body}),settings)
 }
 assert.equal((await send('draft',darkLook,false,'')).status,403)
 assert.equal((await send('draft',darkLook+' · private')).status,400)
 const {code}=await (await send('draft',darkLook)).json()
 assert.match(code,/^\d{8}$/)
 assert.equal((await (await send('draft',darkLook)).json()).code,code)
 assert.equal((await send('resolve',code)).status,401)
 assert.equal((await send('resolve','bad',true)).status,400)
 assert.deepEqual(await (await send('resolve',code,true)).json(),{recipe:darkLook})
 db.exec('UPDATE studio_draft SET expires=0')
 assert.equal((await send('resolve',code,true)).status,404)
 assert.equal(db.prepare('SELECT count(*) n FROM studio_draft').get().n,0)
 assert.equal(edits.length,0)
})
