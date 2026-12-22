import {looks,preset} from './looks.js?v=atelier45'

// Pre-rendered on the sample model. Resolve names after the catalogue is sorted.
const featured=['Golden Bride','Plum Flick','Ruby Velvet','Jade Silk','Rose Satin','Blue Hour']
const indices=featured.map(name=>looks.findIndex(([title])=>title===name))
const layout=(x,y,r,s)=>`translate3d(${x}%,${y}%,0) rotate(${r}deg) scale(${s})`
const place=n=>n===0?layout(0,0,0,1):Math.abs(n)===1?layout(64*n,6,8*n,.86):layout(129*Math.sign(n),11,16*Math.sign(n),.75)
const ease='cubic-bezier(.22,.75,.22,1)'

export function showcase(){
 const $=selector=>document.querySelector('#intro '+selector)
 const deck=$('.deck'),caption=$('.selector [aria-live]'),reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let current=1,bare=false,entering=false,moving=false,queue=0,run=0
 const selected=()=>preset(indices[current])
 const cards=featured.map(name=>{
  const card=document.createElement('button')
  card.className='faceCard'
  for(const id of [name.replaceAll(' ',''),'guest']){
   const img=new Image()
   img.alt='';img.draggable=false
   if(id==='guest')img.className='original'
   img.src='featured/'+id+'.webp?v=atelier45'
   card.append(img)
  }
  deck.append(card)
  return card
 })
 const pos=(i,at=current)=>(i-at+cards.length+3)%cards.length-3
 function describe(){
  const {name,inner,crease,shadow,lip}=selected()
  $('.selector strong').textContent=bare?'Original selfie':name
  const palette=$('.palette')
  palette.style.visibility=bare?'hidden':'visible'
  palette.replaceChildren(...[inner,crease,shadow,lip].map(color=>{
   const dot=document.createElement('i')
   dot.style.backgroundColor=color
   return dot
  }))
 }
 function settle(){
  cards.forEach((card,i)=>{
   const n=pos(i),hidden=Math.abs(n)>1
   card.dataset.slot=n
   card.style.transform=place(n);card.style.opacity=hidden?0:1;card.style.zIndex=hidden?0:n?1:3
   card.inert=hidden
   card.classList.toggle('original',!n&&bare)
   card.setAttribute('aria-label',n?'Preview '+featured[i]:bare?'Show '+featured[i]:'Show original selfie')
  })
  describe()
 }
 function reset(){
  run++;moving=entering=false;queue=0
  for(const el of [...cards,caption])el.getAnimations?.().forEach(a=>a.cancel())
  settle()
 }
 function enter(){
  reset()
  if(reduce.matches||!deck.animate)return
  const token=run
  entering=true
  const anims=cards.map((card,i)=>{
   const n=pos(i)
   if(Math.abs(n)>1)return
   if(!n)return card.animate([{transform:layout(0,7,0,.91),opacity:0},{transform:place(0),opacity:1}],{duration:570,easing:ease,fill:'backwards'})
   return card.animate([{transform:layout(0,2,0,.78),opacity:0},{transform:layout(n*13,3,n*1.7,.8),opacity:1,offset:.21},{transform:place(n),opacity:1}],{duration:760,delay:405,easing:'cubic-bezier(.27,.75,.2,1)',fill:'backwards'})
  }).filter(Boolean)
  Promise.allSettled(anims.map(a=>a.finished)).then(()=>{if(token===run)entering=false})
 }
 // Animate the fourth card in from offscreen so the exiting portrait never changes in place.
 function move(dir){
  if(entering)reset()
  if(moving){queue=Math.max(-5,Math.min(5,queue+dir));return}
  const old=current
  current=(current+dir+cards.length)%cards.length
  bare=false
  settle()
  if(reduce.matches||!deck.animate)return
  moving=true
  const token=run,anims=[],duration=queue?360:570
  cards.forEach((card,i)=>{
   const from=pos(i,old),to=pos(i)
   if(Math.min(Math.abs(from),Math.abs(to))>1)return
   const frames=[{transform:place(from),opacity:Math.abs(from)>1?0:1}]
   if(!from||!to){
    const side=from||to
    frames.push({offset:.5,transform:layout(side*52,from?-2:7,side*4,.936),opacity:1})
    anims.push(card.animate([{zIndex:from?2:3},{zIndex:from?3:2}],{duration,easing:ease}))
   }
   frames.push({transform:place(to),opacity:Math.abs(to)>1?0:1})
   anims.push(card.animate(frames,{duration,easing:ease}))
  })
  anims.push(caption.animate([{opacity:0,transform:'translateX('+dir*16+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:duration*.9,easing:ease}))
  Promise.allSettled(anims.map(a=>a.finished)).then(()=>{
    if(token!==run)return
    moving=false
    if(queue){const d=Math.sign(queue);queue-=d;move(d)}
  })
 }
 $('.prev').onclick=()=>move(-1)
 $('.next').onclick=()=>move(1)

 addEventListener('keydown',e=>{
  if(document.getElementById('intro').hidden||document.querySelector('dialog[open]')||e.altKey||e.metaKey||e.ctrlKey)return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
 })
 let drag=null,swiped=false
 deck.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  swiped=false;drag={x:e.clientX,y:e.clientY,id:e.pointerId}
  e.target.setPointerCapture?.(e.pointerId)
 }
 deck.onpointercancel=()=>{drag=null}
 deck.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag=null
  if(Math.abs(dx)>30&&Math.abs(dx)>Math.abs(dy)){swiped=true;move(dx<0?1:-1)}
 }
 cards.forEach((card,i)=>card.onclick=e=>{
  if(swiped&&e.detail)return
  const n=pos(i)
  if(n)move(Math.sign(n))
  else if(!moving){bare=!bare;settle()}
 })
 reduce.addEventListener('change',reset)
 settle()
 // Wait for the logo, every carousel photo (including the original),
 // and the fonts actually used by the opening layout.
 // Resolve font requests after the final card captions have laid out.
 deck.getBoundingClientRect()
 const images=Array.from(document.images)
 const ready=Promise.all([
  ...images.map(img=>img.decode?img.decode():new Promise((resolve,reject)=>{
   if(img.complete)return img.naturalWidth?resolve():reject()
   img.addEventListener('load',resolve,{once:true})
   img.addEventListener('error',reject,{once:true})
  })),
  document.fonts?.ready
 ])
 return {selected,enter,ready}
}
