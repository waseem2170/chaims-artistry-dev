import {looks,preset,proFoundations} from './looks.js?v=atelier54'

const placements={apple:'Round',sweep:'Cheekbone sweep',lifted:'Lifted',sun:'Sun-kissed'}

// One human-readable format for booking notes and the artist's saved look.
// Never interpret arbitrary booking text as editor settings or as an AI prompt.
export function describe(s,service){
 return [
  'Chaims Atelier Lite',service,s.name,'Intensity '+s.strength+'%',
  'Lips '+s.lip+' '+s.finish+' '+s.lipAmount+'%','Lip gloss '+s.gloss+'%',
  'Lip liner '+s.edgeColor+' '+s.edge+'%',
  'Shadow '+(s.design?s.design+' ':'')+[s.inner,s.crease,s.shadow].join('/')+' '+(s.shimmer?'shimmer':'matte')+' '+s.shade+'%',
  'Glitter '+s.glitter+' '+s.glitterAmount+'%','Liner '+s.liner+' '+s.shape+' '+s.width+'%',
  'Lashes '+s.lashes+' '+s.lashStyle+' weight '+s.thickness+'% mascara '+s.lashAmount+'% lower lashes '+s.lowerLashes+'%',
  'Brow pencil '+s.brow+'% gel '+s.gel+'%',
  'Foundation '+(s.coverage?s.foundation+' '+s.coverage+'%':'off'),
  'Blush '+s.blush+' '+s.cheeks+'% ('+placements[s.placement||'sweep']+')',
  'Concealer '+s.concealer+'%','Powder '+s.powder+'%','Bronzer '+s.bronze+'%',
  'Contour '+s.sculpt+'%','Highlight '+s.light+'%',
  ...(s.foundationHex?['Foundation tint '+s.foundationHex]:[]),
  ...(s.glossTint?['Gloss tint '+s.glossTint]:[]),
  ...(s.gelTint?['Brow gel tint '+s.gelTint]:[]),
  ...(s.concealerTint?['Concealer tint '+s.concealerTint]:[]),
  ...(s.powderTint?['Powder tint '+s.powderTint]:[]),
  ...(s.mascaraTint?['Mascara tint '+s.mascaraTint]:[]),
  ...(s.browTint?['Brow tint '+s.browTint]:[]),
  ...(s.highlightTint?['Highlight tint '+s.highlightTint]:[]),
  ...(s.bronzeTint?['Bronzer tint '+s.bronzeTint]:[]),
  ...(s.contourTint?['Contour tint '+s.contourTint]:[]),
  ...(s.spread!=null?['Brush size '+s.spread+'%']:[]),
  ...(s.height!=null?['Blush height '+s.height+'%']:[]),
  ...(s.name==='Matched look'?['Base '+looks[s.index][0]]:[])
 ].join(' · ')
}

const fields=[
 [/^Foundation tint (#[a-f0-9]{6})$/, 'foundationHex'],
 [/^Gloss tint (#[a-f0-9]{6})$/, 'glossTint'],
 [/^Brow gel tint (#[a-f0-9]{6})$/, 'gelTint'],
 [/^Concealer tint (#[a-f0-9]{6})$/, 'concealerTint'],
 [/^Powder tint (#[a-f0-9]{6})$/, 'powderTint'],
 [/^Mascara tint (#[a-f0-9]{6})$/, 'mascaraTint'],
 [/^Brow tint (#[a-f0-9]{6})$/, 'browTint'],
 [/^Highlight tint (#[a-f0-9]{6})$/, 'highlightTint'],
 [/^Bronzer tint (#[a-f0-9]{6})$/, 'bronzeTint'],
 [/^Contour tint (#[a-f0-9]{6})$/, 'contourTint'],
 [/^Brush size (\d+)%$/, 'spread'],
 [/^Blush height (\d+)%$/, 'height'],
 [/^Intensity (\d+)%$/, 'strength'],
 [/^Lips (#[a-f0-9]{6}) (Satin|Matte) (\d+)%$/, 'lip finish lipAmount'],
 [/^Lip gloss (\d+)%$/, 'gloss'],
 [/^Lip liner (#[a-f0-9]{6}) (\d+)%$/, 'edgeColor edge'],
 [/^Shadow (?:(wing|ombré|petal|halo|smudge|spotlight|cut crease|smoke) )?(#[a-f0-9]{6})\/(#[a-f0-9]{6})\/(#[a-f0-9]{6}) (shimmer|matte) (\d+)%$/, 'design inner crease shadow shimmer shade'],
 [/^Glitter (#[a-f0-9]{6}) (\d+)%$/, 'glitter glitterAmount'],
 [/^Liner (#[a-f0-9]{6}) (Classic|Cat eye|Siren) (\d+)%$/, 'liner shape width'],
 [/^Lashes (Natural|Medium|Dramatic|XL) (open|wispy|flared) weight (\d+)% mascara (\d+)% lower lashes (\d+)%$/, 'lashes lashStyle thickness lashAmount lowerLashes'],
 [/^Brow pencil (\d+)% gel (\d+)%$/, 'brow gel'],
 [/^Foundation (\w+|#[a-f0-9]{6}) (\d+)%$/, 'foundation coverage'],
 [/^Blush (#[a-f0-9]{6}) (\d+)% \(([^)]+)\)$/, 'blush cheeks placement'],
 [/^Concealer (\d+)%$/, 'concealer'],[/^Powder (\d+)%$/, 'powder'],
 [/^Bronzer (\d+)%$/, 'bronze'],[/^Contour (\d+)%$/, 'sculpt'],[/^Highlight (\d+)%$/, 'light']
]
export function restore(note){
 if(typeof note!=='string'||note.length>1000)return null
 const line=note.split(/\r?\n/).find(v=>v.startsWith('Atelier · ')||v.startsWith('Chaims Atelier Lite · '))
 if(!line)return null
 const [,service,name,...parts]=line.split(' · ')
 if(!['guest','bridal'].includes(service))return null
 const matched=name==='Matched look'
 const base=matched?parts.find(v=>v.startsWith('Base '))?.slice(5)||'Rose Satin':name
 const index=name==='Custom look'?0:looks.findIndex(([title])=>title===base)
 if(index<0)return null
 const s=preset(index)
 if(name==='Custom look')Object.assign(s,{name,matchId:-1})
 if(matched)Object.assign(s,{name,baseStrength:94,matchId:-1})
 for(const part of parts){
  if(part==='Foundation off'){s.coverage=0;continue}
  for(const [pattern,keys] of fields){
   const match=part.match(pattern)
   if(!match)continue
   String(keys).split(' ').forEach((key,i)=>{
    const value=match[i+1]
    if(!value)return
    if(key==='placement'){
     const shape=Object.keys(placements).find(k=>placements[k]===value)
     if(shape)s.placement=shape
    }else if(key==='foundation'){
     if(proFoundations.includes(value)||value.startsWith("#"))s.foundation=value
    }else if(key==='shimmer')s.shimmer=value==='shimmer'
    else if(/^\d+$/.test(value)){if(+value<=100)s[key]=+value}
    else s[key]=value
   })
  }
 }
 return s
}
