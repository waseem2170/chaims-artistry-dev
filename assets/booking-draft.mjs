// A short-lived, browser-local draft. Files stay on this device and never enter URLs.
const KEY='current',TTL=24*60*60*1000;
export function validDraft(draft,selection,now=Date.now()){
 return !!draft&&draft.version===1&&Number.isFinite(draft.savedAt)&&now>=draft.savedAt&&now-draft.savedAt<TTL&&draft.date===selection?.date&&draft.hour===selection?.hour&&['name','phone','street','postcode','city'].every(key=>typeof draft.fields?.[key]==='string'&&draft.fields[key].trim())&&['BE','NL'].includes(draft.fields?.country)&&Array.isArray(draft.people)&&draft.people.length>=1&&draft.people.length<=3&&draft.people.every(p=>['guest','bridal'].includes(p.makeup));
}
function database(){return new Promise((resolve,reject)=>{const request=indexedDB.open('chaims-booking-draft',1);request.onupgradeneeded=()=>request.result.createObjectStore('drafts');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
async function access(mode,action){const db=await database();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('drafts',mode),request=action(tx.objectStore('drafts'));tx.oncomplete=()=>resolve(request?.result);tx.onabort=tx.onerror=()=>reject(tx.error||Error('Draft unavailable'));});}finally{db.close();}}
export const saveDraft=draft=>access('readwrite',store=>store.put({...draft,version:1,savedAt:Date.now()},KEY));
export const clearDraft=()=>access('readwrite',store=>store.delete(KEY));
export async function loadDraft(selection){const draft=await access('readonly',store=>store.get(KEY));if(validDraft(draft,selection))return draft;await clearDraft();return null;}
