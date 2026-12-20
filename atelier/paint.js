import {canvas} from './photo.js?v=atelier25'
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
 const ctx=target.getContext('2d'),scale=w/source.width
 const p=face.points.map(q=>q.map(v=>v*scale)),at=i=>p[i]
 const d=Math.hypot(p[33][0]-p[263][0],p[33][1]-p[263][1])
 const tilt=Math.atan2(p[263][1]-p[33][1],p[263][0]-p[33][0])
 const bold=s.depth==='full'
 const warmth=Math.max(0,Math.min(1,(185-face.level)/100))
 const sheen='#ff'+[222-42*warmth,185-71*warmth].map(n=>Math.round(n).toString(16)).join('')
 const power=s.strength/100,adapt=Math.min(1.18,.88+(190-face.level)/420)
 ctx.drawImage(source,0,0,w,h)
 if(!power)return
 function layer(color,opacity,mode='source-over'){
  ctx.globalCompositeOperation=mode
  ctx.globalAlpha=Math.min(1,Math.max(0,opacity*power*adapt))
  ctx.fillStyle=ctx.strokeStyle=color
 }
 function glow(pos,rx,ry,angle,color,opacity,mode){
  ctx.save();ctx.translate(...pos);ctx.rotate(angle);ctx.scale(rx*d,ry*d)
  layer(color,opacity,mode)
  const g=ctx.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color);g.addColorStop(.52,color+'88');g.addColorStop(1,color+'00')
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 ctx.save()
 const mask=new Path2D()
 for(const region of [lips,...brows,...eyes.map((e,i)=>e.concat(lower[i]))])loop(mask,region.map(at))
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
 const image=sc.getImageData(0,0,w,h),a=image.data,[r,g,b]=face.rgb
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
 cached={skin,boundary}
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
  glow(at(i?427:207),.31,.15,angle,'#703e31',s.sculpt*.0026,'multiply')
  glow(at(i?365:136),.24,.08,tilt-side*.8,'#674538',s.sculpt*.003,'multiply')
  glow(mix(cheek,at(i?263:33),.33),.195,.105,angle,'#ffe0ae',s.light*.00135,'screen')

  // Blend blush up the cheekbone and catch light over the high point.
  const cheekbone=mix(cheek,at(i?263:33),.33)
  glow(mix(cheek,outer,.46),.24,.14,angle,s.blush,s.cheeks*.0018)
  glow(cheekbone,.118,.055,angle,sheen,s.light*.0023,'screen')
  // Feather the crease towards the temple. The existing face mask excludes eyes and brows.
  const lid=eyes[i].map(at),brow=brows[i].map(at)
  const span=Math.hypot(lid[0][0]-lid[8][0],lid[0][1]-lid[8][1])/d
  const gap=Math.min(span*.56,Math.hypot(lid[4][0]-brow[7][0],lid[4][1]-brow[7][1])/d)
  const above=(j,t)=>[lid[j][0]+Math.sin(tilt)*gap*d*t,lid[j][1]-Math.cos(tilt)*gap*d*t]
  if(gap<=0||span<=0)continue
  if(s.design&&!s.matchId){
   shadowDesign(s,glow,above,lower[i].map(at),span,gap,tilt,side)
  }else{
   glow(above(3,.47),span*.61,gap*.55,tilt-side*.12,s.crease,s.shade*.0048,'multiply')
   glow(above(3,.42),span*.46,gap*.43,tilt-side*.12,s.crease,s.shade*.0026)
   glow(above(5,.24),span*.35,gap*.38,tilt,s.inner,s.shade*(s.shimmer?.0034:.0026))
   glow(above(6,.16),span*.21,gap*.29,tilt,s.inner,s.shade*.002,'screen')
   glow(above(1,.24),span*.43,gap*.52,tilt-side*.33,s.shadow,s.shade*.0042,'multiply')
   glow(above(2,.2),span*.38,gap*.43,tilt-side*.22,s.shadow,s.shade*.0036)
   if(s.wash){
    glow(above(4,.3),span*.54,gap*.47,tilt,s.crease,s.shade*.005)
    glow(above(3,.19),span*.4,gap*.34,tilt,s.shadow,s.shade*.0026)
   }
   if(bold){
    // Build depth at the outer corner and trace the lower lashes inside the skin mask.
    glow(above(1,.32),span*.54,gap*.62,tilt-side*.4,s.shadow,s.shade*.005,'multiply')
    glow(above(2,.12),span*.42,gap*.35,tilt-side*.22,'#25151a',s.shade*.005,'multiply')
    lower[i].slice(1).forEach((id,j)=>glow(at(id),span*.19,span*.095,tilt,s.shadow,s.shade*(.0014+j*.00048),'multiply'))
    if(s.shimmer){
     glow(above(5,.25),span*.33,gap*.34,tilt,s.inner,s.shade*.0021,'screen')
     glow(lid[8],span*.13,span*.09,tilt,s.inner,s.shade*.0021,'screen')
    }
   }else if(s.shimmer)glow(above(5,.21),span*.34,gap*.35,tilt,s.inner,s.shade*.0026,'screen')
  }
  if(bold){
   glow(mix(cheek,lid[0],.37),.18,.09,angle,sheen,s.light*.0023,'screen')
   glow(mix(outer,at(i?427:207),.68),.28,.13,angle,'#6a3628',s.sculpt*.002,'multiply')
  }

  if(s.matchId){
   glow(above(2,.43),span*.54,gap*.59,tilt-side*.24,s.shadow,s.shade*.005)
   glow(cheek,.265,.17,angle,s.blush,s.cheeks*.0026)
  }
  if(s.glitterAmount){
   // Stable, scattered flecks. Increasing intensity adds points without
   // moving existing ones. The eye and brow cutouts still apply here.
   const amount=s.glitterAmount/100
   let seed=879+i
   const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   const speck=(x,y,r,colour,opacity,mode)=>{
    layer(colour,opacity,mode)
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
   }
   for(let k=0;k<Math.ceil(72*amount);k++){
    const u=1.25+random()*5.87,j=Math.floor(u)
    const t=.14+random()*.48*(.62+.38*Math.sin(Math.PI*(u-1.25)/5.87))
    const [x,y]=mix(above(j,t),above(j+1,t),u-j)
    const flash=k%6===0
    const radius=Math.min(gap*d*.092,span*d*(flash?.024:.008+.011*random()))
    const opacity=(.45+.55*Math.sqrt(amount))*(flash?1:.53+random()*.44)
    speck(x,y,radius*1.35,s.glitter,opacity*.34,'screen')
    speck(x,y,radius,s.glitter,opacity)
    if(flash)speck(x,y,radius*.61,'#fffaf6',opacity,'screen')
   }
  }
 }
 glow(at(6),.028,.14,tilt,'#ffe5bf',s.light*.002,'screen')
 glow(at(4),.048,.033,tilt,sheen,s.light*.002,'screen')
 glow(at(18),.107,.057,tilt,sheen,s.light*.0012,'screen')
 ctx.restore()
 ctx.save()
 ctx.globalCompositeOperation='destination-in'
 ctx.drawImage(cached.boundary,0,0)
 ctx.globalCompositeOperation='destination-over'
 ctx.drawImage(source,0,0,w,h)
 ctx.restore()
 ctx.save()
 const lip=new Path2D()
 loop(lip,lips.map(at));loop(lip,mouth.map(at))
 ctx.clip(lip,'evenodd')
 // Separate pigment from shine, keeping the lips' own luminance and highlights.
 const matte=s.finish==='Matte',gloss=s.finish==='Glossy'
 layer(s.lip,s.lipAmount*(matte?.008:.0068),'color');ctx.fill(lip,'evenodd')
 layer(s.lip,s.lipAmount*(matte?.0039:.0025),'multiply');ctx.fill(lip,'evenodd')
 layer(s.lip,s.lipAmount*(matte?.0026:.0015));ctx.fill(lip,'evenodd')
 const border=new Path2D();loop(border,lips.map(at))
 for(let i=1;i<=5;i++){
  layer(s.edgeColor,s.edge*.00087,'multiply')
  ctx.lineWidth=d*.007*i;ctx.stroke(border)
 }
 const centre=[(p[14][0]+p[17][0])/2,(p[14][1]+p[17][1])/2]
 const lipWidth=Math.hypot(p[61][0]-p[291][0],p[61][1]-p[291][1])/d
 const lipHeight=Math.max(.012,Math.hypot(p[14][0]-p[17][0],p[14][1]-p[17][1])/d)
 if(s.blur)glow(p[14],lipWidth*.49,lipHeight*1.35,tilt,s.lip,s.lipAmount*.0038,'multiply')
 if(!matte){
  glow(centre,lipWidth*.34,lipHeight*.51,tilt,sheen,s.lipAmount*(gloss?.0037:.001),'screen')
  if(gloss&&s.lipAmount){
   // Gloss reflects in broken arcs along the curve of the lip, even on a sheer tint.
   const shine=Math.min(1,s.lipAmount/38)
   const lipAngle=Math.atan2(p[291][1]-p[61][1],p[291][0]-p[61][0])
   const shineAt=(base,x,y,w,h,opacity)=>{
    const dx=x*d*lipWidth,dy=y*d*lipHeight
    const pos=[base[0]+dx*Math.cos(lipAngle)-dy*Math.sin(lipAngle),base[1]+dy*Math.cos(lipAngle)+dx*Math.sin(lipAngle)]
    glow(pos,lipWidth*w,lipHeight*h,lipAngle,'#fff1e5',opacity*shine,'screen')
   }
   shineAt(centre,-.035,-.02,.245,.31,.26)
   for(const [x,w,h] of [[-.168,.018,.13],[-.125,.031,.18],[-.077,.014,.16],[-.05,.012,.09],[.026,.041,.14],[.086,.017,.19],[.128,.01,.095]]){
    shineAt(centre,x,-.03-1.8*x*x,w,h,.77)
   }
   shineAt(p[0],-.058,.09,.075,.105,.48)
   shineAt(p[0],.05,.095,.073,.11,.44)
  }
 }
 // Bring back the source across a narrow band instead of a hard lipstick outline.
 ctx.globalCompositeOperation='source-over'
 const texture=ctx.createPattern(source,'no-repeat')
 texture.setTransform(new DOMMatrix().scale(scale))
 ctx.strokeStyle=texture
 for(let i=1;i<=6;i++){
  ctx.globalAlpha=s.blur?.24:.16
  ctx.lineWidth=d*i*(s.blur?.011:.0036)
  ctx.stroke(border)
 }
 ctx.globalAlpha=1
 ctx.restore()
 eyes.forEach((eye,i)=>{
  const side=i?1:-1,lid=eye.map(at),brow=new Path2D()
  loop(brow,brows[i].map(at));layer('#492e26',s.brow*.0035,'multiply');ctx.fill(brow)
  const upper=lid.map(([x,y],j)=>[x,y-d*s.width*(bold?.00032:.00015)*Math.sin((j+1)*Math.PI/10)*(1.4-j/9)])
  const shape={'Cat eye':[.118,.106],Siren:[.148,.069]}[s.shape]
  if(shape&&s.width){
   const f=d*(.45+.55*s.width/100)
   const tip=([x,y],u,v)=>[x+f*(u*Math.cos(tilt)-v*Math.sin(tilt)),y+f*(u*Math.sin(tilt)+v*Math.cos(tilt))]
   layer(s.liner,.96)
   ctx.beginPath();ctx.moveTo(...lid[0]);ctx.lineTo(...tip(lid[0],side*shape[0],-shape[1]))
   ctx.quadraticCurveTo(...upper[0],...upper[2]);ctx.lineTo(...lid[1]);ctx.fill()
   if(s.shape==='Siren'){
    ctx.beginPath();ctx.moveTo(...upper[7]);ctx.lineTo(...tip(lid[8],-side*.04,.018))
    ctx.lineTo(...lid[8]);ctx.fill()
   }
  }
  const line=new Path2D();loop(line,[...upper,...lid.slice().reverse()])
  layer(s.liner,s.width?1:0);ctx.fill(line)
  // Fan tapered hairs out from uneven clusters along the upper lid.
  const span=Math.hypot(lid[8][0]-lid[0][0],lid[8][1]-lid[0][1])
  if(!span||!s.thickness||!s.lashAmount)return
  const flared=s.lashStyle==='flared',open=s.lashStyle==='open'
  const length={Natural:.16,Medium:.23,Dramatic:.30,XL:.37}[s.lashes]
  const weight=s.thickness/100,clusters=11+Math.round(weight*6)
  let seed=812+i
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let n=0;n<clusters;n++){
   const centre=(n+.5+rand()*.32)/clusters
   const tuft=length*(.76+rand()*.3)*(open?.77+.5*Math.sin(centre*Math.PI):flared?1.26-.58*centre:n%3===1?1.17:.9)
   for(let j=0;j<3+Math.round(weight*4);j++){
    const u=Math.min(.96,Math.max(.01,centre+(rand()-.5)/clusters))
    const t=u*7.7,k=Math.floor(t),f=t-k
    const [x,y]=lid[k].map((v,m)=>v+(lid[k+1][m]-v)*f)
    const size=span*tuft*(.55+.45*Math.sin(Math.PI*(.18+u*.82)))*(.62+rand()*.45)
    const curl=side*((flared?1.13:open?.68:.92)*(1-u)-.28*u+(rand()-.5)*.48)
    const point=(a,b)=>[x+size*(a*Math.cos(tilt)-b*Math.sin(tilt)),y+size*(a*Math.sin(tilt)+b*Math.cos(tilt))]
    const thick=span*(.005+weight*.014)*(.7+rand()*.5)
    layer('#100b0b',s.lashAmount*weight*(.007+.005*rand()))
    ctx.beginPath();ctx.moveTo(x-thick/2,y)
    ctx.bezierCurveTo(...point(curl*.35,-.18),...point(curl*.92,-.45),...point(curl,-.95+.38*Math.abs(curl)))
    ctx.bezierCurveTo(...point(curl*.92+thick/size*.36,-.45),...point(curl*.35+thick/size*.76,-.18),x+thick/2,y)
    ctx.fill()
   }
  }
 })
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
}

