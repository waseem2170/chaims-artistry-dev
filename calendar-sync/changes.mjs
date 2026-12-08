// A recent-change feed avoids waiting for the rolling booking scan. Checkpoint
// only after a complete response; overlap tolerates indexing/clock delays.
export async function recentBookingChanges(calendarId,accessToken,project,since,now=Date.now(),fetcher=fetch){
 const stamp=Date.parse(since),from=Number.isFinite(stamp)?Math.min(stamp,now)-120000:now-600000;
 const ids=new Set();let pageToken;
 for(let page=0;page<20;page++){
  const params=new URLSearchParams({updatedMin:new Date(from).toISOString(),showDeleted:'true',maxResults:'250'});
  if(pageToken)params.set('pageToken',pageToken);
  const r=await fetcher(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params}`,{headers:{Authorization:'Bearer '+accessToken}});
  if(!r.ok)throw Error('Recent calendar changes unavailable');
  const data=await r.json();
  for(const event of data.items||[]){const p=event.extendedProperties?.private;if(p?.chaimsProject===project&&/^\w{1,100}$/.test(p.chaimsBookingId||''))ids.add(p.chaimsBookingId);}
  pageToken=data.nextPageToken;if(!pageToken)return [...ids];
 }
 throw Error('Recent calendar changes exceeded scan limit');
}
export function scheduledTasks(time){return Math.floor(time/60000)%5===0?['sync','expire']:['sync'];}
