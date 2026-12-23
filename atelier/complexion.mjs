const oval=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
function fade(lo,hi,value){
 const t=Math.max(0,Math.min(1,(value-lo)/(hi-lo)))
 return t*t*(3-2*t)
}
// The top of the face mesh often ends just above the brows. Extend it
// towards the hairline in face coordinates, even when the head is tilted.
export function faceOutline(p,d,tilt){
 const cos=Math.cos(tilt),sin=Math.sin(tilt)
 return oval.map(id=>{
  const [x,y]=p[id],dx=x-p[168][0],dy=y-p[168][1]
  const across=(cos*dx+sin*dy)/Math.max(1,Math.hypot(dx,dy))
  const height=(sin*dx-cos*dy)/d
  const forehead=fade(.02,.57,height)
  const jaw=fade(.18,1.15,-height)
  return t=>{
   const side=across*(.01+.19*t-.09*jaw)
   const up=forehead*(.32+.38*t)+jaw*(.095-.14*t)
   return [x+d*(cos*side+sin*up),y+d*(sin*side-cos*up)]
  }
 })
}

// Compare both the pixel and its surroundings to the person's own skin.
// This protects bright strands over dark hair without cutting gaps into
// the foundation around small highlights or freckles.
export function skinWeight(light,local,level,chroma,edge){
 const shadow=fade(.29,.69,light/level)*fade(.3,.61,local/level)
 const highlight=1-fade(.71,1,(light-level)/(255-level))
 const similarity=1-fade(29,88,chroma)
 return similarity*shadow*highlight*(.82+.18*edge)
}

// Keep the source's fine detail. Correct only low-frequency unevenness,
// with a gentle lift in shade. Match must never deepen a pore or a fold.
export function foundationLift(level,local,near,edge,structure){
 const balance=Math.max(0,Math.min(level*.16,level-local))
 const dip=Math.max(0,local-near)
 const lift=edge*(.36*dip+.18*balance)+.018*level
 return Math.min(.075*level,lift)*(1-.9*structure)
}

// Blush stays inside the measured jaw and temples, even when the
// foundation extends beyond the landmarks to meet the hairline.
export function cheekOutline(points,inset){
 const [cx,cy]=points[168]
 return oval.map(id=>{
  const [x,y]=points[id]
  return [x+(cx-x)*inset,y+(cy-y)*inset]
 })
}
