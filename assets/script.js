'use strict';
document.getElementById('year').textContent = new Date().getFullYear();
const toggle = document.querySelector('.menu-toggle');
const navigation = document.getElementById('navigation');
function setMenuOpen(open) {
  navigation.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  toggle.textContent = open ? '×' : '☰';
}
toggle.addEventListener('click', () => setMenuOpen(!navigation.classList.contains('open')));
navigation.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenuOpen(false)));
document.addEventListener('click', event => {
  if (!navigation.contains(event.target) && !toggle.contains(event.target)) setMenuOpen(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) { setMenuOpen(false); toggle.focus(); }
});

// Accessible accordion and scroll-driven preparation timeline.
const prepTimeline = document.querySelector('.prep-grid');
const prepSteps = [...prepTimeline.querySelectorAll('.prep-step')];
const prepTriggers = [...prepTimeline.querySelectorAll('.prep-trigger')];
function setPrepOpen(trigger, open) {
  trigger.setAttribute('aria-expanded', String(open));
  document.getElementById(trigger.getAttribute('aria-controls')).hidden = !open;
}
prepTriggers.forEach(trigger => {
  setPrepOpen(trigger, false);
  trigger.addEventListener('click', () => {
    const open = trigger.getAttribute('aria-expanded') !== 'true';
    prepTriggers.forEach(other => setPrepOpen(other, other === trigger && open));
    updatePrepProgress();
    // Center the tile after the accordion has its final layout height.
    requestAnimationFrame(() => {
      const tile = trigger.closest('.prep-step');
      const timelineTop = prepTimeline.getBoundingClientRect().top + window.scrollY;
      const target = timelineTop + tile.offsetTop + tile.offsetHeight / 2 - window.innerHeight / 2;
      window.scrollTo({
        top: Math.max(0, target),
        behavior: reducedMotion.matches ? 'instant' : 'smooth'
      });
    });
  });
});
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const prepProgress = prepTimeline.querySelector('.prep-progress');
const clampPrep = value => Math.max(0, Math.min(1, value));
const smoothPrep = value => value * value * (3 - 2 * value);
// One rendering loop: read geometry first, then update visual styles.
let prepFrame = 0;
let prepLastTime = 0;
const prepScales = prepSteps.map(() => 1);
function updatePrepProgress() {
  if (!prepFrame) prepFrame = requestAnimationFrame(renderPrepFrame);
}
function renderPrepFrame(time) {
  prepFrame = 0;
  const elapsed = prepLastTime ? Math.min(64, time - prepLastTime) : 16.67;
  prepLastTime = time;
  const rect = prepTimeline.getBoundingClientRect();
  const viewport = window.innerHeight;
  const mobile = window.innerWidth <= 700;
  // Complete every layout read before writing any styles.
  const offsets = prepSteps.map(step => step.offsetTop + step.offsetHeight / 2);
  const focusY = viewport / 2;
  const lineHeight = focusY - rect.top;
  const progress = clampPrep(lineHeight / Math.max(1, rect.height));
  const centers = offsets.map(offset => rect.top + offset);
  let activeIndex = -1;
  let nearestDistance = Infinity;
  const heights = prepSteps.map(step => step.offsetHeight);
  centers.forEach((center, index) => {
    const visible = center + heights[index] / 2 > 0 && center - heights[index] / 2 < viewport;
    const distance = Math.abs(center - focusY);
    if (visible && distance < nearestDistance) {
      nearestDistance = distance;
      activeIndex = index;
    }
  });
  const blend = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 65);
  let settling = false;
  prepProgress.style.transform = `scaleY(${progress})`;
  prepSteps.forEach((step, index) => {
    const active = index === activeIndex;
    // Finish revealing before the gold line reaches the tile: no opacity jump on selection.
    const reveal = reducedMotion.matches ? 1 : smoothPrep(clampPrep((viewport * 1.08 - centers[index]) / (viewport * 0.2)));
    const targetScale = reducedMotion.matches ? 1 : active ? (mobile ? 1.035 : 1.06) : 0.93;
    prepScales[index] += (targetScale - prepScales[index]) * blend;
    if (Math.abs(targetScale - prepScales[index]) < 0.0005) prepScales[index] = targetScale;
    else settling = true;
    const direction = index % 2 === 0 ? -1 : 1;
    step.classList.toggle('is-current', active);
    step.style.setProperty('--prep-x', `${direction * (mobile ? 16 : 36) * (1 - reveal)}px`);
    step.style.setProperty('--prep-scale', prepScales[index].toFixed(4));
    step.style.setProperty('--prep-opacity', reveal.toFixed(4));
  });
  if (settling) updatePrepProgress();
  else prepLastTime = 0;
}
// Always follow the viewport centre, including while an accordion centres itself.
window.addEventListener('scroll', updatePrepProgress, { passive: true });
window.addEventListener('resize', updatePrepProgress);
reducedMotion.addEventListener('change', updatePrepProgress);
if ('ResizeObserver' in window) new ResizeObserver(updatePrepProgress).observe(prepTimeline);
prepTimeline.classList.add('scroll-animated');
updatePrepProgress();

