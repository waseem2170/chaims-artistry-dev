import {faceOutline,skinWeight,foundationLift,cheekOutline,faceTurn} from './complexion.mjs?v=atelier50'
import {lookPower,foundationRGB} from './looks.js?v=atelier54'
import {photoSoftness,prepareEye,prepareLips} from './pigment.js?v=atelier56'
import {canvas} from './photo.js?v=atelier55'
const lips=[61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146]
const mouth=[78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95]
const eyes=[[33,246,161,160,159,158,157,173,133],[263,466,388,387,386,385,384,398,362]]
const lower=[[155,154,153,145,144,163,7],[382,381,380,374,373,390,249]]
const brows=[[70,63,105,66,107,55,65,52,53,46],[300,293,334,296,336,285,295,282,283,276]]
function loop(path,a){
 const mid=(p,q)=>p.map((v,i)=>(v+q[i])/2)
 path.moveTo(...mid(a.at(-1),a[0]))
 a.forEach((v,i)=>path.quadraticCurveTo(...v,...mid(v,a[(i+1)%a.length])))
 path.closePath()
}
function faceBoundary(w,h,p,d,tilt){
 const boundary=canvas(w,h),bc=boundary.getContext('2d')
 const outline=faceOutline(p,d,tilt)
 // A single feather, widest on the forehead and tucked under the chin.
 bc.globalCompositeOperation='lighter'
 bc.globalAlpha=1/64
 for(let n=0;n<64;n++){
  const path=new Path2D()
  const t=.5+Math.asin((n+.5)/32-1)/Math.PI
  loop(path,outline.map(point=>point(t)))
  bc.fill(path)
 }
 return boundary
}
// Work only on the cheek region. Combine a soft inset contour with the
// skin weights from the original photo so a hair crossing the cheek stays clear.
function cheekLayer(skin,p,d,tilt,turn){
 const outline=cheekOutline(p,0,d,tilt,turn)
 const left=Math.max(0,Math.floor(Math.min(...outline.map(v=>v[0]))))
 const top=Math.max(0,Math.floor(Math.min(...outline.map(v=>v[1]))))
 const w=Math.min(skin.width-left,Math.ceil(Math.max(...outline.map(v=>v[0])))-left)
 const h=Math.min(skin.height-top,Math.ceil(Math.max(...outline.map(v=>v[1])))-top)
 const mask=canvas(w,h),mc=mask.getContext('2d')
 mc.translate(-left,-top)
 mc.globalCompositeOperation='lighter'
 mc.globalAlpha=1/32
 for(let n=0;n<32;n++){
  const path=new Path2D()
  loop(path,cheekOutline(p,.012+.11*n/31,d,tilt,turn))
  mc.fill(path)
 }
 mc.globalAlpha=1
 mc.globalCompositeOperation='destination-in'
 mc.drawImage(skin,0,0)
 const layer=canvas(w,h),brush=layer.getContext('2d',{willReadFrequently:true})
 brush.translate(-left,-top)
 return {apply(ctx,draw){
  brush.globalCompositeOperation='copy'
  brush.drawImage(ctx.canvas,0,0)
  draw(brush)
  brush.globalCompositeOperation='destination-in'
  brush.drawImage(mask,left,top)
  ctx.drawImage(layer,left,top)
 }}
}
const masks=new WeakMap()
const miniatureMasks=new WeakMap()
// This feathered mask stays in the browser, including during AI edits.
export function reviewMask(source,face){
 const cached=masks.get(source)
 if(cached)return cached.boundary
 const p=face.points,dx=p[263][0]-p[33][0],dy=p[263][1]-p[33][1]
 return faceBoundary(source.width,source.height,p,Math.hypot(dx,dy),Math.atan2(dy,dx))
}
export function paint(source,face,s,target){
 const {width:w,height:h}=target
 const ctx=target.getContext('2d',{willReadFrequently:true}),scale=w/source.width
 const p=face.points.map(q=>q.map(v=>v*scale)),at=i=>p[i]
 const d=Math.hypot(p[33][0]-p[263][0],p[33][1]-p[263][1])
 const tilt=Math.atan2(p[263][1]-p[33][1],p[263][0]-p[33][0])
 const turn=faceTurn(p,d,tilt)
 const warmth=Math.max(0,Math.min(1,(185-face.level)/100))
 const sheen=s.highlightTint||'#ff'+[222-42*warmth,185-71*warmth].map(n=>Math.round(n).toString(16)).join('')
 const power=lookPower(s),adapt=Math.min(1.18,.88+(190-face.level)/420)
 // Start again from the untouched photo, including any transparent pixels.
 ctx.clearRect(0,0,w,h)
 ctx.drawImage(source,0,0,w,h)
 if(!power)return
 function layer(ctx,color,opacity,mode='source-over'){
  ctx.globalCompositeOperation=mode
  ctx.globalAlpha=Math.min(1,Math.max(0,opacity*power*adapt))
  ctx.fillStyle=ctx.strokeStyle=color
 }
 function glow(ctx,pos,rx,ry,angle,color,opacity,mode){
  ctx.save();ctx.translate(...pos);ctx.rotate(angle);ctx.scale(rx*d,ry*d)
  layer(ctx,color,mode==='screen'?opacity*Math.min(1,face.level/175)*(1-.35*cached.softness):opacity,mode)
  const g=ctx.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color);g.addColorStop(.24,color+'df');g.addColorStop(.52,color+'78')
  g.addColorStop(.79,color+'1c');g.addColorStop(1,color+'00')
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 ctx.save()
 const mask=new Path2D()
 for(const region of [lips,...eyes.map((e,i)=>e.concat(lower[i]))])loop(mask,region.map(at))
 const bounds=new Path2D()
 bounds.rect(0,0,w,h);bounds.addPath(mask)
 ctx.clip(bounds,'evenodd')
 // Weight complexion layers by similarity to the person's own sampled skin.
 const cache=w===source.width?masks:miniatureMasks
 let cached=cache.get(source)
 if(!cached||cached.skin.width!==w||cached.skin.height!==h){
  const skin=canvas(w,h)
  const sc=skin.getContext('2d')
  sc.drawImage(source,0,0,w,h)
  const image=sc.getImageData(0,0,w,h)
  const softness=masks.get(source)?.softness??photoSoftness(image,p[1],d)
  const shadeEyes=eyes.map((eye,i)=>prepareEye(image,eye.map(at),lower[i].map(at),brows[i].map(at),tilt,i?1:-1,face.level,softness,face.adaptLids))
  const shadeLips=prepareLips(image,lips.map(at),mouth.map(at),face.level,softness)
  // Compare each pixel with two neighbourhoods, sized to the face.
  // Local colour follows side lighting. Fine detail survives the correction.
  function neighbourhood(radius){
   const ratio=Math.max(1,d*radius)
   const blur=canvas(Math.max(1,Math.round(w/ratio)),Math.max(1,Math.round(h/ratio)))
   const low=blur.getContext('2d')
   low.imageSmoothingQuality='high'
   low.drawImage(source,0,0,blur.width,blur.height)
   sc.drawImage(blur,0,0,w,h)
   blur.width=0
   return sc.getImageData(0,0,w,h).data
  }
  // The bridge and nose tip have real light-to-shadow transitions even
  // on soft photos. Measure both in face coordinates, following head roll.
  const cos=Math.cos(tilt)/d,sin=Math.sin(tilt)/d
  const [tx,ty]=at(1),[bx,by]=at(6)
  const tipRadius=Math.max(.16,Math.hypot(at(98)[0]-at(327)[0],at(98)[1]-at(327)[1])*.66/d)
  const bridgeHeight=Math.max(.20,Math.hypot(tx-bx,ty-by)*.81/d)
  function noseWeight(x,y){
   const u=(x-tx)*cos+(y-ty)*sin,v=(y-ty)*cos-(x-tx)*sin
   const across=(x-bx)*cos+(y-by)*sin,down=(y-by)*cos-(x-bx)*sin
   const tip=(u/tipRadius)**2+(v/.161)**2
   const bridge=(across/.155)**2+((down-.08)/bridgeHeight)**2
   return Math.min(1,Math.max(0,1.58-Math.min(tip,bridge)))
  }
  const fine=neighbourhood(.012),broad=neighbourhood(.053)
  // A neutral, translucent powder layer cuts shine only where the
  // source is bright. Keep it independent of the chosen base colour.
  const powder=canvas(w,h),pc=powder.getContext('2d')
  const matte=pc.createImageData(w,h)
  const a=image.data,[r,g,b]=face.rgb
  const level=.3*r+.59*g+.11*b
  const luma=(pixels,i)=>.3*pixels[i]+.59*pixels[i+1]+.11*pixels[i+2]
  const step=Math.max(1,Math.round(d*.019))
  for(let i=0;i<a.length;i+=4){
   const light=luma(a,i),near=luma(fine,i),local=luma(broad,i)
   const delta=local-near
   const contrast=Math.abs(delta)
   const edge=1/(1+(contrast/17)**2)
   const chroma=Math.abs(a[i]-light-r+level)+Math.abs(a[i+1]-light-g+level)+Math.abs(a[i+2]-light-b+level)
   const confidence=skinWeight(light,local,level,chroma,edge)
   if(!confidence){a[i+3]=0;continue}
   // Across a strong edge (smile line, jaw, nostril), preserve
   // luminance and work mainly on colour. Keep pores in the fine band.
   const x=(i/4)%w,y=Math.floor(i/4/w)
   const gradient=x>=step&&x<w-step&&y>=step&&y<h-step?
    Math.abs(luma(fine,i-step*4)-luma(fine,i+step*4))+
    Math.abs(luma(fine,i-w*step*4)-luma(fine,i+w*step*4)):0
   const nose=noseWeight(x,y)
   const structure=Math.max(nose,Math.min(1,gradient/(level*.16)))
   const correction=foundationLift(level,local,near,edge,structure)
   const shine=Math.max(0,Math.min(1,(local-level)/(level*.36)))
   const reflection=Math.min(1,Math.max(0,(light-near)/18))
   // Pressed powder follows the local undertone. Reduce glare without
   // painting white highlights or a dark film over shaded skin.
   const softLight=light-Math.min(.12*light,Math.max(0,light-level)*.39)
   matte.data[i+3]=255*confidence*shine*(.5+.32*reflection)*(1-.9*structure)
   for(let j=0;j<3;j++){
    const reference=face.rgb[j]-level
    const regional=broad[i+j]-local
    const tint=.52*regional+.48*reference
    matte.data[i+j]=softLight+.72*regional+.28*reference
    a[i+j]+=correction+(.68-.38*structure)*(tint-(a[i+j]-light))
   }
   a[i+3]*=confidence
  }
  sc.putImageData(image,0,0)
  pc.putImageData(matte,0,0)
  // Feather foundation away from the lid and brow. Eye pigments use
  // the source portrait for their light, even with a deep foundation.
  sc.save()
  sc.globalCompositeOperation='destination-out'
  for(const eye of eyes){
   const [x,y]=at(eye[4])
   sc.save()
   sc.translate(x,y)
   sc.rotate(tilt)
   sc.scale(d*.32,d*.205)
   const fade=sc.createRadialGradient(0,-.22,.28,0,-.22,1)
   fade.addColorStop(0,'#000')
   fade.addColorStop(.58,'#000a')
   fade.addColorStop(1,'#0000')
   sc.fillStyle=fade
   sc.fillRect(-1,-1.22,2,2)
   sc.restore()
  }
  sc.restore()
  pc.globalCompositeOperation='destination-in'
  pc.drawImage(skin,0,0)
  const boundary=faceBoundary(w,h,p,d,tilt)
  cached={skin,powder,cheeks:cheekLayer(skin,p,d,tilt,turn),foundation:skin,shade:'Match',boundary,shadeEyes,shadeLips,softness}
  cache.set(source,cached)
 }
 const coverage=s.coverage/100
 const baseOpacity=coverage*(.88+.12*coverage)*Math.min(1,power)
 if(baseOpacity){
  // Reuse the untinted layer between edits. Recolour only on shade changes.
  if(cached.shade!==s.foundation){
   if(s.foundation==='Match')cached.foundation=cached.skin
   else{
    const tinted=cached.foundation===cached.skin?canvas(w,h):cached.foundation
    const pixels=cached.skin.getContext('2d').getImageData(0,0,w,h)
    const a=pixels.data
    const [dr,dg,db]=foundationRGB(face.rgb,s.foundation).map((v,i)=>v-face.rgb[i])
    for(let i=0;i<a.length;i+=4){
     if(!a[i+3])continue
     // A shade changes less in the shaded side of the face.
     const light=(a[i]+a[i+1]+a[i+2])/3
     const weight=Math.min(1.05,Math.max(.45,light/face.level))
     a[i]+=dr*weight;a[i+1]+=dg*weight;a[i+2]+=db*weight
    }
    tinted.getContext('2d').putImageData(pixels,0,0)
    cached.foundation=tinted
   }
   cached.shade=s.foundation
  }
  ctx.save()
  ctx.globalAlpha=baseOpacity
  ctx.drawImage(cached.foundation,0,0)
  ctx.restore()
 }
 if(s.powder){
  ctx.save()
  ctx.globalCompositeOperation='darken'
  ctx.globalAlpha=Math.min(1,power*s.powder/100)
  ctx.drawImage(cached.powder,0,0)
  if(s.powderTint){
   if(cached.powderTint!==s.powderTint){
    const c=cached.tintedPowder??=canvas(w,h)
    const brush=c.getContext('2d')
    brush.globalCompositeOperation='copy'
    brush.drawImage(cached.powder,0,0)
    brush.globalCompositeOperation='source-in'
    brush.fillStyle=s.powderTint
    brush.fillRect(0,0,w,h)
    cached.powderTint=s.powderTint
   }
   ctx.globalCompositeOperation='source-over'
   ctx.globalAlpha*=.34
   ctx.drawImage(cached.tintedPowder,0,0)
  }
  ctx.restore()
 }
 for(const eye of cached.shadeEyes)eye.conceal(ctx,s,power)
 // Keep cheek colour distinct from the underlying tint, without
 // introducing any pigment when its own slider is off.
 const cheekGain=(1+.64*baseOpacity)/Math.max(1,1+(power-1)*.52)
 const definition=1+.42*baseOpacity
 if(s.cheeks||s.light||s.sculpt||s.bronze)cached.cheeks.apply(ctx,brush=>{
  for(let i=0;i<2;i++){
   const side=i?1:-1,angle=tilt-side*.32
   const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
   // On the foreshortened side the apple and temple can project on
   // the silhouette. Bring the brush centre onto the visible cheek.
   const far=Math.max(0,-side*turn)
   const inward=point=>[point[0]-side*d*.064*far*Math.cos(tilt),point[1]-side*d*.064*far*Math.sin(tilt)]
   const outer=inward(at(i?345:116)),apple=inward(at(i?425:205))
   const round=s.placement==='apple',sun=s.placement==='sun',lifted=s.placement==='lifted'
   const center=mix(apple,outer,round?.10:sun?.25:lifted?.74:s.placement==='sweep'?.45:.32+s.lift*.035)
   const lift=(lifted?.17:0)+((s.height??50)-50)*.004
   const cheek=mix(center,at(i?263:33),lift)
   const size=.5+(s.spread??50)/100
   const cheekbone=mix(center,at(i?263:33),.33)
   // Vary the pigment footprint independently from the contour and light.
   const rx=size*(round?.247:sun?.36:lifted?.32:.394)
   const ry=size*(round?.242:sun?.168:lifted?.146:.175)
   const sweep=tilt-side*(round?0:sun?.06:lifted?.72:.42)
   const hollow=mix(inward(at(i?427:207)),outer,.38)
   const shadeStrength=(1-.32*cached.softness)*Math.min(1,face.level/145)
   // Warm the perimeter and hollow, keeping the cheek apple clear.
   // Multiply preserves the local light and cannot leave a pale stripe.
   const bronze=s.bronze*.0034/Math.max(1,power)
   const temple=mix(at(i?284:54),at(i?356:127),.56)
   glow(brush,temple,.28,.46,angle,s.bronzeTint||'#d59b78',bronze,'multiply')
   glow(brush,mix(hollow,outer,.55),.42,.235,tilt-side*.48,s.bronzeTint||'#d59673',bronze,'multiply')
   glow(brush,outer,.39,.255,angle,s.bronzeTint||'#c27a5c',bronze*.64,'color')
   glow(brush,hollow,.37,.22,angle,s.contourTint||'#ab6853',s.sculpt*.0024*shadeStrength*definition,'soft-light')
   glow(brush,cheek,rx,ry,sweep,s.blush,s.cheeks*.0046*cheekGain,'color')
   // A soft second pass maintains blush contrast on similarly coloured bases.
   if(baseOpacity&&s.cheeks)glow(brush,cheek,rx*1.1,ry*1.1,sweep,s.blush,s.cheeks*.0021*baseOpacity/Math.max(1,power),'source-over')
   if(sun)glow(brush,mix(cheek,at(5),.71),.35,.124,tilt,s.blush,s.cheeks*.0024*cheekGain,'color')
   glow(brush,cheekbone,.26,.148,angle,sheen,s.light*.00185*definition,'screen')
  }
 })
 glow(ctx,at(6),.042,.16,tilt,sheen,s.light*.00076*definition,'screen')
 glow(ctx,at(4),.06,.045,tilt,sheen,s.light*.00088*definition,'screen')
 glow(ctx,at(18),.107,.057,tilt,sheen,s.light*.0012*definition,'screen')
 for(const eye of cached.shadeEyes)eye.shadeEye(ctx,s,power,face.adaptLids)
 ctx.restore()
 ctx.save()
 ctx.globalCompositeOperation='destination-in'
 ctx.drawImage(cached.boundary,0,0)
 ctx.globalCompositeOperation='destination-over'
 ctx.drawImage(source,0,0,w,h)
 ctx.restore()
 cached.shadeLips(ctx,s,power)
 for(const eye of cached.shadeEyes){
  eye.shadeBrow(ctx,s,power)
  eye.drawLashes(ctx,s,power)
 }
}
