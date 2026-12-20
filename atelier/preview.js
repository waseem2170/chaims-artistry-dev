import {canvas} from './photo.js'
const $=id=>document.getElementById(id)
const split=$('split'),frame=$('frame'),zoom=$('zoom')
let scale=1,start,points=new Map()
function resize(size){
 scale=Math.max(1,Math.min(3,size))
 zoom.style.transform='scale('+scale+')'
}
export function divider(value){
 split.value=value
 frame.style.setProperty('--pos',split.value+'%')
 frame.style.setProperty("--offset",Math.max(-16,Math.min(16,Math.max(0,16-frame.clientWidth*split.value/100)))-Math.max(0,16-frame.clientWidth*(100-split.value)/100)+"px")
 zoom.style.setProperty('--pos',(50+(split.value-50)/scale)+'%')
}
split.oninput=()=>divider(split.value)
function distance(){
 const [a,b]=points.values()
 return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
}
split.onpointerdown=e=>{
 e.preventDefault()
 split.focus({preventScroll:true})
 split.setPointerCapture(e.pointerId)
 points.set(e.pointerId,e)
 if(points.size===2)start=distance()/scale
 else divider(100*(e.clientX-frame.getBoundingClientRect().left)/frame.clientWidth)
}
split.onpointermove=e=>{
 if(!points.has(e.pointerId))return
 points.set(e.pointerId,e)
 if(points.size===2){resize(distance()/start);divider(split.value)}
 else if(!start)divider(100*(e.clientX-frame.getBoundingClientRect().left)/frame.clientWidth)
}
split.onlostpointercapture=e=>{
 points.delete(e.pointerId)
 if(!points.size)start=null
}
export function resetZoom(){resize(1);divider(0)}
export async function output(current,left,share){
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
 if(share&&navigator.canShare?.({files:[file]}))return navigator.share({files:[file]})
 const link=document.createElement('a')
 link.href=URL.createObjectURL(blob);link.download=file.name;link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
