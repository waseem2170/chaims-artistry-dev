import {verifyAppCheck} from '../email-worker/app-check.mjs'
import {boundedFormData,RequestError} from '../email-worker/security.mjs'
import {bookingConfig} from '../assets/booking-config.js'

const origin='https://waseem2170.github.io'
const {projectId,apiKey}=bookingConfig.firebase
const database='https://firestore.googleapis.com/v1/projects/'+projectId+'/databases/(default)/documents/'
const instruction=`Create a realistic in-person makeup consultation preview. Edit only cosmetics on the adult portrait in image 1. Image 2 is the same portrait wearing the selected virtual makeup. Translate that exact colour palette, placement, finish, intensity, eyeliner, lash style, brows, cheeks and lips into realistically applied makeup. Preserve the person's identity, proportions, skin tone and texture, pores, nose definition, facial hair, expression, hair, lighting, background, framing and clothing from image 1. Avoid reshaping, smoothing, added accessories, or text. Return one portrait, no comparison or border.`

// Verify the identity through Firebase, then read the enabled owner document
// with that same ID token. Firestore rules enforce Google sign-in and 30 min.
async function authorize(request){
 const auth=request.headers.get('Authorization'),check=request.headers.get('X-Firebase-AppCheck')
 if(!/^Bearer [^\s]{1,8192}$/.test(auth||''))throw new RequestError('Session required',401)
 await verifyAppCheck(check)
 const lookup=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(apiKey),{
  method:'POST',headers:{'Content-Type':'application/json','X-Firebase-AppCheck':check},
  body:JSON.stringify({idToken:auth.slice(7)})
 })
 if(!lookup.ok)throw new RequestError('Sign in again',401)
 const user=(await lookup.json()).users?.[0]
 if(!user?.emailVerified||user.disabled||!/^[-\w]{1,128}$/.test(user.localId))throw new RequestError('Owner required',403)
 const headers={Authorization:auth,'X-Firebase-AppCheck':check}
 const owner=await fetch(database+'owners/'+user.localId,{headers})
 if(!owner.ok||(await owner.json()).fields?.enabled?.booleanValue!==true)throw new RequestError('Owner required',403)
 return headers
}

async function changeCount(url,headers,updateTime,count){
 const query=new URLSearchParams({'updateMask.fieldPaths':'studioUses','currentDocument.updateTime':updateTime})
 return fetch(url+'?'+query,{method:'PATCH',headers:{...headers,'Content-Type':'application/json'},
  body:JSON.stringify({fields:{studioUses:{integerValue:String(count)}}})})
}
async function reserve(id,headers){
 const url=database+'bookings/'+id
 const booking=await fetch(url,{headers})
 if(!booking.ok)throw new RequestError('Appointment unavailable',403)
 const {fields,updateTime}=await booking.json()
 if(!updateTime||fields?.status?.stringValue!=='confirmed')throw new RequestError('Approved appointments only',403)
 const used=Number(fields.studioUses?.integerValue??0)
 if(!Number.isInteger(used)||used<0||used>=3)throw new RequestError('Preview limit reached',429)
 // The update time precondition prevents simultaneous taps spending the last slot twice.
 const result=await changeCount(url,headers,updateTime,used+1)
 if(!result.ok)throw new RequestError('Refresh the appointment',409)
 const reserved=await result.json()
 return {count:used+1,release:()=>changeCount(url,headers,reserved.updateTime,used)}
}

async function preview(request,env,responseHeaders){
 const headers=await authorize(request)
 const form=await boundedFormData(request,6*1024*1024)
 const id=form.get('bookingId')
 if(typeof id!=='string'||!/^[-\w]{1,100}$/.test(id)||form.get('consent')!=='yes')throw new RequestError('Missing appointment or permission',400)
 const edit=new FormData()
 for(const key of ['before','after']){
  const img=form.get(key)
  if(img?.type!=='image/jpeg'||img.size<100||img.size>3*1024*1024)throw new RequestError('Invalid photo',400)
  const magic=new Uint8Array(await img.slice(0,3).arrayBuffer())
  if(magic[0]!==255||magic[1]!==216||magic[2]!==255)throw new RequestError('Invalid JPEG',400)
  edit.append('image[]',img,key+'.jpg')
 }
 edit.set('model','gpt-image-2.6-flare')
 edit.set('quality','high')
 edit.set('size','1024x1536')
 edit.set('output_format','jpeg')
 edit.set('prompt',instruction)
 const slot=await reserve(id,headers)
 responseHeaders['X-Studio-Uses']=String(slot.count)
 try{
  const result=await fetch('https://api.openai.com/v1/images/edits',{
   method:'POST',headers:{Authorization:'Bearer '+env.OPENAI_API_KEY},body:edit,redirect:'error',signal:AbortSignal.timeout(120000)
  })
  if(!result.ok)throw Error()
  const encoded=(await result.json()).data?.[0]?.b64_json
  if(!encoded?.startsWith('/9j/')||encoded.length>16000000)throw Error()
  const raw=atob(encoded),bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  return new Response(bytes,{headers:{...responseHeaders,'Content-Type':'image/jpeg'}})
 }catch{
  const released=await slot.release().catch(()=>null)
  if(released?.ok)responseHeaders['X-Studio-Uses']=String(slot.count-1)
  throw new RequestError('Preview unavailable',502)
 }
}

export default {async fetch(request,env){
 if(request.headers.get('Origin')!==origin)return new Response('Denied',{status:403})
 const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers':'Authorization, Content-Type, X-Firebase-AppCheck',
  'Access-Control-Expose-Headers':'X-Studio-Uses','Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'}
 const {pathname}=new URL(request.url)
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers})
 if(pathname==='/ready'&&request.method==='GET')return Response.json({ready:!!env.OPENAI_API_KEY},{headers})
 if(pathname!=='/preview'||request.method!=='POST')return new Response('Not found',{status:404,headers})
 if(!env.OPENAI_API_KEY)return new Response('Unavailable',{status:503,headers})
 try{return await preview(request,env,headers)}
 catch(error){
  if(error instanceof RequestError)return new Response(error.message,{status:error.status,headers})
  return new Response('Unavailable',{status:503,headers})
 }
}}
