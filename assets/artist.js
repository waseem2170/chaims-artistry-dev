import {restore} from '../atelier/recipe.mjs?v=atelier48'
import {bookingAttestation} from './firebase-attestation.js?v=20261210recovery'

const service='https://chaims-studio-dev.waseem-malik1999.workers.dev'
const $=id=>document.getElementById(id)
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text})
const preferences=b=>restore(b.studioLook)?b.studioLook:b.note
const feedback=message=>$('consult-feedback').textContent=message

export function setupStudio({guard,getUser,getApi,date}){
 const dialog=$('consultation'),loading=$('consult-loading'),review=$('consult-review')
 const notes=$('consult-notes'),consent=$('consult-consent'),generate=$('consult-generate')
 let appointments=[],session
 function list(bookings){
  appointments=bookings.filter(b=>b.status==='confirmed')
  drawList()
 }
 function drawList(){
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
   item.append(label,node('span',name+'  →'))
   item.onclick=()=>open(b)
   list.append(item)
  }
  if(!list.children.length)list.append(node('p',query?'No matching appointments.':'Approved appointments will appear here.'))
 }
 $('studio-search').oninput=drawList
 $('studio-practice').onclick=()=>open(null)
 function button(b){
  const btn=node('button','Open Studio  →')
  btn.className='studio-btn'
  btn.onclick=()=>open(b)
  return btn
 }
 function clearPortrait(s){
  s.request?.abort()
  s.request=null
  for(const url of s.urls)URL.revokeObjectURL(url)
  s.urls=[]
  s.versions=[]
  s.images=null
  s.recipe=s.selected=null
  $('consult-versions').replaceChildren()
  for(const id of ['consult-before','consult-after'])$(id).removeAttribute('src')
  consent.checked=false
  generate.disabled=true
 }
 function end(){
  const s=session
  if(!s)return
  session=null
  clearTimeout(s.timer)
  clearPortrait(s)
  s.frame.remove()
  review.hidden=true
  notes.value=''
  for(const id of ['consult-client','consult-recipe','consult-look','consult-palette','consult-feedback'])$(id).replaceChildren()
  dialog.close()
 }
 function requestEnd(){
  if(session?.booking&&notes.value!==(session.booking.studioNotes||'')&&!confirm('Discard unsaved artist notes and end this session?'))return
  end()
 }
 dialog.oncancel=e=>{e.preventDefault();requestEnd()}
 $('consult-end').onclick=requestEnd
 loading.querySelector('button').onclick=end
 window.addEventListener('pagehide',end)

 function open(booking){
  if(session||!getUser())return
  const frame=document.createElement('iframe')
  const s=session={booking,frame,urls:[],versions:[],used:booking?.studioUses||0}
  notes.value=booking?.studioNotes||''
  loading.hidden=false
  const title=loading.querySelector('strong')
  title.textContent='Opening Artist Studio…'
  dialog.showModal()
  frame.title='Atelier editor'
  frame.allow="camera 'self'"
  frame.allowFullscreen=true
  frame.hidden=true
  const kind=booking?.people?.[0]?.makeup==='bridal'?'bridal':'guest'
  frame.src=new URL('../atelier/studio.html?v=atelier48&consultation=1&service='+kind,import.meta.url)
  dialog.append(frame)
  s.timer=setTimeout(()=>failed(s),30000)
 }
 function failed(s){
  clearTimeout(s.timer)
  s.frame.remove()
  loading.querySelector('strong').textContent='Studio couldn’t load. Please close it and try again.'
 }
 window.addEventListener('message',e=>{
  const s=session
  if(!s||e.origin!==location.origin||e.source!==s.frame.contentWindow||!e.data)return
  const {action,before,after,note}=e.data
  if(action==='ready'){
   clearTimeout(s.timer)
   loading.hidden=true
   s.frame.hidden=false
   e.source.postMessage({action:'enter',recipe:s.booking?preferences(s.booking):''},location.origin)
  }else if(action==='failed')failed(s)
  else if(action==='clear')end()
  else if(action==='close')requestEnd()
  else if(action==='newPortrait')clearPortrait(s)
  else if(action==='review'&&review.hidden&&before instanceof Blob&&after instanceof Blob&&restore(note)){
   showReview(s,before,after,note)
  }
 })
 $('consult-edit').onclick=()=>{
  const s=session
  if(!s)return
  if(s.sending&&!confirm('Leave the preview? A request already sent may still count.'))return
  s.request?.abort()
  s.request=null
  s.sending=false
  consent.checked=false
  review.hidden=true
  s.frame.hidden=false
  s.frame.focus()
 }
 function url(s,blob){
  const href=URL.createObjectURL(blob)
  s.urls.push(href)
  return href
 }
 function select(s,index){
  const v=s.versions[index]
  s.selected=v.recipe
  $('consult-look').textContent=restore(v.recipe).name
  $('consult-recipe').textContent=v.recipe.split(' · ').slice(3).join('\n')
  const look=restore(v.recipe)
  $('consult-palette').replaceChildren(...['inner','crease','shadow','blush','lip'].map(k=>{
   const dot=node('span','')
   dot.style.backgroundColor=look[k]
   dot.title=k+' '+look[k]
   return dot
  }))
  $('consult-save').textContent=index?'Save settings for this preview':'Save look & notes'
  generate.textContent='Generate AI preview'
  $('consult-ai').hidden=!s.booking||index!==0
  feedback('')
  $('consult-after').src=v.url
  $('consult-after').alt=v.label+' makeup preview'
  $('consult-caption').textContent=v.label
  const host=$('consult-versions')
  host.replaceChildren()
  if(s.versions.length<2)return
  s.versions.forEach((v,i)=>{
   const btn=node('button',v.label)
   btn.setAttribute('aria-pressed',String(i===index))
   btn.onclick=()=>select(s,i)
   host.append(btn)
  })
 }
 function showReview(s,before,after,note){
  const b=s.booking
  s.frame.hidden=true
  review.hidden=false
  dialog.scrollTop=0
  feedback('')
  $('consult-client').textContent=b?b.name+' · '+date(b.start):'Practice session'
  review.querySelector('details').open=false
  $('consult-record').hidden=$('consult-ai').hidden=!b
  $('consult-save').disabled=false
  if(s.recipe!==note||!s.images){
   // Retain paid alternatives for this portrait when the artist revises the local look.
   if(s.images){
    for(const href of [$('consult-before').src,s.versions[0].url])URL.revokeObjectURL(href)
    s.versions.shift()
   }
   s.recipe=note
   s.images={before,after}
   $('consult-before').src=url(s,before)
   s.versions.unshift({label:'Atelier',url:url(s,after),recipe:note})
  }
  select(s,0)
  $('consult-look').focus({preventScroll:true})
  if(b)availability(s)
 }
 function ready(s){
  const left=Math.max(0,3-s.used)
  $('consult-permission').hidden=!left
  consent.checked=false
  generate.disabled=true
  $('consult-availability').textContent=left?left+' of 3 AI previews available for this appointment.':'All three AI previews used. You can keep editing locally.'
 }
 async function availability(s){
  $('consult-permission').hidden=true
  $('consult-availability').textContent='Checking preview availability…'
  if(s.used>=3)return ready(s)
  const request=s.request=new AbortController()
  const timer=setTimeout(()=>request.abort(),6000)
  try{
   const r=await fetch(service+'/ready',{signal:request.signal,cache:'no-store',redirect:'error'})
   if(!r.ok||!(await r.json()).ready)throw Error()
   if(session===s&&s.request===request)ready(s)
  }catch{
   if(session===s&&s.request===request)$('consult-availability').textContent='AI previews are unavailable. You can still edit, compare and save this look.'
  }finally{clearTimeout(timer);if(s.request===request)s.request=null}
 }
 consent.onchange=()=>generate.disabled=!consent.checked
 generate.onclick=async()=>{
  const s=session
  if(!s?.booking||s.used>=3||!s.images||!consent.checked||s.request)return
  const request=s.request=new AbortController()
  s.sending=true
  const timer=setTimeout(()=>request.abort(),150000)
  const current=()=>session===s&&s.request===request
  $('consult-permission').hidden=true
  $('consult-availability').textContent='Creating your preview…'
  try{
   await guard()
   if(!current())return
   const token=await getUser().getIdToken(),check=await bookingAttestation()
   if(!current()||!consent.checked)return
   const form=new FormData()
   form.set('bookingId',s.booking.id)
   form.set('consent','yes')
   for(const [key,blob] of Object.entries(s.images))form.set(key,blob,key+'.jpg')
   const response=await fetch(service+'/preview',{method:'POST',redirect:'error',cache:'no-store',signal:request.signal,
    headers:{Authorization:'Bearer '+token,'X-Firebase-AppCheck':check||''},body:form})
   if(!current())return
   if(response.status===429){s.used=3;return ready(s)}
   const used=Number(response.headers.get('X-Studio-Uses'))
   if(response.headers.has('X-Studio-Uses')&&Number.isInteger(used)&&used>=0&&used<=3)s.used=s.booking.studioUses=used
   if(!response.ok||response.headers.get('Content-Type')!=='image/jpeg')throw Error()
   const image=await response.blob()
   if(!current())return
   s.versions.push({label:'AI '+s.used+' · '+restore(s.recipe).name,url:url(s,image),recipe:s.recipe})
   select(s,s.versions.length-1)
   ready(s)
  }catch{
   if(current()){
    ready(s)
    $('consult-availability').textContent='Preview failed. Your local look is intact. Check your connection and preview count before retrying.'
   }
  }finally{clearTimeout(timer);if(current()){s.request=null;s.sending=false}}
 }
 $('consult-save').onclick=async()=>{
  const s=session
  if(!s?.booking||s.saving)return
  const b=s.booking,recipe=s.selected,value=notes.value,version=b.studioVersion||0
  s.saving=true
  $('consult-save').disabled=true
  feedback('Saving…')
  try{
   await guard()
   if(s!==session)return
   await getApi().saveStudio(b.id,recipe,value,version)
   if(s!==session)return
   Object.assign(b,{studioLook:recipe,studioNotes:value,studioVersion:version+1})
   drawList()
   feedback(notes.value===value&&s.selected===recipe?'Saved the look and notes. No photos saved.':'Earlier changes saved. Save your latest edits when ready.')
  }catch{if(session===s)feedback('Couldn’t save. Check the appointment and your session, then try again.')}
  finally{if(s===session){s.saving=false;$('consult-save').disabled=false}}
 }
 return {button,list,reset(){end();appointments=[];$('studio-search').value='';$('studio-list').replaceChildren()},
  unavailable(){$('studio-list').textContent='Couldn’t refresh appointments. Open Studio again to retry.'}}
}
