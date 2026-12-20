import {photoSoftness,prepareEye,prepareLips} from './pigment.js?v=atelier29'
import {canvas} from './photo.js?v=atelier29'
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
 const bold=s.depth==='full'
 const warmth=Math.max(0,Math.min(1,(185-face.level)/100))
 const sheen='#ff'+[222-42*warmth,185-71*warmth].map(n=>Math.round(n).toString(16)).join('')
 const power=s.strength/100,adapt=Math.min(1.18,.88+(190-face.level)/420)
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
  const a=image.data,[r,g,b]=face.rgb
  for(let i=0;i<a.length;i+=4){
   const diff=Math.abs(a[i]-r)+Math.abs(a[i+1]-g)+Math.abs(a[i+2]-b)
   // Retain local light and fine surface detail while evening colour.
   const light=(a[i]-r)*.3+(a[i+1]-g)*.59+(a[i+2]-b)*.11
   a[i]=r+.73*light;a[i+1]=g+.73*light;a[i+2]=b+.73*light
   a[i+3]=Math.max(0,255-diff*1.35)
  }
  sc.putImageData(image,0,0)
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
  cached={skin,boundary,shadeEyes,shadeLips,softness}
  cache.set(source,cached)
 }
 layer('#ffffff',s.coverage*.0036);ctx.drawImage(cached.skin,0,0)
 for(let i=0;i<2;i++){
  const side=i?1:-1,angle=tilt-side*.32
  const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
  const outer=at(i?345:116),apple=at(i?425:205)
  const round=s.placement==='apple',sun=s.placement==='sun'
  const cheek=mix(apple,outer,round?.13:sun?.29:.32+s.lift*.035)
  glow(outer,.33,.22,angle,'#ac5934',s.bronze*.0028,'multiply')
  glow(cheek,round?.255:.315,round?.225:.19,angle,s.blush,s.cheeks*.004,'soft-light')
  glow(cheek,round?.21:.27,round?.195:.17,angle,s.blush,s.cheeks*.0019)
  if(sun)glow(mix(cheek,at(5),.52),.32,.113,tilt,s.blush,s.cheeks*.0016,'soft-light')
  glow(mix(at(i?427:207),outer,.27),.34,.165,angle,'#703e31',s.sculpt*.0023,'multiply')
  glow(at(i?365:136),.24,.08,tilt-side*.8,'#674538',s.sculpt*.003,'multiply')

  // Blend blush up the cheekbone and catch light over the high point.
  const cheekbone=mix(cheek,at(i?263:33),.33)
  glow(mix(cheek,outer,.46),.24,.14,angle,s.blush,s.cheeks*.0018)
  glow(cheekbone,.24,.135,angle,sheen,s.light*.0016,'screen')
  glow(cheekbone,.17,.094,angle,sheen,s.light*(bold?.0021:.0015),'screen')
  if(bold){
   glow(mix(outer,at(i?427:207),.68),.28,.13,angle,'#6a3628',s.sculpt*.002,'multiply')
  }

  if(s.matchId)glow(cheek,.265,.17,angle,s.blush,s.cheeks*.0026)
 }
 glow(at(6),.042,.16,tilt,sheen,s.light*.00145,'screen')
 glow(at(4),.06,.045,tilt,sheen,s.light*.00165,'screen')
 glow(at(18),.107,.057,tilt,sheen,s.light*.0012,'screen')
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
