export function requestTime(value){
 let milliseconds;
 try{milliseconds=typeof value?.toMillis==='function'?value.toMillis():typeof value?.seconds==='number'?value.seconds*1000:typeof value==='number'?value:Date.parse(value);}catch{return null;}
 return Number.isFinite(milliseconds)?milliseconds:null;
}
export function requestAge(value,now=Date.now(),language='en'){
 const at=requestTime(value);if(at===null)return 'New request';
 const elapsed=Math.max(0,now-at),format=new Intl.RelativeTimeFormat(language,{numeric:'auto',style:'short'});
 if(elapsed<60000)return format.format(0,'second');
 for(const [unit,length,limit] of [['minute',60000,60],['hour',3600000,24],['day',86400000,30],['month',2592000000,12]]){
  const count=Math.floor(elapsed/length);if(count<limit)return format.format(-count,unit);
 }
 return format.format(-Math.floor(elapsed/31536000000),'year');
}
