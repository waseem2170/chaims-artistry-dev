const dialog=document.createElement('dialog')
dialog.id='atelier'
dialog.setAttribute('aria-label','Makeup try-on')
document.body.append(dialog)
let frame,scrollTop,booking,previousNote
function withoutPrevious(value){return value.split("\n").filter(line=>line!==previousNote).join("\n").trim()}
function close(){
 if(!dialog.open)return
 frame?.contentWindow?.postMessage({action:'suspend'},location.origin)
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
  frame=document.createElement('iframe')
  frame.allowFullscreen=true
  frame.allow="camera 'self'"
  frame.title='Makeup try-on'
  frame.src=new URL('studio.html?v=atelier42&service='+button.dataset.atelier,import.meta.url)
  dialog.append(frame)
 }else frame.contentWindow.postMessage({service:button.dataset.atelier},location.origin)
 history.pushState({atelier:true},'',location.href)
 dialog.showModal()
})
window.addEventListener('message',e=>{
 if(!frame||e.source!==frame.contentWindow||e.origin!==location.origin||!dialog.open)return
 const {action,service,note}=e.data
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
