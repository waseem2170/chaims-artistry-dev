import {canvas} from './photo.js?v=atelier29'

// Work in small, landmark-aligned regions. Cache only the geometry and the
// unedited pixels, so changing a colour never compounds the previous look.
const clamp=t=>Math.max(0,Math.min(1,t))
function smooth(a,b,x){
 const t=clamp((x-a)/(b-a))
 return t*t*(3-2*t)
}
const bell=(x,width)=>Math.exp(-((x/width)**2))
const luma=(r,g,b)=>.299*r+.587*g+.114*b
function pigment(hex){
 const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
 c.push(luma(...c))
 return c
}

// Estimate the photo's focus at face scale, away from lipstick, lashes
// and hair. Relative contrast is less sensitive to overall exposure.
export function photoSoftness({width:w,height:h,data},[x,y],span){
 const read=i=>luma(data[4*i],data[4*i+1],data[4*i+2])
 const fine=Math.max(1,Math.round(span/180)),wide=Math.max(fine*3,Math.round(span*.024))
 const dx=Math.round(span*.14),dy=Math.round(span*.065)
 const step=Math.max(1,Math.floor(span/240))
 const right=Math.min(w-wide,x+dx),bottom=Math.min(h-wide,y+dy)
 let near=0,far=0,texture=0
 for(let row=Math.max(wide,Math.round(y)-dy);row<bottom;row+=step){
  for(let col=Math.max(wide,Math.round(x)-dx);col<right;col+=step){
   const i=row*w+col
   const a=read(i-fine),b=read(i+fine),c=read(i-fine*w),d=read(i+fine*w)
   near+=Math.abs(a-b)+Math.abs(c-d)
   far+=Math.abs(read(i-wide)-read(i+wide))+Math.abs(read(i-wide*w)-read(i+wide*w))
   texture+=Math.abs(read(i)-(a+b+c+d)*.25)
  }
 }
 return 1-.5*smooth(.05,.112,texture/(near+1))-.5*smooth(.04,.15,near/(far+1)-fine/wide)
}

// Smooth upper/lower boundaries in the photo's own orientation. Merge
// landmarks sharing a column on a foreshortened side of a turned face.
function curve(points){
 const knots=[]
 for(const [x,y] of points){
  if(knots.length&&x<=knots.at(-1)[0]+.001)continue
  knots.push([x,y])
 }
 const slopes=knots.map(([x,y],i)=>{
  const a=knots[i-1],b=knots[i+1]
  if(!a||!b||(b[1]-y)*(y-a[1])<=0)return 0
  return (b[1]-a[1])/(b[0]-a[0])
 })
 return x=>{
  if(x<=knots[0][0])return knots[0][1]
  for(let i=1;i<knots.length;i++){
   const [right,y]=knots[i]
   if(x>right)continue
   const [left,z]=knots[i-1],dx=right-left,t=(x-left)/dx
   return z+(y-z)*t*t*(3-2*t)+dx*t*(1-t)*((1-t)*slopes[i-1]-t*slopes[i])
  }
  return knots.at(-1)[1]
 }
}

function patch(image,origin,angle,direction,span,limits){
 const c=Math.cos(angle),s=Math.sin(angle)
 const local=([x,y])=>[
  direction*((x-origin[0])*c+(y-origin[1])*s)/span,
  ((x-origin[0])*s-(y-origin[1])*c)/span
 ]
 const [x0,x1,y0,y1]=limits
 const corners=[x0,x1].flatMap(x=>[y0,y1].map(y=>[
  origin[0]+span*(x*c*direction+y*s),origin[1]+span*(x*s*direction-y*c)
 ]))
 const min=(k)=>Math.max(0,Math.floor(Math.min(...corners.map(p=>p[k]))))
 const max=(k)=>Math.ceil(Math.max(...corners.map(p=>p[k])))
 const left=Math.min(image.width-1,min(0)),top=Math.min(image.height-1,min(1))
 const w=Math.max(1,Math.min(image.width,max(0))-left)
 const h=Math.max(1,Math.min(image.height,max(1))-top)
 const layer=canvas(w,h),ctx=layer.getContext('2d')
 const rgba=ctx.createImageData(w,h),pixels=rgba.data
 const src=new Uint8ClampedArray(pixels.length)
 const light=new Float32Array(w*h),detail=new Float32Array(w*h)
 for(let y=0;y<h;y++){
  const start=((y+top)*image.width+left)*4
  src.set(image.data.subarray(start,start+w*4),y*w*4)
 }
 for(let i=0;i<light.length;i++)light[i]=luma(src[4*i],src[4*i+1],src[4*i+2])
 const offset=Math.max(1,Math.round(span*.036))
 for(let i=0;i<light.length;i++){
  const x=i%w,y=Math.floor(i/w)
  if(x>=offset&&x<w-offset&&y>=offset&&y<h-offset){
   detail[i]=light[i]-(light[i-offset]+light[i+offset]+light[i-offset*w]+light[i+offset*w])*.25
  }
 }
 function each(fn){
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const [u,v]=local([x+left+.5,y+top+.5])
   fn(y*w+x,u,v)
  }
 }
 function draw(target,mode='source-over',alpha=1){
  ctx.putImageData(rgba,0,0)
  target.save()
  target.globalCompositeOperation=mode
  target.globalAlpha=alpha
  target.drawImage(layer,left,top)
  target.restore()
 }
 const position=(x,y)=>[
  origin[0]+span*(x*c*direction+y*s)-left,origin[1]+span*(x*s*direction-y*c)-top
 ]
 return {local,position,each,draw,pixels,src,light,detail,w,h,left,top}
}