// Remove the finished fullscreen intro from painting and hit testing entirely.
const signatureIntro = document.querySelector('.signature-intro');
if(document.documentElement.classList.contains('skip-intro')){signatureIntro?.remove();document.body.classList.add('intro-complete');}
else if(reducedMotion.matches)window.pageVisualsReady.then(()=>{signatureIntro?.remove();document.documentElement.classList.remove('intro-locked');document.body.classList.add('intro-complete');});
signatureIntro?.addEventListener('animationstart', event => {
  if (['logo-open-top','logo-open-bottom'].includes(event.animationName)) {
    const skip=signatureIntro.querySelector('.intro-skip');if(skip)skip.hidden=true;
  }
});
signatureIntro?.addEventListener('animationend', event => {
  if (event.target === signatureIntro && ['signature-exit', 'logo-intro-finish'].includes(event.animationName)) {
    signatureIntro.remove();
    document.documentElement.classList.remove('intro-locked');
  }
});

// Light, time-based falling glitter. A single canvas avoids animating many DOM nodes.
(() => {
  const hero = document.querySelector('.velvet-hero');
  const canvas = hero?.querySelector('.hero-glitter');
  const context = canvas?.getContext('2d', { alpha: true });
  if (!context) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, particles = [], frame = 0, last = 0;
  let visible = false;
  const random = (a, b) => a + Math.random() * (b - a);
  function resizeGlitter() {
    width = hero.clientWidth; height = hero.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    particles = Array.from({length: width < 701 ? 70 : 150}, () => ({
      x: random(0, width), y: random(0, height), size: random(.65, 1.65),
      speed: random(32, 64), drift: random(-7, 9), phase: random(0, Math.PI * 2)
    }));
  }
  function tick(time) {
    frame = 0;
    if (!visible || document.hidden || motion.matches) { last = 0; return; }
    const dt = last ? Math.min((time - last) / 1000, .05) : 0;
    last = time; context.clearRect(0, 0, width, height);
    for (const p of particles) {
      p.y += p.speed * dt; p.x += p.drift * dt;
      if (p.y > height + 5) { p.y = -5; p.x = random(0, width); }
      if (p.x < -5) p.x = width + 5;
      if (p.x > width + 5) p.x = -5;
      // Centre stays quiet so the logo and button are always clear.
      const edge = Math.abs(p.x / width - .5) > .25 ? 1 : .55;
      context.globalAlpha = edge * (.48 + .32 * (1 + Math.sin(time / 1700 + p.phase)) / 2);
      context.fillStyle = '#efd1aa'; context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2); context.fill();
    }
    context.globalAlpha = 1;
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0; last = 0;
    if (visible && !document.hidden && !motion.matches) frame = requestAnimationFrame(tick);
    else context.clearRect(0, 0, width, height);
  }
  resizeGlitter();
  if ('ResizeObserver' in window) new ResizeObserver(resizeGlitter).observe(hero);
  else window.addEventListener('resize', resizeGlitter);
  if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting; sync();
  }).observe(hero);
  else { visible = true; sync(); }
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
})();

