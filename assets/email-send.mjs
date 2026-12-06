// Queue the first activation during setup and keep one request in flight.
export function createEmailSend({ready,send,now=Date.now,retryAt=0,cooldown=30000}){
 let pending=false,until=Number.isFinite(retryAt)?Math.min(retryAt,now()+cooldown):0;
 return {
  get pending(){return pending;},
  get retryAt(){return until;},
  async submit(email,selection){
   if(pending||now()<until)return false;
   pending=true;
   try{
    await ready();
    await send(email,selection);
    until=now()+cooldown;
    return true;
   }finally{pending=false;}
  }
 };
}

export function createEmailVerification({verify}){
 let pending=false;
 return {
  get pending(){return pending;},
  async submit(email){
   if(pending)return null;
   pending=true;
   try{return await verify(email);}finally{pending=false;}
  }
 };
}