// Width of the outer sweep, height of the blend, and centre/width of the
// illuminated part of the lid. The crease and socket are shaded separately.
const designs={
 classic:[.23,.86,.67,.31],
 petal:[.19,.87,.57,.32],
 halo:[.20,.95,.51,.19],
 wing:[.37,.91,.72,.28],
 smudge:[.23,.64,.59,.32],
 'cut crease':[.24,.92,.62,.40],
 spotlight:[.19,.96,.62,.28],
 smoke:[.29,.98,.70,.34],
 'ombré':[.24,.94,.80,.24],
 wash:[.22,.91,.55,.38]
}

export function prepareEye(image,lid,lower,brow,tilt,side,level,softness,adaptLids=false){
 const span=Math.max(1,Math.hypot(lid[0][0]-lid[8][0],lid[0][1]-lid[8][1]))
 const area=patch(image,lid[0],tilt,-side,span,[-.48,1.17,-.64,1.1])
 const {local,light,detail,pixels,src}=area
 const upper=curve(lid.map(local)),bottom=curve([lid[0],...lower.slice().reverse(),lid[8]].map(local))
 const ceiling=curve(brow.slice(5).reverse().map(local))
 const end=Math.max(.15,local(lid[8])[0])
 const gap=Math.min(.57,Math.max(.22,ceiling(.5)-upper(.5)))
 const n=light.length,u=new Float32Array(n),v=new Float32Array(n)
 const mask=new Float32Array(n),under=new Float32Array(n),socket=new Float32Array(n)
 const usable=[]
 area.each((i,x,y)=>{
  const t=x/end
  if(t<-.44||t>=1.14)return
  const lash=upper(x),low=bottom(x)
  // Use the full curved gap below the brow, including the inner lid.
  const space=Math.max(.16,Math.min(.82,.18*gap+.82*(ceiling(x)-lash)))
  // Continue the shadow towards the tail of the brow with a lifted edge.
  const height=(y-lash+Math.min(0,x)*.46)/space
  const lowerGap=low-y
  const skin=smooth(.03,.38,light[i]/Math.max(level,30))
  const top=smooth(0,.115,ceiling(x)-y)
  const opacity=skin*top*smooth(1.14,.855,t+.105*smooth(.28,.92,height))*smooth(-.025,.05,height)
  // Carry the outer shade up into the socket even where the lash line
  // curves steeply down. Taper the underside towards the brow tail.
  const socketLift=(y+Math.min(0,x)*.49)/gap
  const depth=bell(t-.095,.29)*bell(socketLift-.59,.56)*
   skin*top*smooth(-.015,.065,y-lash+Math.min(0,x)*.42)
  const line=t>=0&&t<1.06&&lowerGap>0?
   bell(lowerGap,.068)*smooth(1.06,.76,t)*smooth(0,.07,t)*skin:0
  if((height>=1.12||opacity<.001)&&line<.001&&depth<.001)return
  u[i]=t;v[i]=height;mask[i]=opacity;under[i]=line;socket[i]=depth
  usable.push(i)
 })
 // Measure each lid against this person's skin, independently of skin depth.
 // Leave the original pixels alone and reduce extra dark pigment in deep shade.
 let relief=0
 if(adaptLids){
  let sum=0,weight=0
  for(const i of usable){
   if(under[i]||v[i]<.14||v[i]>.57||u[i]<.18||u[i]>.82)continue
   sum+=light[i]*mask[i];weight+=mask[i]
  }
  if(weight)relief=.4*smooth(.82,.43,sum/(weight*level))
 }
 // Scatter fine particles once per portrait. Their position, size and
 // brightness stay stable as the intensity slider reveals more of them.
 let seed=side===1?1387:9401
 function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
 }
 const flecks=[]
 for(let j=0;j<210;j++){
  const t=.1+.78*(.72*random()+.28*random())
  const x=t*end
  const space=Math.min(gap,ceiling(x)-upper(x))
  const y=upper(x)+space*(.09+.46*random())
  const [cx,cy]=area.position(x,y)
  const flash=j%8===0
  const size=Math.max(.35,span*(flash?.010:.003+.005*random()))*(1+.56*softness)
  const brightness=(flash?.84:.25+random()*.46)*(1-.66*softness)
  const radius=2*size
  for(let py=Math.max(0,Math.floor(cy-radius));py<Math.min(area.h,cy+radius);py++){
   for(let px=Math.max(0,Math.floor(cx-radius));px<Math.min(area.w,cx+radius);px++){
    const i=py*area.w+px
    if(mask[i]<.15||v[i]<.035||v[i]>.66||under[i])continue
    const weight=bell(px+.5-cx,size)*bell(py+.5-cy,size*.86)
    const glint=weight*mask[i]*brightness*(.32+.68*smooth(.28,.92,light[i]/level))
    if(glint>.005)flecks.push({i,glint,threshold:j/130})
   }
  }
 }
 function shadeEye(target,s,power,prepared=adaptLids){
  const correction=prepared?relief:0
  // A custom or imported look may carry a design without an edit history.
  // Follow the same design that the editor displays and sends to the artist.
  const type=s.design||(s.matchId||s.wash?'wash':'classic')
  const [wing,reach,focus,width]=designs[type]||designs.classic
  const outer=pigment(s.shadow),mid=pigment(s.crease),inner=pigment(s.inner)
  const dark=s.depth==='full',smoke=type==='smoke',halo=type==='halo'
  const cut=type==='cut crease',smudge=type==='smudge',lifted=type==='wing'
  const boost=Math.max(0,power-1)
  const amount=power*s.shade/100
  const wingDepth=lifted?.91:smoke?.86:smudge?.35:dark?.61:.40
  if(!amount&&!s.glitterAmount)return
  pixels.fill(0)
  for(const i of usable){
   const x=u[i],y=v[i],k=i*4,L=light[i]
   const below=under[i]>0
   const edge=smooth(-wing-.045,.16,x)
   const crease=.49+.12*(.5-x)
   const arc=bell(y-crease,cut?.145:.30)
   const sweep=lifted?.56+.44*bell(y-.34,.45):1
   const fade=smooth(Math.min(1.1,reach+.16),.32,y)
   const outerBlend=socket[i]*wingDepth*smooth(-wing-.055,-.035,x)
   const coverage=below?under[i]*(smoke?.54:smudge?.46:dark?.36:.26):
    1-(1-mask[i]*edge*fade*sweep)*(1-outerBlend)
   if(coverage<.001)continue

   // One blend per pixel. No stacked white spots at the tear ducts.
   const band=bell(y-.24,cut?.21:.35)
   const innerLid=smooth(.62,.99,x)*bell(y-.23,.48)
   const lidLight=Math.max(bell(x-focus,width)*band,.62*innerLid)
   const corner=smooth(lifted?.56:.49,.025,x)
   const outerWeight=below?1-.62*smooth(.42,.95,x):smudge?smooth(.47,.08,y):
    smoke?.5+.5*fade:halo?Math.max(corner,smooth(.55,.88,x)):
    type==='wash'?.29+.42*corner:corner
   const darkWeight=clamp(outerWeight*(1-.5*smooth(.37,.84,y))+(cut?.57:.12)*arc+outerBlend*.45)
   const brightWeight=below?0:lidLight*(smoke?.11:smudge?.31:cut?.95:halo?.95:.82)
   const transition=(1-darkWeight)*(1-brightWeight),depth=darkWeight*(1-brightWeight)
   const grey=inner[3]*brightWeight+mid[3]*transition+outer[3]*depth
   const root=below?.36:bell(y,.15)*(1-.6*brightWeight)
   const density=(dark?.92:.82)*(smoke?1.06:1)
   const pigmentLight=grey-145
   const shade=clamp(-pigmentLight/154)
   const sheen=s.shimmer&&!below?lidLight*(halo?.17:.12):0
   const exposed=smooth(.18,.92,L/level)
   const value=L*(1-shade*.53-.14*arc-.18*root-outerBlend*.115)+
    Math.max(0,pigmentLight)*.37*exposed+(255-L)*sheen*exposed
   const surface=clamp(.65+L/420)
   const tint=(below?.42:.80)*surface*(1-.12*softness)*(1+boost*.45)
   for(let j=0;j<3;j++){
    const chroma=inner[j]*brightWeight+mid[j]*transition+outer[j]*depth-grey
    pixels[k+j]=value*(1-boost*.17*darkWeight)+(src[k+j]-L)*(1-clamp(tint))+chroma*tint+detail[i]*.16
   }
   pixels[k+3]=255*clamp(amount*density)*coverage*(1-correction*shade*(1-.5*exposed))
  }
  if(s.glitterAmount){
   const density=s.glitterAmount/100,metal=pigment(s.glitter)
   // Keep the subtle end unchanged. Above halfway, reveal extra fine
   // flecks and brighten their cores without enlarging the particles.
   const extra=smooth(.5,1,density)
   const limit=density+extra*80/130
   for(const {i,glint,threshold} of flecks){
    if(threshold>=limit)break
    const alpha=clamp(glint*power*(.62+.38*density+.78*extra)*smooth(0,.045,limit-threshold))
    const k=4*i,previous=pixels[k+3]/255
    const combined=previous+(1-previous)*alpha
    if(!combined)continue
    for(let j=0;j<3;j++){
     pixels[k+j]+=(metal[j]-pixels[k+j])*alpha/combined
    }
    pixels[k+3]=255*combined
   }
  }
  area.draw(target)
 }
 return {
  shadeEye,
  conceal:prepareConcealer(area,bottom,end,level),
  drawLashes:prepareLashes(area,span,end,upper,bottom,ceiling,side,tilt,lid[0],softness),
  shadeBrow:prepareBrow(image,brow,side,tilt,level)
 }
}

