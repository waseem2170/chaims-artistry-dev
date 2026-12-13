import {validPaymentLink} from '../email-worker/payment-report.mjs';
// This route can only record an unverified report for the signed pending booking.
export async function recordPaymentReport(request,env,getToken){
 const reply=(text,status=200)=>new Response(text,{status,headers:{'Cache-Control':'no-store'}});
 if(request.method!=='POST')return reply('Method not allowed',405);
 if(!env.RESEND_API_KEY||!await validPaymentLink(new URL(request.url),env.RESEND_API_KEY))return reply('Invalid payment link',403);
 const id=new URL(request.url).searchParams.get('booking');
 try{
  const token=await getToken(env.FIRESTORE_SYNC_SERVICE_ACCOUNT,'https://www.googleapis.com/auth/datastore');
  const url=`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/bookings/${id}`;
  const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const response=await fetch(url,{headers});if(response.status===404)return reply('Booking not found',404);if(!response.ok)throw Error('Read failed');
  const doc=await response.json(),fields=doc.fields||{};
  if(fields.status?.stringValue!=='pending_payment')return reply('Booking is no longer awaiting payment',409);
  const created=Date.parse(fields.createdAt?.timestampValue||fields.createdAt?.stringValue||'');
  if(!Number.isFinite(created)||Date.now()>created+48*3600000)return reply('Reservation window expired',409);
  if(fields.paymentReportedAt)return reply('Payment report already recorded');
  if(!doc.updateTime)throw Error('Missing document version');
  const params=new URLSearchParams({'currentDocument.updateTime':doc.updateTime,'updateMask.fieldPaths':'paymentReportedAt'});
  const saved=await fetch(url+'?'+params,{method:'PATCH',headers,body:JSON.stringify({fields:{paymentReportedAt:{timestampValue:new Date().toISOString()}}})});
  if(!saved.ok)return reply('Booking changed; please retry',saved.status===409||saved.status===412?409:502);
  return reply('Payment report recorded');
 }catch{return reply('Could not record payment report',503);}
}
