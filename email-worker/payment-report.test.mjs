import {webcrypto} from 'node:crypto';
globalThis.crypto??=webcrypto;
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {paymentLink,validPaymentLink,paymentReport,verifyPaymentReport} from './payment-report.mjs';
const secret='test-only-secret',now=Date.now();
test('payment link is bound to the booking, expiry and signing key',async()=>{
 const url=new URL(await paymentLink('https://mail.example', 'booking123',secret,new Date(now).toISOString(),now));
 assert.equal(await validPaymentLink(url,secret,now),true);
 assert.equal(await validPaymentLink(url,'different',now),false);
 assert.equal(await validPaymentLink(url,secret,now+49*3600000),false);
 url.searchParams.set('booking','other');assert.equal(await validPaymentLink(url,secret,now),false);
});
test('opening link sends nothing; explicit payment report only notifies owner',async()=>{
 const url=await paymentLink('https://mail.example','booking123',secret,new Date(now).toISOString(),now);
 const env={RESEND_API_KEY:secret,ADMIN_EMAIL:'owner@example.com',FROM_EMAIL:'mail@example.com',PAYMENT_REPORT_ENDPOINT:'https://queue.example/payment-report'};
 const original=globalThis.fetch;const sent=[];
 globalThis.fetch=async(url,options)=>{if(String(url).startsWith('https://queue.example'))return new Response('Saved');sent.push(JSON.parse(options.body));return new Response('{}');};
 try{
  const get=await paymentReport(new Request(url),env);assert.equal(get.status,200);assert.match(await get.text(),/I’ve paid/);assert.equal(sent.length,0);
  const post=await paymentReport(new Request(url,{method:'POST'}),env);assert.equal(post.status,200);assert.equal(sent.length,1);assert.deepEqual(sent[0].to,['owner@example.com']);assert.match(sent[0].text,/not proof of payment/);assert.match(await post.text(),/after we verify/);
 }finally{globalThis.fetch=original;}
});

test('read-only verification accepts signed POST only and rejects tampered links',async()=>{
 const url=await paymentLink('https://mail.example','booking1',secret,new Date(now).toISOString(),now);
 assert.equal((await verifyPaymentReport(new Request(url,{method:'POST'}),{RESEND_API_KEY:secret})).status,204);
 assert.equal((await verifyPaymentReport(new Request(url),{RESEND_API_KEY:secret})).status,403);
 assert.equal((await verifyPaymentReport(new Request(url.replace('booking1','booking2'),{method:'POST'}),{RESEND_API_KEY:secret})).status,403);
});
