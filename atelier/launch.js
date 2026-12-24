const dialog=document.createElement('dialog')
dialog.id='atelier'
dialog.setAttribute('aria-label','Chaims Atelier Lite')
document.body.append(dialog)
const wait=document.createElement('div')
wait.className='studioWait'
wait.innerHTML=`
 <div class="booking-busy-mark" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><circle class="busy-orbit" cx="32" cy="32" r="29"/><path class="busy-star" d="M32 17c0 10-5 15-15 15 10 0 15 5 15 15 0-10 5-15 15-15-10 0-15-5-15-15Z"/></svg></div>
 <strong role="status">Welcome to Chaims Atelier Lite</strong>
 <span class="booking-busy-line" aria-hidden="true"></span>`
const status=wait.querySelector('strong')
const dismiss=document.createElement('button')
dismiss.textContent='Close'
dismiss.onclick=()=>history.back()
dialog.append(wait)
let frame,scrollTop,booking,previousNote,timeout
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
function close(){
 if(!dialog.open)return
 frame?.contentWindow?.postMessage({action:'suspend'},location.origin)
 clearTimeout(timeout)
 if(!wait.hidden){frame?.remove();frame=null}
 dialog.close()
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
document.querySelectorAll('[data-atelier]').forEach(button=>button.onclick=()=>{
 scrollTop=scrollY
 if(!frame){
  dialog.setAttribute('aria-busy','true')
  wait.hidden=false
  status.textContent='Welcome to Chaims Atelier Lite'
  dismiss.remove()
  timeout=setTimeout(failed,30000)
  frame=document.createElement('iframe')
  frame.allowFullscreen=true
  frame.allow="camera 'self'"
  frame.title='Chaims Atelier Lite'
  frame.src=new URL('studio.html?v=atelier51&service='+button.dataset.atelier,import.meta.url)
  dialog.append(frame)
 }else frame.contentWindow.postMessage({service:button.dataset.atelier},location.origin)
 history.pushState({atelier:true},'',location.href)
 dialog.showModal()
})
window.addEventListener('message',e=>{
 if(!frame||e.source!==frame.contentWindow||e.origin!==location.origin||!dialog.open)return
 const {action,service,note}=e.data
 if(action==='ready'){
  clearTimeout(timeout)
  wait.hidden=true
  dialog.setAttribute('aria-busy','false')
  frame.focus()
  frame.contentWindow.postMessage({action:'enter'},location.origin)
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
 }else if(action==='clear'){frame.remove();frame=null}
 else if(action!=='close')return
 history.back()
})
