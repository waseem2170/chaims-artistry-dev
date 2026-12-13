import {recordPaymentReport} from './payment-report.mjs';
import {recentBookingChanges,scheduledTasks} from './changes.mjs';
import {deliverNotifications} from './notifications.mjs';
import {busyDays,mergeBusy,fetchBusyEvents,BUSY_SOURCE} from './busy.mjs';
import {dateKey} from '../assets/schedule.mjs';
import {blockedBooking} from '../assets/vacation.mjs';
import {expiredHold,holdQuery,holdCursor,expiryLocks} from './hold-expiry.mjs';
import {bookingQuery,pendingQuery,nextCursor} from './discovery.mjs';
import {processBooking} from './core.mjs';
import {calendarEvents} from '../email-worker/worker.mjs';
const enc=new TextEncoder();
const b64=b=>btoa(String.fromCharCode(...b)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
async function token(json,scope){const key=JSON.parse(json),iat=Math.floor(Date.now()/1000),head=b64(enc.encode(JSON.stringify({alg:'RS256',typ:'JWT'}))),body=b64(enc.encode(JSON.stringify({iss:key.client_email,scope,aud:'https://oauth2.googleapis.com/token',iat,exp:iat+3600}))),pem=key.private_key.replace(/-----[^-]+-----|\s/g,'');const imported=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(pem),c=>c.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);const sig=b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',imported,enc.encode(head+'.'+body))));const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:head+'.'+body+'.'+sig})});if(!r.ok)throw Error('Credential rejected');return (await r.json()).access_token;}
const decode=v=>v.stringValue??v.booleanValue??(v.integerValue!==undefined?Number(v.integerValue):v.timestampValue??(v.arrayValue?(v.arrayValue.values||[]).map(decode):v.mapValue?Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,v])=>[k,decode(v)])):null));
const fields=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?{integerValue:String(v)}:{stringValue:String(v)}]));
export async function run(env){
 if(env.SYNC_VALIDATE_ONLY==='true'){
  const db=await token(env.FIRESTORE_SYNC_SERVICE_ACCOUNT,'https://www.googleapis.com/auth/datastore');
  const cal=await token(env.GOOGLE_CALENDAR_SERVICE_ACCOUNT,'https://www.googleapis.com/auth/calendar.events.readonly');
  const d=await fetch(`https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/calendarSyncHealth/connection`,{headers:{Authorization:'Bearer '+db}});
  if(!d.ok&&d.status!==404)throw Error('Database connection rejected '+d.status);
  const c=await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(env.GOOGLE_CALENDAR_ID)}/events?maxResults=1`,{headers:{Authorization:'Bearer '+cal}});
  if(!c.ok)throw Error('Calendar connection rejected '+c.status);
  console.info('Calendar sync connection check passed; no bookings changed or emails sent.');
  return;
 }
 if(env.SYNC_ENABLED!=='true')return;
 const testMode=env.SYNC_MODE==='dev';
 const expiryOnly=!testMode&&env.EXPIRE_UNPAID_HOLDS==='true'&&env.SYNC_TASK==='expire';
 if(!testMode&&env.SYNC_MODE!=='bookings')throw Error('Unknown sync mode');
 const ids=(env.TEST_BOOKING_IDS||'').split(',').map(s=>s.trim()).filter(Boolean),emails=new Set((env.TEST_RECIPIENTS||'').split(',').map(s=>s.trim().toLowerCase()));
 if(testMode&&(!ids.length||ids.length>20||ids.some(id=>!/^\w{1,100}$/.test(id))||!emails.size))throw Error('DEV allowlists required');
 const dbToken=await token(env.FIRESTORE_SYNC_SERVICE_ACCOUNT,'https://www.googleapis.com/auth/datastore'),calToken=await token(env.GOOGLE_CALENDAR_SERVICE_ACCOUNT,'https://www.googleapis.com/auth/calendar.events.readonly');
 const base=`https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`,name=path=>base.slice(base.indexOf('projects/'))+'/'+path;
 async function request(url,options={}){const r=await fetch(url,{...options,headers:{Authorization:'Bearer '+dbToken,'Content-Type':'application/json'}});if(!r.ok)throw Error('Database operation failed '+r.status);return r.json();}
 async function read(path){const r=await fetch(base+'/'+path,{headers:{Authorization:'Bearer '+dbToken}});if(r.status===404)return null;if(!r.ok)throw Error('Database read failed');const d=await r.json();return {data:Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,decode(v)])),version:d.updateTime};}
 async function transactionalRead(paths,transaction){const response=await request(base+':batchGet',{method:'POST',body:JSON.stringify({documents:paths.map(name),transaction})});return new Map(response.map(d=>[d.found?.name||d.missing,d.found?Object.fromEntries(Object.entries(d.found.fields||{}).map(([k,v])=>[k,decode(v)])):null]));}

 // Import busy periods independently of appointment rescheduling. Only complete
 // Calendar reads may replace the previous snapshot; API failures retain blocks.
 if(!testMode&&!expiryOnly&&env.SYNC_BUSY_EVENTS==='true'){
  try{
  const from=dateKey(),until=dateKey(new Date(Date.now()+366*86400000));
  const desired=busyDays(await fetchBusyEvents(env.GOOGLE_CALENDAR_ID,calToken,from,until),env.FIREBASE_PROJECT_ID,from,until);
  const fingerprint=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify({from,until,days:[...desired].sort(([a],[b])=>a.localeCompare(b))})))));
  const previous=await read('calendarSyncHealth/busy');
  if(previous?.data.fingerprint!==fingerprint){
  const rows=await request(base+':runQuery',{method:'POST',body:JSON.stringify({structuredQuery:{from:[{collectionId:'closedDates'}]}})});
  const existing=new Map(rows.filter(r=>r.document).map(r=>[r.document.name.split('/').at(-1),Object.fromEntries(Object.entries(r.document.fields||{}).map(([k,v])=>[k,decode(v)]))]));
  const dates=[...new Set([...desired.keys(),...[...existing].filter(([,d])=>d.blocks?.[BUSY_SOURCE]).map(([date])=>date)])].filter(date=>JSON.stringify(existing.get(date)?.blocks?.[BUSY_SOURCE]||[])!==JSON.stringify(desired.get(date)||[]));
  const encode=v=>Array.isArray(v)?{arrayValue:{values:v.map(encode)}}:v&&typeof v==='object'?{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]))}}:typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?{integerValue:String(v)}:{stringValue:v};
  for(let offset=0;offset<dates.length;offset+=400){
   const batch=dates.slice(offset,offset+400),{transaction}=await request(base+':beginTransaction',{method:'POST',body:'{}'});
   try{
    const docs=await transactionalRead(batch.map(d=>'closedDates/'+d),transaction),writes=[];
    for(const date of batch){const merged=mergeBusy(docs.get(name('closedDates/'+date)),desired.get(date));writes.push(merged?{update:{name:name('closedDates/'+date),fields:encode(merged).mapValue.fields}}:{delete:name('closedDates/'+date)});}
    await request(base+':commit',{method:'POST',body:JSON.stringify({transaction,writes})});
   }catch(error){await request(base+':rollback',{method:'POST',body:JSON.stringify({transaction})}).catch(()=>{});throw error;}
  }
  await request(base+'/calendarSyncHealth/busy',{method:'PATCH',body:JSON.stringify({fields:fields({updatedAt:new Date().toISOString(),through:until,days:desired.size,fingerprint})})});
  }
  }catch{console.error('Busy calendar import failed; existing blocks retained and appointment sync continues');}
 }
 const cache=new Map();
 let cursorBefore=null,cursorAfter=null,changesThrough=null;
 if(!testMode&&!expiryOnly){
  const checkpoint=await read('calendarSyncHealth/scan');cursorBefore=checkpoint?.data||null;
  const result=await request(base+':runQuery',{method:'POST',body:JSON.stringify({structuredQuery:bookingQuery(Date.now(),cursorBefore)})});
  const docs=result.filter(x=>x.document).map(x=>x.document);cursorAfter=nextCursor(docs);
  ids.length=0;
  for(const d of docs){const id=d.name.split('/').at(-1),data=Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,decode(v)]));if(data.status==='confirmed'){ids.push(id);cache.set(id,{data,version:d.updateTime});}}
  try{
   const checkpoint=await read('calendarSyncHealth/changes'),through=new Date().toISOString();
   const changed=await recentBookingChanges(env.GOOGLE_CALENDAR_ID,calToken,env.FIREBASE_PROJECT_ID,checkpoint?.data.through);
   ids.unshift(...changed.filter(id=>!ids.includes(id)));changesThrough=through;
  }catch{console.error('Recent-change feed unavailable; rolling booking scan retained');}
  const pending=await request(base+':runQuery',{method:'POST',body:JSON.stringify({structuredQuery:pendingQuery()})});
  for(const item of pending){const id=item.document?.name.split('/').at(-1);if(id&&!ids.includes(id))ids.push(id);}
 }
 const io={
 readBooking:async id=>{const d=cache.get(id)||await read('bookings/'+id);if(!d)return null;if(testMode&&(d.data.calendarSyncTest!==true||!emails.has(d.data.email?.toLowerCase())))throw Error('Booking is not an authorised DEV test');return {...d.data,_version:d.version};},
 readEvent:async id=>{const b=await io.readBooking(id),[event]=await calendarEvents(b,id,env.FIREBASE_PROJECT_ID);const r=await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(env.GOOGLE_CALENDAR_ID)}/events/${event.id}`,{headers:{Authorization:'Bearer '+calToken}});if(r.status===404)return null;if(!r.ok)throw Error('Calendar read failed');return r.json();},
 report:async(id,message)=>{await request(base+'/calendarSyncErrors/'+id,{method:'PATCH',body:JSON.stringify({fields:fields({message,at:new Date().toISOString()})})});},
 apply:async(id,booking,plan,etag)=>{
 const {transaction}=await request(base+':beginTransaction',{method:'POST',body:'{}'});
 try{const keys=[...new Set([...plan.oldLocks,...plan.newLocks])],paths=['bookings/'+id,'closedDates/'+plan.date,'calendarSyncOutbox/'+id,...keys.map(k=>'timeLocks/'+k)],docs=await transactionalRead(paths,transaction),current=docs.get(name('bookings/'+id));
 if(!current||current.status!=='confirmed'||current.startAt!==booking.startAt||current.email!==booking.email||(testMode&&current.calendarSyncTest!==true))throw Error('Booking changed; retry');
 if(docs.get(name('calendarSyncOutbox/'+id))?.state==='pending')throw Error('Previous customer email still pending');
 if(plan.status==='confirmed'&&blockedBooking(docs.get(name('closedDates/'+plan.date)),{...current,hour:plan.hour}))throw Error('Vacation conflict');
 for(const k of plan.newLocks){const lock=docs.get(name('timeLocks/'+k));if(lock&&lock.bookingId!==id)throw Error('Time already occupied');}
 const update={status:plan.status,date:plan.date,hour:plan.hour,calendarSyncEtag:etag||'',calendarSyncAt:new Date().toISOString()},f=fields(update);f.startAt={timestampValue:plan.startAt};
 const writes=[{update:{name:name('bookings/'+id),fields:f},updateMask:{fieldPaths:[...Object.keys(update),'startAt']}}];
 for(const k of plan.oldLocks)if(!plan.newLocks.includes(k)&&docs.get(name('timeLocks/'+k))?.bookingId===id)writes.push({delete:name('timeLocks/'+k)});
 for(const k of plan.newLocks)writes.push({update:{name:name('timeLocks/'+k),fields:fields({bookingId:id,hour:Number(k)})}});
 writes.push({update:{name:name('calendarSyncOutbox/'+id),fields:fields({notificationVersion:2,previousStartAt:current.startAt,state:'pending',kind:plan.status==='declined'?'declined':'reschedule',key:crypto.randomUUID(),createdAt:new Date().toISOString(),snapshot:JSON.stringify({...current,...update,startAt:plan.startAt})})}});
 await request(base+':commit',{method:'POST',body:JSON.stringify({transaction,writes})});cache.delete(id);
 }catch(e){await request(base+':rollback',{method:'POST',body:JSON.stringify({transaction})}).catch(()=>{});throw e;}
 }
 };
 async function expire(id){
 const {transaction}=await request(base+':beginTransaction',{method:'POST',body:'{}'});
 try{
  const initial=await transactionalRead(['bookings/'+id],transaction),current=initial.get(name('bookings/'+id));
  if(!expiredHold(current)){await request(base+':rollback',{method:'POST',body:JSON.stringify({transaction})});return false;}
  const keys=expiryLocks(current),docs=await transactionalRead(['calendarSyncOutbox/'+id,...keys.map(k=>'timeLocks/'+k)],transaction);
  if(docs.get(name('calendarSyncOutbox/'+id))?.state==='pending')throw Error('Previous customer email still pending');
  const at=new Date().toISOString(),update={status:'declined',cancellationReason:'unpaid_hold_expired',holdExpiredAt:at};
  const writes=[{update:{name:name('bookings/'+id),fields:fields(update)},updateMask:{fieldPaths:Object.keys(update)}}];
  for(const k of keys)if(docs.get(name('timeLocks/'+k))?.bookingId===id)writes.push({delete:name('timeLocks/'+k)});
  writes.push({update:{name:name('calendarSyncOutbox/'+id),fields:fields({state:'pending',kind:'expired',key:crypto.randomUUID(),createdAt:at,snapshot:JSON.stringify({...current,...update})})}});
  await request(base+':commit',{method:'POST',body:JSON.stringify({transaction,writes})});cache.delete(id);return true;
 }catch(e){await request(base+':rollback',{method:'POST',body:JSON.stringify({transaction})}).catch(()=>{});throw e;}
 }
 async function deliver(id){const out=await read('calendarSyncOutbox/'+id);if(!out||out.data.state!=='pending')return;const b=await io.readBooking(id);if(!b)return;const o=out.data;if(Date.now()-Date.parse(o.createdAt)>23*3600000){await io.report(id,'Email retry window expired; review delivery before retrying');await request(base+'/calendarSyncOutbox/'+id+'?currentDocument.updateTime='+encodeURIComponent(out.version)+'&updateMask.fieldPaths=state',{method:'PATCH',body:JSON.stringify({fields:fields({state:'review'})})});return;}
 let version=out.version;
 await deliverNotifications(o,b,id,env,async(key,payload)=>{
  const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify(payload)});
  if(!r.ok)throw Error('Email provider rejected delivery');
 },async(field)=>{
  const saved=await request(base+'/calendarSyncOutbox/'+id+'?currentDocument.updateTime='+encodeURIComponent(version)+'&updateMask.fieldPaths='+field,{method:'PATCH',body:JSON.stringify({fields:fields({[field]:new Date().toISOString()})})});
  version=saved.updateTime;
 });
 await request(base+'/calendarSyncOutbox/'+id+'?currentDocument.updateTime='+encodeURIComponent(version)+'&updateMask.fieldPaths=state&updateMask.fieldPaths=sentAt',{method:'PATCH',body:JSON.stringify({fields:fields({state:'sent',sentAt:new Date().toISOString()})})});
 }
 let scanFailed=false;
 for(const id of ids){try{await deliver(id);const outcome=await processBooking(io,id,env.FIREBASE_PROJECT_ID,Date.now());console.info('Calendar sync booking '+id+': '+outcome);if(outcome==='conflict')scanFailed=true;await deliver(id);}catch(error){scanFailed=true;console.error('Calendar sync failed for booking '+id);await io.report(id,'Sync failed; check credentials and retry. No automatic cancellation was inferred.');}}
 if(expiryOnly){
  const checkpoint=await read('calendarSyncHealth/holdExpiry');
  const result=await request(base+':runQuery',{method:'POST',body:JSON.stringify({structuredQuery:holdQuery(Date.now(),checkpoint?.data)})});
  const docs=result.filter(x=>x.document).map(x=>x.document);
  for(const d of docs){const id=d.name.split('/').at(-1);try{if(await expire(id))await deliver(id);}catch{await io.report(id,'Unpaid hold expiry failed; retry on next scan.');}}
  await request(base+'/calendarSyncHealth/holdExpiry',{method:'PATCH',body:JSON.stringify({fields:fields(holdCursor(docs))})});
 }
 if(changesThrough&&!scanFailed)await request(base+'/calendarSyncHealth/changes',{method:'PATCH',body:JSON.stringify({fields:fields({through:changesThrough})})});
 if(cursorAfter&&(cursorAfter.name!==(cursorBefore?.name||'')||cursorAfter.startAt!==(cursorBefore?.startAt||'')))await request(base+'/calendarSyncHealth/scan',{method:'PATCH',body:JSON.stringify({fields:fields(cursorAfter)})});
}
export default {fetch:(request,env)=>new URL(request.url).pathname==='/payment-report'?recordPaymentReport(request,env,token):new Response('Not found',{status:404}),scheduled:(controller,env,ctx)=>{for(const task of scheduledTasks(controller.scheduledTime)){if(task==='expire'&&env.EXPIRE_UNPAID_HOLDS!=='true')continue;ctx.waitUntil(run({...env,SYNC_TASK:task}));}}};