// Follow each upper lash line from outside to inside. Size the vertical fade by
// the distance to the brow, so hooded eyes get a shallower band of colour.
function shadowDesign(s,glow,above,under,span,gap,tilt,side){
 const {inner,crease,shadow,shade,shimmer,design}=s
 const dab=(j,y,w,h,colour,alpha,mode,angle=0)=>
  glow(above(j,y),span*w,gap*h,tilt-side*angle,colour,alpha*shade/100,mode)
 function lowerLid(strength){
  under.forEach((point,k)=>glow(point,span*.182,span*.092,tilt,shadow,strength*(k+1)/7*shade/100))
 }
 const light=shimmer?1:.72
 const pearl=(j,y,w,h,amount)=>{
  dab(j,y,w,h,inner,amount*light)
  if(shimmer)dab(j,y,w*.68,h*.8,inner,amount*.42,'screen')
 }
 // A translucent transition shade unifies the crease and the brow bone.
 dab(3,.51,.62,.56,crease,.32,'multiply',.08)
 dab(3,.45,.54,.48,crease,.32)
 switch(design){
  case 'petal':
   dab(2,.27,.39,.45,shadow,.53,'multiply',.22)
   dab(4,.3,.49,.43,crease,.59)
   pearl(5,.21,.33,.31,.52)
   lowerLid(.22)
   break
  case 'halo':
   for(const j of [1,6]){
    dab(j,.25,.33,.48,shadow,.73,'multiply')
    dab(j,.23,.32,.4,shadow,.61)
   }
   dab(4,.42,.31,.48,crease,.52)
   pearl(4,.25,.265,.42,.71)
   lowerLid(.48)
   break
  case 'wing':
   dab(1,.38,.54,.46,shadow,.69,'multiply',.49)
   dab(0,.35,.47,.29,shadow,.85,undefined,.54)
   dab(2,.28,.39,.43,shadow,.72,undefined,.28)
   dab(4,.3,.36,.44,crease,.58)
   pearl(6,.22,.33,.34,.62)
   lowerLid(.42)
   break
  case 'smudge':
   // A narrow jewel-toned band wraps the eye, leaving the upper lid light.
   pearl(5,.4,.42,.39,.45)
   for(let j=0;j<=6;j++){
    dab(j,.12,.22,.255,shadow,.48)
    dab(j,.23,.21,.27,crease,.26)
   }
   dab(0,.21,.32,.24,shadow,.65,undefined,.46)
   lowerLid(.58)
   break
  case 'cut crease':
   for(let j=1;j<=6;j++)dab(j,.48,.225,.21,shadow,.34,'multiply')
   dab(1,.3,.34,.4,shadow,.58,'multiply',.27)
   for(let j=3;j<=6;j++)pearl(j,.19,.23,.29,.63)
   break
  case 'spotlight':
   dab(2,.31,.42,.5,shadow,.7)
   dab(4,.4,.46,.54,crease,.77)
   pearl(5,.25,.37,.4,.66)
   pearl(8,.09,.16,.29,.6)
   lowerLid(.32)
   break
  case 'smoke':
   dab(3,.24,.63,.53,shadow,.85,'multiply')
   for(let j=0;j<=6;j++)dab(j,.1,.25,.31,shadow,.62)
   dab(0,.24,.34,.42,shadow,.55,'multiply',.31)
   lowerLid(.66)
   break
  case 'ombré':
   dab(1,.3,.43,.47,shadow,.73,'multiply',.29)
   dab(2,.33,.44,.49,shadow,.74)
   dab(4,.32,.38,.46,crease,.67)
   pearl(6,.22,.31,.41,.7)
   lowerLid(.39)
   break
 }
}
