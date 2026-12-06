import {withTimeout} from './vacation.mjs';
import {initializeAppCheck,ReCaptchaEnterpriseProvider,getToken} from 'https://www.gstatic.com/firebasejs/12.4.0/firebase-app-check.js';
let attestation;
const localPreview=()=>['localhost','127.0.0.1','[::1]'].includes(location.hostname);
export function configureAttestation(app,config){
 if(config.recaptchaEnterpriseSiteKey&&!localPreview()&&!attestation)attestation=initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(config.recaptchaEnterpriseSiteKey),isTokenAutoRefreshEnabled:true});
}
export async function bookingAttestation(forceRefresh=false){
 if(!attestation)return null;
 try{return (await withTimeout(getToken(attestation,forceRefresh),20000)).token;}
 catch{const error=Error('The security check could not finish. Please retry.');error.code='auth/security-check-unavailable';throw error;}
}
