import test from 'node:test';
import assert from 'node:assert/strict';
import {bookingSelection,emailReturnURL} from './assets/email-return.mjs';
test('email continuation restores selection in another browser with no local storage',()=>{
 const selection={date:'2026-12-20',hour:11};
 const continuation=emailReturnURL('https://example.com/dev/?private=secret#appointments',selection);
 assert.equal(continuation,'https://example.com/dev/?emailSignIn=1&bookingDate=2026-12-20&bookingHour=11');
 const link='https://example.com/dev/?oobCode=code&continueUrl='+encodeURIComponent(continuation);
 assert.deepEqual(bookingSelection(link,null,'2026-12-07'),selection);
});
test('expired or invalid selections are rejected and same-browser selection remains supported',()=>{
 assert.equal(bookingSelection('https://example.com/?bookingDate=2026-12-01&bookingHour=11',null,'2026-12-07'),null);
 assert.equal(bookingSelection('https://example.com/?bookingDate=2026-12-20&bookingHour=99','invalid','2026-12-07'),null);
 assert.deepEqual(bookingSelection('https://example.com/',JSON.stringify({date:'2026-12-20',hour:9}),'2026-12-07'),{date:'2026-12-20',hour:9});
});

test('only the same verified account can continue without consuming a second email link',async()=>{
 const {matchingVerifiedEmail}=await import('./assets/email-return.mjs');
 assert.equal(matchingVerifiedEmail({email:'Client@example.com',emailVerified:true},' client@example.com '),true);
 assert.equal(matchingVerifiedEmail({email:'other@example.com',emailVerified:true},'client@example.com'),false);
 assert.equal(matchingVerifiedEmail({email:'client@example.com',emailVerified:false},'client@example.com'),false);
 assert.equal(matchingVerifiedEmail(null,'client@example.com'),false);
});

test('verification failures distinguish invalid links from connection and security failures',async()=>{
 const {emailVerificationIssue}=await import('./assets/email-return.mjs');
 assert.equal(emailVerificationIssue('auth/invalid-action-code').reference,'LINK_INVALID');
 assert.equal(emailVerificationIssue('auth/expired-action-code').reference,'LINK_EXPIRED');
 assert.equal(emailVerificationIssue('auth/network-request-failed').reference,'CONNECTION');
 assert.equal(emailVerificationIssue('auth/invalid-app-credential').reference,'SECURITY_CHECK');
 assert.equal(emailVerificationIssue('auth/firebase-app-check-token-is-invalid.').reference,'SECURITY_CHECK');
 assert.equal(emailVerificationIssue(undefined).reference,'SIGN_IN');
});

test('Google popup errors and email quota have specific recovery instructions',async()=>{
 const {googleSignInIssue,emailVerificationIssue}=await import('./assets/email-return.mjs');
 assert.equal(googleSignInIssue('auth/popup-blocked').reference,'POPUP_BLOCKED');
 assert.match(googleSignInIssue('auth/popup-blocked').message,/Allow pop-ups/);
 assert.equal(googleSignInIssue('auth/popup-closed-by-user').reference,'POPUP_CLOSED');
 assert.equal(emailVerificationIssue('auth/quota-exceeded').reference,'EMAIL_QUOTA');
 assert.match(emailVerificationIssue('auth/quota-exceeded').message,/Google/);
});
