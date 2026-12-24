const dialog=document.createElement('dialog')
dialog.id='atelier'
dialog.setAttribute('aria-label','Chaims Atelier Lite')
document.body.append(dialog)
const wait=document.createElement('div')
wait.className='studioWait'
wait.innerHTML=`
 <img src="atelier/lite.png?v=57" alt="CHAIMS Atelier Lite">
 <div class="booking-busy-mark" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><circle class="busy-orbit" cx="32" cy="32" r="29"/><path class="busy-star" d="M32 17c0 10-5 15-15 15 10 0 15 5 15 15 0-10 5-15 15-15-10 0-15-5-15-15Z"/></svg></div>
 <strong role="status">Preparing Studio...</strong>
 <span class="booking-busy-line" aria-hidden="true"></span>`
const status=wait.querySelector('strong')
const dismiss=document.createElement('button')
dismiss.textContent='Close'
dismiss.onclick=()=>history.back()
dialog.append(wait)
let frame,scrollTop,booking,previousNote,timeout,opened,hasDraft=false,closing=false
const dock=document.createElement('div')
dock.id='studioDock'
dock.hidden=true
dock.innerHTML='<button aria-label="Resume draft"><span aria-hidden="true">✦</span> Draft</button><button aria-label="Hide draft button">×</button>'
document.body.append(dock)
dock.firstChild.onclick=()=>openStudio()
dock.lastChild.onclick=()=>dock.hidden=true

// Animate the existing dialog so a portrait never needs to be copied or saved.
function fly(reverse=false){
 if(!dialog.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const dest=dock.getBoundingClientRect(),src=dialog.getBoundingClientRect()
 const x=dest.left+dest.width/2-src.width/2,y=dest.top+dest.height/2-src.height/2
 return dialog.animate([
  {transform:'none',opacity:1,borderRadius:'0'},
  {transform:'translateY(-2%) scale(.91)',offset:.22,borderRadius:'30px'},
  {transform:'translate('+x*.78+'px,'+y*.61+'px) scale(.38,.47) rotate(-4deg)',opacity:.95,offset:.7},
  {transform:'translate('+x+'px,'+y+'px) scale('+dest.width/src.width+','+dest.height/src.height+')',borderRadius:'50%',opacity:0}
 ],{duration:420,easing:'cubic-bezier(.36,.03,.35,1)',direction:reverse?'reverse':'normal'})
}
function failed(){
 clearTimeout(timeout)
 frame?.remove()
 frame=null
 status.textContent='Couldn’t load Chaims Atelier Lite. Please reopen it.'
 dialog.setAttribute('aria-busy','false')
 wait.append(dismiss)
 dismiss.focus()
}
function withoutPrevious(value){return value.split("\n").filter(line=>line!==previousNote).join("\n").trim()}
async function close(){
 if(!dialog.open||closing)return
 closing=true
 frame?.contentWindow?.postMessage({action:'suspend'},location.origin)
 clearTimeout(timeout)
 if(!wait.hidden){frame?.remove();frame=null}
 dock.hidden=!frame||!hasDraft
 if(!dock.hidden&&!booking)await fly()?.finished.catch(()=>{})
 dialog.close()
 closing=false
 if(!dock.hidden&&!booking)dock.firstChild.focus({preventScroll:true})
 window.scrollTo({top:scrollTop,behavior:'instant'})
 if(booking){
  const field=document.querySelector('#person-makeup-0'), notes=document.querySelector('#booking-note')
  field.value=booking.service
  document.querySelector('#booking-count').onchange()
  const existing=withoutPrevious(notes.value)
  notes.value=[booking.note,existing].filter(Boolean).join('\n')
  notes.dispatchEvent(new Event('input',{bubbles:true}))
  previousNote=booking.note
  booking=null
  document.querySelector('.beauty-book').click()
 }
}
window.addEventListener('popstate',close)
dialog.oncancel=e=>{e.preventDefault();history.back()}
document.querySelectorAll('[data-atelier]').forEach(button=>button.onclick=()=>openStudio(button.dataset.atelier))
function openStudio(service){
 if(dialog.open)return
 const resume=!dock.hidden
 scrollTop=scrollY
 if(!frame){
  dialog.setAttribute('aria-busy','true')
  wait.hidden=false
  status.textContent='Preparing Studio...'
  dismiss.remove()
  opened=performance.now()
  timeout=setTimeout(failed,30000)
  frame=document.createElement('iframe')
  frame.allowFullscreen=true
  frame.allow="camera 'self'"
  frame.title='Chaims Atelier Lite'
  frame.src=new URL('studio.html?v=atelier57&service='+(service||'guest'),import.meta.url)
  dialog.append(frame)
 }else if(service)frame.contentWindow.postMessage({service},location.origin)
 history.pushState({atelier:true},'',location.href)
 dialog.showModal()
 if(resume)fly(true)
 dock.hidden=true
}
async function issueNumber(target,id,recipe){
 let code=''
 try{
  const {bookingAttestation}=await import('../assets/firebase-attestation.js?v=20261210recovery')
  const check=await bookingAttestation()
  if(!check||target!==frame?.contentWindow)return
  const body=new FormData()
  body.set('recipe',recipe)
  const result=await fetch('https://chaims-studio-dev.waseem-malik1999.workers.dev/draft',{
   method:'POST',headers:{'X-Firebase-AppCheck':check},body,redirect:'error',signal:AbortSignal.timeout(10000)})
  if(result.ok)code=(await result.json()).code
 }catch{/* QR and link still work without the short code. */}
 finally{
  if(target===frame?.contentWindow)target.postMessage({action:'draftNumber',id,code},location.origin)
 }
}
window.addEventListener('message',e=>{
 if(!frame||e.source!==frame.contentWindow||e.origin!==location.origin)return
 const {action,service,note}=e.data
 if(action==='draft'||action==='discard'){
  hasDraft=action==='draft'
  if(!dialog.open)dock.hidden=!hasDraft
  return
 }
 if(!dialog.open||closing)return
 if(action==='draftNumber')return issueNumber(e.source,e.data.id,note)
 if(action==='ready'){
  clearTimeout(timeout)
  timeout=setTimeout(()=>{
   wait.hidden=true
   dialog.setAttribute('aria-busy','false')
   frame.focus()
   frame.contentWindow.postMessage({action:'enter'},location.origin)
  },Math.max(0,500-performance.now()+opened))
  return
 }
 if(action==='failed')return failed()
 if(action==='book'){
  const notes=document.querySelector('#booking-note')
  if(!notes||!document.querySelector('#person-makeup-0')||withoutPrevious(notes.value).length+note.length+1>notes.maxLength){
   frame.contentWindow.postMessage({error:'Please check your booking notes for space and try again.'},location.origin)
   return
  }
  booking={service,note}
 }else if(action==='clear'){hasDraft=false;frame.remove();frame=null}
 else if(action!=='close')return
 history.back()
})
