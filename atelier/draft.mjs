import {describe,restore} from './recipe.mjs?v=atelier51'
import {preset} from './looks.js?v=atelier48'

// The fragment travels with the link, never in the HTTP request.
export function draftCode(recipe){
 const bytes=new TextEncoder().encode(recipe)
 return 'CA1-'+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function draftLink(recipe){
 const url=new URL('../admin.html',import.meta.url)
 url.hash='draft='+draftCode(recipe)
 return url.href
}
export function readDraft(value){
 if(typeof value!=='string'||value.length>2400)return null
 const code=value.trim().split('#draft=').at(-1)
 if(!/^CA1-[\w-]{1,2048}$/.test(code))return null
 try{
  const raw=atob(code.slice(4).replaceAll('-','+').replaceAll('_','/'))
  const recipe=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(raw,c=>c.charCodeAt(0)))
  const look=restore(recipe)
  if(look&&describe(look,recipe.split(' · ')[1])===recipe&&draftCode(recipe)===code)return recipe
 }catch{}
 return null
}
export async function matchPhoto(file){
 const {photo}=await import('./photo.js?v=atelier51')
 const {match}=await import('./inspiration.js?v=atelier51')
 const c=await photo(file,'reference')
 try{
  return {...preset(0),...await match(c),finish:'Satin',gloss:72,name:'Matched look',matchId:-1,strength:50,baseStrength:94}
 }finally{c.width=c.height=0}
}
