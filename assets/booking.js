import {saveDraft,loadDraft,clearDraft} from './booking-draft.mjs?v=20261207complete';
import {blockedBooking} from './vacation.mjs';
import {unavailableDates} from './calendar-closures.mjs';
import {createEmailSend,createEmailVerification} from './email-send.mjs';
import {googleSignInIssue,bookingSelection,emailVerificationIssue} from './email-return.mjs?v=20261210recovery';
import {normalisePhone,formatAddress} from './contact.mjs';
import {locale,t} from './i18n.js?v=20261025h';
import {withTimeout} from './vacation.mjs';
import {appendInspiration} from './inspiration.mjs';
import {bookingConfig} from './booking-config.js?v=20261213handoff';
import {sendBookingEmail} from './booking-email.js?v=20261210recovery';
import {dateKey,availableStarts,partyDuration,durationLabel} from './schedule.mjs?v=20261205party';
const $=id=>document.getElementById(id),root=$('custom-booking');
const demo=new URLSearchParams(location.search).has('bookingDemo');
const emailRequestsEnabled=bookingConfig.emailLinkSignInEnabled!==false;
const emailReturning=document.documentElement.classList.contains('email-return');
const bookingStorage={getItem:key=>{try{return localStorage.getItem(key);}catch{return null;}},setItem:(key,value)=>{try{localStorage.setItem(key,value);}catch{}},removeItem:key=>{try{localStorage.removeItem(key);}catch{}}};
const savedResendUntil=Number(bookingStorage.getItem('chaimsResendUntil')||0);
let resolveConnection;const connectionReady=new Promise(resolve=>resolveConnection=resolve);
let closedDates=new Set(),closures=new Map(),emailOnly=false,draftRestored=false,detailsReady=false;
let api,user,selectedDate='',slot=null,step=0,loading=0,busy=false,savedBookingId=null,completed=false;const today=dateKey();let month=new Date(today+'T12:00:00');month.setDate(1);
root.innerHTML=`<div class="booking-wizard">
<div class="wizard-top"><span class="eyebrow">YOUR BEAUTY APPOINTMENT</span><span id="wizard-progress">1 / 4</span></div><div class="wizard-track" aria-label="Booking progress">${[0,1,2,3].map(i=>`<span data-progress="${i}" class="${i===0?'is-current':''}"></span>`).join('')}</div>
${demo?'<p class="booking-preview-note">Design preview · No booking, sign-in or email is sent.</p>':''}
<div class="booking-change-bar"><span id="booking-selected" class="booking-selected"></span><button type="button" id="booking-change" class="text-link" hidden>Change date &amp; time</button></div><div id="booking-message" class="booking-message" role="alert" aria-live="polite" hidden></div><form id="booking-form">
<section class="wizard-step" data-step="0"><h3 tabindex="-1">Choose your date.</h3><p>Make room for a little beauty.</p><div class="booking-month"><button type="button" id="month-prev" class="booking-arrow" aria-label="Previous month">‹</button><h4 id="booking-month-title"></h4><button type="button" id="month-next" class="booking-arrow" aria-label="Next month">›</button></div><p id="month-status" class="booking-small" role="status" hidden></p><button id="month-retry" type="button" class="text-link" hidden>Retry calendar</button><div class="booking-week" aria-hidden="true">${['M','T','W','T','F','S','S'].map(x=>`<span>${x}</span>`).join('')}</div><div class="booking-days" id="booking-days"></div></section>
<section class="wizard-step" data-step="1" hidden><h3 tabindex="-1">Find your time.</h3><p id="time-date"></p><div class="booking-times" id="booking-times"></div></section>
<section class="wizard-step" data-step="2" hidden><h3 id="details-title" tabindex="-1">Verify who you are.</h3><p id="signin-intro" class="booking-small">Sign in securely to finish your appointment request.</p><div id="signin-choices"><button type="button" id="signin-other" class="text-link" hidden>Choose another sign-in method</button><div id="email-login"><label for="signin-email">Email address</label><input id="signin-email" type="email" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="you@example.com"><p id="email-help" class="booking-small">No password needed. We’ll email you a secure sign-in link.</p><button type="button" id="email-send" class="booking-submit">Send email</button><button type="button" id="email-complete" class="booking-google" hidden>Continue</button><div id="email-sent-panel" class="email-sent-panel" role="status" aria-live="polite" hidden></div></div><div class="signin-divider"><span>or continue with</span></div><button type="button" class="booking-google" id="booking-google"><svg class="google-mark" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.2c0-.7-.1-1.5-.2-2.2H12v4.2h6a5.1 5.1 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.2-4.7 3.2-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.4-2.8l-3.6-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.7 14c-.4-1.3-.4-2.7 0-4V7.2H2a11 11 0 0 0 0 9.6z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3 .5 4.1 1.6l3.1-3.1A10.5 10.5 0 0 0 12 1 11 11 0 0 0 2 7.2L5.7 10c.9-2.6 3.4-4.6 6.3-4.6z"/></svg>Continue with Google</button></div><details id="booking-account" class="booking-session" hidden><summary aria-label="Your account"><span id="booking-initials" aria-hidden="true"></span></summary><div class="booking-account-menu"><span class="account-caption">Signed in as</span><span id="booking-identity"></span><button type="button" id="booking-signout">Sign out</button></div></details>
<fieldset id="booking-fields" disabled hidden><div class="form-tile"><h4>Contact information</h4><div class="booking-contact-grid"><label>Your name<input id="booking-name" autocomplete="name" maxlength="100" required></label><label>Phone number<input id="booking-phone" type="tel" autocomplete="tel" maxlength="30" placeholder="+32 470 12 34 56" required></label></div></div><div class="form-tile"><h4>Appointment address</h4><p class="booking-small">Where should we come for your appointment?</p><label>Street and house number<input id="booking-street" autocomplete="street-address" maxlength="180" required></label><div class="booking-contact-grid"><label>Postcode<input id="booking-postcode" autocomplete="postal-code" maxlength="8" required></label><label>City<input id="booking-city" autocomplete="address-level2" maxlength="100" required></label></div><label>Country<select id="booking-country" autocomplete="country"><option value="BE">Belgium</option><option value="NL">Netherlands</option></select></label></div><div class="form-tile"><h4>Makeup for your group</h4><input id="booking-email" type="hidden"><label>Number of people receiving makeup<select id="booking-count"><option value="1">1 person</option><option value="2">2 people</option><option value="3">3 people</option></select></label></div><div id="booking-people"></div><p class="booking-small booking-privacy-note">We use your details to arrange your visit. Photos and notes are optional. <a href="privacy.html" target="_blank" rel="noopener">Privacy &amp; your data</a></p><label class="form-tile">Anything else? <span class="booking-small">Optional</span><textarea id="booking-note" maxlength="1000" rows="2"></textarea></label></fieldset></section>
<section class="wizard-step" data-step="3" hidden><h3 tabindex="-1">Your appointment.</h3><div class="booking-summary" id="booking-review"></div><p class="booking-preview-note" ${bookingConfig.emailEndpoint?'hidden':''}>Email delivery is still being connected. No automatic bank-details or confirmation email will be sent in this development version.</p>${bookingConfig.recaptchaEnterpriseSiteKey&&! ['localhost','127.0.0.1','[::1]'].includes(location.hostname)?'<p class="booking-small booking-security-note"><a href="privacy.html#security" target="_blank" rel="noopener">How we protect your booking</a>. Protected by reCAPTCHA. Google’s <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Privacy Policy</a> and <a href="https://policies.google.com/terms" target="_blank" rel="noopener">Terms of Service</a> apply.</p>':''}<label class="booking-policy"><input type="checkbox" id="booking-consent"><span>I understand that my appointment is confirmed once the €20 per person reservation fee has been paid and verified.</span></label></section>
<div class="wizard-actions" id="wizard-actions"><button type="button" id="wizard-back" class="booking-google" hidden>Back</button><button type="button" id="wizard-next" class="booking-submit">Continue</button></div>
</form></div><div id="booking-busy-cover" class="booking-busy-cover" hidden><div class="booking-busy-card" tabindex="-1" role="status" aria-live="polite"><div class="booking-busy-mark" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><circle class="busy-orbit" cx="32" cy="32" r="29"/><path class="busy-star" d="M32 17c0 10-5 15-15 15 10 0 15 5 15 15 0-10 5-15 15-15-10 0-15-5-15-15Z"/></svg></div><h3 id="booking-busy-title">Reserving your time.</h3><span class="booking-busy-line" aria-hidden="true"></span><p class="booking-busy-hint">Please keep this page open.</p></div></div>`;
if(emailReturning){root.classList.add('booking-working');root.querySelector('.booking-wizard').inert=true;root.querySelector('.booking-wizard').setAttribute('aria-busy','true');$('booking-busy-cover').hidden=false;$('booking-busy-title').textContent='Signing you in…';}
const finalPanel=root.querySelector('[data-step="3"]');for(const id of ['signin-intro','signin-choices'])finalPanel.insertBefore($(id),root.querySelector('.booking-policy'));root.querySelector('.wizard-top').append($('booking-account'));$('details-title').textContent='Your booking details.';$('booking-fields').disabled=false;$('booking-fields').hidden=false;
const choices=$('signin-choices');choices.insertAdjacentHTML('beforeend','<p id="email-unavailable" class="booking-small" role="status" hidden>Email sign-in is temporarily unavailable. Please continue with Google.</p>');choices.insertBefore($('booking-google'),$('email-login'));choices.insertBefore(root.querySelector('.signin-divider'),$('email-login'));
const pretty=d=>new Intl.DateTimeFormat(locale(),{weekday:'long',day:'numeric',month:'short',year:'numeric'}).format(new Date(d+'T12:00:00'));
function message(t){const el=$('booking-message');el.textContent=t;el.hidden=!t;if(t)scrollBookingStep();}
let loadingLayoutRevision=0,emailHandoffPending=emailReturning;
function finishEmailHandoff(){emailHandoffPending=false;document.documentElement.classList.remove('email-auth-loading');bookingLoading(false);}
function bookingLoading(active,title='Reserving your time.'){
 if(!active&&emailHandoffPending)return;
 const wizard=root.querySelector('.booking-wizard'),cover=$('booking-busy-cover');if(!cover)return;
 const wasActive=root.classList.contains('booking-working');if(active)$('booking-busy-title').textContent=title;
 if(active===wasActive)return;
 const revision=++loadingLayoutRevision,startHeight=root.getBoundingClientRect().height;
 root.classList.toggle('booking-working',active);wizard.inert=active;wizard.setAttribute('aria-busy',String(active));cover.classList.toggle('is-leaving',!active);if(active)cover.hidden=false;
 root.style.height='auto';const endHeight=root.getBoundingClientRect().height;root.style.height=startHeight+'px';
 requestAnimationFrame(()=>{if(revision===loadingLayoutRevision)root.style.height=endHeight+'px';});
 setTimeout(()=>{if(revision!==loadingLayoutRevision)return;root.style.height='';if(!active)cover.hidden=true;},420);
 if(active){message('');scrollBookingStep();cover.querySelector('.booking-busy-card').focus({preventScroll:true});}
}

