export function canvas(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c
}
const maxPhotoMB=100
export async function photo(file,sample){
 if(file&&file.size>maxPhotoMB*1024**2)throw Error(`Choose a photo up to ${maxPhotoMB} MB.`)
 if(file&&!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type))throw Error('Choose a JPEG, PNG or WebP. For HEIC, try exporting a JPEG.')
 const url=file?URL.createObjectURL(file):'../assets/makeup-comparisons-natural.png'
 const img=new Image()
 try{
  img.src=url
  await img.decode().catch(()=>{throw Error('This photo couldn’t open. Please try a JPEG or PNG.')})
  const w=img.naturalWidth/(file?1:2),h=img.naturalHeight/(file?1:2)
  if(Math.min(w,h)<160||w*h>52000000||Math.max(w,h)>16000)throw Error('Choose a photo between 160 pixels and 52 megapixels.')
  const scale=Math.min(1,(sample==='reference'?720:1440)/Math.max(w,h))
  const c=canvas(Math.round(w*scale),Math.round(h*scale))
  const ctx=c.getContext('2d')
  ctx.imageSmoothingQuality='high'
  // Keep the orientation decoded by the browser for both camera and library photos.
  ctx.drawImage(img,0,!file&&sample==='bridal'?h:0,w,h,0,0,c.width,c.height)
  return c
 }finally{
  if(file){
   img.removeAttribute('src')
   URL.revokeObjectURL(url)
  }
 }
}
let engine
export function prepare(){
 return engine??=import('./vendor/vision_bundle.mjs').then(async({FilesetResolver,FaceLandmarker})=>
  FaceLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(new URL('./vendor/wasm',import.meta.url).href),{
   baseOptions:{modelAssetPath:new URL('./face.task',import.meta.url).href,delegate:'CPU'},runningMode:'IMAGE',numFaces:3
  })).catch(()=>{engine=null;throw Error('The studio couldn’t load. Check your connection or open in Safari or Chrome.')})
}
export async function detect(c){
 const detector=await prepare()
 const faces=detector.detect(c).faceLandmarks
 if(!faces.length)throw Error('No face found. Try a clear, front-facing photo in daylight.')
 if(faces.length>1)throw Error('Please use a photo with just one face.')
 const points=faces[0].map(p=>[p.x*c.width,p.y*c.height])
 const [x,y]=points[33],dx=points[263][0]-x,dy=points[263][1]-y
 if(dx<Math.max(58,c.width*.13))throw Error('Move closer so your face fills more of the photo.')
 if(Math.abs(dy/dx)>.54||Math.abs((points[1][0]-x)/dx-.5)>.29||[10,152,234,454].some(i=>points[i].some((v,j)=>v<0||v>=[c.width,c.height][j])))throw Error('Face the camera directly and keep your whole face in view.')
 const ctx=c.getContext('2d')
 // Sample small patches across both cheeks, the forehead and chin.
 // Medians keep a stray hair, specular glint or blemish from defining the match.
 const radius=Math.max(1,Math.round(dx*.022)),size=radius*2+1
 const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
 const skin=[50,280,151,205,425,9,175].map(i=>{
  const [x,y]=points[i]
  const pixels=ctx.getImageData(Math.round(x)-radius,Math.round(y)-radius,size,size).data
  const channels=[[],[],[]]
  for(let k=0;k<pixels.length;k+=4){
   if(pixels[k+3]<128)continue
   for(let j=0;j<3;j++)channels[j].push(pixels[k+j])
  }
  return channels.map(median)
 }).filter(rgb=>rgb.every(Number.isFinite))
 if(skin.length<3)throw Error('Please use a clear portrait in even light.')
 const rgb=[0,1,2].map(j=>median(skin.map(v=>v[j])))
 const level=rgb.reduce((a,b)=>a+b)/3
 if(level<20||level>248)throw Error('Try softer daylight so your features are visible.')
 return {points,rgb,level}
}
