import {finishPortrait} from './finish.js?v=54'
import {setupScanner} from '../atelier/qr-draft.mjs?v=52'
import {matchPhoto,readDraft} from '../atelier/draft.mjs?v=atelier51'
import {studioCost,dollars} from './studio-cost.mjs?v=51'
import {describe,restore} from '../atelier/recipe.mjs?v=atelier54'
import {bookingAttestation} from './firebase-attestation.js?v=20261210recovery'

const service='https://chaims-studio-dev.waseem-malik1999.workers.dev'
const $=id=>document.getElementById(id)
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text})
const limitMessage='Oops, girl! You’ve reached your limit for this month.'
export function setupStudio({guard,getUser}){
 const dialog=$('consultation'),loading=$('consult-loading'),review=$('consult-review')
 const notes=$('consult-notes'),permission=$('consult-permission'),generate=$('consult-generate')
 const stage=$('consult-stage'),split=$('consult-split'),expand=$('consult-expand')
 const adjust=$('consult-adjust'),change=$('consult-change'),download=$('consult-download')
 const status=message=>$('consult-availability').textContent=message
 let session,recipe,thumbnail,paused,revision=0
 const stopScanner=setupScanner($('pro-scan'),$('pro-reader'),text=>$('pro-message').textContent=text,value=>{
  clearDraft()
  preview(value)
 })
 const slider=$('pro-divider')
 slider.oninput=()=>{
  $('pro-comparison').style.setProperty('--position',slider.value+'%')
  slider.setAttribute('aria-valuetext',slider.value+'% before, '+(100-slider.value)+'% virtual try-on')
 }
 slider.oninput()
 let usageRequest,incompleteMonth
 async function refreshUsage(){
  usageRequest?.abort()
  const controller=usageRequest=new AbortController()
  const spend=$('pro-spend'),note=$('pro-usage-note'),bar=$('pro-usage').querySelector('progress')
  if(bar.hidden)spend.textContent='Checking…'
  const user=getUser()
  if(!user||$('admin-tools').hidden||$('studio-view').hidden||$('pro-home').hidden||session||document.hidden)return
  const timer=setTimeout(()=>controller.abort(),12000)
  try{
   const [token,check]=await Promise.all([user.getIdToken(),bookingAttestation()])
   const r=await fetch(service+'/usage',{cache:'no-store',redirect:'error',signal:controller.signal,
    headers:{Authorization:'Bearer '+token,'X-Firebase-AppCheck':check||''}})
   if(!r.ok)throw Error()
   const {month,micros,limit,missing}=await r.json()
   if(controller!==usageRequest||getUser()!==user)return
   if(!Number.isSafeInteger(micros)||!Number.isSafeInteger(limit)||!limit)throw Error()
   const money=n=>'$'+(n/1e6).toFixed(2)
   $('pro-period').textContent=new Date(month+'-01T00:00Z').toLocaleString('en-GB',{month:'long',timeZone:'UTC'})+' usage'
   spend.textContent=money(micros)+' / '+money(limit)
   bar.max=limit
   bar.value=Math.min(micros,limit)
   bar.hidden=false
   note.textContent=micros>=limit?limitMessage:missing||incompleteMonth===month?'Partial estimate · Some render costs are missing.':'Estimated spend · Monthly limit in USD'
  }catch{
   if(controller===usageRequest){
    bar.hidden=true
    spend.textContent='Usage unavailable'
    note.textContent=''
    const retry=node('button','Retry')
    retry.onclick=refreshUsage
    note.append(retry)
   }
  }finally{clearTimeout(timer)}
 }
 function refreshIfVisible(){
  if(!document.hidden&&!session&&!$('admin-tools').hidden&&!$('studio-view').hidden&&!$('pro-home').hidden)refreshUsage()
 }
 document.addEventListener('visibilitychange',refreshIfVisible)
 setInterval(refreshIfVisible,120000)
 function clearDraft(){
  stopScanner()
  revision++
  $('pro-message').classList.remove('matching')
  recipe=null
  $('pro-preview').hidden=true
  $('pro-thumbnail').removeAttribute('src')
  if(thumbnail)URL.revokeObjectURL(thumbnail)
  thumbnail=null
  $('pro-message').textContent=''
 }
 function home(importing=false){
  clearDraft()
  $('pro-code').value=''
  $('pro-home').hidden=importing
  $('pro-draft').hidden=!importing
  if(!importing)refreshUsage()
  if(importing)$('pro-message').textContent='Scan a QR code, enter the eight digits or paste a Lite link. A photo gives an approximate match.'
 }
 function preview(value,file){
  const look=restore(value)
  if(!look){
   $('pro-message').textContent='This draft couldn’t open. Paste the full Chaims Atelier Lite link or code.'
   return
  }
  $('pro-code').value=''
  recipe=value
  $('pro-message').textContent=''
  $('pro-name').textContent=look.name
  $('pro-swatches').replaceChildren(...palette(look))
  const img=$('pro-thumbnail')
  const name=look.name.replaceAll(' ','')
  const featured=['SoftRomance','VelvetNude','BlueHour','GoldenBride','JadeSilk','LilacIce','MochaSmoke','PlumFlick','PlumVeil','RoseSatin','RubyVelvet','SaffronSilk']
  img.src=file?(thumbnail=URL.createObjectURL(file)):'atelier/featured/'+(featured.includes(name)?name:'guest')+'.webp'
  $('pro-source').textContent=file?'✓ Colours estimated from photo':'✓ Draft loaded · Sample portrait'
  $('pro-preview').hidden=false
 }
 function palette(look){
  return ['inner','crease','shadow','blush','lip'].map(k=>{
   const dot=node('span','')
   dot.style.backgroundColor=look[k]
   dot.title=k+' '+look[k]
   return dot
  })
 }
 $('pro-new').onclick=()=>open()
 $('pro-back').onclick=()=>home()
 $('pro-import').onclick=()=>home(true)
 $('pro-code').oninput=clearDraft
 $('pro-form').onsubmit=async e=>{
  e.preventDefault()
  clearDraft()
  const raw=$('pro-code').value,code=raw.replace(/[\s-]/g,'')
  if(!/^\d{8}$/.test(code))return preview(readDraft(raw))
  const id=revision
  $('pro-message').textContent='Opening draft…'
  try{
   await guard()
   const [token,check]=await Promise.all([getUser().getIdToken(),bookingAttestation()])
   if(id!==revision)return
   const body=new FormData()
   body.set('code',code)
   const result=await fetch(service+'/resolve',{method:'POST',body,redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{Authorization:'Bearer '+token,'X-Firebase-AppCheck':check||''}})
   if(id!==revision)return
   if(result.status===404){
    $('pro-message').textContent='Code not found or expired. Ask for the QR code or link.'
    return
   }
   if(!result.ok)throw Error()
   const draft=await result.json()
   if(id===revision)preview(draft.recipe)
  }catch{
   if(id===revision)$('pro-message').textContent='Couldn’t open this number. Try again or use the QR code or link.'
  }
 }
 $('pro-photo').onclick=()=>$('pro-file').click()
 $('pro-file').onchange=async e=>{
  const [file]=e.target.files
  e.target.value=''
  if(!file)return
  clearDraft()
  $('pro-code').value=''
  const id=revision
  const message=$('pro-message'),logo=new Image()
  logo.src='atelier/pro.png?v=57'
  logo.alt='CHAIMS Atelier Pro'
  message.classList.add('matching')
  message.replaceChildren(logo,'Matching makeup colours…')
  try{
   const look=await matchPhoto(file)
   if(id===revision)preview(describe(look,'guest'),file)
  }catch(err){
   if(id===revision)message.textContent=err.message
  }finally{if(id===revision)message.classList.remove('matching')}
 }
 $('pro-continue').onclick=()=>{if(recipe)open(recipe)}
 function expanded(active){
  stage.classList.toggle('expanded',active)
  expand.setAttribute('aria-pressed',String(active))
  expand.setAttribute('aria-label',active?'Exit full screen':'Full screen')
  review.querySelector('header').inert=review.querySelector('.consult-summary').inert=active
  if(!active&&document.fullscreenElement===stage)document.exitFullscreen().catch(()=>{})
 }
 expand.onclick=()=>{
  const active=!stage.classList.contains('expanded')
  expanded(active)
  // The viewport layout also works in mobile browsers without Fullscreen API support.
  if(active&&document.fullscreenEnabled&&stage.requestFullscreen)stage.requestFullscreen().catch(()=>{})
 }
 document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)expanded(false)})
 function divider(value){
  split.value=value
  stage.style.setProperty('--pos',split.value+'%')
  const x=split.value/100,w=$('consult-photo').clientWidth
  stage.style.setProperty('--shift',Math.max(-40,-20+Math.max(0,20-w*x)-Math.max(0,20-w*(1-x)))+'px')
  stage.classList.toggle('end',x*w<80)
  stage.classList.toggle('start',(1-x)*w<90)
  split.setAttribute('aria-valuetext',split.value+'% original, '+(100-split.value)+'% '+$('consult-caption').textContent)
 }
 new ResizeObserver(()=>{
  const s=session
  if(!s?.aspect||!stage.clientWidth)return
  const w=Math.min(stage.clientWidth,stage.clientHeight*s.aspect)
  $('consult-photo').style.width=w+'px'
  $('consult-photo').style.height=w/s.aspect+'px'
  divider(split.value)
 }).observe(stage)
 split.oninput=()=>divider(split.value)
 function toggleNotes(open){
  adjust.hidden=!open
  change.setAttribute('aria-expanded',String(open))
  change.textContent=open?'Close':'Change look'
  if(open){
   notes.focus({preventScroll:true})
   adjust.scrollIntoView({block:'nearest'})
  }
  if(session?.selected)controls(session)
 }
 change.onclick=async()=>{
  toggleNotes(adjust.hidden)
  const s=session
  if(adjust.hidden||!s||s.quota||s.adjustments===true)return
  // A Worker update can arrive during an open session. This check never renders.
  try{
   const info=await readiness(AbortSignal.timeout(6000))
   if(session!==s||s.request||adjust.hidden)return
   s.adjustments=!!info.adjustments
   controls(s)
  }catch{
   if(session===s&&!s.request&&!adjust.hidden){
    s.adjustments=null
    controls(s)
   }
  }
 }
 notes.oninput=()=>{
  if(session?.selected)session.selected.pendingNotes=notes.value
 }
 function clearPortrait(s){
  s.request?.abort()
  s.request=null
  s.sending=false
  s.consent=false
  s.adjustments=null
  s.pending=null
  if(permission.open)permission.close()
  expanded(false)
  toggleNotes(false)
  notes.value=''
  for(const url of s.urls)URL.revokeObjectURL(url)
  s.urls=[]
  s.versions=[]
  s.selected=s.original=s.mask=null
  for(const id of ['consult-versions','tip-client','tip-artist'])$(id).replaceChildren()
  download.removeAttribute('href')
  for(const id of ['consult-before','consult-after'])$(id).removeAttribute('src')
 }
 function end(){
  const s=session
  if(!s)return
  session=null
  clearTimeout(s.timer)
  clearTimeout(s.reveal)
  clearPortrait(s)
  s.frame.remove()
  review.hidden=true
  loading.hidden=true
  for(const id of ['consult-recipe','consult-look','consult-palette','consult-availability','consult-cost'])$(id).replaceChildren()
  dialog.close()
  home()
 }
 // Closing a dialog keeps its iframe mounted. Only end/reset releases the
 // portrait, history and object URLs. A submitted render may finish while locked.
 function pause(uid){
  if(paused)return true
  if(!uid||(!session&&($('studio-view').hidden||$('pro-draft').hidden)))return false
  paused={uid,scroll:dialog.scrollTop,pageY:window.scrollY,expanded:stage.classList.contains('expanded')}
  stopScanner()
  usageRequest?.abort()
  session?.frame.contentWindow?.postMessage({action:'suspend'},location.origin)
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
  if(permission.open)permission.close()
  dialog.close()
  return true
 }
 function resume(uid){
  if(!paused||paused.uid!==uid)return false
  const saved=paused
  paused=null
  window.scrollTo(0,saved.pageY)
  if(session){
   dialog.showModal()
   if(saved.expanded)expanded(true)
   dialog.scrollTop=saved.scroll
   if(session.pending!=null)permission.showModal()
  }
  return true
 }
 function requestEnd(){
  if(session?.sending&&!confirm('End this session? The render may still be charged and the image will be lost.'))return
  end()
 }
 dialog.oncancel=e=>{
  e.preventDefault()
  if(stage.classList.contains('expanded'))expanded(false)
  else requestEnd()
 }
 $('consult-end').onclick=requestEnd
 loading.querySelector('button').onclick=requestEnd
 window.addEventListener('pagehide',()=>{paused=null;end();home()})

 function loader(title){
  loading.querySelector('strong').textContent=title
  loading.classList.remove('failed')
  loading.querySelector('button').textContent=session.sending?'End session':'Close'
  loading.hidden=false
  review.hidden=true
  dialog.scrollTop=0
 }
 function open(seed=""){
  if(session||!getUser())return
  const frame=document.createElement('iframe')
  const s=session={seed,frame,urls:[],versions:[],costs:[],opened:performance.now()}
  loader('Welcome Chaima!')
  dialog.showModal()
  frame.title='Chaims Atelier Pro'
  frame.allow="camera 'self'"
  frame.allowFullscreen=true
  frame.hidden=true
  const kind=seed.split(' · ')[1]==='bridal'?'bridal':'guest'
  frame.src=new URL('../atelier/studio.html?v=atelier57&consultation=1&service='+kind,import.meta.url)
  dialog.append(frame)
  s.timer=setTimeout(()=>failed(s),30000)
 }
 function failed(s){
  clearTimeout(s.timer)
  s.frame.remove()
  loading.classList.add('failed')
  loading.querySelector('strong').textContent='Studio couldn’t load. Please close it and try again.'
 }
 window.addEventListener('message',e=>{
  const s=session
  if(!s||e.origin!==location.origin||e.source!==s.frame.contentWindow||!e.data)return
  const {action,before,after,note,aspect}=e.data
  if(action==='ready'){
   clearTimeout(s.timer)
   s.reveal=setTimeout(()=>{
    if(session!==s)return
    loading.hidden=true
    s.frame.hidden=false
    s.frame.contentWindow.postMessage({action:'enter',recipe:s.seed},location.origin)
   },Math.max(0,600-performance.now()+s.opened))
  }else if(action==='failed')failed(s)
  else if(action==='clear')end()
  else if(action==='close')requestEnd()
  else if(action==='newPortrait')clearPortrait(s)
  else if(action==='review'&&!s.frame.hidden&&before instanceof Blob&&after instanceof Blob&&restore(note)){
   s.mask=e.data.mask
   showReview(s,before,after,note,aspect)
  }
 })
 $('consult-edit').onclick=()=>{
  const s=session
  if(!s||s.sending)return
  s.request?.abort()
  s.request=null
  review.hidden=true
  s.frame.hidden=false
  s.frame.focus()
 }
 function url(s,blob){
  const href=URL.createObjectURL(blob)
  s.urls.push(href)
  return href
 }
 function applicationTips(look){
  const client=[],artist=[]
  if(look.strength&&look.coverage){
   const shade=look.foundationHex||look.foundation
   client.push('Check the foundation along your jaw in daylight once it has settled. Compare it with your neck.')
   artist.push('Swatch '+(shade==='Match'?'a skin match':shade.toUpperCase())+' on the jaw first. '+(look.coverage>60?'Build coverage in thin layers and feather the edges.':'Use a damp sponge to keep the base sheer.'))
  }
  if(look.strength&&look.lipAmount){
   client.push(look.gloss?'Reapply gloss at the centre of your lips after eating.':'Blot the first lipstick layer lightly before touching up.')
   artist.push('Press '+look.lip.toUpperCase()+' into the lip centre and blend outwards'+(look.edge?' to a fine '+look.edgeColor.toUpperCase()+' outline.':'.'))
  }
  if(look.strength&&look.shade){
   artist.push('Blend '+look.crease.toUpperCase()+' through the crease. Tap '+look.inner.toUpperCase()+' onto the inner lid and build '+look.shadow.toUpperCase()+' at the outer corner.')
   if(!client.length)client.push('Check the eye makeup with your eyes open and closed in natural light.')
  }
  $('tip-client').textContent=client.join(' ')||'Check the finish in daylight before deciding how much more colour to add.'
  $('tip-artist').textContent=artist.join(' ')||'Start with a light pass and check both sides of the face in the same light.'
 }
 function select(s,v,position=split.value){
  s.selected=v
  const look=restore(v.recipe)
  $('consult-look').textContent=look.name
  $('consult-recipe').textContent=v.recipe.split(' · ').slice(3).join('\n')+(v.change?'\nAdjustments · '+v.change:'')
  applicationTips(look)
  $('consult-palette').replaceChildren(...palette(look))
  $('consult-after').src=v.url
  $('consult-after').alt=v.label+' makeup preview'
  $('consult-caption').textContent=v.label
  divider(position)
  download.hidden=!v.slot
  download.href=v.url
  download.download='CHAIMS-'+look.name.replace(/\s+/g,'-')+'-'+v.label.replace(' ','-')+'.jpg'
  toggleNotes(false)
  notes.value=v.pendingNotes||''
  const host=$('consult-versions')
  host.replaceChildren()
  if(s.versions.length>1)s.versions.forEach(item=>{
   const btn=node('button',item.label)
   btn.setAttribute('aria-pressed',String(item===v))
   btn.onclick=()=>select(s,item)
   host.append(btn)
   if(item===v)host.scrollLeft=btn.offsetLeft
  })
 }
 function controls(s){
  $('consult-versions').inert=adjust.inert=!!s.request
  const v=s.selected
  const rendered=s.versions.some(item=>item.slot&&item.recipe===v.recipe)
  generate.hidden=s.quota||rendered||!adjust.hidden
  generate.disabled=!!s.request
  change.disabled=!!s.request||!!s.quota
  const reason=s.quota?limitMessage:s.adjustments?'':'AI changes are currently unavailable.'
  $('consult-adjust-info').textContent=reason||
   'OpenAI will edit '+(v.slot?'AI '+v.slot:'the draft')+' using these notes. Leave out personal details.'
  $('consult-refine').disabled=!!reason||!!s.request
  const price=v.cost?'This render · Est. '+dollars(v.cost)+' · ':''
  $('consult-cost').textContent=price+(s.costs.length?'Session · '+studioCost(s.costs):'')
  status(s.quota?limitMessage:'')
 }
 async function showReview(s,before,after,recipe,aspect){
  s.frame.hidden=true
  review.hidden=false
  dialog.scrollTop=0
  for(const panel of review.querySelectorAll('details'))panel.open=false
  if(!s.original){
   s.original=before
   s.aspect=aspect
   $('consult-before').src=url(s,before)
  }
  const old=s.versions[0]
  if(old?.recipe!==recipe){
   if(old)URL.revokeObjectURL(old.url)
   s.versions[0]={label:'Draft',url:url(s,after),recipe,image:after}
  }
  const previous=s.versions.findLast(v=>v.slot&&v.recipe===recipe)
  select(s,previous||s.versions[0],0)
  $('consult-look').focus({preventScroll:true})
  if(previous||s.quota)return
  await prepare(s,'')
 }
 async function readiness(signal){
  const r=await fetch(service+'/ready',{signal,cache:'no-store',redirect:'error'})
  const info=await r.json()
  if(!r.ok||!info.ready||!info.standalone)throw Error()
  return info
 }
 async function prepare(s,adjustment){
  if(!s||s.request||s.quota||!s.selected)return
  const previous=s.versions.findLast(v=>v.slot&&v.recipe===s.selected.recipe&&v.from===(s.selected.slot||0)&&v.change===adjustment)
  if(previous){
   select(s,previous,0)
   status('Showing the existing render. No extra charge.')
   return
  }
  const request=s.request=new AbortController()
  const timer=setTimeout(()=>request.abort(),6000)
  generate.disabled=true
  $('consult-versions').inert=true
  adjust.inert=true
  change.disabled=true
  status('Checking Chaims Atelier Pro…')
  try{
   const info=await readiness(request.signal)
   if(session!==s||s.request!==request)return
   s.adjustments=!!info.adjustments
   if(adjustment&&!s.adjustments)throw Error()
  }catch{
   if(session===s&&s.request===request){
    s.request=null
    controls(s)
    status('AI rendering is unavailable. Try again or keep editing in Chaims Atelier Pro.')
   }
   return
  }finally{
   clearTimeout(timer)
   if(s.request===request){$('consult-versions').inert=false;adjust.inert=false}
  }
  s.request=null
  controls(s)
  if(paused&&s.consent){status('Your look is ready. Choose Render to continue.');return}
  if(s.consent)return render(s,adjustment)
  s.pending=adjustment
  if(!paused)permission.showModal()
 }
 permission.oncancel=()=>{if(session)session.pending=null}
 $('consult-local').onclick=()=>{session.pending=null;permission.close()}
 $('consult-consent').onclick=()=>{
  const s=session
  if(!s||s.pending===null)return
  permission.close()
  s.consent=true
  const adjustment=s.pending
  s.pending=null
  render(s,adjustment)
 }
 generate.onclick=()=>prepare(session,'')
 $('consult-refine').onclick=()=>{
  if(!notes.value.trim()){notes.focus();$('consult-adjust-info').textContent='Describe the makeup changes first.';return}
  prepare(session,notes.value.trim())
 }
 async function render(s,adjustment){
  if(paused||!s.consent||s.request||s.quota)return
  const base=s.selected
  const request=s.request=new AbortController()
  s.sending=true
  loader('Rendering your look…')
  const timer=setTimeout(()=>request.abort(),150000)
  const current=()=>session===s&&s.request===request
  let message=''
  try{
   await guard()
   if(!current())return
   const user=getUser()
   const token=await user.getIdToken(),check=await bookingAttestation()
   if(!current())return
   if(paused||user!==getUser())throw Error()
   const form=new FormData()
   form.set('consent','yes')
   form.set('aspect',String(s.aspect))
   form.set('recipe',base.recipe)
   if(base.slot)form.set('rendered','yes')
   if(adjustment)form.set('adjustment',adjustment)
   form.set('before',s.original,'before.jpg')
   form.set('after',base.image,'after.jpg')
   const response=await fetch(service+'/preview',{method:'POST',redirect:'error',cache:'no-store',signal:request.signal,
    headers:{Authorization:'Bearer '+token,'X-Firebase-AppCheck':check||''},body:form})
   if(!current())return
   if(response.status===429){
    const reason=await response.json().catch(()=>({}))
    if(!current())return
    s.quota=reason.error==='quota'
    message=s.quota?limitMessage:'Please wait a moment before rendering again.'
    return
   }
   if(!response.ok||response.headers.get('Content-Type')!=='image/jpeg')throw Error()
   const raw=await response.blob()
   if(!current())return
   let image=raw
   try{
    image=await finishPortrait(s.original,base.image,raw,s.mask,!/foundation|complexion|base|skin tone/i.test(adjustment))
   }catch{
    message='Local blending unavailable. Showing the unblended render.'
   }
   if(!current())return
   if(response.headers.get('X-Studio-Usage-Incomplete'))incompleteMonth=new Date().toISOString().slice(0,7)
   const cost=Number(response.headers.get('X-Studio-Cost-Micros'))
   const slot=s.costs.push(cost)
   const version={label:'AI '+slot,slot,recipe:base.recipe,from:base.slot||0,image,url:url(s,image),change:adjustment,cost}
   s.versions.push(version)
   if(s.versions.length>13){
    const [expired]=s.versions.splice(1,1)
    URL.revokeObjectURL(expired.url)
   }
   select(s,version,0)
  }catch{
   message='Render failed. Your look is intact. Check usage before retrying.'
  }finally{
   clearTimeout(timer)
   if(current()){
    s.request=null
    s.sending=false
    loading.hidden=true
    review.hidden=false
    dialog.scrollTop=0
    controls(s)
    if(message)status(message)
    if(message)$('consult-availability').scrollIntoView({block:'nearest'})
    if(!paused)split.focus({preventScroll:true})
   }
  }
 }
 return {home,pause,resume,get paused(){return !!paused},welcome(){
  const welcome=$('pro-welcome')
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
  welcome.hidden=false
  setTimeout(()=>welcome.hidden=true,900)
 },reset(){
  paused=null
  end()
  home()
  usageRequest?.abort()
  usageRequest=null
  $('pro-spend').textContent=$('pro-usage-note').textContent=''
  $('pro-usage').querySelector('progress').hidden=true
 },fromLink(link){home(true);preview(readDraft(link))}}
}
