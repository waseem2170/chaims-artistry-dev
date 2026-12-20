// Estimate pigment relative to nearby skin so lighting and complexion transfer less.
import {detect} from './photo.js?v=atelier21'
export async function match(c){
 const {points:p,rgb}=await detect(c)
 const ctx=c.getContext('2d')
 const r=Math.max(1,Math.round((p[263][0]-p[33][0])*.012))
 function sample(a,b,t){
  const [x,y]=p[a].map((v,i)=>Math.round(v+(p[b][i]-v)*t))
  const data=ctx.getImageData(x-r,y-r,2*r+1,2*r+1).data
  return rgb.map((_,j)=>{
   let sum=0
   for(let i=j;i<data.length;i+=4)sum+=data[i]
   return sum*4/data.length
  })
 }
 const pair=(a,b)=>a.map((v,i)=>(v+b[i])/2)
 const lip=pair(sample(14,17,.47),sample(13,0,.5))
 const cheek=pair(sample(205,116,.38),sample(425,345,.38))
 const lid=pair(sample(160,53,.28),sample(387,296,.28))
 const brow=pair(sample(160,53,.78),sample(387,296,.78))
 const clamp=(n,min,max)=>Math.round(Math.max(min,Math.min(max,n)))
 const mean=a=>a.reduce((v,n)=>v+n,0)/3
 function pigment(a,ref,gain,depth){
  const diff=a.map((v,i)=>v-ref[i])
  return '#'+diff.map((v,i)=>clamp(depth+[28,0,-12][i]+gain*(v-mean(diff)),12,245).toString(16).padStart(2,'0')).join('')
 }
 const contrast=mean(brow)-mean(lid)
 return {
  lip:pigment(lip,rgb,1.65,clamp(136+(mean(lip)-mean(rgb))*.72,62,165)),
  lipAmount:clamp(63+Math.abs(lip[0]-lip[1]-rgb[0]+rgb[1]),55,96),
  blush:pigment(cheek,rgb,2.4,142),cheeks:clamp(36+(cheek[0]-cheek[1]-rgb[0]+rgb[1])*2,15,85),
  shadow:pigment(lid,brow,1.65,clamp(108-contrast,44,154)),
  shade:clamp(52+contrast,18,98),width:clamp(36+contrast,15,95),
  shimmer:contrast<0,glitter:false
 }
}