// Place the calendar directly below the fixed brand header.
function centerBooking() {
  const panel = document.querySelector('.calendar-frame');
  if (!panel) return;
  const fixedHeaders = [...document.querySelectorAll('header,.brand-header,.sticky-logo')].filter(el => {
    const style=getComputedStyle(el),rect=el.getBoundingClientRect();
    return ['fixed','sticky'].includes(style.position)&&rect.top<=1&&rect.bottom>0&&style.visibility!=='hidden'&&Number(style.opacity)>0;
  });
  const inset=Math.max(0,...fixedHeaders.map(el=>el.getBoundingClientRect().bottom))+12;
  window.scrollTo({top:Math.max(0,window.scrollY+panel.getBoundingClientRect().top-inset),behavior:reducedMotion.matches?'instant':'smooth'});
}
let bookingReturnPosition=null;
function openFocusedBooking(){
  const html=document.documentElement,frame=document.querySelector('.calendar-frame');
  const entering=!html.classList.contains('booking-focus')&&!html.classList.contains('email-return');
  if(entering)bookingReturnPosition={y:window.scrollY,hash:location.hash};
  html.classList.add('booking-focus');
  history.replaceState(null,'','#appointments');
  requestAnimationFrame(()=>{
    centerBooking();
    if(entering&&!reducedMotion.matches)frame?.animate([{opacity:.25,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],{duration:380,easing:'cubic-bezier(.22,.7,.25,1)'});
  });
}
document.querySelector('.booking-exit')?.addEventListener('click',()=>{
  const previous=bookingReturnPosition;bookingReturnPosition=null;
  document.documentElement.classList.remove('booking-focus','email-return');
  history.replaceState(null,'',location.pathname+location.search+(previous?.hash||'#home'));
  requestAnimationFrame(()=>{
    window.scrollTo({top:previous?.y||0,behavior:'instant'});
    const target=previous?.y>200?document.querySelector('#appointments .center-heading h2'):document.querySelector('#home h1');
    if(target){target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}
  });
});
window.addEventListener('bookingfocus',openFocusedBooking);
document.querySelectorAll('a[href="#appointments"]').forEach(link => {
  link.addEventListener('click', event => {
    event.preventDefault();
    history.replaceState(null, '', '#appointments');
    openFocusedBooking();
  });
});

// Speed up the same animation timeline: no jump or alternate exit transition.
document.querySelector('.intro-skip')?.addEventListener('click', async event => {
  const button=event.currentTarget;button.disabled=true;
  await window.pageVisualsReady;
  button.hidden=true;
  document.getAnimations().forEach(animation => {
    const target = animation.effect?.target;
    const timing = animation.effect?.getTiming();
    if (timing?.iterations !== Infinity && target && !target.closest('.hero-just') &&
        (target.closest('.logo-intro, #home, .hero-nav') || target.matches('.fixed-brand, .mobile-menu-root'))) {
      animation.updatePlaybackRate(6);
    }
  });
});

// Use the measured header height so the opening panel meets its exact edge.
const introHeader = document.querySelector('.hero-nav');
function measureIntroHeader() {
  document.documentElement.style.setProperty('--intro-header-height', `${introHeader.offsetHeight}px`);
}
measureIntroHeader();
if ('ResizeObserver' in window) new ResizeObserver(measureIntroHeader).observe(introHeader);
const lowerIntroPanel = document.querySelector('.intro-shutter-bottom');
lowerIntroPanel?.addEventListener('animationend', event => {
  if (event.animationName === 'logo-open-bottom') lowerIntroPanel.remove();
});

// Reveal the experience accents once; keep content visible without observer support.
const experienceSection = document.querySelector('#welcome');
if (experienceSection && 'IntersectionObserver' in window && !reducedMotion.matches) {
  experienceSection.classList.add('experience-ready');
  const experienceObserver = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      experienceSection.classList.add('experience-visible');
      experienceObserver.disconnect();
    }
  }, {threshold: 0, rootMargin: '0px 0px -12% 0px'});
  experienceObserver.observe(experienceSection);
}

