import {canvas,photo,detect} from './photo.js'
import {paint} from './paint.js'
import {collections,preset} from './looks.js'
import {divider,resetZoom,output} from './preview.js'
const $=id=>document.getElementById(id)
const disclaimer='Virtual previews are illustrative. Final makeup results may vary depending on skin, lighting and application.'
document.querySelector('.disclaimer').textContent=disclaimer
const original=$('original'),result=$('result'),tools=$('tools'),sheet=$('sheet'),options=$('options')
let look=preset(location.search.includes('service=bridal')?'bridal':'guest')
let source,face,timer,raf,busy=false,tab='Looks',comparison,replaceAt,advanced=false
const past=[],future=[],saved=[],references=[],thumbs=new Map()
function send(action,note){parent.postMessage({action,service:look.service,note},location.origin)}
$('close').onclick=()=>send('close')
document.onkeydown=e=>{if(e.key==='Escape'&&!sheet.open)send('close')}
window.onmessage=e=>{
 if(e.origin!==location.origin||e.source!==parent)return
 if(e.data.error)return notice(e.data.error)
 if(['guest','bridal'].includes(e.data.service))service(e.data.service)
}
function notice(message,duration=5000){
 clearTimeout(timer)
 const box=$('status')
 if(sheet.open)sheet.append(box)
 else document.body.append(box)
 box.textContent=message;box.hidden=!message
 if(duration)timer=setTimeout(()=>box.hidden=true,duration)
}
function el(parent,tag,text='',cls=''){
 const node=document.createElement(tag)
 node.className=cls;node.textContent=text;parent.append(node)
 return node
}
function button(parent,label,click,active){
 const b=el(parent,'button',label)
 b.onclick=click
 if(active!==undefined)b.setAttribute('aria-pressed',active)
 return b
}
function modal(title){
 options.replaceChildren();$('heading').textContent=title
 if(!sheet.open)sheet.showModal()
 sheet.scrollTop=0
}
$('done').onclick=()=>sheet.close()
sheet.onclose=()=>{advanced=false;options.replaceChildren();if(source)controls()}
async function load(file,mirror=false){
 if(busy)return
 busy=true;notice('Preparing your portrait…',0)
 $('edit').inert=true
 try{
  const c=await photo(file,look.service,mirror),f=await detect(c)
  source=c;face=f;thumbs.clear()
  for(const target of [original,result]){target.width=c.width;target.height=c.height}
  compare(null);resetZoom()
  $('intro').hidden=true;$('edit').hidden=false
  render();controls();notice('')
 }catch(e){notice(e.message)}
 finally{busy=false;$('edit').inert=false}
}
for(const [id,input] of [['camera','capture'],['upload','library'],['replace','library']]){
 $(id).onclick=()=>$(input).click()
 $(input).onchange=e=>{if(e.target.files.length)load(e.target.files[0],input==='capture');e.target.value=''}
}
$('sample').onclick=()=>load()
function render(){
 cancelAnimationFrame(raf)
 paint(source,face,look,result)
 $('undo').disabled=!past.length;$('redo').disabled=!future.length
 $('save').textContent=saved.some(s=>JSON.stringify(s)===JSON.stringify(look))?'♥':'♡'
}
function change(next,record=true,refresh=true){
 if(record){past.push(look);if(past.length>80)past.shift();future.length=0}
 look=next
 if(!source)return
 cancelAnimationFrame(raf);raf=requestAnimationFrame(render)
 if(refresh)controls()
}
function service(kind){
 if(kind===look.service)return
 tab='Looks';change(preset(kind))
}
for(const kind of ['guest','bridal'])$(kind).onclick=()=>service(kind)
for(const [id,from,to] of [['undo',past,future],['redo',future,past]])$(id).onclick=()=>{
 if(from.length){to.push(look);change(from.pop(),false)}
}
function compare(other){
 comparison=other
 if(other)paint(source,face,other,original)
 else original.getContext('2d').drawImage(source,0,0)
 divider(other?50:0)
}
const hold=$('hold')
function before(){original.getContext('2d').drawImage(source,0,0);result.hidden=true}
function release(){
 if(!result.hidden)return
 if(comparison)paint(source,face,comparison,original)
 result.hidden=false
}
hold.onpointerdown=e=>{hold.setPointerCapture(e.pointerId);before()}
hold.onlostpointercapture=hold.onblur=hold.onkeyup=release
hold.onkeydown=e=>{if([' ','Enter'].includes(e.key))before()}
function thumbnail(parent,s,action,selected,portfolio){
 const b=button(parent,s.name,action,selected),img=new Image()
 img.alt=''
 const key=JSON.stringify(s)
 if(!portfolio&&!thumbs.has(key)){
  const scale=180/Math.max(source.width,source.height)
  const c=canvas(Math.round(source.width*scale),Math.round(source.height*scale))
  paint(source,face,s,c)
  if(thumbs.size>24)thumbs.clear()
  thumbs.set(key,c.toDataURL('image/jpeg',.91))
 }
 img.src=portfolio||thumbs.get(key);b.prepend(img)
}
const base=()=>preset(look.service,look.index)
function range(parent,key,label){
 const row=el(parent,'div','','row')
 el(row,'span',label)
 const input=el(row,'input'),value=el(row,'output',look[key]+'%')
 input.type='range';input.value=look[key];input.setAttribute('aria-label',label)
 let first=true
 input.oninput=()=>{
  value.textContent=input.value+'%'
  change({...look,[key]:+input.value},first,false);first=false
 }
 input.onchange=()=>first=true
 if(advanced){
  button(row,look[key]?'Off':'On',()=>change({...look,[key]:look[key]?0:base()[key]||50}))
  button(row,'Reset',()=>change({...look,[key]:base()[key]}))
 }
}
function choices(parent,key,values){
 const row=el(parent,'div','','row')
 for(const [label,value] of Object.entries(values))button(row,label,()=>change({...look,[key]:value}),look[key]===value)
}
function colours(parent,key,label){
 el(parent,'small',label)
 const row=el(parent,'div','','strip')
 for(const colour of new Set([base()[key],look[key],'#bd7362','#e39180','#bb5267','#a22b40','#731730','#b88553','#714336','#492638','#231315'])){
  const b=button(row,'',()=>change({...look,[key]:colour}),look[key]===colour)
  b.className='swatch';b.style.setProperty('--c',colour);b.setAttribute('aria-label',label+' '+colour)
 }
}
function products(parent){
 if(tab==='Lips'){
  colours(parent,'lip','Lipstick');range(parent,'lipAmount','Lipstick')
  choices(parent,'finish',{Matte:'Matte',Satin:'Satin',Glossy:'Glossy'})
  if(advanced){colours(parent,'edgeColor','Lip liner');range(parent,'edge','Lip liner')}
 }else if(tab==='Eyes'){
  colours(parent,'shadow','Eyeshadow');range(parent,'shade','Shadow')
  choices(parent,'shimmer',{Matte:false,Shimmer:true})
  if(advanced){
   colours(parent,'liner','Eyeliner');range(parent,'width','Thickness')
   choices(parent,'wing',{Classic:false,Winged:true})
   range(parent,'lashAmount','Lashes');choices(parent,'lashes',{Natural:'Natural',Medium:'Medium',Dramatic:'Dramatic'})
   range(parent,'brow','Brows')
  }
 }else{
  colours(parent,'blush','Blush');range(parent,'cheeks','Blush');range(parent,'coverage','Coverage')
  if(advanced){range(parent,'bronze','Bronzer');range(parent,'sculpt','Contour');range(parent,'light','Highlighter')}
 }
}
function controls(){
 for(const id of ['guest','bridal'])$(id).setAttribute('aria-pressed',look.service===id)
 for(const b of $('tabs').children)b.setAttribute('aria-pressed',b.textContent===tab)
 const parent=advanced?options:tools
 const y=parent.scrollTop,x=parent.querySelector('.strip')?.scrollLeft||0
 parent.replaceChildren()
 if(tab==='Looks'){
  const strip=el(parent,'div','','strip')
  collections[look.service].forEach((row,i)=>{
   const s=preset(look.service,i)
   thumbnail(strip,s,()=>change(s),look.index===i,row[18])
  })
  range(parent,'strength','Intensity')
 }else if(tab==='Favourites'){
  if(!saved.length)el(parent,'p','Tap the heart to save up to three looks for this session.')
  const strip=el(parent,'div','','strip')
  saved.forEach((s,i)=>{
   const card=el(strip,'div')
   thumbnail(card,s,()=>{compare(null);change(s)},look===s)
   button(card,comparison===s?'End comparison':'Compare',()=>{compare(comparison===s?null:s);controls()})
   button(card,'Remove',()=>{if(comparison===s)compare(null);saved.splice(i,1);render();controls()})
  })
 }else{
  if(!advanced)button(parent,'More adjustments',()=>{advanced=true;modal(tab);controls()}).className='adjust'
  products(parent)
 }
 parent.scrollTop=y
 if(parent.querySelector('.strip'))parent.querySelector('.strip').scrollLeft=x
}
for(const name of ['Looks','Lips','Eyes','Face','Favourites'])button($('tabs'),name,()=>{tab=name;tools.replaceChildren();controls()})
$('save').onclick=()=>{
 if(saved.some(s=>JSON.stringify(s)===JSON.stringify(look)))return notice('Already in Favourites.')
 if(saved.length===3)return notice('Remove a favourite to save another.')
 saved.push(look);render();controls();notice('Saved to Favourites',1600)
}
function pin(index){
 $('pin')?.remove()
 if(index===undefined)return
 const b=button($('preview'),'',()=>inspiration(index))
 b.id='pin';b.setAttribute('aria-label','View inspiration photo')
 el(b,'img').src=references[index]
}
function inspiration(index){
 modal('Bring Your Inspiration')
 if(index!==undefined){
  el(options,'img').src=references[index]
  button(options,'Show beside my look',()=>{pin(index);sheet.close()})
  button(options,'Replace photo',()=>{replaceAt=index;$('refs').click()})
  button(options,'Remove photo',()=>{references.splice(index,1);pin();inspiration()})
  button(options,'All photos',()=>inspiration())
  return
 }
 const strip=el(options,'div','','strip')
 references.forEach((url,i)=>{el(button(strip,'Photo '+(i+1),()=>inspiration(i)),'img').src=url})
 if(references.length<3)button(options,'Choose photos · '+references.length+' / 3',()=>{replaceAt=null;$('refs').click()})
 if($('pin'))button(options,'Hide reference',()=>{pin();sheet.close()})
}
$('refs').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value=''
 try{
  for(const f of files.slice(0,replaceAt===null?3-references.length:1)){
   const i=replaceAt??references.length
   references[i]=(await photo(f,'reference')).toDataURL('image/jpeg',.9)
   pin(i)
  }
  inspiration()
 }catch(err){notice(err.message)}
}
async function download(pair,share){
 render()
 try{await output(result,pair?original:null,share)}
 catch(e){if(e.name!=='AbortError')notice('Please try Download and share from your photos.')}
}
$('more').onclick=()=>{
 modal('Your signature look')
 button(options,'Bring Your Inspiration',()=>inspiration())
 button(options,'Download look',()=>download(false,false))
 button(options,'Download comparison',()=>download(true,false))
 if(navigator.share)button(options,'Share look',()=>download(false,true))
 button(options,'Reset look',()=>{compare(null);resetZoom();change(base());sheet.close()})
 button(options,'End session & clear photos',()=>{modal('Clear photos and favourites?');button(options,'Clear and close',()=>send('clear'))})
 el(options,'p','Book this look adds your preferences to the editable booking notes. To include a photo, download it and attach it with Add inspo.','fine')
 el(options,'p',disclaimer,'fine')
}
$('book').onclick=()=>{
 const s=look
 send('book',['Atelier · '+s.service+' · '+s.name,'Intensity '+s.strength+'%','Lips '+s.lip+' '+s.finish+' '+s.lipAmount+'%','Lip liner '+s.edgeColor+' '+s.edge+'%','Shadow '+s.shadow+' '+(s.shimmer?'shimmer':'matte')+' '+s.shade+'%','Liner '+s.liner+' '+(s.wing?'winged':'classic')+' '+s.width+'%','Lashes '+s.lashes+' '+s.lashAmount+'%','Brows '+s.brow+'%','Coverage '+s.coverage+'%','Blush '+s.blush+' '+s.cheeks+'%','Bronzer '+s.bronze+'%','Contour '+s.sculpt+'%','Highlight '+s.light+'%'].join(' · '))
}
