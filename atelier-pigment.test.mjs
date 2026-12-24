import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

// Capture raw RGBA before any browser compositing or colour management.
const dataModule=text=>import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'))
const load=name=>readFile(new URL('./atelier/'+name,import.meta.url),'utf8')
const {looks,preset,groups,blushShades,matchedBlush,lookPower,foundationRGB,foundationShades}=await dataModule(await load('looks.js'))
const source=await load('pigment.js')
function canvas(width,height){
 const ctx={
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),
  putImageData:image=>{ctx.image=image},
  scale(){},translate(){},rotate(){}
 }
 return {getContext:()=>ctx,width,height}
}
const {prepareEye,prepareLips,photoSoftness,lashProfile}=await dataModule(source.replace(/^import \{canvas\} from .*$/m,canvas.toString()))
function portrait(level=147,noise=true){
 const width=400,height=400,data=new Uint8ClampedArray(width*height*4)
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=y*width+x
  const v=level+Math.round(22*Math.cos(x/30)+9*Math.sin(y/20)+(noise?(i*7%13)-6:0))
  data.set([v+20,v,v-17,255],4*i)
 }
 return {width,height,data}
}
function capture(render,s){
 const pixels=new Uint8ClampedArray(400*400*4)
 render({save(){},restore(){},drawImage(c,left,top){
  const {data,width,height}=c.getContext('2d').image
  for(let i=0;i<height;i++)pixels.set(data.subarray(i*width*4,(i+1)*width*4),((top+i)*400+left)*4)
 }},s,1)
 return pixels
}
function features(image,adapt=false,level=147){
 const ring=(w,h)=>Array.from({length:20},(_,i)=>[200-w*Math.cos(i*.1*Math.PI),290-h*Math.sin(i*.1*Math.PI)])
 const lips=prepareLips(image,ring(100,48),ring(82,15),147,.23)
 const arch=(x,y,n,dy,span)=>Array.from({length:n},(_,i)=>[x+i*span/(n-1),y+dy*Math.sin(i*Math.PI/(n-1))])
 const eye=prepareEye(image,arch(110,145,9,-19,100),arch(110,145,9,13,100).slice(1,-1).reverse(),[...arch(100,91,5,-11,110),...arch(100,107,5,-11,110).reverse()],0,-1,level,.23,adapt)
 return {lips,...eye}
}
const base=preset(looks.findIndex(l=>l[0]==='Blue Hour'))
const check=assert.ok
test('Sharp and out-of-focus portraits use different falloffs',()=>{
 const sharp=photoSoftness(portrait(),[200,200],260)
 const soft=photoSoftness(portrait(147,false),[200,200],260)
 check(soft>sharp+.35,'focus adaptation')
})
test('Switching through every preset is repeatable on the original raw photo',()=>{
 const image=portrait(),source=image.data.slice()
 const {lips,shadeBrow,shadeEye}=features(image)
 for(const render of [lips,shadeBrow,shadeEye]){
  const starting=capture(render,base)
  for(let j=0;j<looks.length;j++){
    const result=capture(render,preset(j))
    check(result.some((v,i)=>i%4===3&&v>5),'empty '+looks[j][0])
  }
  const returning=capture(render,base)
  check(starting.every((v,i)=>v===returning[i]),'channel differences '+render.name)
 }
 check(image.data.every((v,i)=>v===source[i]),'modified original')
})
test('No makeup in mouth, eyes or background, including maximum glitter',()=>{
 const {lips,shadeEye}=features(portrait())
 const lip=capture(lips,{...base,gloss:100,lipAmount:100,edge:100})
 const eye=capture(shadeEye,{...base,glitterAmount:100,shade:100})
 const at=(data,x,y)=>data[(y*400+x)*4+3]
 for(const y of [259,319])check(at(lip,200,y)>150,'lip colour missing')
 for(const y of [289,290,295])check(at(lip,200,y)===0,'paint in mouth')
 for(const y of [130,135,150])check(at(eye,160,y)===0,'paint inside eye')
 check(at(eye,160,119)>140,'eyeshadow missing')
 check(at(eye,160,59)===0&&at(lip,180,210)===0,'leaking pigment')
})
test('Glitter is stable, adjustable and independent from shadow',()=>{
 const {shadeEye}=features(portrait())
 const eye=glitterAmount=>capture(shadeEye,{...base,glitterAmount,shade:0})
 const count=data=>data.reduce((n,v,i)=>n+(i%4===3&&v>0),0)
 const prev=eye(65)
 check(count(eye(0))===0,'clear')
 check(count(eye(25))<count(prev)&&count(prev)<count(eye(100)),'slider')
 const final=eye(65)
 check(final.every((v,i)=>v===prev[i]),'glitter moved')
})
test('Texture and soft edges are retained in a matte look',()=>{
 const {lips}=features(portrait())
 const data=capture(lips,{...base,lipAmount:100,gloss:0,finish:'Matte'})
 const at=(x,y,j)=>data[(y*400+x)*4+j]
 check(Math.abs(at(200,265,0)-at(201,265,0))>1,'flat lips')
 check(at(200,243,3)>0&&at(200,243,3)<at(200,256,3),'hard lip edge')
})

