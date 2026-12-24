// From the repository root with Playwright and Chrome installed:
// node prelaunch/studio-timeout.cjs
// All requests are intercepted. No sign-in, client photos or paid calls.
const {chromium}=require('playwright')
const fs=require('node:fs'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:393,height:770},hasTouch:true,deviceScaleFactor:1})
  const errors=[]
  let posts=0,finish
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url()),path='.'+u.pathname
   if(u.host.includes('chaims-studio-dev')){
    const headers={'Access-Control-Allow-Origin':'http://localhost','Access-Control-Allow-Headers':'*','Access-Control-Expose-Headers':'X-Studio-Uses, X-Studio-Cost-Micros, X-Studio-Cost-Saved','Access-Control-Allow-Methods':'POST,GET,OPTIONS'}
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:{...headers,'Access-Control-Allow-Headers':'authorization,content-type,x-firebase-appcheck'}})
    if(u.pathname==='/ready')return r.fulfill({json:{standalone:true,ready:true,adjustments:true},headers})
    if(u.pathname==='/usage')return r.fulfill({json:{month:'2026-12',micros:550000+posts*55000,limit:15000000,missing:0},headers})
    assert.equal(u.pathname,'/preview')
    posts++
    const payload=r.request().postDataBuffer().toString('latin1')
    assert(payload.includes('before.jpg')&&payload.includes('after.jpg'))
    assert(payload.includes('Foundation #845237')&&payload.includes('Concealer tint #ab7866'))
    if(posts===2){assert(payload.includes('Softer lashes')&&payload.includes('rendered'));await new Promise(r=>finish=r)}
    const form=await new Response(r.request().postDataBuffer(),{headers:r.request().headers()}).formData()
    return r.fulfill({headers:{...headers,'X-Studio-Cost-Micros':'55000'},
     body:Buffer.from(await form.get('after').arrayBuffer()),contentType:'image/jpeg'})
   }
   if(u.host!=='localhost'||r.request().method()!=='GET'||!fs.existsSync(path))return r.abort()
   if(path.endsWith('/firebase-attestation.js'))return r.fulfill({contentType:'application/javascript',body:'export const bookingAttestation=async()=>"test"'})
   if(path.endsWith('/firebase-booking.js'))return r.fulfill({contentType:'application/javascript',body:`
   export async function connectBooking(c,onUser){
    const account=uid=>({uid,email:uid+'@example.com',getIdToken:async()=>'dummy',getIdTokenResult:async()=>({authTime:new Date(window.signed).toISOString()})})
    window.signed=Date.now()
    window.uid='artist'
    window.login=()=>{window.signed=Date.now();return onUser(account(window.uid))}
    window.logout=()=>onUser(null)
    onUser(account('artist'))
    queueMicrotask(()=>onUser(account('artist')))
    return {
     signIn:async()=>{if(window.uid==='cancel')throw Error('Cancelled');await window.login()},
     signOut:async()=>window.logout(),isAdmin:async()=>window.uid!=='denied',
     requireAdmin:async()=>true,listAdminBookings:async()=>[]
    }
   }`})
   return r.fulfill({path,contentType:path.endsWith('mjs')?'application/javascript':undefined})
  })
  p.on('pageerror',e=>{errors.push(e.message);console.log('error',e.message)})
  p.setDefaultTimeout(7500)
  await p.addInitScript(()=>{
   // Advance wall time without racing the browser's rendering loop.
   const now=Date.now
   window.advance=0
   Date.now=()=>now()+window.advance
   const set=window.setTimeout
   window.setTimeout=(fn,ms,...a)=>{
    if(ms>1795000&&ms<=1800000)window.expire=fn
    return set(fn,ms,...a)
   }
  })
  await p.goto('http://localhost/admin.html')
  const visible=async sel=>p.locator(sel).waitFor({state:'visible'})
  const locked=async (mode='timer')=>{
   await p.evaluate(mode=>{
     window.advance+=1801000
     if(mode==='timer')window.expire()
     else if(mode==='focus')window.dispatchEvent(new Event('focus'))
     else if(mode==='null')window.logout()
     else document.dispatchEvent(new Event('visibilitychange'))
   },mode)
   await visible('#studio-paused')
   await visible('#admin-login:enabled')
   assert(!await p.isVisible('#consultation'))
   assert(!await p.isVisible('#consult-permission'))
   assert(!await p.isVisible('#admin-tools'))
  }
  const login=async(uid='artist')=>{
   await p.evaluate(uid=>window.uid=uid,uid)
   await p.click('#admin-login')
   if(['denied','cancel'].includes(uid)){
     await visible('#admin-login:enabled')
     assert(!await p.isVisible('#consultation'))
     assert(await p.isVisible('#studio-paused'))
   }else await visible('#admin-tools')
  }
  await p.click('.admin-menu summary')
  await p.click('.admin-menu [data-view=studio]')
  await p.setViewportSize({width:1024,height:768})
  await p.click('#pro-new')
  const f=p.frameLocator('#consultation iframe')
  await f.locator('#camera').waitFor()
  await f.locator('#library').setInputFiles('atelier/featured/guest.webp')
  await f.locator('#openEditor:enabled').click()
  await f.locator('#tabs').getByText('Face',{exact:true}).click()
  await f.getByLabel('Foundation HEX').fill('#845237')
  await f.getByLabel('Concealer tint HEX').fill('AB7866')
  await f.locator('#book').waitFor()
  await f.locator('#result').evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  const editor=()=>f.locator('#result').evaluate(c=>c.toDataURL())
  const image=await editor()
  await locked()
  await login('cancel')
  await login('denied')
  await login()
  await f.getByLabel('Foundation HEX').waitFor()
  assert.equal(await f.getByLabel('Foundation HEX').inputValue(),'#845237')
  assert.ok(await editor()===image,'The editor canvas changed on resume')
  console.log('Timeout, cancelled sign-in, denied sign-in and editor restored')
  await f.locator('#book').click()
  await visible('#consult-consent')
  await locked('visibility')
  await login()
  await visible('#consult-consent')
  assert.equal(posts,0)
  await p.click('#consult-consent')
  await visible('#consult-download')
  assert.equal(posts,1)
  await p.setViewportSize({width:393,height:770})
  await p.click('#consult-change')
  await p.fill('#consult-notes','Softer lashes')
  await p.locator('#consult-split').evaluate(el=>{el.value=47;el.dispatchEvent(new Event('input'))})
  await p.evaluate(()=>document.querySelector('#consultation').scrollTop=252)

  const state=()=>p.evaluate(()=>['consult-after','consult-download','consult-notes','consult-split','consult-cost','consultation','consult-caption'].map(id=>{
   const e=document.getElementById(id)
   return [e.src,e.href,e.value,e.scrollTop,id==='consultation'?'':e.textContent]
  }))
  const before=await state()
  await locked('focus')
  await login()
  await visible('#consult-notes')
  assert.deepEqual(await state(),before)
  assert.equal(posts,1)
  console.log('Consent, rendered photo, slider, scroll, download and notes restored')
  await p.click('#consult-refine')
  for(let i=0;i<60&&!finish;i++)await p.waitForTimeout(100)
  assert(finish)
  await locked()
  finish()
  await p.waitForFunction(()=>document.querySelector('#consult-caption').textContent==='AI 2')
  assert(!await p.isVisible('#consult-after'))
  await login()
  await visible('#consult-download')
  assert.equal(posts,2)
  assert.equal(await p.textContent('#consult-caption'),'AI 2')
  await p.locator('#consult-versions button').getByText('AI 1').click()
  await locked('null')
  await login()
  assert.equal(await p.textContent('#consult-caption'),'AI 1')
  assert.equal(posts,2)
  console.log('In-flight render finishes while locked without duplicate requests. Selected version restored')
  await locked()
  await login('other')
  assert(!await p.isVisible('#consultation'))
  assert.equal(await p.locator('#consultation iframe').count(),0)
  assert.equal(await p.locator('#consult-download').getAttribute('href'),null)
  assert.equal(await p.locator('#consult-notes').inputValue(),'')
  console.log('Different owner cannot see previous consultation')
  await p.click('#pro-import')
  await p.fill('#pro-code','12345678')
  await locked()
  await login('other')
  assert.equal(await p.inputValue('#pro-code'),'12345678')
  await p.click('#admin-profile summary')
  await p.click('#admin-logout')
  await visible('#admin-login:enabled')
  assert(!await p.isVisible('#studio-paused'))
  await login('other')
  assert.equal(await p.inputValue('#pro-code'),'')
  assert.deepEqual(errors,[])
  console.log('Draft import preserved and explicit sign out clears it')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
