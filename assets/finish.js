// Work locally so the original scene survives both the comparison and download.
// Estimate the broad exposure shift from midtones well inside the portrait.
// Keep local contrast, highlights, texture and product colours intact.
function faceLevel(ctx,image,mask){
 ctx.clearRect(0,0,96,96)
 ctx.drawImage(image,0,0,96,96)
 const pixels=ctx.getImageData(0,0,96,96).data
 const levels=[]
 for(let i=0;i<pixels.length;i+=4){
  if(mask[i+3]<245)continue
  levels.push(.213*pixels[i]+.715*pixels[i+1]+.072*pixels[i+2])
 }
 return levels.sort((a,b)=>a-b)[Math.floor(levels.length*.6)]
}
export function exposureCorrection(target,level){
 return target>0&&level>target+5?Math.min(.4,1-(target+3)/level):0
}
export async function finishPortrait(original,draft,render,mask,matchDepth){
 const images=[],out=document.createElement('canvas'),probe=document.createElement('canvas')
 try{
  for(const blob of [original,draft,render,mask])images.push(await createImageBitmap(blob))
  const [before,guide,ai,area]=images
  probe.width=probe.height=96
  const meter=probe.getContext('2d',{willReadFrequently:true})
  meter.drawImage(area,0,0,96,96)
  const alpha=meter.getImageData(0,0,96,96).data
  const target=faceLevel(meter,guide,alpha),level=faceLevel(meter,ai,alpha)
  out.width=ai.width
  out.height=ai.height
  const ctx=out.getContext('2d')
  ctx.drawImage(ai,0,0)
  // Never brighten a dark result. Allow a small natural difference in lighting.
  const correction=matchDepth?exposureCorrection(target,level):0
  if(correction){
   ctx.fillStyle='rgba(0,0,0,'+correction+')'
   ctx.fillRect(0,0,out.width,out.height)
  }
  ctx.globalCompositeOperation='destination-in'
  ctx.drawImage(area,0,0,out.width,out.height)
  ctx.globalCompositeOperation='destination-over'
  ctx.drawImage(before,0,0,out.width,out.height)
  return await new Promise((resolve,reject)=>out.toBlob(b=>b?resolve(b):reject(Error()),'image/jpeg',.97))
 }finally{
  images.forEach(image=>image.close())
  out.width=probe.width=0
 }
}
