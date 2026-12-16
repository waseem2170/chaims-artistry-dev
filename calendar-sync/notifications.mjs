import {bookingEmail,customerCalendarFile} from '../email-worker/worker.mjs';
const encode=value=>btoa(String.fromCharCode(...new TextEncoder().encode(value)));
// Each recipient has an independent, stable key and persisted acceptance status.
// A failed owner email never causes a new customer email on the next scan.
export async function deliverNotifications(out,booking,id,env,send,accepted){
 const snapshot=out.snapshot?JSON.parse(out.snapshot):booking;
 if(snapshot.email!==booking.email)throw Error('Booking email changed; review pending delivery');
 const moved=out.kind==='reschedule';
 const newTime=moved?new Intl.DateTimeFormat('en-GB',{
  timeZone:'Europe/Brussels',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
 }).format(new Date(snapshot.startAt))+' · '+new Intl.DateTimeFormat('en-GB',{
  timeZone:'Europe/Brussels',weekday:'short',day:'numeric',month:'short',year:'numeric'
 }).format(new Date(snapshot.startAt)):'';
 if(!out.clientAcceptedAt){
  const content=bookingEmail(out.notificationVersion===2&&moved?'calendar-moved':out.kind,{...snapshot,rescheduleMessage:`Your new appointment time is ${newTime} (Belgium time). This replaces your previous time. Please update your calendar and reply if you need another time.`},id,env);
  await send('calendar-sync-'+out.key,{from:env.FROM_EMAIL,to:[booking.email],reply_to:env.ADMIN_EMAIL,subject:moved?'New time: '+newTime+' | CHAIMS appointment rescheduled':out.kind==='expired'?'CHAIMS · Your reservation hold has expired':'CHAIMS · Oops… your appointment has been cancelled',...content,attachments:moved?[{filename:'CHAIMS-appointment.ics',content:encode(customerCalendarFile(snapshot,id)),content_type:'text/calendar'}]:[]});
  await accepted('clientAcceptedAt');
 }
 if(out.notificationVersion===2&&out.kind!=='expired'&&!out.ownerAcceptedAt){
  if(!env.ADMIN_EMAIL)throw Error('Owner email is not configured');
  const content=bookingEmail('calendar-owner',{...snapshot,calendarCancelled:!moved,previousStartAt:out.previousStartAt},id,env);
  await send('calendar-sync-owner-'+out.key,{from:env.FROM_EMAIL,to:[env.ADMIN_EMAIL],reply_to:booking.email,subject:moved?'Calendar updated: '+newTime+' | CHAIMS Artistry':'CHAIMS · Calendar appointment cancelled',...content});
  await accepted('ownerAcceptedAt');
 }
}
