// A signed link reports a transfer; it never changes the booking/payment status.
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function key(secret){return crypto.subtle.importKey('raw',new TextEncoder().encode('CHAIMS-payment-report-v1:'+secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);}
export async function paymentLink(base,id,secret,createdAt,now=Date.now()){
 const created=new Date(createdAt).getTime();if(!Number.isFinite(created))throw Error('Missing booking timestamp');
 const expires=Math.min(created+48*3600000,now+48*3600000);
 const payload=id+'.'+expires,signature=b64(new Uint8Array(await crypto.subtle.sign('HMAC',await key(secret),new TextEncoder().encode(payload))));
 const url=new URL('/payment-report',base);url.search=new URLSearchParams({booking:id,expires:String(expires),signature});return url.href;
}
export async function validPaymentLink(url,secret,now=Date.now()){
 const id=url.searchParams.get('booking'),expires=Number(url.searchParams.get('expires')),signature=url.searchParams.get('signature')||'';
 if(!/^\w{1,100}$/.test(id||'')||!Number.isSafeInteger(expires)||expires<=now||expires>now+48*3600000||!/^[\w-]{43}$/.test(signature))return false;
 try{const bytes=Uint8Array.from(atob(signature.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));return await crypto.subtle.verify('HMAC',await key(secret),bytes,new TextEncoder().encode(id+'.'+expires));}catch{return false;}
}
function page(title,body,status=200){return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CHAIMS · Payment update</title><style>body{margin:0;min-height:100svh;display:grid;place-items:center;background:#270407;color:#f3d9bc;font:16px/1.7 Arial,sans-serif}main{max-width:460px;margin:24px;padding:36px;border:1px solid #dfb58e66;border-radius:24px}h1{font:normal 36px Georgia,serif}button,a{color:inherit}button{background:#efd1aa;color:#270407;border:0;border-radius:30px;padding:16px 28px;font:inherit;cursor:pointer}</style><main><p>CHAIMS ARTISTRY</p><h1>${escape(title)}</h1>${body}</main></html>`,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'"}});}
// Read-only signature verification: the calendar Worker never needs the mailer's secret.
export async function verifyPaymentReport(request,env){
 const valid=request.method==='POST'&&!!env.RESEND_API_KEY&&await validPaymentLink(new URL(request.url),env.RESEND_API_KEY);
 return new Response(null,{status:valid?204:403,headers:{'Cache-Control':'no-store'}});
}
export async function paymentReport(request,env){
 const url=new URL(request.url);
 if(!['GET','POST'].includes(request.method))return page('Not available.','',405);
 if(!env.RESEND_API_KEY||!env.ADMIN_EMAIL||!env.FROM_EMAIL)return page('Please reply to your booking email.','<p>Payment updates are temporarily unavailable.</p>',503);
 if(!await validPaymentLink(url,env.RESEND_API_KEY))return page('This link has expired.','<p>Please reply to your booking email to tell us about your transfer.</p>',410);
 const id=url.searchParams.get('booking');
 if(request.method==='GET')return page('Have you made the transfer?',`<p>Tell us once you’ve sent your reservation payment. We’ll verify the transfer before confirming your appointment.</p><form method="post"><button type="submit">I’ve paid</button></form><p>Reference: ${escape(id)}</p>`);
 // Persist first, so success always means the request is visible in the admin queue.
 if(!env.PAYMENT_REPORT_ENDPOINT)return page('Please reply to your booking email.','<p>Payment reporting is being connected. Your appointment has not been changed.</p>',503);
 const endpoint=new URL(env.PAYMENT_REPORT_ENDPOINT);
 if(endpoint.protocol!=='https:')return page('Please try again.','',503);
 endpoint.search=url.search;
 const queued=await fetch(endpoint.href,{method:'POST'}).catch(()=>null);
 if(!queued?.ok){
  const detail=queued?await queued.text().catch(()=>''):'';
  const code=/^PAYMENT_[A-Z_]+$/.test(detail)?detail:queued?.status===403?'PAYMENT_SIGNATURE':queued?.status===404?'PAYMENT_QUEUE_ENDPOINT':'PAYMENT_QUEUE_CONNECTION';
  console.error('Payment report failed',code,queued?.status||0);
  return page('Please contact CHAIMS.',`<p>We couldn’t update this request. Please reply to your booking email so we can check your transfer.</p><p>Reference: ${escape(code)}</p>`,503);
 }
 // Email scanners opening GET links cannot report payment. POST is explicit customer action.
 const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':id+'-customer-payment-report'},body:JSON.stringify({from:env.FROM_EMAIL,to:[env.ADMIN_EMAIL],subject:'CHAIMS · Customer reports reservation payment',text:`A customer clicked “I’ve paid” for booking ${id}.\n\nThis is a customer report, not proof of payment. Check the bank transfer before confirming the appointment.\n\nReview: ${env.ADMIN_URL||'https://waseem2170.github.io/chaims-artistry-dev/admin.html'}`})});
 if(!response.ok)return page('Your update is saved.','<p>Your payment report is in our review queue. The email notification could not be sent; you can also reply to your booking email.</p>');
 return page('Thank you.','<p>CHAIMS has been notified. Your appointment will be confirmed after we verify your transfer.</p>');
}
