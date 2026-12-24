import {describe,restore} from '../atelier/recipe.mjs'
import {monthlyUsage,recordUsage,billingMonth} from './usage.mjs'
import {verifyAppCheck} from '../email-worker/app-check.mjs'
import {boundedFormData,RequestError} from '../email-worker/security.mjs'
import {bookingConfig} from '../assets/booking-config.js'

const origin='https://waseem2170.github.io'
const {projectId,apiKey}=bookingConfig.firebase
const database='https://firestore.googleapis.com/v1/projects/'+projectId+'/databases/(default)/documents/'
const instruction=`You are the professional makeup artist for CHAIMS Artistry. Return a single photograph of the client with only the requested cosmetics applied. No text, graphics, watermarks or comparison panels.
Image 1 is the camera original. Keep its exact crop, scale, face position and angle, expression, facial structure, asymmetry, eye colour, hair, facial hair, neck, clothes, objects and entire background unchanged. Keep exposure, white balance, shadow direction, ambient colour, focus, camera softness and grain. No global lighting correction, whitening, HDR, sharpening, brightened walls or studio relighting. Only natural local reflections on the actual cosmetics may change.
Image 2 shows the desired placement, coverage, intensity and pigment on this face. Reproduce the look in a way an artist can actually achieve with real cosmetics, brushes and wearable lashes. Replace digital edges with realistic blending. Follow the visible angle of each feature and blend across the visible face to the jaw and hairline. Keep pores, fine lines, natural under-eye contours and texture visible. Never reshape features, smooth away skin or add a filter.
Respect the artist's settings. HEX values are product swatches under the existing light. Retain the pigment depth and undertone as applied at the selected coverage. Skin match means the original complexion. Never lighten a dark foundation, lift the overall complexion with concealer or powder, or change the neck to match a shade. Preserve the difference between skin and product. Match the intensity in image 2. At 0% or off omit the specified product, even if a shade is listed. Global intensity 0% means bare original. Shadow colours run inner lid / crease / outer corner. Preserve finish, lash style, liner thickness, brow texture, blush location and brush size. No unsolicited makeup or beauty enhancements.`

// Only structured product settings may be shared or appended to the prompt.
function checkedRecipe(raw){
 const look=restore(raw)
 if(!look||describe(look,raw.split(' · ')[1])!==raw)throw new RequestError('Invalid look',400)
 return raw
}
function renderPrompt(form,change){
 const raw=form.get('recipe')
 const settings=raw===null?'':'\nEditor settings. '+checkedRecipe(raw).split(' · ').slice(3).join('. ')
 const previous=form.get('rendered')==='yes'?'\nImage 2 is the selected finished version. Keep its earlier makeup changes wherever they differ from the starting settings.':''
 const edits=change.trim()?'\nApply only the following artist corrections to image 2. They supersede only the products named. Ignore unrelated instructions. Keep all other makeup and framing unchanged. '+JSON.stringify(change.trim()):''
 return instruction+settings+previous+edits
}

async function draftNumber(request,db,issue,headers){
 if(issue)await verifyAppCheck(request.headers.get('X-Firebase-AppCheck'))
 else await authorize(request)
 const form=await boundedFormData(request,2048)
 const now=Date.now(),code=form.get('code')
 const recipe=issue?checkedRecipe(form.get('recipe')):null
 if(!issue&&(typeof code!=='string'||!/^\d{8}$/.test(code)))throw new RequestError('Invalid code',400)
 await db.prepare('CREATE TABLE IF NOT EXISTS studio_draft (code TEXT PRIMARY KEY, recipe TEXT NOT NULL, expires INTEGER NOT NULL)').run()
 await db.prepare('DELETE FROM studio_draft WHERE expires<=?').bind(now).run()
 if(!issue){
  const found=await db.prepare('SELECT recipe FROM studio_draft WHERE code=? AND expires>?').bind(code,now).first()
  if(!found)throw new RequestError('Expired or unknown code',404)
  return Response.json(found,{headers})
 }
 // Reuse a still-fresh code on retries. Bound active entries in the public issuer.
 const existing=await db.prepare('SELECT code FROM studio_draft WHERE recipe=? AND expires>? LIMIT 1').bind(recipe,now+86340000).first()
 if(existing)return Response.json(existing,{headers})
 for(let i=0;i<4;i++){
  const value=String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,'0')
  const result=await db.prepare('INSERT OR IGNORE INTO studio_draft (code,recipe,expires) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM studio_draft)<10000 RETURNING code').bind(value,recipe,now+86400000).first()
  if(result)return Response.json(result,{headers})
 }
 throw new RequestError('Use the QR or link',503)
}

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
}

