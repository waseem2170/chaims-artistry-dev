import {lookPower,foundationRGB} from './looks.js?v=atelier37'
import {photoSoftness,prepareEye,prepareLips} from './pigment.js?v=atelier37'
import {canvas} from './photo.js?v=atelier38'
const lips=[61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146]
const mouth=[78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95]
const eyes=[[33,246,161,160,159,158,157,173,133],[263,466,388,387,386,385,384,398,362]]
const lower=[[155,154,153,145,144,163,7],[382,381,380,374,373,390,249]]
const brows=[[70,63,105,66,107,55,65,52,53,46],[300,293,334,296,336,285,295,282,283,276]]
const oval=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
function loop(path,a){
 const mid=(p,q)=>p.map((v,i)=>(v+q[i])/2)
 path.moveTo(...mid(a.at(-1),a[0]))
 a.forEach((v,i)=>path.quadraticCurveTo(...v,...mid(v,a[(i+1)%a.length])))
 path.closePath()
}
const masks=new WeakMap()
const miniatureMasks=new WeakMap()
export function paint(source,face,s,target){
 const {width:w,height:h}=target
 const ctx=target.getContext('2d',{willReadFrequently:true}),scale=w/source.width
 const p=face.points.map(q=>q.map(v=>v*scale)),at=i=>p[i]
 const d=Math.hypot(p[33][0]-p[263][0],p[33][1]-p[263][1])
 const tilt=Math.atan2(p[263][1]-p[33][1],p[263][0]-p[33][0])
 const warmth=Math.max(0,Math.min(1,(185-face.level)/100))
 const sheen='#ff'+[222-42*warmth,185-71*warmth].map(n=>Math.round(n).toString(16)).join('')
 const power=lookPower(s),adapt=Math.min(1.18,.88+(190-face.level)/420)
 // Start again from the untouched photo, including any transparent pixels.
 ctx.clearRect(0,0,w,h)
 ctx.drawImage(source,0,0,w,h)
 if(!power)return
 function layer(color,opacity,mode='source-over'){
  ctx.globalCompositeOperation=mode
  ctx.globalAlpha=Math.min(1,Math.max(0,opacity*power*adapt))
  ctx.fillStyle=ctx.strokeStyle=color
 }
 function glow(pos,rx,ry,angle,color,opacity,mode){
  ctx.save();ctx.translate(...pos);ctx.rotate(angle);ctx.scale(rx*d,ry*d)
  layer(color,mode==='screen'?opacity*Math.min(1,face.level/175)*(1-.35*cached.softness):opacity,mode)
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
  const shadeEyes=eyes.map((eye,i)=>prepareEye(image,eye.map(at),lower[i].map(at),brows[i].map(at),tilt,i?1:-1,face.level,softness))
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
  const fine=neighbourhood(.012),broad=neighbourhood(.053)
  const a=image.data,[r,g,b]=face.rgb
  const level=.3*r+.59*g+.11*b
  const luma=(pixels,i)=>.3*pixels[i]+.59*pixels[i+1]+.11*pixels[i+2]
  for(let i=0;i<a.length;i+=4){
   const light=luma(a,i),near=luma(fine,i),local=luma(broad,i)
   const delta=local-near
   const contrast=Math.abs(delta)
   const edge=1/(1+(contrast/17)**2)
   const correction=edge*delta*.72
   // Fade skin correction in the shadows and where direct light reflects.
   const relative=(light-level)/Math.max(48,level)
   const shadow=1/(1+(Math.min(0,relative)/.46)**4)
   const highlight=1/(1+(Math.max(0,light-level)/Math.max(28,(255-level)*.65))**4)
   const exposure=shadow*highlight
   const chroma=Math.abs(a[i]-light-r+level)+Math.abs(a[i+1]-light-g+level)+Math.abs(a[i+2]-light-b+level)
   const similarity=1/(1+(chroma/57)**2)
   const confidence=similarity*exposure*(.38+.62*edge)
   for(let j=0;j<3;j++){
    const reference=face.rgb[j]-level
    const regional=broad[i+j]-local
    const tint=.65*regional+.35*reference
    a[i+j]+=correction+.58*(tint-(a[i+j]-light))
   }
   a[i+3]*=confidence
  }
  sc.putImageData(image,0,0)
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
  // Inset the foundation at the hairline, temples and jaw. The other
  // layers retain their wider mask so blush still reaches the cheekbones.
  const feather=canvas(w,h),fc=feather.getContext('2d')
  fc.globalCompositeOperation='lighter'
  fc.globalAlpha=1/24
  for(let n=0;n<24;n++){
   const path=new Path2D(),t=(n+.5)/24
   const shrink=.02+.21*(t*t*(3-2*t))
   loop(path,oval.map(id=>{
    const [x,y]=at(id)
    return [x+(p[168][0]-x)*shrink,y+(p[168][1]-y)*shrink]
   }))
   fc.fill(path)
  }
  sc.save()
  sc.globalCompositeOperation='destination-in'
  sc.drawImage(feather,0,0)
  sc.restore()
  feather.width=0
  // Average expanded silhouettes. The fade starts inside the mesh so an
  // underestimated cheek on a turned face never hits a solid polygon edge.
  const boundary=canvas(w,h),bc=boundary.getContext('2d')
  bc.globalCompositeOperation='lighter'
  bc.globalAlpha=1/32
  for(let n=0;n<32;n++){
   const path=new Path2D(),grow=(n/31-.24)*d*.26
   loop(path,oval.map(id=>{
    const [x,y]=at(id),dx=x-p[168][0],dy=y-p[168][1]
    const f=grow/Math.max(1,Math.hypot(dx,dy))
    return [x+dx*f,y+dy*f*.65]
   }))
   bc.fill(path)
  }
  cached={skin,foundation:skin,shade:'Match',boundary,shadeEyes,shadeLips,softness}
  cache.set(source,cached)
 }
 const coverage=s.coverage/100
 const baseOpacity=coverage*(.7+.2*coverage)*Math.min(1,power)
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
 // Keep cheek colour distinct from the underlying tint, without
 // introducing any pigment when its own slider is off.
 const cheekGain=(1+.64*baseOpacity)/Math.max(1,1+(power-1)*.52)
 const definition=1+.42*baseOpacity
 for(let i=0;i<2;i++){
  const side=i?1:-1,angle=tilt-side*.32
  const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
  const outer=at(i?345:116),apple=at(i?425:205)
  const round=s.placement==='apple',sun=s.placement==='sun'
  const cheek=mix(apple,outer,round?.13:sun?.29:.32+s.lift*.035)
  // Blend pigment into the photo's own light. Shape the cheek once,
  // with a broad, warm falloff even when a preset has very bold eyes.
  const cheekbone=mix(cheek,at(i?263:33),.33)
  const hollow=mix(at(i?427:207),outer,.38)
  const shadeStrength=(1-.32*cached.softness)*Math.min(1,face.level/145)
  glow(outer,.39,.255,angle,'#cf8256',s.bronze*.0026/Math.max(1,power),'color')
  glow(hollow,.37,.22,angle,'#ab6853',s.sculpt*.0024*shadeStrength*definition,'soft-light')
  glow(cheek,round?.29:.35,round?.245:.213,angle,s.blush,s.cheeks*.0046*cheekGain,'color')
  // A soft second pass maintains blush contrast on similarly coloured bases.
  if(baseOpacity&&s.cheeks)glow(cheek,round?.32:.39,round?.26:.24,angle,s.blush,s.cheeks*.0021*baseOpacity/Math.max(1,power),'source-over')
  if(sun)glow(mix(cheek,at(5),.52),.32,.113,tilt,s.blush,s.cheeks*.0014*cheekGain,'color')
  glow(cheekbone,.26,.148,angle,sheen,s.light*.00185*definition,'screen')
 }
 glow(at(6),.042,.16,tilt,sheen,s.light*.00145*definition,'screen')
 glow(at(4),.06,.045,tilt,sheen,s.light*.00165*definition,'screen')
 glow(at(18),.107,.057,tilt,sheen,s.light*.0012*definition,'screen')
 for(const eye of cached.shadeEyes)eye.shadeEye(ctx,s,power)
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
