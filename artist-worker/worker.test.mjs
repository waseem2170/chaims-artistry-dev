import {test} from 'node:test'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import worker from './worker.mjs'
import {validToken,jwk} from '../email-worker/app-check-fixture.mjs'

const origin='https://waseem2170.github.io'
const env={OPENAI_API_KEY:'test-only'}
const file=new Blob([Uint8Array.of(255,216,255),new Uint8Array(120)],{type:'image/jpeg'})
function request(consent='yes',overrides={}){
 const body=new FormData()
 body.append('bookingId','example')
 body.append('before',file,'private-name.jpg')
 body.append('after',file,'private-name.jpg')
 body.append('consent',consent)
 body.append('notes','Never forward')
 return new Request('https://worker.test/preview',{method:'POST',headers:{Origin:origin,Authorization:'Bearer fake','X-Firebase-AppCheck':validToken,...overrides},body})
}
function setup(t,{enabled=true,status='confirmed',count=0,fail=false,conflict=false}={}){
 const edits=[],writes=[]
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(url.includes('/jwks'))return Response.json({keys:[jwk]})
  if(url.includes('accounts:lookup'))return Response.json({users:[{emailVerified:true,localId:'owner'}]})
  if(url.includes('owners/owner'))return Response.json({fields:{enabled:{booleanValue:enabled}}})
  if(url.includes('bookings/example')){
   if(options.method==='PATCH'){
    writes.push({url,body:JSON.parse(options.body)})
    return Response.json({updateTime:'v2'},{status:conflict?409:200})
   }
   return Response.json({updateTime:'v1',fields:{studioUses:{integerValue:String(count)},status:{stringValue:status}}})
  }
  if(url==='https://api.openai.com/v1/images/edits'){
   edits.push(options)
   return Response.json({data:[{b64_json:'/9j/AA=='}]},{status:fail?500:200})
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
for(const [config,status] of [[{enabled:false},403],[{status:'declined'},403],[{count:3},429],[{conflict:true},409]]){
 test('no AI call for '+JSON.stringify(config),async t=>{
  const {edits}=setup(t,config)
  assert.equal((await worker.fetch(request(),env)).status,status)
  assert.equal(edits.length,0)
 })
}
test('success reserves one slot and sends only the two renamed JPEGs and fixed instructions',async t=>{
 const {edits,writes}=setup(t,{count:1})
 const result=await worker.fetch(request(),env)
 assert.equal(result.status,200)
 assert.equal(result.headers.get('Cache-Control'),'no-store')
 assert.equal(result.headers.get('X-Studio-Uses'),'2')
 assert.deepEqual(writes[0].body,{fields:{studioUses:{integerValue:'2'}}})
 assert.match(writes[0].url,/currentDocument.updateTime=v1/)
 const {body,headers}=edits[0]
 assert.deepEqual([...body.keys()],['image[]','image[]','model','quality','size','output_format','prompt'])
 assert.deepEqual(body.getAll('image[]').map(f=>f.name),['before.jpg','after.jpg'])
 // The approved CHAIMS prompt is sent verbatim, with the original first (Mode C).
 const prompt=body.get('prompt')
 assert.match(prompt,/MODE C — ORIGINAL AND DIGITAL DRAFT/)
 assert.equal(prompt.match(/^STEP \d+ — /gm).length,17)
 assert.equal(createHash('sha256').update(prompt).digest('hex'),'34ee4d5e534f1b09b02a805ebeb0557a5055609f62899909d714829492f16589')
 assert.deepEqual(headers,{Authorization:'Bearer test-only'})
})
test('on provider failure undo only our own reservation',async t=>{
 const {writes}=setup(t,{fail:true})
 const result=await worker.fetch(request(),env)
 assert.equal(result.status,502)
 assert.equal(result.headers.get('X-Studio-Uses'),'0')
 assert.match(writes[1].url,/currentDocument.updateTime=v2/)
})
