// This route can only record an unverified report for the signed pending booking.
export async function recordPaymentReport(request,env,getToken){
 const reply=(text,status=200)=>new Response(text,{status,headers:{'Cache-Control':'no-store'}});
 if(request.method!=='POST')return reply('Method not allowed',405);
 const input=new URL(request.url),expires=Number(input.searchParams.get('expires'));
 if(!/^\w{1,100}$/.test(input.searchParams.get('booking')||'')||!Number.isSafeInteger(expires)||expires<=Date.now()||expires>Date.now()+48*3600000||!/^[\w-]{43}$/.test(input.searchParams.get('signature')||''))return reply('PAYMENT_SIGNATURE',403);
 const verify=new URL('https://chaims-booking-email.waseem-malik1999.workers.dev/payment-link/verify');verify.search=input.search;
 const checked=await fetch(verify.href,{method:'POST',redirect:'manual'}).catch(()=>null);
 if(checked?.status!==204)return reply(checked?.status===403?'PAYMENT_SIGNATURE':'PAYMENT_LINK_VERIFIER',checked?.status===403?403:503);
 if(!env.FIRESTORE_SYNC_SERVICE_ACCOUNT||!env.FIREBASE_PROJECT_ID)return reply('PAYMENT_DATABASE_SETUP',503);
 const id=new URL(request.url).searchParams.get('booking');
 let stage='PAYMENT_DATABASE_AUTH';
 try{
  const token=await getToken(env.FIRESTORE_SYNC_SERVICE_ACCOUNT,'https://www.googleapis.com/auth/datastore');
  stage='PAYMENT_DATABASE_READ';
  const url=`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/bookings/${id}`;
  const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const response=await fetch(url,{headers});if(response.status===404)return reply('PAYMENT_BOOKING_NOT_FOUND',404);if(!response.ok)return reply(response.status===403?'PAYMENT_DATABASE_ACCESS':'PAYMENT_DATABASE_READ',503);
  const doc=await response.json(),fields=doc.fields||{};
  if(fields.status?.stringValue!=='pending_payment')return reply('PAYMENT_BOOKING_STATE',409);
  const created=Date.parse(fields.createdAt?.timestampValue||fields.createdAt?.stringValue||'');
  if(!Number.isFinite(created)||Date.now()>created+48*3600000)return reply('PAYMENT_HOLD_EXPIRED',409);
  if(fields.paymentReportedAt)return reply('Payment report already recorded');
  if(!doc.updateTime)throw Error('Missing document version');
  const params=new URLSearchParams({'currentDocument.updateTime':doc.updateTime,'updateMask.fieldPaths':'paymentReportedAt'});
  const saved=await fetch(url+'?'+params,{method:'PATCH',headers,body:JSON.stringify({fields:{paymentReportedAt:{timestampValue:new Date().toISOString()}}})});
  if(!saved.ok)return reply(saved.status===409||saved.status===412?'PAYMENT_BOOKING_CHANGED':'PAYMENT_DATABASE_WRITE',saved.status===409||saved.status===412?409:502);
  return reply('Payment report recorded');
 }catch{console.error('Payment report failed',stage);return reply(stage,503);}
}
