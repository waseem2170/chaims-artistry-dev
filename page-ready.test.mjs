import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import vm from 'node:vm';
const source=await readFile(new URL('./assets/page-ready.js',import.meta.url),'utf8');
function fixture(search=''){
 const states=new Set(),handlers={},imageStates=new Set(),skip={disabled:true,textContent:'Loading…'};let resolveDecode,resolveFonts;
 const decodePromise=new Promise(resolve=>resolveDecode=resolve);
 const image={complete:false,naturalWidth:0,classList:{add:value=>imageStates.add(value)},addEventListener:(name,fn)=>handlers[name]=fn,decode:()=>decodePromise};
 const fontPromise=new Promise(resolve=>resolveFonts=resolve),window={dispatchEvent:()=>{}};
 const document={documentElement:{classList:{add:v=>states.add(v),remove:v=>states.delete(v)}},readyState:'complete',images:[image],body:{querySelectorAll:()=>[]},querySelector:selector=>selector==='.intro-skip'?skip:null,fonts:{load:()=>fontPromise}};
 vm.runInNewContext(source,{document,window,location:{search},URLSearchParams,Promise,Set,Image:class{},getComputedStyle:()=>({backgroundImage:'none'}),matchMedia:()=>({matches:false}),setTimeout,clearTimeout,Event});
 return {window,states,imageStates,skip,load:()=>{image.complete=true;image.naturalWidth=100;handlers.load();},decode:()=>resolveDecode(),fonts:()=>resolveFonts(),fail:()=>{image.complete=true;handlers.error();}};
}
test('intro cannot exit until image pixels are decoded and fonts have settled',async()=>{const f=fixture();assert.ok(f.states.has('page-loading'));assert.equal(f.skip.disabled,true);f.load();await Promise.resolve();f.fonts();await Promise.resolve();assert.ok(f.states.has('page-loading'),'image loading alone does not finish decoding');f.decode();await f.window.pageVisualsReady;assert.ok(f.states.has('page-visuals-ready'));assert.ok(!f.states.has('page-loading'));assert.equal(f.skip.disabled,false);assert.ok(f.imageStates.has('artwork-decoded'));});
test('broken images settle without an endless intro; email returns do not hide the booking form',async()=>{const f=fixture('?emailSignIn=1');assert.ok(!f.states.has('page-loading'));f.fonts();f.fail();await f.window.pageVisualsReady;assert.ok(f.imageStates.has('artwork-unavailable'));assert.equal(f.skip.disabled,false);});
