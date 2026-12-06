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