// Tie the corner strokes to scroll position so upward scrolling undraws them.
(() => {
 if(!experienceSection)return;
 let frame=0;
 function update(){
  frame=0;
  const height=window.innerHeight||document.documentElement.clientHeight;
  const top=experienceSection.getBoundingClientRect().top;
  const progress=reducedMotion.matches?1:Math.max(0,Math.min(1,(height*.88-top)/(height*.4)));
  const eased=progress*progress*(3-2*progress);
  experienceSection.style.setProperty('--experience-progress',eased.toFixed(4));
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(update);}
 experienceSection.classList.add('experience-scroll');
 window.addEventListener('scroll',schedule,{passive:true});
 window.addEventListener('resize',schedule);
 window.addEventListener('pageshow',schedule);
 reducedMotion.addEventListener('change',schedule);
 window.pageVisualsReady?.then(schedule);
 update();
})();

// Smooth scroll-following car; interpolate transforms until the car settles.
(() => {
  const tile = document.querySelector('.travel-note');
  const road = tile?.querySelector('.travel-road');
  const car = road?.querySelector('.travel-car');
  if (!car) return;
  let frame = 0, last = 0, current = null, target = 0, dirty = true;
  function renderCar(time) {
    frame = 0;
    if (dirty) {
      const rect = tile.getBoundingClientRect();
      const viewport = window.innerHeight;
      const progress = Math.max(0, Math.min(1,
        (viewport * .9 - rect.top) / (viewport * .65 + rect.height)));
      target = reducedMotion.matches ? 0 : Math.max(0, road.clientWidth - 56) * progress;
      dirty = false;
    }
    const dt = last ? Math.min(64, time - last) : 16.67;
    last = time;
    if (current === null || reducedMotion.matches) current = target;
    else current += (target - current) * (1 - Math.exp(-dt / 105));
    const moving = Math.abs(target - current) > .08;
    if (!moving) current = target;
    car.style.transform = `translate3d(${current.toFixed(3)}px,0,0)`;
    if (moving) frame = requestAnimationFrame(renderCar);
    else last = 0;
  }
  function scheduleCar() {
    dirty = true;
    if (!frame) frame = requestAnimationFrame(renderCar);
  }
  window.addEventListener('scroll', scheduleCar, {passive:true});
  window.addEventListener('resize', scheduleCar);
  reducedMotion.addEventListener('change', scheduleCar);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleCar).observe(tile);
  scheduleCar();
})();

// Hide the floating menu only when the footer occupies the lower viewport.
(() => {
  const footer = document.querySelector('#contact') || document.querySelector('footer');
  if (!footer) return;
  let frame = 0;
  function updateFooterMenu() {
    frame = 0;
    const mobile = window.matchMedia('(max-width:700px)').matches;
    const rect = footer.getBoundingClientRect();
    const hide = mobile && rect.top < window.innerHeight - 100 && rect.bottom > 0;
    document.body.classList.toggle('at-footer', hide);
    if (hide && navigation.classList.contains('open')) setMenuOpen(false);
  }
  function scheduleFooterMenu() {
    if (!frame) frame = requestAnimationFrame(updateFooterMenu);
  }
  window.addEventListener('scroll', scheduleFooterMenu, {passive:true});
  window.addEventListener('resize', scheduleFooterMenu);
  window.addEventListener('pageshow', scheduleFooterMenu);
  scheduleFooterMenu();
})();

