import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {belgiumTime,availableStarts,lockIds} from './assets/schedule.mjs';
const source=await readFile(new URL('./assets/firebase-booking.js',import.meta.url),'utf8');
const method=source.slice(source.indexOf('watchMonthAvailability:')+'watchMonthAvailability:'.length,source.indexOf('\n watchClosedDates:')).trim().replace(/,$/,'');
test('month stream waits for both sources and immediately reflects new occupied hours',()=>{
 const listeners=[],stopped=[];let emitted=[];
 const watch=Function('onSnapshot','collection','db','query','where','belgiumTime','return ('+method+')')((target,next,error)=>{listeners.push({target,next,error});const i=listeners.length-1;return ()=>stopped.push(i);},(_,name)=>name,{},(...args)=>args,(...args)=>args,belgiumTime);
 const stop=watch('2026-12',(closures,occupied)=>emitted.push({closures,occupied}),()=>{});
 listeners[0].next({docs:[]});assert.equal(emitted.length,0);
 const date='2026-12-18',now=Date.parse('2026-12-10T12:00Z');
 const ids=lockIds(belgiumTime(date,9),660);
 listeners[1].next({docs:ids.map(id=>({id}))});assert.equal(emitted.length,1);
 assert.equal(availableStarts(date,emitted.at(-1).occupied,now,60).length,0);
 listeners[1].next({docs:[]});assert.equal(availableStarts(date,emitted.at(-1).occupied,now,60).length,11);
 stop();assert.deepEqual(stopped,[0,1]);
});
