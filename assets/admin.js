import {setupAvailability} from './admin-availability.mjs?v=52';
import {bookingDuration,durationLabel} from './schedule.mjs?v=20261026b';
import {locale,t} from './i18n.js?v=20261026a';
import {setupVacation} from './admin-vacation.js?v=52';
import {requestTime,requestAge} from './admin-time.mjs';
import {bucket,bookingPage,sortBookings} from './admin-list.mjs?v=20261213payment';
import {ADMIN_SESSION_MS,requireFreshAdmin} from './admin-session.mjs';
import {sendBookingEmail} from './booking-email.js?v=20261207attested';
import {setupStudio} from './artist.js?v=atelier58';
import {bookingConfig} from './booking-config.js';
const $=id=>document.getElementById(id),status=t=>$('admin-status').textContent=t;
let api,currentUser,bookings=[],activeTab='new',sessionVersion=0,page=1,search='',expiryTimer;
let expiresAt=0;
async function guard(){
 const version=sessionVersion;
 try{
  if(!currentUser||Date.now()>=expiresAt)throw Error('Please sign in again.');
  await requireFreshAdmin(currentUser);
  if(version!==sessionVersion)throw Error('Session changed.');
  await api.requireAdmin();
  if(version!==sessionVersion||Date.now()>=expiresAt)throw Error('Please sign in again.');
 }catch(e){
  if(currentUser&&version===sessionVersion){
   if(Date.now()>=expiresAt)expireAdmin();
   else {await api.signOut();status(e.message);}
  }
  throw e;
 }
}