// Move the mobile controls out of the header to avoid Safari fixed-position
// interactions with header animations. Reuse the same accessible controls.
const mobileMenuRoot = document.createElement('div');
mobileMenuRoot.className = 'mobile-menu-root';
document.body.appendChild(mobileMenuRoot);
const mobileMenuQuery = window.matchMedia('(max-width:700px)');
function placeNavigation() {
  setMenuOpen(false);
  const parent = mobileMenuQuery.matches ? mobileMenuRoot : introHeader;
  parent.append(toggle, navigation);
}
mobileMenuQuery.addEventListener('change', placeNavigation);
placeNavigation();
// Attention cue once, after both page loading and the intro have completed.
let pageReady = document.readyState === 'complete';
let introReady = document.documentElement.classList.contains('skip-intro') || !document.querySelector('.logo-intro') || reducedMotion.matches;
function revealBookingCue() {
  if (pageReady && introReady) document.body.classList.add('intro-complete');
}
window.addEventListener('load', () => { pageReady = true; revealBookingCue(); });
signatureIntro?.addEventListener('animationend', event => {
  if (event.target === signatureIntro && event.animationName === 'logo-intro-finish') {
    introReady = true; revealBookingCue();
  }
});
revealBookingCue();

// Fade mobile navigation after two seconds of inactivity; keep an open or
// keyboard-focused menu available until the visitor finishes using it.
(() => {
  let idleTimer;
  function armIdleTimer() {
    clearTimeout(idleTimer);
    if (!mobileMenuQuery.matches) {
      document.body.classList.remove('menu-idle');
      return;
    }
    idleTimer = setTimeout(() => {
      const focused = mobileMenuRoot.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
      if (!navigation.classList.contains('open') && !focused) {
        document.body.classList.add('menu-idle');
      }
    }, 2000);
  }
  function revealMenu() {
    document.body.classList.remove('menu-idle');
    armIdleTimer();
  }
  window.addEventListener('scroll', revealMenu, {passive:true});
  window.addEventListener('touchmove', revealMenu, {passive:true});
  window.addEventListener('pointerdown', revealMenu, {passive:true});
  window.addEventListener('pageshow', revealMenu);
  mobileMenuRoot.addEventListener('click', armIdleTimer);
  mobileMenuRoot.addEventListener('focusin', revealMenu);
  mobileMenuRoot.addEventListener('focusout', armIdleTimer);
  // Keyboard users must be able to reach navigation even after it faded out.
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab') revealMenu();
    else if (event.key === 'Escape') armIdleTimer();
  });
  mobileMenuQuery.addEventListener('change', revealMenu);
  signatureIntro?.addEventListener('animationend', event => {
    if (event.target === signatureIntro) revealMenu();
  });
  revealMenu();
})();

// Slide the decorative powder image in once; keep the cards in front.
(() => {
 const section = document.querySelector('#appointments');
 if (!section || reducedMotion.matches || !('IntersectionObserver' in window)) return;
 section.classList.add('powder-image-ready');
 const observer = new IntersectionObserver(entries => {
   if (entries.some(entry => entry.isIntersecting)) {
     section.classList.add('powder-image-visible');
     observer.disconnect();
   }
 }, {rootMargin:'0px 0px -15% 0px', threshold:0});
 observer.observe(section);
})();

// The calendar and subtitle reveal once; only the lock follows scrolling.
(() => {
 const card=document.querySelector('.secure-date');
 const icon=card?.querySelector('.secure-calendar');
 const lock=card?.querySelector('.reservation-lock');
 const shackle=card?.querySelector('.lock-shackle');
 if(!lock)return;
 if('IntersectionObserver' in window&&!reducedMotion.matches){
   card.classList.add('reveal-ready');
   const observer=new IntersectionObserver(entries=>{
     if(entries.some(e=>e.isIntersecting)){card.classList.add('reveal-visible');observer.disconnect();}
   },{rootMargin:'0px 0px -12% 0px'});observer.observe(icon);
 }
 let frame=0,last=0,current=null,target=0,dirty=true;
 function render(time){
   frame=0;
   if(dirty){const r=icon.getBoundingClientRect();target=reducedMotion.matches?1:Math.max(0,Math.min(1,(innerHeight*.9-r.top)/(innerHeight*.5)));dirty=false;}
   const dt=last?Math.min(64,time-last):16.67;last=time;
   if(current===null||reducedMotion.matches)current=target;
   else current+=(target-current)*(1-Math.exp(-dt/170));
   const moving=Math.abs(target-current)>.0005;if(!moving)current=target;
   lock.setAttribute('transform',`translate(182 ${20+current*135})`);
   const closing=Math.max(0,Math.min(1,(current-.65)/.35));
   shackle.setAttribute('transform',`translate(0 ${-9*(1-closing)}) rotate(${-24*(1-closing)} 10 34)`);
   if(moving)frame=requestAnimationFrame(render);else last=0;
 }
 function schedule(){dirty=true;if(!frame)frame=requestAnimationFrame(render);}
 window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);
 reducedMotion.addEventListener('change',schedule);schedule();
})();

