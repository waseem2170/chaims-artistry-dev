export function authErrorCode(code){
 return typeof code==='string'?(code.match(/^auth\/[a-z-]+/)?.[0]||code):'';
}
const tokenFailures=new Set(['auth/firebase-app-check-token-is-invalid','auth/app-check-token-is-invalid','auth/invalid-app-credential','auth/security-check-unavailable']);
// A rejected attestation does not redeem an email code. Refresh it once and retry.
// Never retry invalid/expired email codes, account errors, or arbitrary failures.
export async function withAuthAttestation(action,attest){
 try{await attest(false);return await action();}
 catch(error){
  if(!tokenFailures.has(authErrorCode(error?.code)))throw error;
  await attest(true);
  return action();
 }
}
