import {artistTools} from './pro-tools.js?v=atelier54'
import {draftLink,matchPhoto} from './draft.mjs?v=atelier51'
import {describe,restore} from './recipe.mjs?v=atelier54'
import {setupCamera} from './camera.js?v=atelier55'
import {showcase} from './showcase.js?v=atelier48'
import {match} from './inspiration.js?v=atelier51'
import {canvas,photo,detect} from './photo.js?v=atelier55'
import {paint,reviewMask} from './paint.js?v=atelier57'
import {looks,preset,groups,blushShades,foundationShades,proFoundations,foundationRGB} from './looks.js?v=atelier54'
import {prepareView,resetZoom,output,clearDownloads} from './preview.js?v=atelier56'
const $=id=>document.getElementById(id)
$('lookCount').textContent=looks.length
const artist=parent!==window&&new URLSearchParams(location.search).has('consultation')
for(const logo of document.querySelectorAll('.studioBrand')){
 logo.src=artist?'pro.png?v=57':'lite.png?v=57'
 if(artist)logo.alt='CHAIMS Atelier Pro'
}
let initialLook
const featured=showcase()
if(artist){
 $('proInvite').hidden=true
 $('shareDraft').hidden=true
 $('book').textContent='Render look'
 $('camera').lastChild.textContent=' Take a portrait'
 $('close').textContent='End'
 $('close').title='End consultation'
 $('close').setAttribute('aria-label','End consultation')
 $('photoExports').hidden=true
 $('privacySummary').textContent='Local edits stay on this device. With client permission, Chaims Atelier Pro sends the original portrait, the selected draft or AI image, makeup settings and any makeup adjustments through Cloudflare to OpenAI for a paid render.'
 $('privacySummary').nextElementSibling.textContent='OpenAI may retain content for safety for up to 30 days or longer if required. Ending the session clears session photos and adjustments. Downloads remain on this device.'
 $('privacySummary').nextElementSibling.nextElementSibling.remove()
 document.querySelector('.disclaimer').hidden=true
}
function reveal(){
 if(!document.documentElement.classList.contains('preparing'))return
 document.documentElement.classList.remove('preparing')
 featured.enter()
}
featured.ready.then(()=>{
 if(parent===window)reveal()
 else send('ready')
},()=>{
 if(parent!==window)return send('failed')
 document.documentElement.classList.remove('preparing')
 document.querySelector('.showcase').hidden=true
 document.querySelector('.lead').textContent='Take a selfie or upload your photo to try the looks.'
})
const privacyInfo=$('privacyInfo')
document.querySelector('.note').onclick=()=>privacyInfo.showModal()
privacyInfo.onclick=e=>{
 if(e.target!==privacyInfo)return
 const b=privacyInfo.getBoundingClientRect()
 if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)privacyInfo.close()
}
const original=$('original'),result=$('result'),tools=$('tools'),sheet=$('sheet'),options=$('options')
let bookingService=new URLSearchParams(location.search).get('service')==='bridal'?'bridal':'guest'
let look=preset()
let source,face,timer,raf,busy=false,tab='Looks',replaceAt=null,advanced=false
const past=[],future=[],references=[],thumbs=new Map()
function send(action,note){parent.postMessage({action,service:bookingService,note},location.origin)}
$('close').onclick=()=>send('close')
const frame=$('frame'),expand=$('expand')
function expanded(active){
 document.body.classList.toggle('expanded',active)
 const label=active?'Exit full screen':'View photo full screen'
 expand.title=label
 expand.setAttribute('aria-label',label)
}
function collapse(){
 expanded(false)
 if(document.fullscreenElement===frame)document.exitFullscreen().catch(()=>{})
}
expand.onclick=()=>{
 if(document.body.classList.contains('expanded'))return collapse()
 // Keep the viewport-sized view on phones and embedded browsers without fullscreen support.
 expanded(true)
 if(document.fullscreenEnabled&&frame.requestFullscreen)frame.requestFullscreen().catch(()=>{})
}
document.addEventListener('fullscreenchange',()=>expanded(document.fullscreenElement===frame))
const lookMenu=$('lookMenu'),lookAction=$('lookAction')
let selectedAction
function selectAction(action){
 selectedAction=action
 lookAction.textContent=action.textContent
 for(const option of lookMenu.querySelectorAll('button')){
  option.setAttribute('aria-current',String(option===action))
 }
}
selectAction($('browse'))
function openSelectedAction(){
 lookMenu.open=false
 if(selectedAction===$('browse'))browse()
 else inspiration()
}
lookAction.onclick=openSelectedAction
for(const option of lookMenu.querySelectorAll('button')){
 option.onclick=()=>{
  selectAction(option)
  lookAction.focus({preventScroll:true})
  openSelectedAction()
 }
}
document.addEventListener('pointerdown',e=>{
 if(!lookMenu.contains(e.target))lookMenu.open=false
})
lookMenu.addEventListener('focusout',e=>{
 if(e.relatedTarget&&!lookMenu.contains(e.relatedTarget))lookMenu.open=false
})
document.onkeydown=e=>{
 if(e.key==='Escape'&&lookMenu.open){
  e.preventDefault()
  lookMenu.open=false
  lookMenu.querySelector('summary').focus()
  return
 }
 if(e.key!=='Escape'||sheet.open||privacyInfo.open||$('selfie').open||busy)return
 if(document.body.classList.contains('expanded')){
  e.preventDefault()
  collapse()
 }else send('close')
}
window.onmessage=e=>{
 if(e.origin!==location.origin||e.source!==parent)return
 if(e.data.action==='draftNumber'){
  if(e.data.id===numberId)showNumber(e.data.code)
  return
 }
 if(e.data.action==='enter'){
  if(artist)setupPortrait(e.data.recipe)
  return reveal()
 }
 if(e.data.action==='suspend'){lookMenu.open=false;return stopCamera()}
 if(e.data.error)return notice(e.data.error)
 if(!e.data.action&&['guest','bridal'].includes(e.data.service)){
  collapse()
  bookingService=e.data.service
 }
}
function notice(message,duration=5000){
 clearTimeout(timer)
 const box=$('status')
 if(sheet.open)sheet.append(box)
 else (document.fullscreenElement||document.body).append(box)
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
let referenceId=0
async function startLoading(text){
 busy=true
 notice('')
 $('loadingText').textContent=text
 $('loading').showModal()
 await new Promise(resolve=>setTimeout(resolve,matchMedia('(prefers-reduced-motion: reduce)').matches?0:280))
}
function stopLoading(){busy=false;$('loading').close()}
$('loading').oncancel=e=>e.preventDefault()
sheet.addEventListener('click',e=>{
 if(e.target!==sheet)return
 const b=sheet.getBoundingClientRect()
 if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)sheet.close()
})
function modal(title){
 lookMenu.open=false
 sheet.classList.toggle('editing',advanced)
 sheet.classList.toggle('gallery',title==='Find your look')
 clearTiles(options);$('heading').textContent=title
 if(!sheet.open)sheet.showModal()
 options.scrollTop=0
}
$('done').onclick=()=>sheet.close()
sheet.onclose=()=>{advanced=false;clearTiles(options);if(source&&!busy)controls()}
let staged,seed
function setupPortrait(recipe){
 document.title='Chaims Atelier Pro'
 document.body.classList.add('pro')
 document.querySelector('.showcase').hidden=true
 seed=restore(recipe)
 initialLook=seed
 document.querySelector('#intro h1').textContent=seed?seed.name:'Start a new look'
 document.querySelector('.lead').textContent=seed?'Add a fresh portrait to try this draft.':''
 $('sample').hidden=true
 $('portraitSetup').hidden=false
 $('camera').className='cta second'
 $('openEditor').onclick=()=>{if(staged)load(null,staged.canvas,staged.face)}
 $('addInspiration').onclick=()=>{
  if(initialLook!==seed){
   initialLook=seed
   $('addInspiration').textContent='Add inspiration'
  }else $('inspirationFile').click()
 }
 $('inspirationFile').onchange=async e=>{
  const [file]=e.target.files
  e.target.value=''
  if(!file||busy)return
  await startLoading('Matching makeup colours…')
  try{
   initialLook=await matchPhoto(file)
   $('addInspiration').textContent='Remove inspiration · Matched look'
  }catch(err){notice(err.message)}
  finally{stopLoading()}
 }
}
function resetPortrait(){
 staged=null
 $('portraitPreview').src='featured/guest.webp'
 $('portraitPreview').alt='Example portrait'
 $('portraitSetup').classList.remove('chosen')
 $('openEditor').disabled=true
 initialLook=seed
 $('addInspiration').textContent='Add inspiration'
}
function blankLook(){
 const s={...preset(),name:'Custom look',matchId:-1}
 for(const key of ['coverage','cheeks','bronze','sculpt','light','shade','width','glitterAmount','brow','lipAmount','edge','gloss','gel','powder','concealer','lashAmount','lowerLashes','thickness'])s[key]=0
 return s
}
async function load(file,framePhoto,prepared){
 if(busy)return
 const opening=!source
 await startLoading('Preparing your portrait…')
 $('edit').inert=true
 try{
  const c=framePhoto??await photo(file,bookingService),f=prepared??await detect(c)
  if(artist&&opening&&!prepared){
   staged={canvas:c,face:f}
   $('portraitPreview').src=c.toDataURL('image/jpeg',.92)
   $('portraitPreview').alt='Selected portrait'
   $('portraitSetup').classList.add('chosen')
   $('openEditor').disabled=false
   return
  }
  // Always start a new portrait with its own match, keeping other edits.
  if(opening){
   look=initialLook||(artist?blankLook():featured.selected())
   if(artist)resetPortrait()
  }
  else{
   // A new portrait always starts with its own skin match.
   const edits={...look.edits}
   delete edits.foundation
   look={...look,edits,foundation:'Match'}
   past.length=future.length=0
  }
  if(artist)send('newPortrait')
  else send('draft')
  const imported=!artist&&!!(file||framePhoto)
  source=c;face={...f,adaptLids:imported};thumbs.clear()
  for(const target of [original,result]){target.width=c.width;target.height=c.height}
  original.getContext('2d').drawImage(source,0,0)
  $('intro').hidden=true;$('edit').hidden=false
  prepareView(imported?face:null,enabled=>{
   face.adaptLids=enabled
   thumbs.clear()
   render()
   refreshLookRail()
  })
  render();controls();notice('')
 }catch(e){notice(e.message)}
 finally{stopLoading();$('edit').inert=false}
 if(!artist&&opening&&source&&!initialLook)browse()
}
const stopCamera=setupCamera(c=>load(null,c))
const library=$('library')
$('upload').onclick=$('replace').onclick=()=>library.click()
library.onchange=()=>{
 const [file]=library.files
 library.value=''
 if(file)load(file)
}
$('sample').onclick=()=>load()
function render(){
 cancelAnimationFrame(raf)
 $('inspo').dataset.active=String(references.some(r=>r.id===look.matchId))
 paint(source,face,look,result)
 $('undo').disabled=!past.length;$('redo').disabled=!future.length

}
// Store only the controls the client touched. Each history entry owns
// its edits, so Undo can also restore them after a reset.
function edit(patch,record=true,refresh=true){
 const edits={...look.edits,...patch}
 change({...look,...patch,edits},record,refresh)
}
function withEdits(next){
 return look.edits?{...next,...look.edits,edits:look.edits}:next
}
function change(next,record=true,refresh=true){
 if(record){past.push(look);if(past.length>80)past.shift();future.length=0}
 look=next
 if(!source)return
 cancelAnimationFrame(raf);raf=requestAnimationFrame(render)
 if(refresh)controls()
}
for(const [id,from,to] of [['undo',past,future],['redo',future,past]])$(id).onclick=()=>{
 if(from.length){to.push(look);change(from.pop(),false)}
}
// Keep the full-size renderer free for the selected preset during browsing.
const pending=new WeakMap()
const near=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  if(!isIntersecting&&target.isConnected)continue
  near.unobserve(target)
  if(target.isConnected)pending.get(target)?.()
  pending.delete(target)
 }
},{rootMargin:'140px'})
function clearTiles(parent){
 for(const img of parent.querySelectorAll('img')){
  near.unobserve(img)
  pending.delete(img)
 }
 parent.replaceChildren()
}
function thumbnail(parent,s,action,selected,portfolio){
 s=withEdits(s)
 const b=button(parent,s.name,action,selected),img=new Image()
 img.alt=''
 const key=JSON.stringify(s)
 function draw(){
  if(thumbs.has(key)){img.src=thumbs.get(key);return}
  // Crop only the preview. Keep the entire original in the editor and exports.
  const p=face.points,extent=Math.hypot(p[10][0]-p[152][0],p[10][1]-p[152][1])
  const size=Math.min(source.width,source.height,extent*1.12)
  const left=Math.max(0,Math.min(source.width-size,p[168][0]-size/2))
  const top=Math.max(0,Math.min(source.height-size,(p[10][1]+p[152][1]-size)/2))
  const scale=Math.min(1,196/size,440/Math.max(source.width,source.height))
  const c=canvas(Math.round(source.width*scale),Math.round(source.height*scale))
  paint(source,face,s,c)
  if(thumbs.size>=looks.length)thumbs.clear()
  const crop=canvas(184,184)
  crop.getContext('2d').drawImage(c,left*scale,top*scale,size*scale,size*scale,0,0,184,184)
  thumbs.set(key,crop.toDataURL('image/jpeg',.92))
  c.width=crop.width=0
  img.src=thumbs.get(key)
 }
 b.prepend(img)
 if(portfolio&&!look.edits)img.src=portfolio
 else if(selected||thumbs.has(key))draw()
 else{pending.set(img,draw);near.observe(img)}
 const palette=el(b,'span','','palette')
 palette.setAttribute('aria-hidden','true')
 for(const colour of [s.inner,s.crease,s.shadow,s.lip])el(palette,'i').style.background=colour
}
function applyPreset(s){
 tab='Looks'
 change(withEdits(s))
 if(sheet.open)sheet.close()
}
function browse(){
 modal('Find your look')
 const filters=sheet.querySelector('.filters')
 filters.replaceChildren()
 const grid=el(options,'div','','lookGrid')
 function show(group){
  for(const b of filters.children)b.setAttribute('aria-pressed',String(group===b.textContent))
  clearTiles(grid)
  for(const i of groups[group]){
   const s=preset(i)
   thumbnail(grid,s,()=>applyPreset(s),look.index===i&&!look.matchId,looks[i][18])
  }
  options.scrollTop=0
 }
 for(const name of ['Picks','New','Soft','Colour','Gloss','Glam','All'])button(filters,name,()=>show(name))
 show('Picks')
}
const base=()=>preset(look.index)
function range(parent,key,label){
 const update=value=>{
  const patch={[key]:value}
  if(artist&&value){
   if(key==='lashAmount'&&!look.thickness)patch.thickness=50
   if(key==='thickness'&&!look.lashAmount)patch.lashAmount=82
  }
  return patch
 }
 const row=el(parent,'div','','row')
 el(row,'span',label)
 const amount=look[key]??50
 const input=el(row,'input'),value=el(row,'output',amount+'%')
 input.dataset.amount=key;input.type='range';input.value=amount;input.setAttribute('aria-label',label)
 let first=true
 input.oninput=()=>{
  value.textContent=input.value+'%'
  const patch=update(+input.value)
  edit(patch,first,false);first=false
  if(artist&&Object.keys(patch).length>1){
   const other=parent.querySelector(key==='lashAmount'?'[aria-label="Lash weight"]':'[aria-label="Mascara"][type=range]')
   other.value=key==='lashAmount'?patch.thickness:patch.lashAmount
   other.nextElementSibling.textContent=other.value+'%'
  }
 }
 input.onchange=()=>{
  first=true
  if(key==='strength')refreshLookRail()
 }
 if(advanced){
  const toggle=button(row,look[key]?'Off':'On',()=>edit(update(look[key]?0:base()[key]||50)))
  input.addEventListener('input',()=>toggle.textContent=look[key]?'Off':'On')
  button(row,'Reset',()=>{
   const edits={...look.edits}
   delete edits[key]
   change({...look,[key]:base()[key],edits})
  })
 }
 return row
}
function choices(parent,key,values){
 const row=el(parent,'div','','row choices')
 for(const [label,value] of Object.entries(values))button(row,label,()=>{
  const patch={[key]:value}
  if(artist){
   if(['lashes','lashStyle'].includes(key)){patch.lashAmount=look.lashAmount||82;patch.thickness=look.thickness||50}
   if(['shimmer','design'].includes(key)&&!look.shade)patch.shade=52
   if(key==='shape'&&!look.width)patch.width=48
   if(key==='finish'&&!look.lipAmount)patch.lipAmount=60
  }
  edit(patch)
 },look[key]===value)
}
function colours(parent,key,label){
 const names=key==='blush'?blushShades:{'#bd7362':'Rosewood','#e39180':'Peach','#bb5267':'Berry','#a22b40':'Cherry','#731730':'Wine','#b88553':'Caramel','#714336':'Mocha','#492638':'Plum','#231315':'Espresso','#101016':'Black','#243951':'Navy','#16584b':'Emerald'}
 const title=el(parent,'small')
 const row=el(parent,'div','','strip')
 const colours=[...new Set([base()[key],...Object.keys(names),look[key]])]
 function select(){
  const clear=key==='lip'&&!look.lipAmount
  title.textContent=label+' · '+(clear?'Clear':names[look[key]]||(base()[key]===look[key]?'Preset':'Matched'))
  for(const [i,b] of Array.from(row.children).entries())b.setAttribute('aria-pressed',String(!clear&&colours[i]===look[key]))
 }
 for(const colour of colours){
  const b=button(row,'',()=>{
   const amount={lip:'lipAmount',shadow:'shade',edgeColor:'edge',blush:'cheeks',glitter:'glitterAmount'}[key]
   if(amount&&!look[amount]){
    edit({[key]:colour,[amount]:base()[amount]||50})
    return
   }
   edit({[key]:colour},true,false)
   select()
  })
  b.className='swatch';b.style.setProperty('--c',colour)
  b.setAttribute('aria-label',label+' '+(names[colour]||colour))
 }
 select()
 return select
}
const blushShapes={
 apple:['Round','M9 22a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0'],
 sweep:['Cheekbone sweep','M6 17Q10 19 18 21Q19 27 12 25Q7 23 6 17'],
 lifted:['Lifted','M6 12Q8 16 15 19Q14 23 9 21Q5 18 6 12'],
 sun:['Sun-kissed','M6 19Q12 21 21 19V23Q9 27 6 19']
}
function blushPicker(parent){
 const row=el(parent,'div','','blushShapes')
 row.setAttribute('role','group')
 row.setAttribute('aria-label','Blush placement')
 for(const [placement,[name,path]] of Object.entries(blushShapes)){
  const b=button(row,'',()=>edit({placement}),(look.placement||'sweep')===placement)
  b.setAttribute('aria-label',name)
  b.title=name
  b.innerHTML=`<svg viewBox="0 0 42 39" aria-hidden="true">
   <path d="M5 15C5 6 12 2 21 2S37 6 37 15Q37 27 27 34Q21 39 15 34Q5 27 5 15Z" fill="#d89e7a" fill-opacity=".12" stroke="currentColor"/>
   <g fill="#ff827f"><path d="${path}"/><path transform="translate(42 0) scale(-1 1)" d="${path}"/></g>
   <path d="M10 15q3 2 6 0m10 0q3 2 6 0M18 29q3 1.5 6 0" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/>
  </svg>`
 }
}
const defaults={Face:'Foundation',Eyes:'Eyeshadow',Lips:'Lipstick'}
const activeProduct={...defaults}
function switcher(parent,names){
 const row=el(parent,'div','','faceProducts')
 for(const name of names)button(row,name,()=>{
  activeProduct[tab]=name
  parent.scrollTop=0
  controls()
 },activeProduct[tab]===name)
}
function shadeHex(shade){
 return '#'+foundationRGB(face.rgb,shade).map(n=>Math.round(n).toString(16).padStart(2,'0')).join('')
}
function complexion(parent){
 if(!artist)switcher(parent,['Foundation','Blush'])
 if(activeProduct.Face==='Blush'){
  colours(parent,'blush','Blush')
  blushPicker(parent)
  range(parent,'cheeks','Blush')
 }else{
  const title=el(parent,'small')
  const shades=artist?proFoundations:foundationShades
  const strip=el(parent,'div','','strip foundationShades')
  function mark(){
   title.textContent='Shade · '+(look.foundation==='Match'?'Skin match':look.foundation)
   for(const [i,b] of Array.from(strip.children).entries()){
    b.setAttribute('aria-pressed',String(shades[i]===look.foundation))
   }
  }
  for(const shade of shades){
   const b=button(strip,'',()=>{
    if(artist)return edit({foundation:shade,coverage:look.coverage||base().coverage||55})
    if(!look.coverage)return edit({foundation:shade,coverage:base().coverage})
    edit({foundation:shade},true,false)
    mark()
   })
   b.className='swatch'
   b.style.setProperty('--c','rgb('+foundationRGB(face.rgb,shade).join(',')+')')
   b.title=shade==='Match'?'Skin match':shade
   b.setAttribute('aria-label','Foundation '+b.title)
  }
  mark()
  const intensity=range(parent,'coverage','Intensity')
  intensity.querySelector('input').setAttribute('aria-label','Foundation intensity')
 }
 if(advanced){
  range(parent,'concealer','Concealer')
  range(parent,'powder','Powder')
  range(parent,'bronze','Bronzer')
  range(parent,'sculpt','Contour')
  range(parent,'light','Highlighter')
 }
}
function products(parent){
 if(!advanced)button(parent,'More +',()=>{advanced=true;modal(tab==='Eyes'?'Eyes & brows':tab);controls()}).className='adjust'
 if(tab==='Lips'){
  switcher(parent,['Lipstick','Lip liner'])
  if(activeProduct.Lips==='Lip liner'){
   colours(parent,'edgeColor','Lip liner')
   range(parent,'edge','Lip liner')
   if(!advanced)return
  }
  const markLip=colours(parent,'lip','Lipstick')
  const colour=range(parent,'lipAmount','Lipstick')
  colour.querySelector('input').addEventListener('input',markLip)
  const gloss=range(parent,'gloss','Lip gloss')
  if(advanced){
   const finishes=el(parent,'div','','row choices')
   const finish=()=>look.gloss?'Glossy':look.finish
   for(const name of ['Matte','Satin','Glossy']){
    button(finishes,name,()=>edit(name==='Glossy'?{gloss:look.gloss||72}:{finish:name,gloss:0}),finish()===name)
   }
   gloss.querySelector('input').addEventListener('input',()=>{
    for(const b of finishes.children)b.setAttribute('aria-pressed',String(finish()===b.textContent))
   })
   if(activeProduct.Lips==='Lipstick'){
    colours(parent,'edgeColor','Lip liner')
    range(parent,'edge','Lip liner')
   }
  }else{
   colour.classList.add('lipRow');gloss.classList.add('lipRow')
   button(colour,'Clear',()=>edit({lipAmount:0,edge:0})).setAttribute('aria-label','Clear lipstick and liner')
   const toggle=button(gloss,'',()=>edit({gloss:look.gloss?0:72}))
   toggle.setAttribute('aria-label','Toggle lip gloss')
   const mark=()=>{
    toggle.textContent=look.gloss?'Off':'On'
    toggle.setAttribute('aria-pressed',String(!!look.gloss))
   }
   mark();gloss.querySelector('input').addEventListener('input',mark)
  }
 }else if(tab==='Eyes'){
  if(!advanced){
   switcher(parent,['Eyeshadow','Glitter'])
   if(activeProduct.Eyes==='Glitter')return glitter(parent)
   colours(parent,'shadow','Eyeshadow')
   range(parent,'shade','Shadow')
   choices(parent,'shimmer',{Matte:false,Shimmer:true})
  }else{
   el(parent,'small','Black eyeliner · '+look.shape);range(parent,'width','Thickness')
   choices(parent,'shape',Object.fromEntries(['Classic','Cat eye','Siren'].map(v=>[v,v])))
   el(parent,'small','Lashes · '+look.lashes);choices(parent,'lashes',{Natural:'Natural',Medium:'Medium',Dramatic:'Dramatic',XL:'XL'})
   choices(parent,'lashStyle',{Wispy:'wispy','Open eye':'open',Flared:'flared'})
   range(parent,'thickness','Lash weight')
   range(parent,'lashAmount','Mascara')
   range(parent,'lowerLashes','Lower lashes')
   range(parent,'brow','Brow pencil')
   range(parent,'gel','Brow gel')
  }
 }else{
  complexion(parent)
 }
}
function refreshLookRail(){
 const strip=tools.querySelector('.lookRail')
 if(!strip)return
 const x=strip.scrollLeft
 clearTiles(strip)
 looks.forEach((row,i)=>{
  const s=preset(i)
  thumbnail(strip,s,()=>applyPreset(s),!look.matchId&&look.index===i,row[18])
 })
 strip.scrollLeft=x
}
function glitter(parent){
 const shades={'#ffedc8':'Champagne','#e1e6fa':'Silver','#ffc17a':'Gold','#f49db8':'Rose','#be9bfc':'Lilac','#85d5cc':'Jade'}
 const title=el(parent,'small')
 const strip=el(parent,'div','','strip')
 if(!shades[look.glitter])shades[look.glitter]=look.matchId?'Matched':'Preset'
 const palette=Object.keys(shades)
 function mark(){
  title.textContent='Eye glitter · '+(look.glitterAmount?shades[look.glitter]:'Off')
  Array.from(strip.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(!!look.glitterAmount&&palette[i]===look.glitter)))
 }
 for(const hex of palette){
  const b=button(strip,'',()=>{
   edit({glitter:hex,glitterAmount:look.glitterAmount||60},true,false)
   mark()
   parent.querySelector('input').value=look.glitterAmount
   parent.querySelector('output').textContent=look.glitterAmount+'%'
  })
  b.className='swatch';b.style.setProperty('--c',hex);b.setAttribute('aria-label',shades[hex]||'Matched')
 }
 mark();range(parent,'glitterAmount','Intensity')
 parent.querySelector('input').addEventListener('input',mark)
 button(parent.querySelector('.row'),'Off',()=>edit({glitterAmount:0}))
}
function controls(){
 $('currentLook').textContent=look.name
 for(const b of $('tabs').children)b.setAttribute('aria-pressed',b.textContent===tab)
 const parent=advanced?options:tools
 const y=parent.scrollTop,x=Array.from(parent.querySelectorAll('.strip'),r=>r.scrollLeft)
 clearTiles(parent)
 if(tab==='Looks'){
  el(parent,'div','','strip lookRail')
  refreshLookRail()
  range(parent,'strength','Intensity')
 }else{
  if(artist)artistTools(parent,tab,activeProduct[tab],()=>look,{el,button,switcher,range,choices,edit,blushPicker,complexion,notice,
   baseHex:shadeHex(look.foundation),skinHex:shadeHex('Match')})
  else products(parent)
 }
 parent.scrollTop=y
 parent.querySelectorAll('.strip').forEach((r,i)=>{
  r.scrollLeft=x[i]||0
  const active=r.querySelector('[aria-pressed=true]')
  if(active){
   const delta=active.getBoundingClientRect().left-r.getBoundingClientRect().left
   if(delta<0||delta+active.offsetWidth>r.clientWidth)r.scrollLeft+=delta-(r.clientWidth-active.offsetWidth)/2
  }
 })
}
for(const name of ['Looks','Lips','Eyes','Face'])button($('tabs'),name,()=>{tab=name;tools.scrollTop=0;clearTiles(tools);controls()})
$('reset').onclick=()=>{resetZoom();change(base());notice('Preset restored. Undo to bring back your edits.',2200)}
$('deletePhoto').onclick=()=>{
 modal('Delete this photo?')
 el(options,'p','This clears your photo, edits and any inspiration photos from this device’s editor. Your camera roll and downloads stay untouched.')
 button(options,'Delete photo',discard).className='confirmDelete'
 button(options,'Cancel',()=>sheet.close()).className='cancelDelete'
}
async function discard(){
 if(!artist)send('discard')
 if(artist)send('newPortrait')
 if(busy||!source)return
 busy=true
 sheet.close()
 notice('')
 cancelAnimationFrame(raf)
 $('edit').inert=true
 $('close').disabled=true
 const layer=$('portraitLayer'),bin=$('deletePhoto')
 const rect=layer.getBoundingClientRect(),dest=bin.getBoundingClientRect()
 const dx=dest.left+dest.width/2-rect.left-rect.width/2
 const dy=dest.top+dest.height/2-rect.top-rect.height/2
 document.body.classList.add('discarding')
 let motion
 if(layer.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  motion=layer.animate([
   {transform:'scale(1)',opacity:1},
   {transform:'translateY(4%) scale(.8) rotate(-5deg)',offset:.28,opacity:1},
   {transform:`translate(${dx}px,${dy-14}px) scale(.055) rotate(9deg)`,offset:.78,opacity:.85},
   {transform:`translate(${dx}px,${dy}px) scale(.01)`,opacity:0}
  ],{duration:480,easing:'cubic-bezier(.36,.03,.45,1)',fill:'forwards'})
  await motion.finished.catch(()=>{})
 }
 // Release the original, painted pixels, reference images, and edit history.
 near.disconnect()
 clearTiles(tools);clearTiles(options);thumbs.clear();pin()
 clearDownloads()
 past.length=future.length=references.length=0
 for(const c of [source,original,result])c.width=c.height=0
 for(const input of ['capture','library','refs'])$(input).value=''
 selectAction($('browse'))
 prepareView(null)
 source=face=replaceAt=null
 referenceId=0;advanced=false;tab='Looks';Object.assign(activeProduct,defaults);look=preset()
 collapse()
 $('edit').hidden=true
 $('edit').inert=false
 $('close').disabled=false
 $('intro').hidden=false
 $('intro').scrollTop=0
 featured.enter()
 if(motion){
  motion.cancel()
  $('intro').animate([{opacity:0},{opacity:1}],{duration:220,easing:'ease-out'})
 }
 document.body.classList.remove('discarding')
 busy=false
 $('camera').focus({preventScroll:true})
}
$('privacy').onclick=()=>{
 modal('Your photos')
 el(options,'p',$('privacySummary').textContent)
 if(!artist)el(options,'p','Minimizing keeps your photos and edits ready for you. Clear them here or reload the page to remove them. Sharing or attaching a photo to a booking is always your choice.')
 if(artist)el(options,'p',$('privacySummary').nextElementSibling.textContent)
 else el(options,'p',document.querySelector('.disclaimer').textContent,'fine')
 const policy=el(options,'a','Read our privacy policy')
 policy.href='../privacy.html'
 policy.target='_blank'
 policy.rel='noopener'
 button(options,'Clear photos & close',()=>send('clear'))
}
function applyMatch(index){
 const ref=references[index]
 if(!ref.settings)return notice(ref.error)
 if(look.matchId===ref.id)return
 change(withEdits({...look,...ref.settings,finish:'Satin',gloss:72,name:'Matched look',matchId:ref.id,strength:50,baseStrength:94}))
 resetZoom();sheet.close()
 document.body.append($('status'))
 notice('Look matched · Colours and eye finish are approximate. Undo to revert.',3800)
}
function pin(index){
 $('pin')?.remove()
 if(index===undefined)return
 const b=button($('preview'),'',()=>inspiration(index))
 b.id='pin';b.setAttribute('aria-label','View inspiration photo')
 el(b,'img').src=references[index].url
}
function removeRef(i){
 references.splice(i,1)
 pin()
 // Keep the palette available for editing without retaining a deleted photo.
 render();inspiration()
}
function inspiration(index){
 modal('Match a look')
 if(index!==undefined){
  el(options,'img').src=references[index].url
  const ref=references[index],active=look.matchId===ref.id
  el(options,'p',active?'Applied to your portrait':ref.settings?'Ready to apply':ref.error)
  if(ref.settings&&!active)button(options,'Apply to my photo',()=>applyMatch(index))
  button(options,'Show beside my look',()=>{pin(index);sheet.close()})
  button(options,'Replace photo',()=>{replaceAt=index;$('refs').click()})
  button(options,'Remove photo',()=>removeRef(index))
  button(options,'All photos',()=>inspiration())
  return
 }
 el(options,'p','The first clear portrait applies automatically. Colours and eye finish are estimated. Gems and exact designs cannot be copied.','fine')
 const strip=el(options,'div','','strip refs')
 references.forEach((url,i)=>{
  const tile=el(strip,'div','','refTile')
  const remove=button(tile,'×',()=>removeRef(i))
  remove.className='removeRef'
  remove.setAttribute('aria-label','Remove inspiration photo '+(i+1))
  el(button(tile,url.id===look.matchId?'✓ Applied':url.settings?'Ready':'Unavailable',()=>inspiration(i)),'img').src=url.url})
 if(references.length<3)button(options,'Choose photos · '+references.length+' / 3',()=>{replaceAt=null;$('refs').click()})
 if($('pin'))button(options,'Hide reference',()=>{pin();sheet.close()})
}
$('refs').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value=''
 if(!files.length||busy)return
 const first=replaceAt??references.length
 await startLoading('Matching your inspiration…')
 let failure
 try{
  for(const f of files.slice(0,replaceAt===null?3-references.length:1)){
   const c=await photo(f,'reference')
   const ref={id:++referenceId,url:c.toDataURL('image/jpeg',.9)}
   try{ref.settings=await match(c)}catch(err){ref.error=err.message}
   references[replaceAt??references.length]=ref
  }
  pin()
 }catch(err){failure=err.message}
 finally{stopLoading()}
 if(!sheet.open)return
 inspiration()
 const index=references.findIndex((ref,i)=>i>=first&&(replaceAt===null||i===first)&&ref.settings)
 if(failure||index<0){
  const message=failure||references[first]?.error||'Please try a different portrait.'
  options.prepend(Object.assign(document.createElement('p'),{textContent:'Could not apply. '+message}))
 }else applyMatch(index)
}
async function exportPhoto(pair){
 if(busy||!source)return
 if(sheet.open)sheet.close()
 render()
 const buttons=[$('share'),$('download'),$('deletePhoto')]
 buttons.forEach(b=>b.disabled=true)
 try{await output(result,pair?original:null)}
 catch(e){
  if(e.name==='AbortError')return
  notice('Couldn’t download your photo. Please try again.')
 }finally{buttons.forEach(b=>b.disabled=false)}
}
let numberId=0,showNumber=()=>{}
function shareDraft(){
 modal('Share your look')
 const recipe=describe(look,bookingService),link=draftLink(recipe)
 const img=el(options,'img','','draftQR')
 img.alt='Scan in Chaims Atelier Pro'
 import('./qr-draft.mjs?v=52').then(m=>m.makeQR(recipe)).then(src=>img.src=src).catch(()=>img.hidden=true)
 const value=el(options,'strong','Getting code…','draftNumber')
 value.setAttribute('role','status')
 const caption=el(options,'p','Only makeup settings are shared. Your photo stays here.','draftCaption')
 const id=++numberId
 const timer=setTimeout(()=>{if(id===numberId)showNumber('')},24000)
 showNumber=code=>{
  clearTimeout(timer)
  const ok=/^\d{8}$/.test(code)
  value.textContent=ok?code.slice(0,4)+' '+code.slice(4):'Use QR or link'
  if(ok)caption.textContent='Number valid for 24 hours. Only your makeup settings are shared.'
 }
 if(parent===window)showNumber('')
 else parent.postMessage({action:'draftNumber',id,note:recipe},location.origin)
 const share=button(options,navigator.share?'Share link':'Copy link',async()=>{
  try{
   if(navigator.share)return await navigator.share({title:look.name+' · Chaims Atelier Lite',url:link})
   await navigator.clipboard.writeText(link)
   share.textContent='Link copied'
  }catch(err){
   if(err.name==='AbortError')return
   const field=options.querySelector('textarea')||el(options,'textarea')
   field.value=link
   field.readOnly=true
   field.setAttribute('aria-label','Draft link')
   field.focus()
   field.select()
  }
 })
 share.className='cta primary'
}
$('share').onclick=$('shareDraft').onclick=shareDraft

$('download').onclick=()=>{
 modal('Download')
 button(options,'Download look',()=>exportPhoto(false))
 button(options,'Download comparison',()=>exportPhoto(true))
}
function jpeg(c){
 return new Promise((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(Error()),'image/jpeg',.92))
}
$('book').onclick=async()=>{
 if(!artist)return send('book',describe(look,bookingService))
 if(!source||busy)return
 const named=look.coverage&&look.foundation!=='Match'&&!look.foundation.startsWith('#')
 // Include the brush defaults shown in Pro even when the sliders haven't moved.
 const note=describe({...look,spread:look.spread??50,height:look.height??50,
  foundationHex:named?shadeHex(look.foundation):null},bookingService)
 render()
 $('edit').inert=true
 try{
  await startLoading('Preparing your look…')
  const [before,after,mask]=await Promise.all([jpeg(original),jpeg(result),
   new Promise(resolve=>reviewMask(source,face).toBlob(resolve,'image/png'))])
  if(!mask)throw Error()
  parent.postMessage({action:'review',note,before,after,mask,aspect:original.width/original.height},location.origin)
 }catch{notice('Couldn’t prepare this preview. Please try again.')}
 finally{stopLoading();$('edit').inert=false}
}
