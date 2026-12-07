import {blockedBooking} from './vacation.mjs?v=20261029repeat';
// Use the same appointment duration and travel-buffer check as the time picker.
export function closureHasStarts(closed,minutes=60){return Array.from({length:11},(_,i)=>i+9).some(hour=>!blockedBooking(closed,{hour,durationMinutes:minutes}));}
export function unavailableDates(closures,minutes=60){return new Set([...closures].filter(([,closed])=>!closureHasStarts(closed,minutes)).map(([date])=>date));}
