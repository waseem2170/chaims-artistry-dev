import {authErrorCode} from './auth-attestation.mjs';
// Carry only the selected appointment across browsers, never the email or identity.
export function bookingSelection(href, saved, today) {
 const url=new URL(href), sources=[url];
 try{if(url.searchParams.get('continueUrl'))sources.push(new URL(url.searchParams.get('continueUrl')));}catch{}
 for(const source of sources){
  const date=source.searchParams.get('bookingDate'),hour=Number(source.searchParams.get('bookingHour'));
  if(valid(date,hour,today))return {date,hour};
 }
 try{const selection=JSON.parse(saved||'null');if(selection&&valid(selection.date,selection.hour,today))return selection;}catch{}
 return null;
}
function valid(date,hour,today){return typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&date>today&&Number.isFinite(Date.parse(date+'T12:00:00Z'))&&new Date(date+'T12:00:00Z').toISOString().slice(0,10)===date&&Number.isInteger(hour)&&hour>=9&&hour<=19;}
export function emailReturnURL(href,selection){
 const url=new URL(href);url.search='';url.hash='';url.searchParams.set('emailSignIn','1');
 if(selection){url.searchParams.set('bookingDate',selection.date);url.searchParams.set('bookingHour',String(selection.hour));}
 return url.href;
}

// A current verified session already proves this same email address.
export function matchingVerifiedEmail(user,email){
 return user?.emailVerified===true&&typeof user.email==='string'&&typeof email==='string'&&user.email.trim().toLowerCase()===email.trim().toLowerCase();
}

export function emailVerificationIssue(code){
 code=authErrorCode(code);
 const issues={
  'auth/invalid-action-code':['This sign-in link is no longer valid. Send a new link, then open it and tap Continue.','LINK_INVALID'],
  'auth/expired-action-code':['This sign-in link has expired. Send a new link to continue.','LINK_EXPIRED'],
  'auth/invalid-email':['Check the email address, then tap Continue. Use the address that received this link.','EMAIL_ADDRESS'],
  'auth/invalid-credential':['This link and email address could not be verified together. Check the email address or send a new link.','LINK_AND_EMAIL'],
  'auth/network-request-failed':['The connection was interrupted. Check your connection, then tap Continue again.','CONNECTION'],
  'auth/quota-exceeded':['The sign-in email limit has been reached. Please continue with Google or try again later.','EMAIL_QUOTA'],
  'auth/too-many-requests':['Sign-in is temporarily paused after several attempts. Please wait a little before trying again.','TRY_LATER'],
  'auth/user-disabled':['Sign-in is unavailable for this account. Please contact CHAIMS.','ACCOUNT'],
  'auth/operation-not-allowed':['Email sign-in is temporarily unavailable. Please use Google sign-in or contact CHAIMS.','EMAIL_SETUP'],
  'auth/unauthorized-domain':['Email sign-in could not finish on this website. Please contact CHAIMS.','WEBSITE_SETUP'],
  'auth/firebase-app-check-token-is-invalid':['The sign-in security check could not finish. Please retry.','SECURITY_CHECK'],
  'auth/security-check-unavailable':['The sign-in security check could not finish. Please retry.','SECURITY_CHECK'],
  'auth/invalid-app-credential':['The sign-in security check could not finish. Please retry or use Google sign-in.','SECURITY_CHECK'],
  'auth/app-check-token-is-invalid':['The sign-in security check could not finish. Please retry or use Google sign-in.','SECURITY_CHECK']
 };
 const fallback=typeof code==='string'&&/^auth\/[a-z-]+$/.test(code)?code.slice(5).replaceAll('-','_').toUpperCase():'SIGN_IN';
 const [message,reference]=issues[code]||['Sign-in could not finish. Please try again or contact CHAIMS.',fallback];
 return {message,reference};
}

export function googleSignInIssue(code){
 code=authErrorCode(code);
 const issues={
  'auth/popup-blocked':['Your browser blocked the sign-in window. Allow pop-ups for this site and try again.','POPUP_BLOCKED'],
  'auth/popup-closed-by-user':['The Google sign-in window was closed. Tap Continue with Google to try again.','POPUP_CLOSED'],
  'auth/cancelled-popup-request':['Another sign-in window is already open. Finish there, or close it and try again.','POPUP_OPEN'],
  'auth/unauthorized-domain':['Google sign-in is not configured for this website. Please contact CHAIMS.','GOOGLE_DOMAIN'],
  'auth/operation-not-allowed':['Google sign-in is not enabled. Please contact CHAIMS.','GOOGLE_SETUP'],
  'auth/operation-not-supported-in-this-environment':['Open this page in Safari or Chrome to sign in with Google.','BROWSER'],
  'auth/web-storage-unsupported':['Your browser blocked sign-in storage. Allow website storage or use another browser.','BROWSER_STORAGE']
 };
 if(issues[code]){const [message,reference]=issues[code];return {message,reference};}
 return emailVerificationIssue(code);
}