// Borrow colour from the upper cheek on this side of the face. Keep
// the tear duct, waterline and lash roots clear even at full strength.
function prepareConcealer(area,bottom,end,level){
 const {pixels,src,light}=area
 const samples=[[],[],[]]
 area.each((i,x,y)=>{
  const depth=bottom(x)-y
  if(x<.19*end||x>.8*end||depth<.34||depth>.53||light[i]<level*.55||light[i]>level*1.35)return
  for(let j=0;j<3;j++)samples[j].push(src[i*4+j])
 })
 const rgb=samples.map(channel=>channel.sort((a,b)=>a-b)[channel.length>>1])
 if(!rgb.every(Number.isFinite))return ()=>{}
 const cheek=luma(...rgb),corrected=new Uint8ClampedArray(pixels.length)
 area.each((i,x,y)=>{
  const depth=bottom(x)-y,t=x/end
  const fade=smooth(.018,.125,depth)*smooth(.56,.23,depth)*
   smooth(-.16,.22,t)*smooth(1.07,.79,t)
  const L=light[i],skin=smooth(.22,.56,L/cheek)
  if(!fade||!skin)return
  const dark=clamp((cheek-L)/(.45*cheek))
  const lift=Math.max(0,Math.min(.36*cheek,(cheek-L)*.74+.032*cheek))
  for(let j=0;j<3;j++){
   const warmth=[.045,.002,-.04][j]*dark*cheek
   corrected[i*4+j]=L+lift+.75*(rgb[j]-cheek)+.25*(src[i*4+j]-L)+warmth
  }
  corrected[i*4+3]=255*fade*skin*(.52+.48*dark)
 })
 return (target,s,power)=>{
  if(!s.concealer)return
  pixels.set(corrected)
  if(s.concealerTint){
   const colour=pigment(s.concealerTint)
   for(let k=0;k<pixels.length;k+=4){
    if(!pixels[k+3])continue
    for(let j=0;j<3;j++)pixels[k+j]+=(colour[j]-rgb[j])*.72
   }
  }
  area.draw(target,'source-over',clamp(power*s.concealer*.011))
 }
}