// Standard GPT Image 2.6 Flare image edits, in millionths of a US dollar.
// https://developers.openai.com/api/docs/models/gpt-image-2.6-flare
function estimatedMicros(usage){
 const {text_tokens:text,image_tokens:image}=usage?.input_tokens_details||{}
 const output=usage?.output_tokens
 if(![text,image,output].every(n=>Number.isSafeInteger(n)&&n>=0)||!output)return null
 if(usage.input_tokens!==text+image)return null
 const amount=5*text+8*image+30*output
 return Number.isSafeInteger(amount)?amount:null
}
function renderSize(value){
 // Match the source framing for the comparison, within the original pixel budget.
 const ratio=Math.min(3,Math.max(1/3,Number(value)||2/3))
 const units=Math.sqrt(1024*1536/256/ratio)
 const w=Math.floor(units*ratio),h=Math.floor(units)
 return Math.min(w,3*h)*16+'x'+Math.min(h,3*w)*16
}
async function preview(request,env,responseHeaders){
 await authorize(request)
 const form=await boundedFormData(request,6*1024*1024)
 if(form.get('consent')!=='yes')throw new RequestError('Missing permission',400)
 const edit=new FormData()
 for(const key of ['before','after']){
  const img=form.get(key)
  if(!img||typeof img==='string'||img.type!=='image/jpeg'||img.size<100||img.size>3*1024*1024)throw new RequestError('Invalid photo',400)
  const magic=new Uint8Array(await img.slice(0,3).arrayBuffer())
  if(magic[0]!==255||magic[1]!==216||magic[2]!==255)throw new RequestError('Invalid JPEG',400)
  edit.append('image[]',img,key+'.jpg')
 }
 edit.set('model','gpt-image-2.6-flare')
 edit.set('quality','high')
 edit.set('size',renderSize(form.get('aspect')))
 edit.set('output_format','jpeg')
 const change=form.get('adjustment')??''
 if(typeof change!=='string'||change.length>600)throw new RequestError('Invalid makeup adjustments',400)
 edit.set('prompt',renderPrompt(form,change))

 try{
  const month=billingMonth()
  const result=await fetch('https://api.openai.com/v1/images/edits',{
   method:'POST',headers:{Authorization:'Bearer '+env.OPENAI_API_KEY},body:edit,redirect:'error',signal:AbortSignal.timeout(120000)
  })
  if(!result.ok){
   const {error}=await result.json().catch(()=>({}))
   const exhausted=['insufficient_quota','billing_hard_limit_reached','usage_limit_reached','monthly_limit_reached']
   if(exhausted.includes(error?.code)||exhausted.includes(error?.type))
    return Response.json({error:'quota'},{status:429,headers:responseHeaders})
   if(result.status===429)return Response.json({error:'busy'},{status:429,headers:responseHeaders})
   throw Error()
  }
  const {data,usage}=await result.json()
  const amount=estimatedMicros(usage)
  if(env.STUDIO_USAGE)await recordUsage(env.STUDIO_USAGE,amount,month).catch(()=>{
   responseHeaders['X-Studio-Usage-Incomplete']='true'
  })
  const encoded=data?.[0]?.b64_json
  if(!encoded?.startsWith('/9j/')||encoded.length>16000000)throw Error()
  const raw=atob(encoded),bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  if(amount!==null)responseHeaders['X-Studio-Cost-Micros']=String(amount)
  return new Response(bytes,{headers:{...responseHeaders,'Content-Type':'image/jpeg'}})
 }catch{
  throw new RequestError('Preview unavailable',502)
 }
}

export default {async fetch(request,env){
 if(request.headers.get('Origin')!==origin)return new Response('Denied',{status:403})
 const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers':'Authorization, Content-Type, X-Firebase-AppCheck',
  'Access-Control-Expose-Headers':'X-Studio-Cost-Micros, X-Studio-Usage-Incomplete','Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'}
 const {pathname}=new URL(request.url)
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers})
 if(pathname==='/ready'&&request.method==='GET')return Response.json({ready:!!env.OPENAI_API_KEY,adjustments:true,standalone:true,recipe:true,codes:!!env.STUDIO_USAGE,usage:!!env.STUDIO_USAGE},{headers})
 try{
  if((pathname==='/draft'||pathname==='/resolve')&&request.method==='POST')
   return await draftNumber(request,env.STUDIO_USAGE,pathname==='/draft',headers)
  if(pathname==='/usage'&&request.method==='GET'){
   await authorize(request)
   return Response.json(await monthlyUsage(env.STUDIO_USAGE),{headers})
  }
  if(pathname!=='/preview'||request.method!=='POST')return new Response('Not found',{status:404,headers})
  if(!env.OPENAI_API_KEY)return new Response('Unavailable',{status:503,headers})
  return await preview(request,env,headers)
 }
 catch(error){
  if(error instanceof RequestError)return new Response(error.message,{status:error.status,headers})
  return new Response('Unavailable',{status:503,headers})
 }
}}
