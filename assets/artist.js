import {studioCost,dollars} from './studio-cost.mjs?v=49'
import {restore} from '../atelier/recipe.mjs?v=atelier48'
import {bookingAttestation} from './firebase-attestation.js?v=20261210recovery'

const service='https://chaims-studio-dev.waseem-malik1999.workers.dev'
const $=id=>document.getElementById(id)
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text})
const preferences=b=>restore(b.studioLook)?b.studioLook:b.note
export function setupStudio({guard,getUser,date}){
 const dialog=$('consultation'),loading=$('consult-loading'),review=$('consult-review')
 const notes=$('consult-notes'),permission=$('consult-permission'),generate=$('consult-generate')
 const stage=$('consult-stage'),split=$('consult-split'),expand=$('consult-expand')
 const adjust=$('consult-adjust'),change=$('consult-change'),download=$('consult-download')
 const status=message=>$('consult-availability').textContent=message
 let appointments=[],session
 function list(bookings){
  appointments=bookings.filter(b=>b.status==='confirmed')
  drawList()
 }
 function drawList(){
  const total=studioCost(appointments)
  $('studio-total').textContent=total?'Approved appointments · '+total:''
  const query=$('studio-search').value.trim().toLowerCase()
  const list=$('studio-list')
  list.replaceChildren()
  const now=Date.now()
  const order=b=>Date.parse(b.start)-now
  const sorted=appointments.slice().sort((a,b)=>{
   const past=v=>order(v)<-(v.durationMinutes||90)*60000
   return past(a)!==past(b)?Number(past(a))-Number(past(b)):past(a)?order(b)-order(a):order(a)-order(b)
  })
  for(const b of sorted){
   const name=restore(preferences(b))?.name||'Choose a look'
   if(![b.name,date(b.start),name].join(' ').toLowerCase().includes(query))continue
   const item=node('button',''),label=node('span','')
   label.append(node('strong',b.name),node('small',date(b.start)))
   if(b.studioUses)label.append(node('small',studioCost([b])))
   item.append(label,node('span',name+'  →'))
   item.onclick=()=>open(b)
   list.append(item)
  }
  if(!list.children.length)list.append(node('p',query?'No matching appointments.':'Approved appointments will appear here.'))
 }
 $('studio-search').oninput=drawList
 function button(b){
  const btn=node('button','AI Studio  →')
  btn.className='studio-btn'
  btn.onclick=()=>open(b)
  return btn
 }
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
  if(adjust.hidden||!s||s.used>=3||s.adjustments===true)return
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
  s.selected=s.original=null
  $('consult-versions').replaceChildren()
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
 window.addEventListener('pagehide',end)

 function loader(title){
  loading.querySelector('strong').textContent=title
  loading.classList.remove('failed')
  loading.querySelector('button').textContent=session.sending?'End session':'Close'
  loading.hidden=false
  review.hidden=true
  dialog.scrollTop=0
 }
 function open(booking){
  if(session||!getUser()||booking.status!=='confirmed')return
  const frame=document.createElement('iframe')
  const s=session={booking,frame,urls:[],versions:[],used:booking.studioUses||0,opened:performance.now()}
  loader('Loading AI Studio…')
  dialog.showModal()
  frame.title='Atelier editor'
  frame.allow="camera 'self'"
  frame.allowFullscreen=true
  frame.hidden=true
  const kind=booking.people?.[0]?.makeup==='bridal'?'bridal':'guest'
  frame.src=new URL('../atelier/studio.html?v=atelier50&consultation=1&service='+kind,import.meta.url)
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
    s.frame.contentWindow.postMessage({action:'enter',recipe:preferences(s.booking)},location.origin)
   },Math.max(0,600-performance.now()+s.opened))
  }else if(action==='failed')failed(s)
  else if(action==='clear')end()
  else if(action==='close')requestEnd()
  else if(action==='newPortrait')clearPortrait(s)
  else if(action==='review'&&!s.frame.hidden&&before instanceof Blob&&after instanceof Blob&&restore(note)){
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
 function select(s,v,position=split.value){
  s.selected=v
  const look=restore(v.recipe)
  $('consult-look').textContent=look.name
  $('consult-recipe').textContent=v.recipe.split(' · ').slice(3).join('\n')+(v.change?'\nAdjustments · '+v.change:'')
  $('consult-palette').replaceChildren(...['inner','crease','shadow','blush','lip'].map(k=>{
   const dot=node('span','')
   dot.style.backgroundColor=look[k]
   dot.title=k+' '+look[k]
   return dot
  }))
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
  })
 }
 function controls(s){
  $('consult-versions').inert=adjust.inert=!!s.request
  const v=s.selected,left=Math.max(0,3-s.used)
  const rendered=s.versions.some(item=>item.slot&&item.recipe===v.recipe)
  generate.hidden=!left||rendered||!adjust.hidden
  generate.disabled=!!s.request
  change.disabled=!!s.request
  const unavailable=s.adjustments===false?'AI changes need the Studio update on Cloudflare. You can draft changes here.':'AI changes are currently unavailable.'
  const reason=!left?'All 3 renders have been used for this appointment.':s.adjustments?'':unavailable
  $('consult-adjust-info').textContent=reason?reason+' Drafts clear when you end the session.':
   'OpenAI will edit '+(v.slot?'AI '+v.slot:'the Atelier look')+' using these notes. Leave out personal details.'
  $('consult-refine').disabled=!!reason||!!s.request
  const price=v.cost?'This render · Est. '+dollars(v.cost)+(v.saved?'':' (unsaved)')+' · ':''
  const total=studioCost([s.booking])
  $('consult-cost').textContent=price+(total?'Booking · '+total:'')
  status(left?left+' of 3 AI renders left':'All 3 AI renders used. You can still edit in Atelier.')
 }
 async function showReview(s,before,after,recipe,aspect){
  s.frame.hidden=true
  review.hidden=false
  dialog.scrollTop=0
  review.querySelector('details').open=false
  if(!s.original){
   s.original=before
   s.aspect=aspect
   $('consult-before').src=url(s,before)
  }
  const old=s.versions[0]
  if(old?.recipe!==recipe){
   if(old)URL.revokeObjectURL(old.url)
   s.versions[0]={label:'Atelier',url:url(s,after),recipe,image:after}
  }
  const previous=s.versions.findLast(v=>v.slot&&v.recipe===recipe)
  select(s,previous||s.versions[0],0)
  $('consult-look').focus({preventScroll:true})
  if(previous||s.used>=3)return
  await prepare(s,'')
 }
 async function readiness(signal){
  const r=await fetch(service+'/ready',{signal,cache:'no-store',redirect:'error'})
  const info=await r.json()
  if(!r.ok||!info.ready)throw Error()
  return info
 }
 async function prepare(s,adjustment){
  if(!s||s.request||s.used>=3||!s.selected)return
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
  status('Checking AI Studio…')
  try{
   const info=await readiness(request.signal)
   if(session!==s||s.request!==request)return
   s.adjustments=!!info.adjustments
   if(adjustment&&!s.adjustments)throw Error()
  }catch{
   if(session===s&&s.request===request){
    s.request=null
    controls(s)
    status('AI rendering is unavailable. Try again or keep editing in Atelier.')
   }
   return
  }finally{
   clearTimeout(timer)
   if(s.request===request){$('consult-versions').inert=false;adjust.inert=false}
  }
  s.request=null
  controls(s)
  if(s.consent)return render(s,adjustment)
  s.pending=adjustment
  $('consult-remaining').textContent=(3-s.used)+' of 3 renders left for this appointment.'
  permission.showModal()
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
  if(!s.consent||s.request||s.used>=3)return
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
   const token=await getUser().getIdToken(),check=await bookingAttestation()
   if(!current())return
   const form=new FormData()
   form.set('bookingId',s.booking.id)
   form.set('consent','yes')
   form.set('aspect',String(s.aspect))
   if(adjustment)form.set('adjustment',adjustment)
   form.set('before',s.original,'before.jpg')
   form.set('after',base.image,'after.jpg')
   const response=await fetch(service+'/preview',{method:'POST',redirect:'error',cache:'no-store',signal:request.signal,
    headers:{Authorization:'Bearer '+token,'X-Firebase-AppCheck':check||''},body:form})
   if(!current())return
   if(response.status===429){s.used=s.booking.studioUses=3;return}
   const slot=Number(response.headers.get('X-Studio-Uses'))
   if(response.headers.has('X-Studio-Uses')&&Number.isInteger(slot)&&slot>=0&&slot<=3)s.used=s.booking.studioUses=slot
   if(!response.ok||!Number.isInteger(slot)||slot<1||slot>3||response.headers.get('Content-Type')!=='image/jpeg')throw Error()
   const image=await response.blob()
   if(!current())return
   const cost=Number(response.headers.get('X-Studio-Cost-Micros'))
   const saved=response.headers.get('X-Studio-Cost-Saved')==='true'
   if(saved&&cost)s.booking['studioCostMicros'+slot]=cost
   const version={label:'AI '+slot,slot,recipe:base.recipe,from:base.slot||0,image,url:url(s,image),change:adjustment,cost,saved}
   s.versions.push(version)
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
    drawList()
    split.focus({preventScroll:true})
   }
  }
 }
 return {button,list,reset(){end();appointments=[];$('studio-search').value='';$('studio-list').replaceChildren();$('studio-total').textContent=''},
  unavailable(){$('studio-list').textContent='Couldn’t refresh appointments. Open AI Studio again to retry.'}}
}