function prepareBrow(image,brow,side,tilt,level){
 const span=Math.max(1,Math.hypot(brow[4][0]-brow[0][0],brow[4][1]-brow[0][1]))
 const area=patch(image,brow[0],tilt,-side,span,[-.12,1.08,-.45,.52])
 const {local,light,pixels,position,w,h}=area
 const high=curve(brow.slice(0,5).map(local)),low=curve(brow.slice(5).reverse().map(local))
 const end=Math.max(.12,local(brow[4])[0])
 // Fit the pencil to visible brow hairs. Mesh brow points often sit
 // slightly above the real brow, especially on the inner half.
 const rows=[],steps=22
 for(let k=0;k<=steps;k++){
  const x=k/steps*end,mid=(high(x)+low(x))/2
  let sum=0,moment=0
  for(let j=-16;j<=16;j++){
   const y=mid+j*.01,[u,v]=position(x,y).map(Math.floor)
   if(u<0||u>=w||v<0||v>=h)continue
   const mass=smooth(.91,.34,light[v*w+u]/level)*bell(j,11)
   sum+=mass;moment+=y*mass
  }
  rows.push([x,(moment+mid*3)/(sum+3)])
 }
 const axis=curve(rows.map(([x,y],i)=>[x,(rows[Math.max(0,i-1)][1]+2*y+rows[Math.min(steps,i+1)][1])/4]))
 const radius=x=>Math.min(.118,Math.max(.056,(high(x)-low(x))*.56))*(.36+.64*smooth(0,.35,x/end))
 const pencil=new Uint8ClampedArray(pixels.length),fibres=new Float32Array(w*h)
 area.each((i,x,y)=>{
  const t=x/end,dist=(y-axis(x))/radius(x)
  const hair=smooth(1.06,.39,light[i]/level)
  const taper=smooth(-.035,.13,t)*smooth(1.025,.79,t)
  const fill=bell(dist,.91)*(.33+.52*hair)+.26*bell(dist+.71,.32)
  pencil[i*4+3]=255*taper*fill
 })
 // Stable, tapered strokes. The inner hairs brush upward, the arch
 // sweeps outward and the shorter tail follows the natural curve.
 let seed=762+side
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let n=0;n<83;n++){
  const t=.045+.935*(n+random())/83,x=end*t
  const reach=(.026+.122*smooth(.98,.28,t))*(.66+.6*random())
  const rise=(.46+.64*random())*(.42+.70*smooth(.06,.68,t))
  const root=axis(x)-radius(x)*(.49+.47*random())
  const tip=Math.max(-.025,x-reach)
  const height=axis(tip)+radius(x)*rise+.032*smooth(.38,.86,t)
  const opacity=(.42+.56*random())*smooth(.02,.2,t)*smooth(1,.86,t)
  const length=Math.ceil(span*Math.hypot(x-tip,height-root)*1.6)+1
  for(let k=0;k<length;k++){
   const a=k/length
   const [u,v]=position(x+(tip-x)*a*a,root+(height-root)*a)
   const width=Math.max(.46,span*.0046)*(1-.5*a)
   const r=Math.ceil(width*1.65)
   for(let j=Math.max(0,Math.floor(v)-r);j<Math.min(h,Math.ceil(v)+r);j++){
    for(let i=Math.max(0,Math.floor(u)-r);i<Math.min(w,Math.ceil(u)+r);i++){
     const ink=opacity*(1-a**3)*Math.exp(-((i+.5-u)**2+(j+.5-v)**2)/(width*width))
     fibres[j*w+i]=Math.max(fibres[j*w+i],ink)
    }
   }
  }
 }
 return (target,s,power)=>{
  if(!s.brow&&!s.gel)return
  pixels.fill(0)
  const tint=s.browTint&&pigment(s.browTint)
  const gelColour=s.gelTint&&pigment(s.gelTint)
  const fill=(s.brow||0)*.007,gel=(s.gel||0)*.01
  for(let i=0;i<light.length;i++){
   const k=i*4,ink=gel*fibres[i]
   // A narrow reflection on the lit edge gives gelled hairs definition.
   const glint=gel*Math.max(0,(fibres[i+w]||0)-fibres[i])*.46
   const depth=fill*pencil[k+3]/255+ink
   const total=depth+glint
   pixels[k+3]=255*clamp(total*power)
   if(!total)continue
   if(tint||gelColour){
    for(let j=0;j<3;j++){
     const pencilColour=tint?tint[j]:Math.min(38,level*.215)*[1.12,.89,.8][j]
     pixels[k+j]=(pencilColour*(depth-ink)+(gelColour?gelColour[j]:pencilColour)*ink+level*.91*glint)/total
    }
    continue
   }
   const colour=(Math.min(38,level*.215)*depth+level*.91*glint)/total
   pixels[k]=colour*1.12;pixels[k+1]=colour*.89;pixels[k+2]=colour*.80
  }
  area.draw(target)
 }
}

