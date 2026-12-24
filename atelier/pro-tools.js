// Named colour families stay consistent as the artist moves between products.
const lips='efb6a8 e1948a c98277 ac675b 884735 65352d 492638 351a21 f48d8c e76372 c74859 ad2036 980d29 7d1221 652539 47132a ed9ba7 c6778f a45176 924663 773556 67344a 591a39 43192f'
const eyes='f9e6d3 f0c69a d5a574 b4744f 966045 753c34 48242a 221720 f2bbc7 d78da9 b85575 98435e 832e54 5b223f 442038 311525 e3d7fa bb92ce 8456a8 51376d 4661af 2e5977 27465a 181f33 c6e2d7 69ab9c 23786a 1e4f4d a6a464 707545 425439 203333'
const ink='000000 241715 3a2019 57382e 865542 563546 58233c 3e1a2e 181533 39225c 293882 152a54 1c4138 13635e 375638 535661'
const skin='f9d4b8 edbf9b dbab84 c58864 b67852 a26543 905039 704030 f2bab2 d19481 bf8978 a97463 935844 84483a 693833 472822'
const pearl='fff5e3 ffe9b6 ffc17a efa253 fac1a6 f6a99b f49db8 e9a0db f5f4ff d7e3ff be9bfc 9985cb a4cfed 85d5cc ccd899 c39b63'
const palettes={
 lip:lips,edgeColor:lips,inner:pearl+' '+eyes.split(' ').slice(0,8).join(' '),crease:eyes,shadow:eyes,
 glitter:pearl,liner:ink,mascaraTint:ink,browTint:'15100e 241c19 392a24 51342b 714532 815545 965a37 b08a62 352f2d 51463c 665d50 8f806b',
 blush:'f5b5a5 e99585 db9070 f98268 e8664f bf6757 cb8272 ae5649 edb8bc dd89a0 d96685 bc5775 a94466 8c3950 9b5268 843058',
 bronzeTint:skin,contourTint:skin,highlightTint:pearl
}
const fallback={browTint:'#302420',mascaraTint:'#000000',bronzeTint:'#d59673',contourTint:'#ab6853',highlightTint:'#ffdeb9'}
const panels={
 Lips:['Lipstick','Lip liner'],
 Eyes:['Eyeshadow','Glitter','Liner','Lashes','Brows'],
 Face:['Foundation','Blush','Bronzer','Contour','Highlight']
}
export function artistTools(parent,tab,product,currentLook,{el,button,switcher,range,choices,edit,blushPicker,complexion}){
 const s=currentLook()
 switcher(parent,panels[tab])
 function palette(key,label,amount){
  const current=s[key]||fallback[key]
  const title=el(parent,'div','','pigmentLabel')
  el(title,'span',label)
  const custom=el(title,'label',current.toUpperCase())
  const picker=el(custom,'input')
  picker.type='color';picker.value=current
  picker.setAttribute('aria-label','Custom '+label.toLowerCase())
  const swatches=el(parent,'div','','pigments')
  swatches.setAttribute('role','group');swatches.setAttribute('aria-label',label)
  const select=hex=>{
   const patch={[key]:hex}
   if(!currentLook()[amount])patch[amount]=55
   if(amount==='lashAmount'&&!currentLook().thickness)patch.thickness=50
   edit(patch)
  }
  picker.onchange=()=>select(picker.value)
  const shades=new Set(palettes[key].split(' ').map(c=>'#'+c))
  if(s[key])shades.add(s[key])
  for(const hex of shades){
   const b=button(swatches,'',()=>select(hex),s[key]===hex)
   b.style.setProperty('--c',hex)
   b.title=label+' '+hex
   b.setAttribute('aria-label',b.title)
  }
 }
 const slider=(key,label)=>range(parent,key,label)
 switch(product){
  case 'Lipstick':
   palette('lip','Lip colour','lipAmount')
   slider('lipAmount','Lipstick')
   slider('gloss','Lip gloss')
   choices(parent,'finish',{Matte:'Matte',Satin:'Satin'})
   break
  case 'Lip liner':
   palette('edgeColor','Lip liner','edge')
   slider('edge','Definition')
   break
  case 'Eyeshadow':
   slider('shade','Intensity')
   choices(parent,'shimmer',{Matte:false,Shimmer:true})
   choices(parent,'design',{Petal:'petal',Halo:'halo',Wing:'wing',Smoke:'smoke','Cut crease':'cut crease',Ombré:'ombré'})
   palette('shadow','Outer corner','shade')
   palette('crease','Crease','shade')
   palette('inner','Inner lid','shade')
   break
  case 'Glitter':
   palette('glitter','Glitter','glitterAmount')
   slider('glitterAmount','Intensity')
   break
  case 'Liner':
   palette('liner','Eyeliner','width')
   choices(parent,'shape',{Classic:'Classic','Cat eye':'Cat eye',Siren:'Siren'})
   slider('width','Thickness')
   break
  case 'Lashes':
   choices(parent,'lashes',{Natural:'Natural',Medium:'Medium',Dramatic:'Dramatic',XL:'XL'})
   choices(parent,'lashStyle',{Wispy:'wispy','Open eye':'open',Flared:'flared'})
   palette('mascaraTint','Mascara','lashAmount')
   slider('thickness','Lash weight')
   slider('lashAmount','Mascara')
   slider('lowerLashes','Lower lashes')
   break
  case 'Brows':
   palette('browTint','Brow pencil','brow')
   slider('brow','Brow pencil')
   slider('gel','Brow gel')
   break
  case 'Foundation':
   complexion(parent)
   slider('concealer','Concealer')
   slider('powder','Powder')
   break
  case 'Blush':
   palette('blush','Blush','cheeks')
   blushPicker(parent)
   slider('cheeks','Intensity')
   slider('spread','Brush size')
   slider('height','Placement height')
   break
  case 'Bronzer':
   palette('bronzeTint','Bronzer','bronze')
   slider('bronze','Warmth')
   break
  case 'Contour':
   palette('contourTint','Contour','sculpt')
   slider('sculpt','Definition')
   break
  case 'Highlight':
   palette('highlightTint','Highlighter','light')
   slider('light','Glow')
   break
 }
}