// Service portraits remain static during scrolling; comparison controls own their motion.
// Reveal social links as they enter; reset only once fully outside the view.
(() => {
 const section=document.querySelector('.contact'),cards=[...document.querySelectorAll('.contact-card')];
 if(!section||reducedMotion.matches||!('IntersectionObserver' in window))return;
 const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
     if(entry.isIntersecting&&entry.intersectionRatio>=.22)entry.target.classList.add('is-visible');
     else if(!entry.isIntersecting&&(entry.boundingClientRect.bottom<=0||entry.boundingClientRect.top>=(entry.rootBounds?.bottom||window.innerHeight)))entry.target.classList.remove('is-visible');
   }
 },{threshold:[0,.22],rootMargin:'0px 0px -24px 0px'});
 cards.forEach((card,index)=>{card.style.setProperty('--contact-delay',`${index*110}ms`);observer.observe(card);});
 section.classList.add('contact-motion-ready');
 reducedMotion.addEventListener('change',()=>{if(reducedMotion.matches){section.classList.remove('contact-motion-ready');observer.disconnect();}},{once:true});
})();

// Keep large hero artwork stationary while scrolling to avoid mobile layer flicker.
// Let the mobile hero artwork continue behind the header; restore its backdrop on scroll.
(() => {
 const hero=document.querySelector('.editorial-hero');
 if(!hero)return;
 let pending=false;
 function update(){
  pending=false;
  document.body.classList.toggle('header-scrolled',window.scrollY>=40);
 }
 function schedule(){if(!pending){pending=true;requestAnimationFrame(update);}}
 window.addEventListener('scroll',schedule,{passive:true});
 window.addEventListener('resize',schedule);update();
})();

// Start the arch as soon as the intro logo lands in the header.
(() => {
 const swipe=document.querySelector('.hero-bottom-swipe');
 const first=document.querySelector('.intro-logo-position');
 if(!swipe||reducedMotion.matches)return;
 swipe.classList.add('swipe-ready');
 let firstDone=false,imageReady=false,played=false;
 const start=()=>{if(!played&&firstDone&&imageReady){played=true;swipe.classList.add('swipe-visible');}};
 const finish=()=>{firstDone=true;start();};
 const animation=first?.getAnimations().find(a=>a.animationName==='logo-rise');
 if(animation)animation.finished.then(finish).catch(finish);else finish();
 const img=swipe.querySelector('img');
 const ready=()=>{imageReady=true;start();};
 if(img.decode)img.decode().then(ready).catch(ready);
 else if(img.complete)ready();else img.addEventListener('load',ready,{once:true});
})();

// The underline has its own timeline: Skip only accelerates the entrance.
(async function drawHeroUnderlineAfterEntrance(){
 if(document.readyState!=='complete')await new Promise(resolve=>window.addEventListener('load',resolve,{once:true}));
 if(document.fonts)await document.fonts.ready;
 await new Promise(resolve=>requestAnimationFrame(resolve));
 const entrance=document.getAnimations().filter(animation=>{
  const target=animation.effect?.target;
  return target&&target.closest&&!target.closest('.hero-just')&&
   (target.closest('.logo-intro,#home,.hero-nav')||target.matches('.fixed-brand'))&&
   animation.effect.getTiming().iterations!==Infinity&&animation.playState!=='finished';
 });
 await Promise.allSettled(entrance.map(animation=>animation.finished));
 document.body.classList.add('hero-entrance-finished');
})();

document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener('click',()=>{if(link.hash!=='#appointments')document.documentElement.classList.remove('email-return','booking-focus');}));
