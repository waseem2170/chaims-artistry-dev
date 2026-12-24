// Measure in source pixels once. Refit the view on rotation without cropping exports.
export function portraitBounds(points){
 const outline=[10,152,234,454,127,356,172,397,93,323,103,332,58,288].map(i=>points[i])
 const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1])
 const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
 return {x:(left+right)/2,y:(top+bottom)/2,width:right-left,height:bottom-top}
}
export function faceView(bounds,img,w,h){
 const fit=Math.min(w/img.width,h/img.height)
 const target=Math.min(.59*w/bounds.width,.64*h/bounds.height)
 // Cap enlargement on distant or low-resolution faces.
 const scale=Math.min(2.2,target/fit,Math.max(1,1.3/fit))
 if(!Number.isFinite(scale)||scale<1.10)return {scale:1,x:0,y:0}
 const ratio=scale*fit
 return {scale,x:(img.width/2-bounds.x)*ratio,y:(img.height/2-bounds.y)*ratio}
}
