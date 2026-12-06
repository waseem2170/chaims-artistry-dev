// A single gentle demonstration; pointer or keyboard input always takes priority.
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
for(const comparison of document.querySelectorAll('.makeup-comparison')){
 const photo=comparison.querySelector('.comparison-photo'),input=comparison.querySelector('input');
 let frame=0,played=false,dragging=false,interacted=false;
 const update=value=>{
  const n=Math.max(0,Math.min(100,Number(value)));
  input.value=String(Math.round(n));comparison.style.setProperty('--reveal',n+'%');
  input.setAttribute('aria-valuetext',Math.round(n)+'% before, '+Math.round(100-n)+'% after');
 };
 const interrupt=()=>{interacted=true;played=true;cancelAnimationFrame(frame);frame=0;};
 input.addEventListener('input',()=>{interrupt();update(input.value);});
 input.addEventListener('pointerdown',interrupt);input.addEventListener('keydown',interrupt);
 const move=event=>{const rect=photo.getBoundingClientRect();update((event.clientX-rect.left)/rect.width*100);};
 photo.addEventListener('pointerdown',event=>{if(event.button!==0)return;interrupt();dragging=true;photo.setPointerCapture(event.pointerId);move(event);});
 photo.addEventListener('pointermove',event=>{if(dragging)move(event);});
 photo.addEventListener('pointerup',()=>dragging=false);photo.addEventListener('pointercancel',()=>dragging=false);
 reduced.addEventListener('change',()=>{if(reduced.matches){interrupt();update(50);}});
 update(50);
 if(reduced.matches||!('IntersectionObserver' in window))continue;
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting){if(frame){interrupt();update(50);}continue;}
   if(played)continue;played=true;
   const images=[...photo.querySelectorAll('img')];
   Promise.all(images.map(img=>img.decode?.().catch(()=>{}))).then(()=>{
    if(!entry.target.isConnected||interacted||dragging||reduced.matches)return;
    const rect=photo.getBoundingClientRect();if(rect.bottom<0||rect.top>innerHeight)return;
    let start=null;const smooth=x=>x*x*(3-2*x);
    function tick(now){
     start??=now;const p=Math.min(1,(now-start)/2200);
     update(p<.72?10+80*smooth(p/.72):90-40*smooth((p-.72)/.28));
     if(p<1)frame=requestAnimationFrame(tick);else{frame=0;observer.disconnect();}
    }
    frame=requestAnimationFrame(tick);
   });
  }
 },{threshold:.55});observer.observe(photo);
}