function emailMode(only){
 const unavailable=!emailRequestsEnabled||emailQuotaReached;
 const verifying=!!api?.isEmailLink()&&root.classList.contains('email-link-active')&&!user?.emailVerified;
 emailOnly=only&&(!unavailable||verifying);
 $('signin-other').hidden=!emailOnly;
 $('booking-google').hidden=emailOnly||!!user;
 $('email-login').hidden=!!user?.emailVerified||(unavailable&&!verifying);
 root.querySelector('.signin-divider').hidden=emailOnly||unavailable;
 $('email-unavailable').hidden=!unavailable||!!user?.emailVerified||verifying;
}
function authNavigation(){const verified=!!user?.emailVerified,summary=verified&&(detailsReady||draftRestored);const waiting=step===3&&!summary;$('wizard-actions').hidden=false;$('wizard-next').hidden=waiting;$('signin-intro').hidden=verified;$('signin-choices').hidden=verified;$('email-login').hidden=verified;$('booking-account').hidden=!verified;$('booking-review').hidden=!summary;for(const el of finalPanel.querySelectorAll('.booking-policy,.booking-preview-note,.booking-security-note'))el.hidden=!summary||el.classList.contains('booking-preview-note')&&!!bookingConfig.emailEndpoint;$('booking-consent').disabled=!summary;if(!summary)$('booking-consent').checked=false;finalPanel.querySelector('h3').textContent=summary?'Your appointment.':'Sign in to continue.';$('booking-selected').hidden=step===3&&summary;emailMode(emailOnly);}
let monthWatch='',stopMonthWatch=null,monthOccupied=null;const monthSlotCache=new Map();
function monthSlots(date){const minutes=partyDuration(party()),key=date+':'+minutes;if(!monthSlotCache.has(key))monthSlotCache.set(key,availableStarts(date,monthOccupied||new Set(),Date.now(),minutes).filter(s=>!blockedBooking(closures.get(date),{hour:s.hour,durationMinutes:minutes})));return monthSlotCache.get(key);}
function watchMonth(){
 if(!api)return;const key=month.getFullYear()+'-'+String(month.getMonth()+1).padStart(2,'0');if(key===monthWatch)return;
 stopMonthWatch?.();monthWatch=key;monthOccupied=null;$('month-status').hidden=false;$('month-status').textContent='Loading calendar…';$('booking-days').setAttribute('aria-busy','true');$('month-retry').hidden=true;
 stopMonthWatch=api.watchMonthAvailability(key,(data,occupied)=>{if(monthWatch!==key)return;closures=data;monthOccupied=occupied;$('month-status').hidden=true;$('month-retry').hidden=true;$('booking-days').removeAttribute('aria-busy');refreshClosedDates();if(step===1&&selectedDate)times();},error=>{console.warn('Calendar availability:',error.code||'connection');if(monthWatch!==key)return;monthWatch='';monthOccupied=null;$('booking-days').removeAttribute('aria-busy');$('month-status').hidden=false;$('month-status').textContent='Couldn’t load available dates. Please retry.';$('month-retry').hidden=false;});
}
let scrollRevision=0;
function scrollBookingStep(){const revision=++scrollRevision;const align=()=>{if(revision!==scrollRevision)return;const target=document.documentElement.matches('.booking-focus,.email-return')?root.closest('.calendar-frame'):root.querySelector('.wizard-top')||root;target.scrollIntoView({behavior:'instant',block:'start'});};requestAnimationFrame(()=>requestAnimationFrame(align));}
root.addEventListener('pointerdown',()=>scrollRevision++,{capture:true,passive:true});
root.addEventListener('focusin',event=>{if(event.target.matches('input,textarea,select'))scrollRevision++;});
function show(n){if(completed)return;const startHeight=root.getBoundingClientRect().height;$('booking-account').open=false;$('booking-change').hidden=n===0;$('booking-selected').textContent=n>1&&slot?pretty(selectedDate)+' at '+slot.label:'';if(n===1)slot=null;if(n===0){loading++;calendar();}const back=n<step;step=n;document.querySelectorAll('.wizard-step').forEach(el=>{el.hidden=Number(el.dataset.step)!==n;el.classList.toggle('wizard-reverse',back);});$('wizard-progress').textContent=`${n+1} / 4`;root.querySelectorAll('[data-progress]').forEach(el=>el.classList.toggle('is-current',Number(el.dataset.progress)<=n));$('wizard-back').hidden=n===0;$('wizard-next').textContent=n===3?'Request appointment':'Continue';message('');authNavigation();const panel=root.querySelector(`[data-step="${n}"]`);panel.querySelector('h3').focus({preventScroll:true});scrollBookingStep();if(n===1)times();animateStepHeight(startHeight);}
function animateStepHeight(startHeight){
 const revision=++loadingLayoutRevision;
 root.style.height='auto';const endHeight=root.getBoundingClientRect().height;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 root.style.height=startHeight+'px';
 requestAnimationFrame(()=>{if(revision===loadingLayoutRevision)root.style.height=endHeight+'px';});
 setTimeout(()=>{if(revision===loadingLayoutRevision)root.style.height='';},420);
}
function calendar(){watchMonth();if(!demo&&!api){$('month-status').hidden=false;$('month-status').textContent='Loading calendar…';}const y=month.getFullYear(),m=month.getMonth();$('booking-month-title').textContent=new Intl.DateTimeFormat(locale(),{month:'long',year:'numeric'}).format(month);$('booking-days').replaceChildren();$('month-prev').disabled=month<=new Date(today.slice(0,7)+'-01T12:00:00');for(let i=0;i<(month.getDay()+6)%7;i++)$('booking-days').append(document.createElement('span'));for(let day=1;day<=new Date(y,m+1,0).getDate();day++){const d=`${y}-${String(m+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`,b=document.createElement('button');b.type='button';b.className='booking-day';b.textContent=day;b.disabled=d<=dateKey()||closedDates.has(d)||(!demo&&(!api||monthOccupied===null||!monthSlots(d).length));b.setAttribute('aria-label',pretty(d));b.setAttribute('aria-pressed',String(d===selectedDate));b.onclick=()=>{selectedDate=d;slot=null;window.dispatchEvent(new Event('bookingfocus'));calendar();show(1);};$('booking-days').append(b);}}
async function times(){const request=++loading;const date=selectedDate;$('time-date').textContent=pretty(date);const host=$('booking-times');host.textContent='Loading times…';host.setAttribute('aria-busy','true');try{const slots=!demo&&monthOccupied!==null&&date.startsWith(monthWatch)?monthSlots(date):demo?availableStarts(date,new Set(),Date.now(),partyDuration(party())):await withTimeout((async()=>{if(!api)await connectionReady;if(!api)throw Error('Booking is not connected.');return api.availability(date,partyDuration(party()));})());if(request!==loading||date!==selectedDate)return;host.replaceChildren();if(!slots.length){const empty=document.createElement('p');empty.className='booking-times-empty';empty.textContent='No times available. Choose another day.';host.append(empty);}for(const s of slots){const b=document.createElement('button');b.type='button';b.className='booking-time';b.textContent=s.label;b.onclick=()=>{slot=s;show(2);};host.append(b);}}catch{if(request!==loading)return;host.replaceChildren();const note=document.createElement('p');note.textContent='We couldn’t check availability. Please check your connection and retry.';const retry=document.createElement('button');retry.type='button';retry.className='booking-google';retry.textContent='Retry available times';retry.onclick=times;host.append(note,retry);}finally{if(request===loading)host.removeAttribute('aria-busy');}}
const personFiles=new Map();
function people(){const count=Number($('booking-count').value);for(let i=0;i<3;i++){let card=$('person-'+i);if(!card){card=document.createElement('section');card.id='person-'+i;card.className='booking-person';card.innerHTML=`<h4>Person ${i+1}</h4><label class="service-native-label">Makeup<select id="person-makeup-${i}" class="service-native" tabindex="-1" aria-hidden="true"><option value="guest">Guest Makeup · €40</option><option value="bridal">Bridal Makeup · €60</option></select></label><details class="service-picker"><summary aria-label="Choose makeup for person ${i+1}"><span class="makeup-photo makeup-photo-guest" aria-hidden="true"></span><span class="service-picked-label">Guest Makeup · €40</span><span class="service-chevron" aria-hidden="true">⌄</span></summary><div class="service-options" role="group" aria-label="Makeup services">${['guest','bridal'].map(kind=>`<button type="button" data-service="${kind}" aria-pressed="${kind==='guest'}"><span class="makeup-photo makeup-photo-${kind}" aria-hidden="true"></span><span><strong>${kind==='guest'?'Guest Makeup · €40':'Bridal Makeup · €60'}</strong><small>${kind==='guest'?'Soft glam · 60 minutes':'Full bridal glam · 90 minutes'}</small></span></button>`).join('')}</div></details><div class="inspo-upload"><p class="booking-small">Have a look in mind? <span>Optional</span></p><button type="button" id="person-add-${i}" class="inspo-add" aria-label="Add inspo for person ${i+1}"><span aria-hidden="true">＋</span> Add inspo</button><p id="person-upload-help-${i}" class="booking-small">Up to 2 images · JPEG, PNG or WebP · 3 MB each</p><input id="person-files-${i}" class="inspo-input" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Inspiration files for person ${i+1}" aria-describedby="person-upload-help-${i}" multiple hidden></div><div id="person-previews-${i}" class="inspiration-previews"></div><button type="button" id="person-clear-${i}" class="text-link" hidden>Remove images</button>`;$('booking-people').append(card);const picker=card.querySelector('.service-picker');picker.addEventListener('keydown',e=>{if(e.key==='Escape'){picker.open=false;picker.querySelector('summary').focus();}});picker.querySelectorAll('[data-service]').forEach(button=>button.onclick=()=>{const kind=button.dataset.service,select=$('person-makeup-'+i);select.value=kind;picker.querySelector('summary .makeup-photo').className='makeup-photo makeup-photo-'+kind;picker.querySelector('.service-picked-label').textContent=select.selectedOptions[0].textContent;picker.querySelectorAll('[data-service]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));picker.open=false;picker.querySelector('summary').focus();select.dispatchEvent(new Event('change',{bubbles:true}));});$('person-add-'+i).onclick=()=>$('person-files-'+i).click();$('person-clear-'+i).onclick=()=>{$('person-files-'+i).value='';personFiles.delete(i);$('person-previews-'+i).replaceChildren();$('person-clear-'+i).hidden=true;};$('person-files-'+i).onchange=()=>{
 const input=$('person-files-'+i),selected=[...input.files];input.value='';
 try{personFiles.set(i,appendInspiration(personFiles.get(i)||[],selected));render();message((personFiles.get(i)||[]).length+' of 2 inspiration images selected.');}catch(e){message(e.message);}
 function render(){const files=personFiles.get(i)||[],previews=$('person-previews-'+i);previews.replaceChildren();$('person-clear-'+i).hidden=!files.length;
 for(const file of files){const item=document.createElement('div');item.className='inspo-item';const img=document.createElement('img');img.alt=file.name;img.src=URL.createObjectURL(file);img.onload=()=>URL.revokeObjectURL(img.src);const remove=document.createElement('button');remove.type='button';remove.className='inspo-remove';remove.textContent='×';remove.setAttribute('aria-label','Remove '+file.name);remove.onclick=()=>{personFiles.set(i,(personFiles.get(i)||[]).filter(f=>f!==file));render();};item.append(img,remove);previews.append(item);}}
 }}const current=$('person-makeup-'+i).value;const picker=card.querySelector('.service-picker');picker.querySelector('summary .makeup-photo').className='makeup-photo makeup-photo-'+current;picker.querySelector('.service-picked-label').textContent=$('person-makeup-'+i).selectedOptions[0].textContent;picker.querySelectorAll('[data-service]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.service===current)));card.hidden=i>=count;card.querySelectorAll('input,select,button').forEach(el=>el.disabled=i>=count);}}
function party(){return Array.from({length:Number($('booking-count').value)},(_,i)=>({makeup:$('person-makeup-'+i).value}));}
function review(){
 const list=$('booking-review');list.replaceChildren();
 const row=(label,value,extra)=>{const item=document.createElement('div');item.className='review-row';const caption=document.createElement('span');caption.className='review-label';caption.textContent=label;const content=document.createElement('div');content.className='review-value';content.textContent=value;if(extra)content.append(extra);item.append(caption,content);list.append(item);return item;};
 const appointment=row('When',pretty(selectedDate)+' at '+slot.label);const duration=document.createElement('small');duration.textContent=durationLabel(partyDuration(party()));appointment.lastChild.append(duration);
 row('Contact',$('booking-name').value.trim());
 if($('booking-email').value){const change=document.createElement('button');change.type='button';change.className='review-change-email';change.textContent='Change email';change.disabled=busy||!!savedBookingId;change.onclick=()=>changeEmail(change);row('Email',$('booking-email').value,change);}
 row('Address',addressValue());
 const chosen=party(),services=['guest','bridal'].map(kind=>{const count=chosen.filter(p=>p.makeup===kind).length;return count?count+' × '+t(kind==='guest'?'Guest Makeup':'Bridal Makeup'):'';}).filter(Boolean).join(' · ');const service=row('Makeup',services);const images=chosen.reduce((total,p,i)=>total+(personFiles.get(i)||[]).length,0);if(images){const note=document.createElement('small');note.textContent=images+' inspiration '+(images===1?'image':'images');service.lastChild.append(note);}
 row('Reservation fee','€'+chosen.length*20).classList.add('review-fee');
}
async function changeEmail(button){
 if(busy||savedBookingId||completed)return;button.disabled=true;button.textContent='Changing…';button.setAttribute('aria-busy','true');
 try{if(!demo){if(!api)throw Error('Sign-in is still loading. Please try again.');await api.signOut();}updateBookingUser(null);bookingStorage.removeItem('chaimsEmailForSignIn');$('booking-consent').checked=false;$('signin-email').value='';$('email-sent-panel').hidden=true;$('email-complete').hidden=true;$('email-help').textContent='Sign in with the email you want to use for this booking. Your appointment details are saved.';emailMode(false);show(3);$('signin-email').focus({preventScroll:true});}
 catch{message('We couldn’t change your sign-in. Please try again.');button.disabled=false;button.textContent='Change email';button.removeAttribute('aria-busy');}
}
$('booking-change').onclick=()=>{if(busy||savedBookingId)return;slot=null;show(0);};
$('month-retry').onclick=()=>{monthWatch='';calendar();};
$('month-prev').onclick=()=>{month.setMonth(month.getMonth()-1);calendar();};$('month-next').onclick=()=>{month.setMonth(month.getMonth()+1);calendar();};$('booking-count').onchange=()=>{people();refreshClosedDates();};root.addEventListener('change',event=>{if(event.target.classList.contains('service-native'))refreshClosedDates();});$('wizard-back').onclick=()=>show(Math.max(0,step-1));
$('wizard-next').onclick=async()=>{if(busy)return;if(step===0){if(!selectedDate)return message('Choose your appointment date.');return show(1);}if(step===1){if(!slot)return message('Choose an available time.');return show(2);}if(step===2){for(const el of $('booking-fields').querySelectorAll('input,textarea,select')){if(!el.disabled&&!el.reportValidity())return;}try{normalisePhone($('booking-phone').value,$('booking-country').value);addressValue();}catch(e){return message(e.message);}if(!demo){busy=true;$('wizard-next').disabled=true;try{if(!api)await connectionReady;if(!api)throw Error('Booking unavailable');const current=await api.availability(selectedDate,partyDuration(party()));if(!current.some(s=>s.hour===slot.hour)){show(1);message('Your group needs more time than this slot allows. Please choose another time.');return;}}catch{message('We couldn’t check this time. Please try again.');return;}finally{busy=false;$('wizard-next').disabled=false;}}detailsReady=true;review();return show(3);}if(!user?.emailVerified)return message('Sign in with Google or an email link to request your appointment.');if(!$('booking-consent').checked)return message('Please accept the reservation policy.');if(demo){busy=true;bookingLoading(true);try{await new Promise(resolve=>setTimeout(resolve,4000));}finally{busy=false;bookingLoading(false);}$('wizard-next').focus({preventScroll:true});return message('Design preview only. No appointment has been submitted.');}if(!bookingConfig.emailEndpoint&&[...personFiles.entries()].some(([i,files])=>i<party().length&&files.length))return message('Image email delivery is not connected yet. Remove the selected files to test a booking without images; they will never be silently discarded.');busy=true;$('booking-change').disabled=true;bookingLoading(true);$('wizard-next').disabled=true;try{const result=savedBookingId?{id:savedBookingId}:await api.book({date:selectedDate,hour:slot.hour,name:$('booking-name').value.trim(),phone:normalisePhone($('booking-phone').value,$('booking-country').value),address:addressValue(),people:party(),note:$('booking-note').value.trim(),consent:true});savedBookingId=result.id;if(bookingConfig.emailEndpoint){bookingLoading(true,'Preparing your email.');const images=[...personFiles.entries()].filter(([i])=>i<party().length).flatMap(([person,files])=>files.map(file=>({person,file})));await sendBookingEmail(bookingConfig.emailEndpoint,user,result.id,'request',images);personFiles.clear();bookingSent(result.id);return;}else message('Your time is held. Reference: '+result.id+'. Automatic email is not connected yet; contact CHAIMS for bank details.');$('wizard-next').hidden=true;$('wizard-back').hidden=true;}catch(e){if(savedBookingId){message('Your time is already held. Email delivery failed; press Retry email to try again. Reference: '+savedBookingId);$('wizard-next').textContent='Retry email';$('wizard-back').hidden=true;}else message(e.code==='permission-denied'?'Your booking could not be saved because the booking details or sign-in did not pass the calendar checks. Please check your details and sign in again. If it continues, contact CHAIMS.':e.message||'Could not submit your request.');}finally{busy=false;$('booking-change').disabled=!!savedBookingId;bookingLoading(false);if($('wizard-next')){$('wizard-next').disabled=false;if(!completed)$('wizard-next').focus({preventScroll:true});}}};
$('booking-form').onsubmit=e=>{e.preventDefault();if(step===3&&!user){(api?.isEmailLink()&&!$('email-complete').hidden?$('email-complete'):$('email-send')).click();return;}$('wizard-next').click();};
$('booking-google').onclick=async()=>{if(demo){updateBookingUser({email:'preview@example.com',emailVerified:true});review();return show(3);}if(!api)return message('Sign-in is still loading.');rememberSelection();const b=$('booking-google');b.disabled=true;b.setAttribute('aria-busy','true');try{const request=api.signIn();bookingLoading(true,'Signing you in…');const result=await request;updateBookingUser(result.user);if(detailsReady||draftRestored){review();show(3);}else show(slot?2:0);}catch(e){const issue=googleSignInIssue(e.code);message(issue.message+' Reference: '+issue.reference+'.');}finally{bookingLoading(false);b.disabled=false;b.removeAttribute('aria-busy');}};
document.addEventListener('pointerdown',e=>{if(!$('booking-account').contains(e.target))$('booking-account').open=false;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('booking-account').open){$('booking-account').open=false;$('booking-account').querySelector('summary').focus();}});
$('booking-signout').onclick=()=>{$('booking-account').open=false;if(demo)updateBookingUser(null);else api?.signOut();};people();calendar();if(demo)$('booking-google').textContent='Preview sign-in · no account needed';



function updateBookingUser(u){user=u;const parts=(u?.displayName||$('booking-name').value||u?.email?.split('@')[0]||'').trim().split(/[\s._-]+/).filter(Boolean);$('booking-initials').textContent=(parts.length>1?parts[0][0]+parts.at(-1)[0]:parts[0]?.slice(0,2)||'').toLocaleUpperCase();$('booking-fields').disabled=false;$('booking-fields').hidden=false;$('booking-identity').textContent=u?.email||'';$('booking-email').value=u?.email||'';if(u?.displayName&&!$('booking-name').value)$('booking-name').value=u.displayName;people();authNavigation();if(u){message('');$('email-complete').hidden=true;$('email-sent-panel').hidden=true;if(step===3&&slot&&(detailsReady||draftRestored)){review();scrollBookingStep();}}}
const draftFields=['name','phone','street','postcode','city','country','note'];
function rememberSelection(){if(selectedDate&&slot)bookingStorage.setItem('chaimsBookingSelection',JSON.stringify({date:selectedDate,hour:slot.hour}));}
function snapshotDraft(){return {date:selectedDate,hour:slot?.hour,fields:Object.fromEntries(draftFields.map(key=>[key,$('booking-'+key).value])),people:party(),files:[...personFiles.entries()].map(([i,files])=>[i,[...files]])};}
let pendingDraft=null,emailQuotaReached=false;
async function restoreDraft(selection){try{const draft=await withTimeout(loadDraft(selection),5000);if(!draft)return false;for(const key of draftFields)if(typeof draft.fields?.[key]==='string')$('booking-'+key).value=draft.fields[key];$('booking-count').value=String(draft.people.length);people();draft.people.forEach((person,i)=>{$('person-makeup-'+i).value=person.makeup;});people();for(const [i,files] of draft.files||[]){if(Number.isInteger(i)&&i>=0&&i<3&&Array.isArray(files)){personFiles.set(i,files);renderInspiration(i);}}return true;}catch{return false;}}
function renderInspiration(i){const previews=$('person-previews-'+i),files=personFiles.get(i)||[];previews.replaceChildren();$('person-clear-'+i).hidden=!files.length;for(const file of files){const item=document.createElement('div');item.className='inspo-item';const img=document.createElement('img');img.alt=file.name;img.src=URL.createObjectURL(file);img.onload=()=>URL.revokeObjectURL(img.src);const remove=document.createElement('button');remove.type='button';remove.className='inspo-remove';remove.textContent='×';remove.setAttribute('aria-label','Remove '+file.name);remove.onclick=()=>{personFiles.set(i,files.filter(f=>f!==file));renderInspiration(i);};item.append(img,remove);previews.append(item);}}
function refreshClosedDates(){monthSlotCache.clear();closedDates=unavailableDates(closures,partyDuration(party()));calendar();}
const emailVerification=createEmailVerification({verify:email=>api.completeEmailLink(email)});
const emailDelivery=createEmailSend({
 retryAt:savedResendUntil,
 ready:async()=>{if(demo)return;if(!api)await withTimeout(connectionReady);if(!api)throw Error('Sign-in is unavailable. Please refresh and try again.');},
 send:async(email,selection)=>{if(demo)return;try{await withTimeout(saveDraft(pendingDraft),5000);}catch{throw Error('Your browser could not save your booking details. Please continue with Google here, or allow website storage and retry.');}return api.sendEmailLink(email,selection);}
});
function updateEmailButton(){
 const button=$('email-send'),remaining=Math.ceil((emailDelivery.retryAt-Date.now())/1000);
 button.disabled=!emailRequestsEnabled||emailQuotaReached||emailDelivery.pending||emailVerification.pending||remaining>0;
 button.classList.toggle('email-is-sending',emailDelivery.pending);
 button.setAttribute('aria-busy',String(emailDelivery.pending));
 button.textContent=(!emailRequestsEnabled||emailQuotaReached)?'Email sign-in unavailable':emailDelivery.pending?'Sending your link…':remaining>0?'Resend in '+remaining+'s':$('email-sent-panel').hidden?button.dataset.resend?'Send new link':'Send email':'Send another link';
}
$('email-send').onclick=async()=>{
 if(emailVerification.pending||!emailRequestsEnabled||emailQuotaReached)return;
 const input=$('signin-email');input.value=input.value.trim();
 if(!input.value){message('Enter your email address.');input.focus();return;}
 if(!input.reportValidity())return;
 const email=input.value,selection=selectedDate&&slot?{date:selectedDate,hour:slot.hour}:null;
 rememberSelection();
 if(!emailDelivery.pending)pendingDraft=snapshotDraft();const request=emailDelivery.submit(email,selection);updateEmailButton();
 // Close the mobile keyboard only after activation has been captured.
 input.blur();scrollRevision++;
 try{if(await request){bookingStorage.setItem('chaimsResendUntil',String(emailDelivery.retryAt));emailSent(email,demo);}}
 catch(e){
  console.warn('Email sign-in failed:',e.code||'unknown');
  const issue=emailVerificationIssue(e.code);
  if(e.code==='auth/quota-exceeded'){emailQuotaReached=true;emailMode(false);$('email-complete').hidden=true;$('email-help').textContent='You can continue securely with Google.';$('email-sent-panel').hidden=true;message('');emailMode(false);}
  else message(issue.message+' Reference: '+issue.reference+'.');
 }
 finally{updateEmailButton();}
};
// Keep the tap target still while Safari dismisses its keyboard.
for(const id of ['email-send','email-complete'])$(id).addEventListener('pointerdown',event=>{if(event.pointerType==='touch'&&document.activeElement===$('signin-email'))event.preventDefault();});
updateEmailButton();

function emailSent(email,preview=false){
 $('email-complete').hidden=true;emailMode(true);
 const panel=$('email-sent-panel');panel.replaceChildren();
 const icon=document.createElement('span');icon.className='email-sent-icon';icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 48 48" fill="none"><rect x="5" y="12" width="38" height="27" rx="5"/><path class="envelope-fold" d="m7 15 17 12 17-12"/><path class="email-check" d="m17 29 5 5 10-11"/></svg>';
 const title=document.createElement('strong');title.textContent=preview?'Preview: check your inbox':'Open your email to continue';
 const copy=document.createElement('p');copy.textContent=preview?'This is a preview. No email was sent.':`We’ve sent a secure link to ${email}. Open that email and tap the sign-in link. Return in this browser to keep your details and inspiration photos. If the link opens in another browser, you’ll sign in there and enter your details again.`;
 const spam=document.createElement('p');spam.className='email-spam-note';spam.textContent='Can’t find it? Check your spam or junk folder.';
 panel.append(icon,title,copy,spam);panel.hidden=false;$('email-send').textContent='Send another link';message('');scrollRevision++;panel.tabIndex=-1;requestAnimationFrame(()=>{panel.focus({preventScroll:true});panel.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});});
}
function updateVerificationButton(){
 const button=$('email-complete'),pending=emailVerification.pending;
 button.disabled=pending;button.textContent=pending?'Verifying…':'Continue';
 button.classList.toggle('email-is-sending',pending);button.setAttribute('aria-busy',String(pending));
 $('signin-email').readOnly=pending;$('signin-other').disabled=pending;updateEmailButton();
}
async function completeEmail(email){
 if(emailVerification.pending||!api)return;
 if(!api.isEmailLink()&&!user?.emailVerified){$('email-send').hidden=false;return message('This link is incomplete. Send a new link and open the newest email. Reference: LINK_INCOMPLETE.');}
 bookingLoading(true,'Signing you in…');
 const request=emailVerification.submit(email);updateVerificationButton();message('');
 $('signin-email').blur();scrollRevision++;
 try{
  const result=await request;if(!result)return;
  updateBookingUser(result.user);$('email-complete').hidden=true;$('email-send').hidden=false;if(slot&&(draftRestored||detailsReady)){review();show(3);}else{show(slot?2:0);if(slot)message('You’re signed in. Please complete your booking details on this browser.');}
 }catch(e){
  console.warn('Email verification failed:',e.code||'unknown');

  const issue=emailVerificationIssue(e.code);
  $('booking-message').dataset.authError=e.code||'unknown';
  message(issue.message+' Reference: '+issue.reference+'.');
  $('email-login').hidden=false;$('signin-choices').hidden=false;$('email-send').hidden=false;$('email-complete').hidden=false;
  $('email-help').textContent='Use the same email address that received this link. You can also send a new link.';
  $('email-send').dataset.resend='true';
 }finally{if(!emailHandoffPending)bookingLoading(false);updateVerificationButton();}
}

$('email-complete').onclick=()=>{const input=$('signin-email');input.value=input.value.trim();if(!input.reportValidity()||!input.value.trim())return message('Enter the same email address that received the link.');completeEmail(input.value.trim());};
if(emailReturning)bookingLoading(true,'Signing you in…');
if(!demo){try{api=await(await import('./firebase-booking.js?v=20261210recovery')).connectBooking(bookingConfig,updateBookingUser);watchMonth();calendar();resolveConnection();}catch{resolveConnection();message('Could not connect to booking. Please refresh and try again.');}}
if(!demo&&api&&emailReturning){
 let savedSelection=null;try{savedSelection=bookingStorage.getItem('chaimsBookingSelection');}catch{}
 const saved=bookingSelection(location.href,savedSelection,today);if(saved){selectedDate=saved.date;slot={hour:saved.hour,label:String(saved.hour).padStart(2,'0')+':00'};}
 {
 draftRestored=saved?await restoreDraft(saved):false;if(draftRestored)review();else $('booking-review').textContent='Sign in, then complete your booking details on this browser.';root.classList.add('email-link-active');$('email-login').insertBefore($('email-complete'),$('email-send'));show(3);emailMode(true);$('booking-account').hidden=true;finalPanel.querySelector('h3').textContent='Confirm your email.';$('wizard-next').hidden=true;$('email-help').textContent='Enter the email address you used to request this link, then select Continue.';$('signin-choices').hidden=false;$('email-login').hidden=false;$('email-send').hidden=true;$('email-complete').hidden=false;
 let email='';try{email=bookingStorage.getItem('chaimsEmailForSignIn')||'';}catch{}
 if(!email)email=api.verifiedEmail?.()||'';
 // Only trust the email saved locally when this browser requested the link.
 // A different browser asks for the email; never take identity from the URL.
 message('');
 if(email.trim()){$('signin-email').value=email.trim();if($('signin-email').checkValidity()){finalPanel.querySelector('h3').textContent='Signing you in…';$('email-help').textContent='Verifying your secure link. Your appointment will open shortly.';await completeEmail(email.trim());if(!user?.emailVerified)finalPanel.querySelector('h3').textContent='Confirm your email.';}}
 else {$('email-help').textContent='Enter the email address that received this link, then tap Continue.';}
 if(!api.isEmailLink()&&!user?.emailVerified){$('email-complete').hidden=true;$('email-send').hidden=false;$('email-send').dataset.resend='true';emailMode(false);$('email-help').textContent='Request a fresh sign-in link, or continue with Google.';finalPanel.querySelector('h3').textContent='Sign in to continue.';message('This link is incomplete. Send a new link and open the newest email. Reference: LINK_INCOMPLETE.');}
 }
}

if(emailReturning){emailMode(emailOnly);await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));finishEmailHandoff();}
function bookingSent(id){
 message('');completed=true;loading++;clearDraft().catch(()=>{});bookingStorage.removeItem('chaimsBookingSelection');$('booking-change').hidden=true;const form=$('booking-form');form.hidden=true;const panel=document.createElement('section');panel.className='booking-complete';
 const badge=document.createElement('button');badge.type='button';badge.className='booking-verified';badge.disabled=true;badge.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m7 12 3 3 7-7"/></svg> Email sent';
 const title=document.createElement('h3');title.tabIndex=-1;title.textContent='Your request is received.';
 const copy=document.createElement('p');copy.textContent='Email sent. Please check your inbox or spam folder for further instructions.';
 const reference=document.createElement('a');reference.className='booking-prep-link';reference.href='#preparation';reference.textContent='24h before the appointment';reference.onclick=event=>{event.preventDefault();document.documentElement.classList.remove('email-return','booking-focus');history.replaceState(null,'',location.pathname+location.search+'#preparation');requestAnimationFrame(()=>document.getElementById('preparation')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'}));};
 const again=document.createElement('button');again.type='button';again.className='booking-new-intake text-link';again.textContent='Start a new booking';const note=document.createElement('p');note.className='booking-small';note.textContent='A new booking does not cancel this request. To correct it, reply to your booking email.';again.onclick=()=>{panel.remove();form.hidden=false;form.reset();completed=false;savedBookingId=null;selectedDate='';slot=null;personFiles.clear();for(let i=0;i<3;i++){$('person-previews-'+i)?.replaceChildren();if($('person-clear-'+i))$('person-clear-'+i).hidden=true;}$('booking-email').value=user?.email||'';$('booking-name').value=user?.displayName||'';$('booking-fields').disabled=false;$('booking-fields').hidden=false;$('wizard-next').hidden=false;$('wizard-next').disabled=false;$('booking-change').disabled=false;people();month=new Date(dateKey()+'T12:00:00');month.setDate(1);show(0);};panel.setAttribute('role','status');panel.append(badge,title,copy,reference,note,again);form.after(panel);$('wizard-progress').textContent='Complete';title.focus({preventScroll:true});scrollBookingStep();
}



setInterval(updateEmailButton,1000);


const detailIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="3"/><path d="M5 21v-3a7 7 0 0 1 14 0v3"/></svg>';for(const heading of root.querySelectorAll('.form-tile h4,.booking-person h4')){heading.classList.add('form-heading');const icon=heading.textContent.includes('address')?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>':heading.textContent.includes('Contact')?'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="3"/><path d="M10 18h4"/></svg>':detailIcon;heading.insertAdjacentHTML('afterbegin',icon);}

$('signin-other').onclick=()=>{emailMode(false);$('email-complete').hidden=true;$('email-send').hidden=false;$('email-sent-panel').hidden=true;$('email-help').textContent='No password needed. We’ll email you a secure sign-in link.';message('');};
window.addEventListener('languagechange',()=>{calendar();if(step===1&&selectedDate)times();if(step===3&&slot&&(detailsReady||draftRestored)){review();scrollBookingStep();}});

function addressValue(){return formatAddress({street:$('booking-street').value,postcode:$('booking-postcode').value,city:$('booking-city').value,country:$('booking-country').value});}

// Refresh availability when returning from mail, another tab, or a suspended mobile browser.
function refreshVisibleAvailability(){if(!document.hidden&&step===1&&selectedDate&&!busy)times();}
window.addEventListener('pageshow',refreshVisibleAvailability);
document.addEventListener('visibilitychange',refreshVisibleAvailability);
