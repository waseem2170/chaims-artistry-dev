import test from 'node:test';
import assert from 'node:assert/strict';
import {createEmailSend} from './assets/email-send.mjs';
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
test('first activation waits for setup and repeated activations send one email',async()=>{
 const setup=deferred(),delivery=deferred();let calls=0,time=100;
 const sender=createEmailSend({ready:()=>setup.promise,send:()=>{calls++;return delivery.promise;},now:()=>time});
 const first=sender.submit('client@example.com',{date:'2026-12-20',hour:11});
 assert.equal(sender.pending,true);assert.equal(calls,0);
 assert.equal(await sender.submit('client@example.com'),false);
 setup.resolve();await Promise.resolve();assert.equal(calls,1);
 assert.equal(await sender.submit('client@example.com'),false);
 delivery.resolve();assert.equal(await first,true);assert.equal(sender.pending,false);assert.equal(sender.retryAt,30100);
 assert.equal(await sender.submit('client@example.com'),false);assert.equal(calls,1);
 time=30101;assert.equal(await sender.submit('client@example.com'),true);assert.equal(calls,2);
});
test('failed setup and failed delivery permit an immediate retry',async()=>{
 let failSetup=true,failDelivery=true,calls=0;
 const sender=createEmailSend({ready:async()=>{if(failSetup)throw Error('setup');},send:async()=>{calls++;if(failDelivery)throw Error('network');},now:()=>100});
 await assert.rejects(sender.submit('client@example.com'),/setup/);assert.equal(sender.retryAt,0);assert.equal(sender.pending,false);
 failSetup=false;await assert.rejects(sender.submit('client@example.com'),/network/);assert.equal(sender.retryAt,0);assert.equal(sender.pending,false);
 failDelivery=false;assert.equal(await sender.submit('client@example.com'),true);assert.equal(calls,2);
});
test('the exact first email and selection survive delayed setup',async()=>{
 const setup=deferred();let received;
 const sender=createEmailSend({ready:()=>setup.promise,send:async(...args)=>{received=args;},now:()=>100});
 const selection={date:'2026-12-20',hour:11};const request=sender.submit('first@example.com',selection);
 setup.resolve();await request;assert.deepEqual(received,['first@example.com',selection]);
});

test('automatic and manual verification cannot consume a link concurrently',async()=>{
 const {createEmailVerification}=await import('./assets/email-send.mjs');
 const result=deferred();let calls=0;
 const verification=createEmailVerification({verify:()=>{calls++;return result.promise;}});
 const first=verification.submit('client@example.com');
 assert.equal(verification.pending,true);assert.equal(await verification.submit('client@example.com'),null);assert.equal(calls,1);
 result.resolve({user:{email:'client@example.com'}});assert.deepEqual(await first,{user:{email:'client@example.com'}});assert.equal(verification.pending,false);
});
