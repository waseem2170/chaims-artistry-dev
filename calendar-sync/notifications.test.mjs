import test from 'node:test';import assert from 'node:assert/strict';
import {deliverNotifications} from './notifications.mjs';
const b={email:'customer@example.com',name:'Test Customer',startAt:'2026-12-20T10:00:00Z',address:'Test address',reservationFee:2000,people:[{makeup:'guest'}],durationMinutes:60};
const env={ADMIN_EMAIL:'owner@example.com',FROM_EMAIL:'sender@example.com'};
const out=()=>({kind:'reschedule',notificationVersion:2,key:'stable',previousStartAt:'2026-12-19T10:00:00Z',snapshot:JSON.stringify(b)});
test('calendar update notifies both recipients with separate keys and accurate wording',async()=>{const sent=[],o=out();await deliverNotifications(o,b,'booking1',env,async(key,payload)=>sent.push({key,payload}),async(field)=>o[field]='now');assert.equal(sent.length,2);assert.equal(sent[0].key,'calendar-sync-stable');assert.equal(sent[1].key,'calendar-sync-owner-stable');assert.deepEqual(sent[1].payload.to,['owner@example.com']);assert.match(sent[0].payload.html,/Your appointment has been updated/);assert.match(sent[1].payload.html,/Previous time/);assert.match(sent[1].payload.text,/accepted by our email provider/);assert.equal(sent[0].payload.attachments.length,1);});
test('owner failure retries owner only after customer acceptance was saved',async()=>{const o=out(),sent=[];await assert.rejects(deliverNotifications(o,b,'booking1',env,async(key)=>{sent.push(key);if(key.includes('owner'))throw Error('offline');},async(field)=>o[field]='now'));await deliverNotifications(o,b,'booking1',env,async(key)=>sent.push(key),async(field)=>o[field]='now');assert.equal(sent.filter(k=>k==='calendar-sync-stable').length,1);assert.equal(sent.filter(k=>k==='calendar-sync-owner-stable').length,2);});
test('customer failure does not falsely tell owner customer notification was accepted',async()=>{const sent=[];await assert.rejects(deliverNotifications(out(),b,'booking1',env,async(key)=>{sent.push(key);throw Error('offline');},async()=>{}));assert.deepEqual(sent,['calendar-sync-stable']);});
test('legacy pending entries keep original payload and do not send unexpected owner emails',async()=>{const o=out();delete o.notificationVersion;const sent=[];await deliverNotifications(o,b,'booking1',env,async(k,p)=>sent.push(p),async()=>{});assert.equal(sent.length,1);assert.match(sent[0].html,/Let’s find another time/);});
test('a changed recipient stops delivery',async()=>{await assert.rejects(deliverNotifications(out(),{...b,email:'other@example.com'},'booking1',env,async()=>assert.fail(),async()=>{}),/Booking email changed/);});
test('successive changes show distinct Belgian times in subject, preview and calendar',async()=>{
 const messages=[];
 for(const hour of ['09','13']){
  const snapshot={...b,startAt:'2026-12-18T'+hour+':00:00Z'};
  await deliverNotifications({...out(),key:hour,snapshot:JSON.stringify(snapshot)},b,'booking1',env,
   async(_,payload)=>messages.push(payload),async()=>{});
 }
 assert.match(messages[0].subject,/New time: 10:00/);
 assert.match(messages[2].subject,/New time: 14:00 · Fri, 18 Dec 2026/);
 assert.match(messages[3].subject,/14:00/);
 for(const body of [messages[2].html,messages[2].text]){
  assert.match(body,/Your new appointment time is 14:00/);
  assert.doesNotMatch(body,/10:00/);
 }
 assert.match(Buffer.from(messages[2].attachments[0].content,'base64').toString(),/DTSTART:20261218T130000Z/);
});