// Soften the black ink, never the underlying portrait. Directly shrinking
// the canvas to simulate defocus can break a fine line into dots.
function softenInk(ctx,sigma){
 const {width:w,height:h}=ctx.canvas
 const ink=ctx.getImageData(0,0,w,h),a=ink.data
 const row=new Float32Array(w*h)
 const radius=Math.ceil(sigma*2.35)
 const weights=Array.from({length:2*radius+1},(_,i)=>bell(i-radius,Math.SQRT2*sigma))
 const total=weights.reduce((sum,w)=>sum+w,0)
 for(let i=0;i<weights.length;i++)weights[i]/=total
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x
  for(let j=Math.max(-x,-radius);j<=Math.min(radius,w-x-1);j++){
   row[i]+=a[(i+j)*4+3]*weights[j+radius]
  }
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x
  let alpha=0
  for(let j=Math.max(-y,-radius);j<=Math.min(radius,h-y-1);j++){
   alpha+=row[i+j*w]*weights[j+radius]
  }
  a[4*i+3]=alpha
 }
 ctx.putImageData(ink,0,0)
}

// Size is shared by both lids. The separate lower slider trims
// just the lower fringe, including turning it completely off.
export function lashProfile({lashes,lashAmount,thickness,lowerLashes}){
 const upper={Natural:.16,Medium:.25,Dramatic:.338,XL:.389}[lashes]
 const mascara=lashAmount/100,weight=thickness/100,amount=lowerLashes/100
 return {upper,mascara,weight,
  lower:(.043+.30*upper)*(.65+.44*amount)*(.81+.19*mascara),
  width:(.005+.009*amount)*(.68+.46*weight),
  opacity:amount*mascara}
}