test('Preset, selectable and matched blush stay in the cheek palette',()=>{
 const colours=[...Object.keys(blushShades),...looks.map((_,i)=>preset(i).blush)]
 for(const colour of colours){
  assert.match(colour,/^#[a-f0-9]{6}$/i)
  const [r,g,b]=colour.slice(1).match(/../g).map(v=>parseInt(v,16))
  check(r>g&&r>b&&.299*r+.587*g+.114*b>85,colour)
 }
 for(const sample of [[0,0,0],[24,28,40],[70,48,38],[252,177,150],[182,81,120]]){
  check(Object.hasOwn(blushShades,matchedBlush(sample,[130,85,66])))
 }
})
test('Picks lead the rail and New follows with nine distinct variations',()=>{
 const names=indices=>indices.map(i=>preset(i).name)
 assert.deepEqual(names(groups.Picks),[
  'Velvet Nude','Plum Veil','Soft Romance','Mocha Smoke','Lilac Ice','Saffron Silk',
  'Cocoa Matte','Midnight Pearl','Pink Muse','Fig & Copper','Arabian Glam','Jade Silk',
  'Peach Amethyst','Evening Glam','Ocean Glass','Plum Flick','Silver Smoke','Lilac Haze','Mango Orchid'
 ])
 assert.equal(groups.New.length,9)
 assert.deepEqual([...groups.Picks,...groups.New],groups.All.slice(0,28))
 assert.equal(new Set(names(groups.All)).size,looks.length)
 const jade=preset(looks.findIndex(([name])=>name==='Lilac Jade'))
 const haze=preset(looks.findIndex(([name])=>name==='Lilac Haze'))
 assert.deepEqual(jade,{...haze,name:'Lilac Jade',index:jade.index,glitter:'#85d5cc',glitterAmount:77})
 const recipes=groups.New.map(i=>preset(i)).map(({shadow,lip,design,shape})=>[shadow,lip,design,shape].join('/'))
 assert.equal(new Set(recipes).size,groups.New.length)
})
test('Colour blends pair three different pigments with fuller lashes',()=>{
 const blends=groups.Colour.map(i=>preset(i))
 const fuller=blends.filter(l=>['Dramatic','XL'].includes(l.lashes))
 const mixes=new Set()
 for(const s of fuller){
  const shades=[s.inner,s.crease,s.shadow]
  assert.equal(new Set(shades).size,3)
  mixes.add(shades.join('/'))
 }
 check(mixes.size>=8)
})

test('Every look starts at its original strength at 50% with room to intensify',()=>{
 for(const [i,row] of looks.entries()){
  const s=preset(i)
  assert.equal(s.strength,50)
  assert.equal(lookPower(s),row[6]/100)
  assert.equal(lookPower({...s,strength:0}),0)
  assert.ok(lookPower({...s,strength:100})>lookPower(s))
  assert.equal(s.foundation,'Match')
  assert.ok(s.coverage>0&&s.coverage<=100)
 }
})
test('Foundation shades adapt to the sampled portrait and keep values in gamut',()=>{
 for(const skin of [[65,43,33],[140,95,74],[224,179,156],[251,203,177]]){
  assert.deepEqual(foundationRGB(skin,'Match'),skin)
  const shades=foundationShades.map(name=>foundationRGB(skin,name))
  assert.equal(new Set(shades.map(String)).size,shades.length)
  for(const rgb of shades)rgb.forEach((v,i)=>assert.ok(v>=Math.floor(skin[i]*.74)&&v<=255))
 }
})

test('Warm foundation tones keep the blue channel close to the skin undertone',()=>{
 for(const rgb of [[70,44,31],[160,119,94],[215,170,139]]){
  for(const name of foundationShades){
   const [r,g,b]=foundationRGB(rgb,name)
   const yellow=(r+g)/2-b
   assert.ok(yellow-((rgb[0]+rgb[1])/2-rgb[2])<=5,name)
  }
 }
})

test('Browns progress from a light tan to cocoa on light and deep skin',()=>{
 for(const skin of [[65,43,33],[140,95,74],[224,179,156]]){
  let previous=skin
  for(const name of ['Tan','Caramel','Hazelnut','Chestnut','Mocha','Cocoa']){
   const next=foundationRGB(skin,name)
   assert.ok(next[0]>next[1]&&next[1]>next[2])
   assert.ok(next[0]+2*next[1]+next[2]<previous[0]+2*previous[1]+previous[2])
   previous=next
  }
 }
})

import {faceOutline,skinWeight,foundationLift} from './atelier/complexion.mjs'
test('Matched foundation never adds a dark shadow or sharpens pores',()=>{
 for(const level of [45,110,190,225]){
  for(const local of [level*.6,level,level*1.1]){
   for(const near of [local-15,local,local+15]){
    const lift=foundationLift(level,local,near,1,0)
    assert.ok(lift>=0&&lift<=level*.075)
    assert.ok(foundationLift(level,local,near,1,1)<lift)
    assert.ok(foundationLift(level,local,near,0,0)<=lift)
   }
  }
  assert.ok(foundationLift(level,level*.8,level*.75,1,0)>foundationLift(level,level,level,1,0))
 }
})

test('Coverage reaches above a low forehead landmark and follows head tilt',()=>{
 for(const tilt of [-.4,0,.4]){
  const cos=Math.cos(tilt),sin=Math.sin(tilt)
  const rotate=(x,y)=>[180+x*cos-y*sin,170+x*sin+y*cos]
  const points=Array.from({length:468},()=>rotate(0,0))
  points[10]=rotate(0,-60)
  points[454]=rotate(80,0)
  points[234]=rotate(-50,0)
  points[152]=rotate(0,130)
  const outline=faceOutline(points,100,tilt)
  const local=(index,t)=>{
   const [x,y]=outline[index](t)
   return [(x-180)*cos+(y-170)*sin,(y-170)*cos-(x-180)*sin]
  }
  assert.ok(local(0,.5)[1]<-105)
  assert.ok(local(8,.5)[0]>88)
  assert.ok(local(28,.5)[0]<-58)
  assert.ok(local(18,0)[1]<130 && local(18,1)[1]<136)
 }
})

test('Skin stays covered in side lighting while hair and glare fade out',()=>{
 for(const level of [45,110,190]){
  assert.equal(skinWeight(.73*level,.75*level,level,20,1),1)
  assert.equal(skinWeight(level+.5*(255-level),level,level,20,1),1)
  assert.equal(skinWeight(level,.25*level,level,20,1),0)
  assert.equal(skinWeight(255,level,level,20,1),0)
  assert.equal(skinWeight(level,level,level,100,1),0)
 }
})

test('custom and restored looks use the shadow design sent for rendering',()=>{
 const {shadeEye}=features(portrait())
 const look={...base,design:'cut crease'}
 const expected=capture(shadeEye,look)
 for(const imported of [{matchId:-1},{matchId:2},{wash:true}]){
  const pixels=capture(shadeEye,{...look,...imported})
  check(pixels.every((value,i)=>value===expected[i]))
 }
})

test('Shadow reaches the inner lid and lower lash line while leaving the eye clear',()=>{
 const {shadeEye}=features(portrait())
 for(const i of groups.All){
  const rgba=capture(shadeEye,{...preset(i),shade:100,glitterAmount:0})
  const alpha=(x,y)=>rgba[(y*400+x)*4+3]
  assert.ok(alpha(206,134)>35,looks[i][0]+' inner lid')
  assert.ok(alpha(190,155)>10,looks[i][0]+' lower lash line')
  assert.equal(alpha(190,144),0)
  assert.equal(alpha(160,139),0)
  assert.ok(preset(i).lowerLashes>0)
 }
})

test('Smoky looks stay close to the lower lashes and leave the cheek clear',()=>{
 const {shadeEye}=features(portrait())
 for(const name of ['Mocha Smoke','Evening Glam','Teal Velvet']){
  const data=capture(shadeEye,preset(looks.findIndex(l=>l[0]===name)))
  const alpha=y=>data[4*(y*400+160)+3]
  assert.ok(alpha(161)>30)
  assert.ok(alpha(170)<8)
  assert.equal(alpha(180),0)
 }
})

test('Complete presets include adjustable complexion, pencil and gel',()=>{
 for(const index of groups.All){
  const s=preset(index)
  for(const key of ['coverage','powder','concealer','bronze','brow','gel','edge']){
   assert.ok(s[key]>0&&s[key]<=100,s.name+' '+key)
  }
 }
 assert.ok(groups.Picks.some(i=>preset(i).name==='Plum Veil'))
})

test('Concealer follows the lower lid without covering the eye or lash roots',()=>{
 const {conceal,shadeEye}=features(portrait())
 const before=capture(shadeEye,base)
 const data=capture(conceal,{...base,concealer:100})
 const alpha=y=>data[4*(y*400+160)+3]
 assert.ok(alpha(177)>80)
 for(const y of [114,142,158,215])assert.equal(alpha(y),0)
 assert.ok(!capture(conceal,{...base,concealer:0}).some(Boolean))
 assert.deepEqual(capture(shadeEye,base),before)
})

test('Brow pencil and gel work independently, with stable strand placement',()=>{
 const {shadeBrow}=features(portrait())
 const gel=capture(shadeBrow,{brow:0,gel:88})
 const fill=capture(shadeBrow,{brow:75,gel:0})
 assert.ok(gel.some((v,i)=>i%4===3&&v>50))
 assert.ok(fill.some((v,i)=>i%4===3&&v>50))
 assert.notDeepEqual(fill,gel)
 assert.ok(!capture(shadeBrow,{brow:0,gel:0}).some(Boolean))
 assert.deepEqual(capture(shadeBrow,{brow:0,gel:88}),gel)
})

test('Lower lashes scale with the upper set and mascara while retaining their own control',()=>{
 let last=0
 for(const lashes of ['Natural','Medium','Dramatic','XL']){
  const s={...base,lashes,lowerLashes:84,lashAmount:100}
  const profile=lashProfile(s)
  assert.ok(profile.lower>last&&profile.lower<profile.upper)
  last=profile.lower
  const soft=lashProfile({...s,lashAmount:37})
  assert.ok(soft.opacity<profile.opacity&&soft.lower<profile.lower)
  assert.equal(lashProfile({...s,lashAmount:0}).opacity,0)
  const off=lashProfile({...s,lowerLashes:0})
  assert.equal(off.opacity,0)
  assert.equal(off.upper,profile.upper)
 }
})

import {faceTurn,cheekOutline} from './atelier/complexion.mjs'
test('Turned faces extend the far cheek only, following roll and preserving chin and forehead',()=>{
 for(const tilt of [-.32,0,.32]){
  const c=Math.cos(tilt),s=Math.sin(tilt)
  const point=(x,y)=>[180+x*c-y*s,180+x*s+y*c]
  const across=([x,y])=>(x-180)*c+(y-180)*s
  for(const sign of [-1,0,1]){
   const p=Array.from({length:468},()=>point(0,0))
   p[10]=point(0,-62)
   p[152]=point(0,132)
   p[234]=point(sign===1?-42:-79,9)
   p[454]=point(sign===-1?42:79,9)
   const turn=faceTurn(p,100,tilt)
   const outline=cheekOutline(p,0,100,tilt,turn)
   assert.ok(Math.abs(turn-sign)<.06)
   assert.deepEqual(outline[0],p[10])
   assert.deepEqual(outline[18],p[152])
   if(!sign){
    assert.deepEqual(outline[8],p[454])
    assert.deepEqual(outline[28],p[234])
   }else{
    const far=sign===1?28:8,near=sign===1?8:28
    assert.deepEqual(outline[near],p[sign===1?454:234])
    const extent=-sign*across(outline[far])
    assert.ok(extent>55&&extent<59)
    assert.ok(-sign*across(faceOutline(p,100,tilt)[far](.5))>extent)
   }
  }
 }
})

import {faceView,portraitBounds} from './atelier/framing.mjs'
test('Lite frames distant portraits, maintains full closeups and limits magnification',()=>{
 const points=Array.from({length:468},()=>[540,800])
 points[10]=[540,510];points[152]=[540,1090];points[234]=[310,800];points[454]=[770,800]
 const image={width:1080,height:1440}
 const far=faceView(portraitBounds(points),image,393,358)
 assert.ok(far.scale>1.5&&far.scale<1.6)
 assert.equal(far.x,0)
 assert.ok(far.y<0)
 const close=faceView({x:540,y:720,width:750,height:950},image,393,358)
 assert.deepEqual(close,{scale:1,x:0,y:0})
 const tiny=faceView({x:540,y:720,width:130,height:180},image,393,358)
 assert.equal(tiny.scale,2.2)
})
test('Lite softens smoky pigments on shadowed lids while retaining tone in even light',()=>{
 const mocha=preset(looks.findIndex(l=>l[0]==='Mocha Smoke'))
 const pigment=(image,adapt,level)=>capture(features(image,adapt,level).shadeEye,mocha)
   .reduce((n,v,i)=>n+(i%4===3?v:0),0)
 const dim=portrait(75),original=dim.data.slice()
 const full=pigment(dim,false,154),soft=pigment(dim,true,154)
 assert.ok(soft<full*.95&&soft>full*.55)
 assert.equal(pigment(dim,true,64),pigment(dim,false,64))
 const cached=features(dim,true,154).shadeEye
 const off=capture((ctx,s,power)=>cached(ctx,s,power,false),mocha)
 assert.deepEqual(off,capture(features(dim,false,154).shadeEye,mocha))
 assert.deepEqual(dim.data,original)
})

test('Original and Prepared views keep the comparison in place without resizing the original',async()=>{
 const nodes={
  original:{width:1080,height:1440},frame:{clientWidth:393,clientHeight:358,classList:{toggle(){}},style:{setProperty(){}}},
  zoom:{style:{setProperty(key,value){this[key]=value}}},framing:{setAttribute(){},querySelector(){return this}},split:{value:0}
 }
 const preview=await load('preview.js')
 const imports=preview.replace(/^import .*$/gm,'')
 const framing=await load('framing.mjs')
 const init=await dataModule(framing+'\nexport function init(nodes){const document={getElementById:id=>nodes[id]},ResizeObserver=class{observe(){}};'+imports.replaceAll('export ','')+';return prepareView}')
 const setup=init.init(nodes)
 const points=Array.from({length:468},()=>[540,800])
 points[10]=[540,510];points[152]=[540,1090];points[234]=[310,800];points[454]=[770,800]
 const modes=[]
 setup({points},mode=>modes.push(mode))
 const focused=nodes.zoom.style.transform
 assert.equal(nodes.framing.textContent,'Prepared')
 nodes.split.value=50
 nodes.framing.onclick()
 assert.equal(nodes.framing.textContent,'Original')
 assert.equal(nodes.zoom.style.transform,'translate(0px,0px) scale(1)')
 nodes.framing.onclick()
 assert.deepEqual(modes,[false,true])
 assert.equal(nodes.zoom.style.transform,focused)
 assert.equal(nodes.zoom.style['--pos'],'50%')
 assert.deepEqual(nodes.original,{width:1080,height:1440})
 setup(null)
 assert.equal(nodes.framing.hidden,true)
})
