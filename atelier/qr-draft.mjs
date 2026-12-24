import {draftCode,readDraft} from './draft.mjs?v=atelier51'

// A short, local QR payload is easier to scan between phones than a full URL.
export async function makeQR(recipe){
 const {default:create}=await import('./vendor/qr.mjs')
 let value=draftCode(recipe)
 if(typeof CompressionStream==='function'){
  const compressed=new Blob([recipe]).stream().pipeThrough(new CompressionStream('deflate'))
  value='CAZ-'+btoa(String.fromCharCode(...new Uint8Array(await new Response(compressed).arrayBuffer())))
 }
 const qr=create(0,'M')
 qr.addData(value)
 qr.make()
 return qr.createDataURL(6,24)
}
export async function scanQR(value){
 if(!value?.startsWith('CAZ-'))return readDraft(value)
 if(value.length>2400)return null
 try{
  const bytes=Uint8Array.from(atob(value.slice(4)),ch=>ch.charCodeAt(0))
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
  let text=''
  const decoder=new TextDecoder('utf-8',{fatal:true})
  while(true){
   const {done,value:part}=await reader.read()
   if(done)break
   text+=decoder.decode(part,{stream:true})
   if(text.length>1000){await reader.cancel();return null}
  }
  return readDraft(draftCode(text+decoder.decode()))
 }catch{return null}
}

export function setupScanner(button,reader,report,accept){
 const video=reader.querySelector('video')
 let stream,timer,sequence=0
 function stop(){
  sequence++
  clearTimeout(timer)
  stream?.getTracks().forEach(t=>t.stop())
  stream=video.srcObject=null
  reader.hidden=true
  button.textContent='Scan a QR code'
 }
 button.onclick=async()=>{
  if(!reader.hidden){stop();report('');return}
  const id=++sequence
  reader.hidden=false
  button.textContent='Stop scanning'
  report('Show the code from Share draft in Chaims Atelier Lite.')
  try{
   const camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280}},audio:false})
   if(id!==sequence){camera.getTracks().forEach(t=>t.stop());return}
   stream=video.srcObject=camera
   await video.play()
   const {default:scan}=await import('./vendor/scan.mjs')
   const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
   c.width=c.height=Math.min(850,video.videoWidth,video.videoHeight)
   async function tick(){
    if(id!==sequence)return
    const w=video.videoWidth,h=video.videoHeight,size=Math.min(w,h)
    if(video.readyState>=2&&size){
     ctx.drawImage(video,(w-size)/2,(h-size)/2,size,size,0,0,c.width,c.height)
     const frame=ctx.getImageData(0,0,c.width,c.height)
     const result=scan(frame.data,c.width,c.height,{inversionAttempts:'dontInvert'})
     if(result){
      const recipe=await scanQR(result.data)
      if(id!==sequence)return
      if(recipe){stop();accept(recipe);return}
      report('That code didn’t open. Try a Chaims Atelier Lite draft or paste the link.')
     }
    }
    timer=setTimeout(()=>tick().catch(fail),180)
   }
   await tick()
  }catch{fail()}
  function fail(){
   if(id!==sequence)return
   stop()
   report('Camera unavailable. Allow camera access or paste a draft link.')
  }
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 window.addEventListener('pagehide',stop)
 return stop
}
