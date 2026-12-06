import {dateKey} from '../assets/schedule.mjs';
import {mergeClosure} from '../assets/vacation.mjs';
export const BUSY_SOURCE='googleCalendarBusy';
const hourFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Brussels',hour:'2-digit',hourCycle:'h23'});
// Google expands recurrence, including exceptions, before these intervals reach us.
// Public documents contain hours only: never titles, descriptions or event IDs.
export function busyDays(events,project,from,until){
 const days=new Map();const add=(date,hour)=>{if(date>=from&&date<until){if(!days.has(date))days.set(date,new Set());days.get(date).add(hour);}};
 for(const event of events){
  if(event.status==='cancelled'||event.transparency==='transparent'||event.attendees?.some(a=>a.self&&a.responseStatus==='declined'))continue;
  if(event.extendedProperties?.private?.chaimsProject===project)continue;
  if(event.start?.date&&event.end?.date){
   for(let ms=Date.parse((event.start.date<from?from:event.start.date)+'T12:00:00Z');ms<Date.parse((event.end.date<until?event.end.date:until)+'T12:00:00Z');ms+=86400000){const date=new Date(ms).toISOString().slice(0,10);for(let h=0;h<=24;h++)add(date,h);}
  }else{
   const start=Date.parse(event.start?.dateTime),end=Date.parse(event.end?.dateTime);
   if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw Error('Invalid calendar event interval');
   // Round occupied time outward and retain the existing one-hour travel buffer.
   const lower=Math.max(Math.floor(start/3600000)*3600000,Date.parse(from+'T00:00:00Z')-86400000);
   const upper=Math.min(end+3600000,Date.parse(until+'T00:00:00Z')+86400000);
   for(let ms=lower;ms<upper;ms+=3600000){const date=dateKey(new Date(ms));add(date,Number(hourFormat.format(new Date(ms))));}
  }
 }
 return new Map([...days].map(([day,hours])=>[day,[...hours].sort((a,b)=>a-b)]));
}
export function mergeBusy(closed,hours){
 // Preserve legacy closures without a source map as a separate source.
 if(closed&&!closed.blocks&&!closed.jobId)closed={...closed,blocks:{legacy:closed.hours||Array.from({length:25},(_,i)=>i)}};
 return mergeClosure(closed,BUSY_SOURCE,hours?.length?hours:null);
}
export async function fetchBusyEvents(calendarId,accessToken,from,until){
 const events=[];let pageToken='';
 for(let page=0;page<20;page++){
  const query=new URLSearchParams({singleEvents:'true',showDeleted:'false',maxResults:'2500',timeMin:from+'T00:00:00+01:00',timeMax:until+'T00:00:00+01:00',timeZone:'Europe/Brussels',fields:'items(status,transparency,start,end,attendees(self,responseStatus),extendedProperties/private),nextPageToken'});
  if(pageToken)query.set('pageToken',pageToken);
  const response=await fetch('https://www.googleapis.com/calendar/v3/calendars/'+encodeURIComponent(calendarId)+'/events?'+query,{headers:{Authorization:'Bearer '+accessToken}});
  if(!response.ok)throw Error('Calendar availability read failed');
  const data=await response.json();if(!Array.isArray(data.items))throw Error('Incomplete calendar response');events.push(...data.items);pageToken=data.nextPageToken||'';if(!pageToken)return events;
 }
 throw Error('Calendar availability exceeded page limit; existing blocks retained');
}
