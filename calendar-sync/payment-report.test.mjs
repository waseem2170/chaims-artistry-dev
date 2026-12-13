import {webcrypto} from 'node:crypto';globalThis.crypto??=webcrypto;
import test from 'node:test';import assert from 'node:assert/strict';
import {recordPaymentReport} from './payment-report.mjs';import {paymentLink,verifyPaymentReport} from '../email-worker/payment-report.mjs';
async function scenario(status,recorded=false,version='2026-12-13T10:00:00Z'){
 const now=new Date().toISOString(),url=await paymentLink('https://queue.example','booking1','test',now);
 const calls=[],original=globalThis.fetch;
 globalThis.fetch=async(url,options)=>{if(String(url).includes('/payment-link/verify'))return verifyPaymentReport(new Request(url,options),{RESEND_API_KEY:'test'});calls.push({url,options});return options.method==='PATCH'?new Response('{}'):Response.json({updateTime:version,fields:{status:{stringValue:status},createdAt:{timestampValue:now},...(recorded?{paymentReportedAt:{timestampValue:now}}:{})}});};
 try{return {response:await recordPaymentReport(new Request(url,{method:'POST'}),{RESEND_API_KEY:'different-calendar-key',FIREBASE_PROJECT_ID:'test',FIRESTORE_SYNC_SERVICE_ACCOUNT:'fixture'},async()=> 'fixture-token'),calls};}finally{globalThis.fetch=original;}
}
test('report works with different sending keys and writes only paymentReportedAt with a concurrency check',async()=>{const {response,calls}=await scenario('pending_payment');assert.equal(response.status,200);assert.equal(calls.length,2);const write=calls[1];assert.match(write.url,/currentDocument.updateTime=/);assert.deepEqual(Object.keys(JSON.parse(write.options.body).fields),['paymentReportedAt']);});
test('confirmed or declined bookings cannot be changed',async()=>{for(const status of ['confirmed','declined']){const {response,calls}=await scenario(status);assert.equal(response.status,409);assert.equal(calls.length,1);}});
test('repeated reports preserve the first report timestamp',async()=>{const {response,calls}=await scenario('pending_payment',true);assert.equal(response.status,200);assert.equal(calls.length,1);});
test('unsigned requests never access the database',async()=>{let called=false;const response=await recordPaymentReport(new Request('https://queue.example/payment-report?booking=x',{method:'POST'}),{RESEND_API_KEY:'test'},async()=>{called=true;});assert.equal(response.status,403);assert.equal(called,false);});