const date=t=>new Intl.DateTimeFormat(locale(),{timeZone:'Europe/Brussels',dateStyle:'full',timeStyle:'short'}).format(new Date(t));
function text(tag,value,className){const el=document.createElement(tag);el.textContent=value;if(tag==='dd'||tag==='h2')el.setAttribute('translate','no');if(className)el.className=className;return el;}
const studio=setupStudio({guard,getUser:()=>currentUser});
function render(){

 const host=$('admin-bookings');host.replaceChildren();host.setAttribute('aria-labelledby','tab-'+activeTab);
 document.querySelectorAll('[data-tab]').forEach(tab=>{const selected=tab.dataset.tab===activeTab;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;tab.querySelector('span').textContent=bookingPage(sortBookings(bookings,$('admin-sort').value),tab.dataset.tab,search,1,date).total;});
 const result=bookingPage(sortBookings(bookings,$('admin-sort').value),activeTab,search,page,date);page=result.page;const {pages,visible,total}=result;$('admin-page').textContent=`Page ${page} of ${pages} · ${total} results`;$('admin-prev').disabled=page===1;$('admin-next').disabled=page===pages;if(!visible.length)host.append(text('p',search?'No bookings match your search.':'No '+({new:'new requests',queued:'requests awaiting payment verification',approved:'approved appointments'})[activeTab]+'.','admin-empty'));
 for(const b of visible){
  const card=document.createElement('article');card.className='admin-card';const feedback=text('p','','admin-card-feedback');feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');const report=message=>{feedback.textContent=message;card.append(feedback);};const top=document.createElement('div');top.className='admin-card-top';const stamp=document.createElement('div');stamp.className='admin-date-stamp';const day=new Date(b.start);for(const [tag,options] of [['span',{month:'short'}],['strong',{day:'2-digit'}],['span',{weekday:'short'}]])stamp.append(text(tag,new Intl.DateTimeFormat(locale(),{timeZone:'Europe/Brussels',...options}).format(day)));const info=document.createElement('div'),heading=document.createElement('div');heading.className='admin-card-heading';const requested=requestTime(b.createdAt),badge=text(requested!==null&&bucket(b)==='new'?'time':'span',bucket(b)==='new'?requestAge(b.createdAt,Date.now(),locale()):bucket(b)==='queued'?(b.paymentReportedAt?'Payment reported':'Queued'):'Approved','admin-status-badge');if(requested!==null){badge.title='Requested '+date(requested);if(badge.tagName==='TIME'){badge.dateTime=new Date(requested).toISOString();badge.dataset.requestedAt=badge.dateTime;}}heading.append(text('h2',b.name),badge);info.append(heading,text('p',date(b.start),'admin-date'),text('p','◷  '+durationLabel(bookingDuration(b)),'admin-card-summary'),text('p',`${b.people?.length||1} person(s) · ${(b.people||[]).map(p=>p.makeup==='bridal'?'Bridal':'Guest').join(' + ')} makeup`,'admin-card-summary'),text('p',(b.address||'—'),'admin-card-summary'));top.append(stamp,info);card.append(top);const expanded=document.createElement('details');expanded.className='admin-detail-toggle';expanded.append(text('summary','Booking details & payment reference'));card.append(expanded);
  const reference=document.createElement('div');reference.className='admin-reference';reference.append(text('span','Bank transfer reference'),text('strong',b.id));(bucket(b)==='queued'?card:expanded).append(reference);
  const people=b.people||[{name:b.name,makeup:b.service}],fee=(b.reservationFee||people.length*2000)/100,details=document.createElement('dl');
  for(const [label,value] of [['Requested',requested!==null?date(requested):'Not recorded'],...(b.paymentReportedAt?[['Payment reported',date(requestTime(b.paymentReportedAt))+' · Verify bank transfer']]:[]),['Email',b.email],['Phone',b.phone],['Address',b.address||'—'],['People',people.map((p,i)=>`${i+1}. ${p.makeup==='bridal'?'Bridal Makeup':'Guest Makeup'}`).join('\n')],['Reservation','€'+fee],...(b.note?[['Notes',b.note]]:[])])details.append(text('dt',label),text('dd',value));expanded.append(details);

  if(b.status==='confirmed'&&bookingConfig.googleCalendarEnabled){const sync=text('button','Sync Google Calendar','admin-secondary');sync.type='button';sync.onclick=async()=>{sync.disabled=true;sync.classList.add('is-loading');try{await guard();await sendBookingEmail(bookingConfig.emailEndpoint,currentUser,b.id,'calendar');report('Appointment updated in Google Calendar.');}catch(e){report(e.message);}finally{sync.disabled=false;sync.classList.remove('is-loading');}};card.append(sync);}

  if(b.status!=='confirmed'){const label=document.createElement('label');label.className='admin-review';const check=document.createElement('input');check.type='checkbox';check.checked=!!b.adminReviewedAt;check.disabled=check.checked;label.append(check,document.createTextNode(check.checked?'Reviewed · awaiting payment':'Reviewed — move to payment queue'));check.onchange=async()=>{check.disabled=true;card.classList.add('is-loading');try{await guard();await api.markReviewed(b.id);activeTab='queued';await load();}catch(e){check.checked=false;check.disabled=false;report(e.message);}finally{card.classList.remove('is-loading');}};expanded.append(label);}
  const actions=document.createElement('div');actions.className='admin-actions';
  for(const action of ['approve','reschedule','decline']){const button=document.createElement('button');button.type='button';button.className='action-'+action;button.textContent=action==='approve'?(b.status==='confirmed'?'Approved':'Approve'):action==='decline'?'Decline':'Reschedule';button.disabled=action==='approve'&&b.status==='confirmed';button.onclick=async()=>{
   try{await guard();}catch(e){report(e.message);return;}
   if(action==='reschedule'){const existing=card.querySelector('.admin-composer');if(existing){existing.remove();return;}composer(card,b);return;}
   if(!confirm(action==='approve'?`Have you received the full €${fee} reservation fee for reference ${b.id}?`:'Decline this appointment and release its time?'))return;
   actions.querySelectorAll('button').forEach(el=>el.disabled=true);button.classList.add('is-loading');card.setAttribute('aria-busy','true');card.classList.add('is-processing');report(action==='approve'?'Approving appointment…':'Declining appointment…');
   try{await guard();await api.review(b.id,action==='approve'?'confirm':'decline');
    try{await sendBookingEmail(bookingConfig.emailEndpoint,currentUser,b.id,action==='approve'?'confirmed':'declined');card.classList.remove('is-processing');card.classList.add('is-processed');report(action==='approve'?'Appointment approved.':'Appointment declined.');await new Promise(resolve=>setTimeout(resolve,550));await load();}
    catch{report('The appointment was saved, but its email or calendar update could not finish. Please retry.');const retry=text('button','Retry update','admin-secondary');retry.type='button';retry.onclick=async()=>{retry.disabled=true;retry.classList.add('is-loading');try{await guard();await sendBookingEmail(bookingConfig.emailEndpoint,currentUser,b.id,action==='approve'?'confirmed':'declined');card.classList.remove('is-processing');card.classList.add('is-processed');report(action==='approve'?'Appointment approved.':'Appointment declined.');await new Promise(resolve=>setTimeout(resolve,550));await load();}catch(e){report(e.message);card.append(retry);}finally{retry.disabled=false;retry.classList.remove('is-loading');}};card.append(retry);}
   }catch(e){report(e.message);actions.querySelectorAll('button').forEach(el=>el.disabled=false);}finally{button.classList.remove('is-loading');card.removeAttribute('aria-busy');card.classList.remove('is-processing');}
  };actions.append(button);}card.append(actions);host.append(card);
 }
}
function composer(card,b){
 const form=document.createElement('form');form.className='admin-composer';form.append(text('h3','Suggest another time'),text('p','To: '+b.email,'admin-notice'));
 const subjectLabel=text('label','Subject'),subject=document.createElement('input');subject.required=true;subject.maxLength=150;subject.value='CHAIMS · Let’s find another appointment time';subjectLabel.append(subject);
 const bodyLabel=text('label','Your message'),body=document.createElement('textarea');body.required=true;body.maxLength=2000;body.value=`Hello ${b.name},\n\nCould we arrange a different time for your appointment on ${date(b.start)}?\n\nPlease reply with the dates and times that work for you.\n\nWarm wishes,\nCHAIMS Artistry`;bodyLabel.append(body);
 const note=text('p','Sending this email keeps the current appointment and its time held.','admin-notice'),send=text('button','Send reschedule email','booking-submit');send.type='submit';const feedback=text('p','','admin-notice');feedback.setAttribute('role','status');form.append(subjectLabel,bodyLabel,note,send,feedback);let notificationId=crypto.randomUUID();
 form.onsubmit=async e=>{e.preventDefault();if(!form.reportValidity()||!body.value.trim())return;send.disabled=true;feedback.textContent='Sending…';send.classList.add('is-loading');try{await guard();await sendBookingEmail(bookingConfig.emailEndpoint,currentUser,b.id,'reschedule',[],{subject:subject.value.trim(),message:body.value.trim(),notificationId});feedback.textContent='Email sent. The client can reply directly to CHAIMS.';send.hidden=true;subject.readOnly=true;body.readOnly=true;}catch{feedback.textContent='Email could not be sent. Your draft is kept; please retry.';send.disabled=false;}finally{send.classList.remove('is-loading');}};card.append(form);body.focus();
}
async function load(){const version=sessionVersion,list=await api.listAdminBookings();if(version!==sessionVersion||!currentUser)return;bookings=list;render();}
for(const tab of document.querySelectorAll('[data-tab]')){tab.onclick=async()=>{activeTab=tab.dataset.tab;page=1;render();try{await load();}catch(e){status('Could not refresh requests. Please try Refresh.');}};tab.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const names=['new','queued','approved'],i=names.indexOf(activeTab);activeTab=e.key==='Home'?'new':e.key==='End'?'approved':names[(i+(e.key==='ArrowRight'?1:2))%3];render();$('tab-'+activeTab).focus();};}
$('admin-search').oninput=e=>{search=e.target.value.trim().toLowerCase();page=1;render();};
$('admin-prev').onclick=()=>{page--;render();};$('admin-next').onclick=()=>{page++;render();};
$('admin-login').onclick=async()=>{if(!api)return;const button=$('admin-login');button.disabled=true;button.classList.add('is-loading');try{await api.signIn();}catch(e){status('Google sign-in did not finish. Please try again.');}finally{button.disabled=false;button.classList.remove('is-loading');}};
$('admin-logout').onclick=()=>{studio.reset();return api.signOut();};
$('admin-refresh').onclick=async()=>{const button=$('admin-refresh');button.disabled=true;button.classList.add('is-loading');try{await guard();await load();}catch(e){$('admin-bookings').textContent=e.message;}finally{button.disabled=false;button.classList.remove('is-loading');}};
const availability=setupAvailability({getApi:()=>api});
for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>{
 const view=button.dataset.view;
 for(const id of ['studio','appointments','vacation'])$(id+'-view').hidden=id!==view;
 studio.home();
 const brand=document.querySelector('.admin-brand img');
 brand.src=view==='studio'?'atelier/pro.png?v=57':'assets/logo-transparent.png';
 brand.alt=view==='studio'?'CHAIMS Atelier Pro':'CHAIMS Artistry';
 if(view==='studio')studio.welcome();
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
 document.querySelector('.admin-menu').open=false;
 if(view==='vacation'){availability.open();vacation.list();}
 else availability.close();
 if(view==='appointments'&&currentUser)load().catch(()=>{$('admin-bookings').textContent='Could not refresh requests. Please try Refresh.'});
};
function hideAdmin(){
 clearTimeout(expiryTimer);
 sessionVersion++;
 currentUser=null;
 expiresAt=0;
 availability.close();
 bookings=[];
 $('admin-bookings').replaceChildren();
 $('admin-tools').hidden=$('admin-brandbar').hidden=$('admin-profile').hidden=true;
 $('admin-profile').open=false;
 $('admin-gate').hidden=false;
 $('studio-paused').hidden=!studio.paused;
 const logo=document.querySelector('.admin-login-logo');
 logo.src=studio.paused?'atelier/pro.png?v=57':'assets/logo-transparent.png';
 logo.alt=studio.paused?'CHAIMS Atelier Pro':'CHAIMS Artistry';
 $('admin-gate').querySelector('h1').textContent=studio.paused?'Studio locked':'Admin access';
 $('admin-login').disabled=!api;
}
const expiredMessage=()=>studio.paused?'Your 30-minute session has ended.':'Your 30-minute admin session has expired. Please sign in again.';
function expireAdmin(){
 if(!currentUser)return;
 if(!studio.pause(currentUser.uid))studio.reset();
 hideAdmin();
 const version=sessionVersion;
 $('admin-login').disabled=true;
 status(expiredMessage());
 api.signOut().catch(()=>{}).finally(()=>{
  if(sessionVersion===version)$('admin-login').disabled=false;
 });
}
async function authChanged(user){
 // Firebase may also sign out from a second tab or during a request at expiry.
 // Never reopen the consultation until both identity and owner access are checked.
 if(currentUser&&Date.now()>=expiresAt)studio.pause(currentUser.uid);
 if(!studio.paused)studio.reset();
 hideAdmin();
 const version=sessionVersion;
 if(!user)return status(studio.paused?expiredMessage():'');
 status('Checking admin access…');
 try{
  // connectBooking reports the initial identity before it returns the API.
  const connection=await connected;
  if(version!==sessionVersion)return;
  await requireFreshAdmin(user);
  const token=await user.getIdTokenResult();
  const deadline=Date.parse(token.authTime)+ADMIN_SESSION_MS;
  if(version!==sessionVersion)return;
  const allowed=await connection.isAdmin();
  if(version!==sessionVersion)return;
  if(!allowed){
   status('This Google account does not have admin access.');
   $('admin-login').textContent='Use another Google account';
   return;
  }
  if(!Number.isFinite(deadline)||deadline<=Date.now())throw Error('Expired');
  currentUser=user;
  expiresAt=deadline;
  expiryTimer=setTimeout(()=>{if(sessionVersion===version)expireAdmin();},deadline-Date.now());
  $('admin-account').textContent=user.email;
  $('admin-avatar').textContent=(user.displayName||user.email||'C').slice(0,1).toUpperCase();
  $('admin-profile').hidden=$('admin-tools').hidden=$('admin-brandbar').hidden=false;
  $('admin-gate').hidden=true;
  status('');
  $('admin-login').textContent='Continue with Google';
  if(studio.resume(user.uid))return;
  if(studio.paused)studio.reset();
  if(location.hash.startsWith('#draft=')){
   document.querySelector('[data-view=studio]').click();
   studio.fromLink(location.hash);
   history.replaceState(null,'',location.pathname+location.search);
  }else await load().catch(()=>{$('admin-bookings').textContent='Could not refresh requests. Please try Refresh.'});
 }catch{
  if(version!==sessionVersion)return;
  await api.signOut();
  status('Please sign in again to start a fresh 30-minute admin session.');
 }
}
const connected=import('./firebase-booking.js?v=studio51').then(({connectBooking})=>connectBooking(bookingConfig,authChanged));
try{api=await connected;$('admin-login').disabled=false;}
catch{status('Could not connect securely. Please refresh.');}

// Timers may be suspended during sleep. Lock before waiting for a network check.
function recheck(){
 if(!currentUser)return;
 if(Date.now()>=expiresAt)expireAdmin();
 else guard().catch(()=>{});
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)recheck();});
window.addEventListener('focus',recheck);
setInterval(()=>{
 if(!currentUser)return;
 if(Date.now()>=expiresAt)return expireAdmin();
 const version=sessionVersion;
 requireFreshAdmin(currentUser).catch(()=>{if(version===sessionVersion)expireAdmin();});
},15000);

const vacation=setupVacation({getApi:()=>api,getUser:()=>currentUser,guard,refreshBookings:load});


window.addEventListener('languagechange',()=>{if(currentUser)render();});

$('admin-sort').onchange=()=>{page=1;render();};

// Refresh ages without re-rendering open booking details or message drafts.
setInterval(()=>{for(const badge of document.querySelectorAll('time[data-requested-at]'))badge.textContent=requestAge(badge.dataset.requestedAt,Date.now(),locale());},60000);
