import {portraitBounds,faceView} from './framing.mjs?v=55'
import {canvas} from './photo.js?v=atelier29'
const $=id=>document.getElementById(id)
const split=$('split'),frame=$('frame'),zoom=$('zoom')
let scale=1,x=0,y=0,start,initial
const points=new Map()
const framing=$('framing')
let bounds,automatic=false,prepared=false,onPrepare
framing.onclick=()=>{
 prepared=!prepared
 automatic=prepared
 scale=1;x=y=0
 position()
 onPrepare?.(prepared)
}
export function prepareView(face,change){
 bounds=face?portraitBounds(face.points):null
 onPrepare=change
 prepared=!!bounds
 framing.hidden=!bounds
 resetZoom()
}
function bound(value,limit){
 return Math.max(-limit,Math.min(limit,value))
}
function position(){
 const img=$('original'),w=frame.clientWidth,h=frame.clientHeight
 if(!w||!h||!img.width||!img.height)return
 const view=bounds&&faceView(bounds,img,w,h)
 if(automatic&&view){
  scale=view.scale;x=view.x;y=view.y
 }
 framing.setAttribute('aria-pressed',String(prepared))
 framing.querySelector('span').textContent=prepared?'Prepared':'Original'
 framing.title=prepared?'Switch to original framing and blending':'Prepare framing and adapt shadows'
 const ratio=Math.min(w/img.width,h/img.height)*scale
 x=bound(x,Math.max(0,(ratio*img.width-w)/2))
 y=bound(y,Math.max(0,(ratio*img.height-h)/2))
 zoom.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')'
 divider(split.value)
}
function divider(value){
 split.value=value
 const w=frame.clientWidth||1
 frame.classList.toggle('atEdge',w*(1-split.value/100)<76)
 frame.style.setProperty('--pos',split.value+'%')
 frame.style.setProperty('--offset',Math.max(0,16-w*split.value/100)-Math.max(0,16-w*(100-split.value)/100)+'px')
 zoom.style.setProperty('--pos',(50+(split.value-50-100*x/w)/scale)+'%')
}
new ResizeObserver(position).observe(frame)
split.oninput=()=>divider(split.value)
function gesture(){
 const [a,b]=points.values(),rect=frame.getBoundingClientRect()
 return {x:(a.clientX+b.clientX-rect.width)/2-rect.left,y:(a.clientY+b.clientY-rect.height)/2-rect.top,
 distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
}
split.onpointerdown=e=>{
 e.preventDefault()
 if(points.size>=2)return
 split.focus({preventScroll:true})
 split.setPointerCapture(e.pointerId)
 points.set(e.pointerId,e)
 if(points.size===1)initial=split.value
 else{
  divider(initial)
  const g=gesture()
  start={...g,scale,x0:x,y0:y}
 }
}
split.onpointermove=e=>{
 if(!points.has(e.pointerId))return
 points.set(e.pointerId,e)
 if(points.size===2){
  automatic=false
  const g=gesture()
  scale=Math.max(1,Math.min(3,start.scale*g.distance/start.distance))
  x=g.x-(start.x-start.x0)*scale/start.scale
  y=g.y-(start.y-start.y0)*scale/start.scale
  position()
 }else if(!start)divider(100*(e.clientX-frame.getBoundingClientRect().left)/frame.clientWidth)
}
split.onpointerup=split.onpointercancel=split.onlostpointercapture=e=>{
 if(!points.delete(e.pointerId))return
 if(!start&&e.type==='pointerup')divider(100*(e.clientX-frame.getBoundingClientRect().left)/frame.clientWidth)
 if(!points.size)start=null
}
export function resetZoom(){automatic=prepared;points.clear();start=null;scale=1;x=y=0;divider(0);position()}
const downloads=new Set()
function release(url){
 if(downloads.delete(url))URL.revokeObjectURL(url)
}
export function clearDownloads(){
 for(const url of downloads)release(url)
}
export async function output(current,left){
 const w=current.width,h=current.height,b=Math.ceil(w*.09)
 const out=canvas(w*(left?2:1),h+b),ctx=out.getContext('2d')
 ctx.fillStyle='#28070b';ctx.fillRect(0,0,out.width,out.height)
 if(left)ctx.drawImage(left,0,0)
 ctx.drawImage(current,left?w:0,0)
 ctx.fillStyle='#efd0a9';ctx.font=b*.45+'px Georgia';ctx.textAlign='center'
 ctx.fillText('CHAIMS  ARTISTRY',out.width/2,h+b*.66)
 const blob=await new Promise(resolve=>out.toBlob(resolve,'image/jpeg',.95))
 out.width=0
 if(!blob)throw Error('Please try a smaller photo.')
 const file=new File([blob],'CHAIMS.jpg',{type:blob.type})
 const link=document.createElement('a')
 const url=URL.createObjectURL(blob)
 downloads.add(url)
 link.href=url;link.download=file.name;link.click()
 setTimeout(()=>release(url),30000)
}
