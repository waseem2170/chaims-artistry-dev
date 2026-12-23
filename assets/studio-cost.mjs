// Each booking has three independently reserved slots. Legacy renders may
// have no recorded usage, so never present their cost as zero.
export function studioCost(bookings){
 let uses=0,priced=0,micros=0
 for(const b of bookings){
  const count=Math.max(0,Math.min(3,Number(b.studioUses)||0))
  uses+=count
  for(let i=1;i<=count;i++){
   const cost=b['studioCostMicros'+i]
   if(Number.isSafeInteger(cost)&&cost>0){priced++;micros+=cost}
  }
 }
 if(!uses)return ''
 const renders=uses+(uses===1?' render':' renders')
 if(!priced)return renders+' · Cost unavailable'
 return renders+' · Est. '+dollars(micros)+(priced<uses?' for '+priced+' of '+uses:'')
}
export const dollars=micros=>'$'+(micros/1e6).toFixed(3).replace(/(\.\d\d)0$/,'$1')
