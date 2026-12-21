import {matchedBlush} from './looks.js?v=atelier34'
import {detect} from './photo.js?v=atelier35'

const clamp=(v,min,max)=>Math.round(Math.max(min,Math.min(max,v)))
const level=([r,g,b])=>.3*r+.59*g+.11*b
const mean=rows=>[0,1,2].map(i=>rows.reduce((sum,row)=>sum+row[i],0)/rows.length)
const hex=rgb=>'#'+rgb.map(v=>clamp(v,0,255).toString(16).padStart(2,'0')).join('')
const chroma=a=>Math.max(...a)-Math.min(...a)

export async function match(c){
 const {points:p}=await detect(c)
 const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
 const radius=Math.max(1,Math.round((p[263][0]-p[33][0])*.009))
 function patch(a,b,t){
  const [x,y]=p[a].map((v,i)=>Math.round(v+(p[b][i]-v)*t))
  const rows=[]
  for(let j=y-radius;j<=y+radius;j++)for(let i=x-radius;i<=x+radius;i++){
   const k=(j*c.width+i)*4
   rows.push([pixels[k],pixels[k+1],pixels[k+2]])
  }
  return mean(rows)
 }
 // Sample across the lids, separating reflective centres from pigmented corners.
 const eyes=[[161,53],[160,53],[159,52],[158,65],[157,55],[388,296],[387,296],[386,295],[385,285],[384,285]]
 const lids=eyes.flatMap(([a,b])=>[.18,.32,.46,.60].map(t=>patch(a,b,t)))
 const brightest=lids.slice().sort((a,b)=>level(b)-level(a))
 const pearl=mean(brightest.slice(0,5))
 const shadow=mean(lids.filter(a=>level(a)>28).sort((a,b)=>chroma(b)-chroma(a)).slice(0,10).concat([brightest[20]]))
 const lip=mean([[14,17],[13,0],[87,178],[317,402]].map(([a,b])=>patch(a,b,.55)))
 const cheek=mean([patch(205,116,.36),patch(425,345,.36),patch(205,50,.5),patch(425,280,.5)])
 const base=mean([patch(6,197,.5),patch(18,152,.55),patch(8,9,.5)])
 const lash=mean(eyes.map(([a,b])=>patch(a,b,0)))
 const depth=level(base)-level(lash)
 const shine=level(pearl)-level(shadow)
 const colour=(rgb,saturation)=>hex(rgb.map(v=>level(rgb)+(v-level(rgb))*saturation))
 const reflective=shine>40&&level(pearl)>level(base)-10
 return {
  lip:colour(lip,1.22),edgeColor:hex(lip.map(v=>v*.7)),edge:34,lipAmount:88,finish:'Glossy',
  blush:matchedBlush(cheek,base),cheeks:clamp(38+chroma(cheek)*.43,30,78),
  shadow:colour(shadow,1.65),shade:clamp(52+chroma(shadow)*.68,42,98),
  width:clamp(30+depth*.55,20,95),shape:depth>72?'Cat eye':'Classic',
  lashes:depth>72?'Dramatic':'Medium',lashAmount:clamp(50+depth*.45,45,98),
  shimmer:reflective,glitterAmount:reflective?80:0,glitter:reflective?hex(pearl.map(v=>v*.57+108)):'#ffedc8'
 }
}
