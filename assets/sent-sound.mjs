// A short original rising chime; no recording or external audio download.
export function createSentSound(Audio=globalThis.AudioContext||globalThis.webkitAudioContext){
 let context;
 return {
  unlock(){try{if(!Audio)return;context ||= new Audio();if(context.state==='suspended')context.resume().catch(()=>{});}catch{}},
  play(){
   if(!context||context.state!=='running')return;
   try{const now=context.currentTime,gain=context.createGain();gain.connect(context.destination);
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.055,now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+.48);
    const tone=context.createOscillator();tone.type='sine';tone.frequency.setValueAtTime(660,now);tone.frequency.exponentialRampToValueAtTime(1100,now+.2);tone.connect(gain);tone.start(now);tone.stop(now+.5);tone.onended=()=>{tone.disconnect();gain.disconnect();};
   }catch{}
  }
 };
}