// Supersample the lashes, then adapt their edge softness to the photo.
function prepareLashes(area,span,end,upper,bottom,ceiling,side,tilt,origin,softness){
 const {w,h,left,top}=area
 const scale=Math.min(1,138/span),quality=span<80?4:2
 const fitted=canvas(Math.ceil(w*scale),Math.ceil(h*scale))
 const fit=fitted.getContext('2d',{willReadFrequently:true})
 const ink=canvas(fitted.width*quality,fitted.height*quality),pen=ink.getContext('2d',{willReadFrequently:true})
 const sigma=.34+span*scale*(.001+.009*softness)
 fit.imageSmoothingQuality='high'
 pen.scale(ink.width/w,ink.height/h)
 pen.translate(origin[0]-left,origin[1]-top)
 pen.rotate(tilt)
 pen.scale(-side*span,-span)
 let last
 return function drawLashes(target,s,power){
  const key=[s.liner,s.mascaraTint,s.shape,s.width,s.depth,s.lashes,s.lashStyle,s.thickness,s.lashAmount,s.lowerLashes].join('/')
  if(last!==key){
   last=key
   pen.save()
   pen.resetTransform()
   pen.clearRect(0,0,ink.width,ink.height)
   pen.restore()
   const width=s.width/100
   const bold=s.depth==='full',siren=s.shape==='Siren'
   if(width){
    const thickness=(bold?.069:.054)*width
    const wing=siren||s.shape==='Cat eye'
    const length=(siren?.31:.233)*(.38+.62*width)
    const lift=(siren?.5:.84)*length
    const line=x=>thickness*(.75+.28*Math.sin(Math.PI*x))*(siren?.19+.81*smooth(1,.46,x):smooth(1,.46,x))
    // Keep the edge rooted in the lashes, tapering to the tear duct.
    pen.fillStyle=s.liner||'#000'
    pen.globalAlpha=.7+.24*width
    pen.beginPath()
    pen.moveTo(0,0)
    if(wing){
     pen.quadraticCurveTo(-length*.48,lift*.26,-length,lift)
     pen.bezierCurveTo(-length*.7,lift*.55+thickness*.43,-.04,thickness,.0,thickness)
     pen.quadraticCurveTo(.04,upper(end*.08)+line(.08),end*.14,upper(end*.14)+line(.14))
    }
    for(let i=wing?8:0;i<=48;i++){
     const x=i/48
     pen.lineTo(x*end,upper(x*end)+line(x)*(wing?1:smooth(-.04,.18,x)))
    }
    if(siren){
     pen.lineTo(end+.03*width,upper(end)-.014*width)
     pen.lineTo(end,upper(end)-thickness*.07)
    }
    for(let i=48;i>=0;i--){
     const x=i/48
     pen.lineTo(x*end,upper(x*end)-.15*line(x))
    }
    pen.fill()
   }
   const profile=lashProfile(s)
   if(s.thickness&&s.lashAmount){
    const flared=s.lashStyle==='flared',open=s.lashStyle==='open'
    const length=profile.upper
    const weight=profile.weight,clusters=11+Math.round(weight*6)
    let seed=812+side
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    pen.fillStyle=s.mascaraTint||'#000'
    for(let n=0;n<clusters;n++){
     const centre=(n+.42+rand()*.22)/clusters
     // A longer centre fibre and shorter crossing fibres form a tapered
     // fan. Cap the rise at the actual brow rather than painting over it.
     const fanShape=open?.78+.4*Math.sin(centre*Math.PI):flared?1.32-.65*centre:n%3===1?1.15:.93
     const tuft=length*(.84+rand()*.28)*fanShape
     const strands=3+Math.round(weight*5)
     for(let j=0;j<strands;j++){
      const fan=j/(strands-1)-.5
      const u=Math.min(.91,Math.max(.012,.92*centre+(rand()-.5)/clusters))
      const x=u*end,y=upper(x)
      const size=tuft*(.49+.51*Math.sin(Math.PI*(.18+u*.82)))*(1.02-.62*Math.abs(fan)+rand()*.16)
      const curl=(flared?1.07:open?.57:.83)*(1-u)-.33*u+fan*.53+(rand()-.5)*.24
      const reach=Math.min(size*curl,x+.39)
      const clearance=Math.max(.07,ceiling(x-reach)-y)
      const rise=Math.min(size*(1-.39*Math.abs(curl)),clearance*(.64+.25*rand()))
      const thick=(.005+weight*.014)*(.76+rand()*.48)
      pen.globalAlpha=profile.mascara*(.46+.54*weight)*(.71+.28*rand())*smooth(.96,.61,u)
      pen.beginPath()
      pen.moveTo(x-thick/2,y)
      pen.bezierCurveTo(x-.49*reach-thick/2,y+.15*rise,x-.98*reach-thick*.24,y+.59*rise,x-reach,y+rise)
      pen.bezierCurveTo(x-.98*reach+thick*.24,y+.59*rise,x-.49*reach+thick/2,y+.15*rise,x+thick/2,y)
      pen.fill()
     }
    }
   }
   // Short, separated, tapered lower lashes follow the lower lid.
   // Their roots sit just outside the eye and thin towards the tear duct.
   if(profile.opacity){
    const count=bold?17:14
    let seed=501+side
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    pen.fillStyle=s.mascaraTint||'#100808'
    for(let n=0;n<count;n++){
     const t=.055+.83*(n+rand()*.65)/count
     const x=t*end,y=bottom(x)-.008
     const taper=smooth(.94,.53,t)
     const length=profile.lower*(.56+rand()*.64)*(.42+.58*taper)
     const dx=length*((t-.47)*1.65+(rand()-.5)*.52)
     const width=profile.width*(.76+rand()*.49)
     pen.globalAlpha=profile.opacity*(.68+.3*rand())*taper
     pen.beginPath()
     pen.moveTo(x-width/2,y)
     pen.quadraticCurveTo(x+dx*.33-width*.36,y-length*.66,x+dx,y-length)
     pen.quadraticCurveTo(x+dx*.33+width*.36,y-length*.66,x+width/2,y)
     pen.fill()
    }
   }
   fit.clearRect(0,0,fitted.width,fitted.height)
   fit.drawImage(ink,0,0,fitted.width,fitted.height)
   softenInk(fit,sigma)
  }
  target.save()
  target.globalCompositeOperation='source-over'
  target.globalAlpha=clamp(power*(.97-.13*softness))
  target.imageSmoothingQuality='high'
  target.drawImage(fitted,left,top,w,h)
  target.restore()
 }
}

