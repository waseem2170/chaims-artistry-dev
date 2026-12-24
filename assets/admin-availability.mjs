import {dateKey,bookingDuration} from './schedule.mjs?v=20261026b'

const pad=n=>String(n).padStart(2,'0')
const time=minutes=>pad(Math.floor(minutes/60))+':'+pad(minutes%60)
const asDate=key=>new Date(key+'T12:00:00Z')
const label=(key,opts)=>asDate(key).toLocaleDateString('en-GB',{...opts,timeZone:'UTC'})
export function monthDays(key,offset=0){
 const d=asDate(key)
 const first=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+offset,1))
 const last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0))
 const month=first.toISOString().slice(0,7)
 return {month,leading:(first.getUTCDay()+6)%7,days:Array.from({length:last.getUTCDate()},(_,i)=>month+'-'+pad(i+1))}
}

// Busy hours are the same occupied hours that the booking form uses, including travel.
export function busyRanges(closed,bookings,date){
 if(closed&&(closed.fullDay||!Array.isArray(closed.hours)))return ['All day']
 const ranges=[]
 for(const h of closed?.hours||[])if(Number.isInteger(h)&&h>=0&&h<24)ranges.push([h*60,(h+1)*60])
 for(const b of bookings){
  if(b.date!==date||!Number.isInteger(b.hour)||!['pending_payment','pending_approval','awaiting_payment','confirmed'].includes(b.status))continue
  const start=b.hour*60
  ranges.push([start,Math.min(1440,start+bookingDuration(b))])
 }
 const merged=[]
 for(const [start,end] of ranges.sort((a,b)=>a[0]-b[0])){
  const last=merged.at(-1)
  if(last&&start<=last[1])last[1]=Math.max(last[1],end)
  else merged.push([start,end])
 }
 return merged.map(([a,b])=>a===0&&b===1440?'All day':time(a)+' – '+time(b))
}

export function setupAvailability({getApi}){
 const $=id=>document.getElementById(id)
 let selected,closures,bookings,stop,version=0,failed
 function showDay(){
  for(const btn of $('month-days').children)btn.setAttribute('aria-pressed',String(btn.dataset.date===selected))
  $('day-name').textContent=label(selected,{weekday:'long',day:'numeric',month:'long'})
  $('open-calendar').href='https://calendar.google.com/calendar/u/0/r/day/'+selected.split('-').map(Number).join('/')
  const host=$('day-slots')
  host.replaceChildren()
  function message(value){
   const p=document.createElement('p')
   p.textContent=value
   host.append(p)
  }
  if(failed)return message('Couldn’t load all busy times. Check Google Calendar and Appointments.')
  if(!closures||!bookings)return message('Checking busy times…')
  const slots=busyRanges(closures.get(selected),bookings,selected)
  if(!slots.length)return message('No busy times recorded.')
  for(const slot of slots){
   const row=document.createElement('div'),state=document.createElement('span')
   row.textContent=slot
   state.textContent='Busy'
   row.append(state)
   host.append(row)
  }
 }
 function month(offset){
  const {days,leading,month}=monthDays(selected,offset)
  const today=dateKey()
  if(offset)selected=today.startsWith(month)?today:days[0]
  $('month-name').textContent=label(selected,{month:'long',year:'numeric'})
  $('month-days').replaceChildren()
  days.forEach((key,i)=>{
   const btn=document.createElement('button'),number=document.createElement('span')
   if(!i)btn.style.gridColumnStart=leading+1
   btn.dataset.date=key
   btn.setAttribute('aria-label',label(key,{dateStyle:'full'}))
   if(key===today)btn.setAttribute('aria-current','date')
   number.textContent=i+1
   btn.append(number)
   btn.onclick=()=>{selected=key;showDay()}
   $('month-days').append(btn)
  })
  showDay()
 }
 $('month-previous').onclick=()=>month(-1)
 $('month-next').onclick=()=>month(1)
 function close(){
  version++
  stop?.()
  stop=closures=bookings=null
  $('day-slots').replaceChildren()
  document.querySelector('.block-guide').open=false
 }
 function open(){
  close()
  selected=dateKey()
  failed=false
  month(0)
  const id=version
  const error=()=>{if(version===id){failed=true;showDay()}}
  try{
   stop=getApi().watchClosedDates((_,map)=>{if(version===id){closures=map;showDay()}},error)
   getApi().listAdminBookings().then(list=>{if(version===id){bookings=list;showDay()}},error)
  }catch{error()}
 }
 return {open,close}
}
