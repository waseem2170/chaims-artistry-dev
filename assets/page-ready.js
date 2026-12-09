// Keep the opening screen in place until the page's visual assets are decoded.
(() => {
 const html=document.documentElement;
 const emailReturn=new URLSearchParams(location.search).has('oobCode')||new URLSearchParams(location.search).has('emailSignIn');
 if(!emailReturn)html.classList.add('page-loading');
 window.pageVisualsReady=new Promise(resolve=>{
  const prepare=async()=>{
   const images=[...document.images],backgrounds=new Set();
   const decode=async image=>{
    if(!image.complete)await new Promise(done=>{image.addEventListener('load',done,{once:true});image.addEventListener('error',done,{once:true});});
    if(image.naturalWidth){try{await image.decode?.();}catch{}image.classList.add('artwork-decoded');}
    else image.classList.add('artwork-unavailable');
   };
   // Lazy images also load behind the intro, so later sections do not pop in.
   images.forEach(image=>image.loading='eager');
   for(const element of [document.body,...document.body.querySelectorAll('*')]){
    const background=getComputedStyle(element).backgroundImage;
    for(const match of background.matchAll(/url\(["']?([^"')]+)["']?\)/g))backgrounds.add(match[1]);
   }
   const waiting=setTimeout(()=>{const status=document.querySelector('.intro-load-status');if(status)status.textContent='Loading the images… Please check your connection.';},15000);
   const fonts=document.fonts?Promise.allSettled([
    ...[300,400,500,600].map(weight=>document.fonts.load(weight+' 48px "Cormorant Garamond"')),
    ...[300,400,500,600].map(weight=>document.fonts.load(weight+' 16px "DM Sans"'))
   ]):Promise.resolve();
   await Promise.allSettled([...images.map(decode),...Array.from(backgrounds,src=>{const image=new Image();image.src=src;return decode(image);}),fonts]);
   clearTimeout(waiting);
   if(!emailReturn&&!matchMedia('(prefers-reduced-motion: reduce)').matches)html.classList.add('intro-locked');
   html.classList.remove('page-loading');html.classList.add('page-visuals-ready');
   document.querySelector('.intro-load-status')?.remove();
   const skip=document.querySelector('.intro-skip');if(skip){skip.disabled=false;skip.textContent='Skip';}
   resolve();window.dispatchEvent(new Event('pagevisualsready'));
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',prepare,{once:true});else prepare();
 });
})();