// Shade upper and lower lips independently. The interior of an open mouth
// stays untouched, and gloss can be worn without any lipstick or pencil.
export function prepareLips(image,lips,mouth,level,softness){
 const dx=lips[10][0]-lips[0][0],dy=lips[10][1]-lips[0][1]
 const span=Math.max(1,Math.hypot(dx,dy))
 const area=patch(image,lips[0],Math.atan2(dy,dx),1,span,[-.04,1.04,-.55,.47])
 const {local,light,detail,pixels,src}=area
 const contours=points=>[
  curve(points.slice(0,11).map(local)),
  curve([points[0],...points.slice(10).reverse()].map(local))
 ]
 const [top,bottom]=contours(lips),[seam,opening]=contours(mouth)
 const left=local(mouth[0])[0],right=local(mouth[10])[0]
 const n=light.length,usable=[]
 const border=new Float32Array(n),mask=new Float32Array(n)
 const centre=new Float32Array(n),gloss=new Float32Array(n)
 const feather=Math.max(.012+.016*softness,.8/span)
 const wetness=Math.min(1,.32+level/240)*(1-.22*softness)
 area.each((i,x,y)=>{
  if(x<=0||x>=1)return
  const high=top(x),low=bottom(x)
  const dist=Math.min(high-y,y-low,x,1-x)
  if(dist<-.006)return
  const inner=x>left&&x<right
  const upper=inner?seam(x):0,lower=inner?opening(x):0
  const gap=upper-lower
  const rim=Math.max(y-upper,lower-y)
  const inside=inner&&gap>0?1-smooth(.003,.018,gap)*(1-smooth(0,Math.min(feather,gap),rim)):1
  if(!inside)return
  const L=light[i],dx=x-.5
  border[i]=dist
  mask[i]=inside*smooth(-.006,feather*1.35,dist)*smooth(0,.15,L/level)
  const isUpper=y>(upper+lower)*.5
  // Distance from the lip opening to the outer edge, for each column.
  const v=isUpper?(y-upper)/Math.max(.01,high-upper):(lower-y)/Math.max(.01,lower-low)
  const volume=bell(dx,.29)*bell(v-.5,.44)
  centre[i]=isUpper?-.08+.09*volume:.16*volume
  const ridge=isUpper?bell(v-.81,.12)*bell(Math.abs(dx)-.06,.08):
   bell(v-.42+.96*dx*dx,.15)*bell(dx,.20)
  // Bright ridges in the original portrait carry the sharp reflections.
  const relief=smooth(-4,12,detail[i])
  const lit=smooth(.3,1.12,L/level)
  gloss[i]=wetness*(.075*volume*lit+ridge*(.15+.45*relief)*(.28+.72*lit)+
   .37*volume*lit*smooth(3,27,detail[i]))
  usable.push(i)
 })
 return function shadeLips(target,s,power){
  if(!s.lipAmount&&!s.gloss&&!s.edge)return
  const lip=pigment(s.lip),liner=pigment(s.edgeColor)
  const matte=s.finish==='Matte'
  const boost=Math.max(0,power-1)
  const saturation=clamp(s.lipAmount*(matte?.0097:.009)*(1-.14*softness)*(1+boost*.56))
  const brightness=.32+.68*lip[3]/133
  const glossColour=s.glossTint&&pigment(s.glossTint)
  const reflect=s.gloss/100*(1+boost*.38)
  for(const i of usable){
   const k=i*4,L=light[i],v=centre[i]
   const edge=border[i]
   const opacity=mask[i]*(s.blur?smooth(-.01,.087,edge):1)
   const amount=saturation*(.88+.12*smooth(.0,.06,edge))
   const pencil=s.edge*.0094*bell(edge-.014,.045)
   const pigmentLight=L*(brightness+v*.39)+detail[i]*(matte?.08:.18)
   const colourScale=Math.min(1,.32+L/178)*(1+boost*.23)
   const sheen=reflect*gloss[i]*.71+(matte?0:amount*.17*Math.max(0,v))
   for(let j=0;j<3;j++){
    const tinted=pigmentLight+(lip[j]-lip[3])*colourScale
    const base=src[k+j]*(1-amount)+tinted*amount
    const lined=base*(1-pencil)+pencil*(L*.61+detail[i]*.32+(liner[j]-liner[3])*colourScale)
    const film=glossColour?lined+(glossColour[j]-lined)*reflect*.22:lined
    pixels[k+j]=film+((255-j*7)-film)*sheen
   }
   pixels[k+3]=255*Math.min(power,1)*opacity
  }
  area.draw(target)
 }
}
