import {canvas,photo} from './photo.js?v=atelier38'

export function setupCamera(onCapture){
 const $=id=>document.getElementById(id)
 const dialog=$('selfie'),video=$('live'),still=$('still'),status=$('cameraStatus')
 const shutter=$('shutter'),flip=$('flipCamera'),capture=$('capture')
 let session=0,stream,preview,native=false
 function stopStream(){
  stream?.getTracks().forEach(track=>track.stop())
  stream=null
  video.srcObject=null
  video.hidden=true
 }
 function release(){
  stopStream()
  $('retake').hidden=still.hidden=true
  still.width=still.height=0
  preview=null
 }
 function close(){
  session++
  release()
  dialog.close()
 }
 function setFlip(enabled){
  video.parentElement.classList.toggle('flipped',enabled)
  flip.setAttribute('aria-pressed',String(enabled))
 }
 function message(text,retry=false){
  release()
  status.querySelector('strong').textContent=text
  status.classList.toggle('retry',retry)
  status.hidden=false
  flip.disabled=true
  shutter.disabled=!retry
  shutter.textContent=retry?'Use device camera':'Take selfie'
 }
 function ready(input){
  preview=input
  input.hidden=false
  status.hidden=true
  shutter.disabled=flip.disabled=false
  $('retake').hidden=input!==still
  shutter.textContent=input===video?'Take selfie':'Use selfie'
 }
 $('camera').onclick=()=>{
  native=false
  setFlip(false)
  dialog.showModal()
  openCamera()
 }
 $('retake').onclick=()=>openCamera()
 async function openCamera(){
  const id=++session
  message('Opening camera…')
  if(native||!navigator.mediaDevices?.getUserMedia){
   message('Check your selfie before applying makeup.',true)
   return capture.click()
  }
  try{
   const feed=await navigator.mediaDevices.getUserMedia({
    video:{facingMode:{ideal:'user'},width:{ideal:1920},height:{ideal:1440}},audio:false
   })
   if(id!==session||document.hidden){
    if(id===session)close()
    feed.getTracks().forEach(track=>track.stop())
    return
   }
   stream=feed
   feed.getVideoTracks()[0].onended=()=>{
    if(id===session&&stream===feed)message('The camera stopped. Try your device camera.',true)
   }
   video.srcObject=feed
   video.hidden=false
   await video.play()
   if(id===session&&stream===feed)ready(video)
  }catch{
   if(id===session)message('Live preview is unavailable. Use your device camera or cancel to upload a photo.',true)
  }
 }
 // The native camera can return a photo in a different orientation from
 // its viewfinder. Let the client verify it instead of guessing a flip.
 capture.oncancel=close
 capture.onchange=async()=>{
  if(!dialog.open){capture.value='';return}
  const [file]=capture.files
  capture.value=''
  if(!file)return close()
  native=true
  const id=session
  message('Preparing your selfie…')
  try{
   const c=await photo(file)
   if(id!==session)return
   still.width=c.width;still.height=c.height
   still.getContext('2d').drawImage(c,0,0)
   ready(still)
  }catch(err){if(id===session)message(err.message,true)}
 }
 flip.onclick=()=>setFlip(flip.getAttribute('aria-pressed')!=='true')
 shutter.onclick=()=>{
  if(!preview)return capture.click()
  if(preview===video){
   const w=video.videoWidth,h=video.videoHeight
   if(!w||!h||video.readyState<2)return message('No camera image. Try your device camera.',true)
   const scale=Math.min(1,1440/Math.max(w,h))
   still.width=Math.round(w*scale)
   still.height=Math.round(h*scale)
   still.getContext('2d').drawImage(video,0,0,still.width,still.height)
   stopStream()
   ready(still)
   return
  }
  const frame=canvas(still.width,still.height)
  const ctx=frame.getContext('2d')
  // Only an explicit Flip changes left and right, before face detection.
  if(flip.getAttribute('aria-pressed')==='true')ctx.setTransform(-1,0,0,1,frame.width,0)
  ctx.drawImage(preview,0,0,frame.width,frame.height)
  close()
  onCapture(frame)
 }
 $('cancelCamera').onclick=close
 dialog.oncancel=e=>{e.preventDefault();close()}
 window.addEventListener('pagehide',close)
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&stream)close()
 })
 return close
}
