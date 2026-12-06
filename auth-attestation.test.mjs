import test from 'node:test';
import assert from 'node:assert/strict';
import {withAuthAttestation,authErrorCode} from './assets/auth-attestation.mjs';
const failure=code=>Object.assign(Error('rejected'),{code});
test('email verification waits for App Check before using the code',async()=>{
 let ready;const gate=new Promise(resolve=>ready=resolve);const order=[];
 const result=withAuthAttestation(async()=>{order.push('verify');return 'signed in';},async force=>{order.push(force?'fresh':'cached');await gate;});
 assert.deepEqual(order,['cached']);ready();assert.equal(await result,'signed in');assert.deepEqual(order,['cached','verify']);
});
test('invalid App Check rejection including SDK trailing period refreshes once then succeeds',async()=>{
 const checks=[];let calls=0;
 assert.equal(await withAuthAttestation(async()=>{if(++calls===1)throw failure('auth/firebase-app-check-token-is-invalid.');return 'ok';},async force=>checks.push(force)),'ok');
 assert.deepEqual(checks,[false,true]);assert.equal(calls,2);
});
test('provider failure receives one forced refresh and never calls auth without a token',async()=>{
 let calls=0;const checks=[];
 await assert.rejects(withAuthAttestation(async()=>calls++,async force=>{checks.push(force);throw failure('auth/security-check-unavailable');}),/rejected/);
 assert.equal(calls,0);assert.deepEqual(checks,[false,true]);
});
test('email code failures are never retried or described as security failures',async()=>{
 let calls=0;const checks=[];
 await assert.rejects(withAuthAttestation(async()=>{calls++;throw failure('auth/invalid-action-code');},async force=>checks.push(force)),/rejected/);
 assert.equal(calls,1);assert.deepEqual(checks,[false]);
 assert.equal(authErrorCode('auth/firebase-app-check-token-is-invalid.'),'auth/firebase-app-check-token-is-invalid');
});
test('a persistent security rejection stops after one retry',async()=>{
 let calls=0;
 await assert.rejects(withAuthAttestation(async()=>{calls++;throw failure('auth/firebase-app-check-token-is-invalid.');},async()=>{}),/rejected/);
 assert.equal(calls,2);
});
