/* ===== Galaxy pictures =====
   Put your screenshots / photos in images/galaxy/ and list them here.
   - Wide and tall pictures both work and keep their shape. ~1600px wide is plenty.
   - label = the name shown when someone hovers the card.
   - Tall phone screenshots become phone-shaped cards automatically.
   - focusX / focusY (optional, 0 to 1) = which part to keep when cropping. 0.5 = center.
   - crop (optional) = [x, y, width, height] as fractions of the picture, to use just one part of it.
   Example:
     {src:'images/galaxy/capcut-flow-1.jpg', label:'CAPCUT / TRAVEL EDIT'},
     {src:'images/galaxy/app-dashboard.png', label:'APP / DASHBOARD', focusY:0},
*/
const GALLERY = [
  {src:'images/galaxy/capcut-halftone-flow.jpg', label:'CAPCUT / HALFTONE EDIT'},
  // same screenshot, cropped to just the halftone frame -> a wide card
  {src:'images/galaxy/capcut-halftone-flow.jpg', label:'HALFTONE PRINT / FRAME', crop:[0, .134, 1, .283]},
  {src:'images/galaxy/capcut-bellingham-flow.jpg', label:'CAPCUT / BELLINGHAM EDIT'},
  {src:'images/galaxy/capcut-bellingham-flow.jpg', label:'BELLINGHAM / TITLE FRAME', crop:[0, .147, 1, .285]},
  // timeline only, cropped just above CapCut's bottom toolbar
  {src:'images/galaxy/capcut-khvicha-timeline.jpg', label:'CAPCUT / KHVICHA TIMELINE', crop:[0, 0, 1, .745]},
  {src:'images/galaxy/capcut-overlay-stack.jpg', label:'CAPCUT / OVERLAY STACK'},
  // finished frame; trims the thin black strip along the top
  {src:'images/galaxy/kvaratskhelia-title-frame.jpg', label:'KVARATSKHELIA / TITLE FRAME', crop:[0, .018, 1, .982]},
  // Tally (habit journal): crops trim the empty page around the notebook
  {src:'images/projects/tally-today.jpg', label:'TALLY / TODAY'},
  {src:'images/galaxy/tally-week.jpg', label:'TALLY / THIS WEEK', crop:[.14, .04, .715, .775]},
  {src:'images/galaxy/tally-habits.jpg', label:'TALLY / HABITS', crop:[.14, .04, .715, .79]},
  {src:'images/galaxy/tally-cover.jpg', label:'TALLY / NOTEBOOK COVER', crop:[.347, .102, .307, .755]},   // tall card
  {src:'images/galaxy/tally-phone-today.jpg', label:'TALLY / ON A PHONE'},                                // phone card
  // Kinred (blood donor matcher)
  {src:'images/projects/kinred-home.jpg', label:'KINRED / HOME'},
  {src:'images/galaxy/kinred-requests.jpg', label:'KINRED / LIVE REQUESTS'},
  {src:'images/galaxy/kinred-request.jpg', label:'KINRED / REQUEST'},
  {src:'images/galaxy/kinred-phone.jpg', label:'KINRED / ON A PHONE'},                                    // phone card
];

/* ===== Galaxy videos (up to 3 video files in total) =====
   Each plays muted on a loop in two floating cards on opposite arms; clicking opens it with sound.
   Add `flow` to pair a finished edit with its CapCut flow: the flow card hangs under the video,
   they float as one, play in sync, and open together.
   MP4 (H.264), short (10-20s) and small (under ~10 MB) works best. */
const GALAXY_VIDEOS = [
  {src:'images/galaxy/capcut-flow-video.mp4', label:'CAPCUT / LIVE EDIT'},
  {src:'images/galaxy/edit-02-final.mp4', label:'EDIT 02 · FINAL + FLOW', flow:{src:'images/galaxy/edit-02-flow.mp4'}},
];

(function(){
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = () => innerWidth < 760;
  // js/intro.js: while it plays, the galaxy and hero text wait for its "cut" (intro.reveal)
  const intro = window.siteIntro || {};
  let introHold = !!(intro.active && !intro.revealed);
  if(introHold) intro.reveal.then(()=>{ introHold = false; });

  /* ---------- timecode ---------- */
  const tcEl = document.getElementById('tc');
  const t0 = intro.t0 || performance.now();   // same clock as the intro's timecode, so it carries on
  const pad = n => String(n).padStart(2,'0');
  let lastF = -1;
  function tick(){
    const f = Math.floor((performance.now()-t0)/1000*24);
    if(f === lastF) return; lastF = f;
    const ff=f%24, s=Math.floor(f/24)%60, m=Math.floor(f/1440)%60, h=Math.floor(f/86400);
    tcEl.textContent = pad(h)+':'+pad(m)+':'+pad(s)+':'+pad(ff);
  }

  /* ---------- role scramble ---------- */
  const roles = ['Software engineer','AI-driven developer','Video editing specialist','Gamer'];
  const roleEl = document.getElementById('role');
  const darkGlyphs = '!<>-_\\/[]{}=+*^?#01', lightGlyphs = '·✦✧˚∙∘⋆';   // light world: sparkles, not code
  let ri = 0;
  function scrambleTo(text){
    const from = roleEl.textContent, len = Math.max(from.length,text.length);
    let frame = 0; const total = 22;
    const glyphs = document.documentElement.classList.contains('light') ? lightGlyphs : darkGlyphs;
    (function step(){
      let out='';
      for(let i=0;i<len;i++){
        const reveal = (i/len)*total*0.6 + total*0.3;
        if(frame>=reveal) out += text[i]||'';
        else out += (Math.random()<.5 ? glyphs[Math.floor(Math.random()*glyphs.length)] : (from[i]||''));
      }
      roleEl.textContent = out;
      if(++frame<=total+4) requestAnimationFrame(step); else roleEl.textContent = text;
    })();
  }
  if(!reduce) setInterval(()=>{ ri=(ri+1)%roles.length; scrambleTo(roles[ri]); }, 2800);
  else setInterval(()=>{ ri=(ri+1)%roles.length; roleEl.textContent = roles[ri]; }, 3200);

  /* ---------- cursor ---------- */
  const cur = document.querySelector('.cursor');
  let cx=-100, cy=-100, tx=-100, ty=-100;
  const mouse = {x:0,y:0,vx:0,vy:0,px:0,py:0};
  addEventListener('pointermove', e=>{
    tx=e.clientX; ty=e.clientY;
    mouse.x = (e.clientX/innerWidth)*2-1; mouse.y = -(e.clientY/innerHeight)*2+1;
  });
  document.querySelectorAll('a,button,.window:not(.game-win)').forEach(el=>{
    el.addEventListener('pointerenter',()=>cur.classList.add('big'));
    el.addEventListener('pointerleave',()=>cur.classList.remove('big'));
  });

  /* ---------- copy email ---------- */
  const copyBtn = document.getElementById('copy'), emailEl = document.getElementById('email');
  copyBtn.addEventListener('click', ()=>{
    const done = ()=>{ copyBtn.textContent = 'Copied'; setTimeout(()=>copyBtn.textContent='Copy email', 1800); };
    const select = ()=>{ const r=document.createRange(); r.selectNodeContents(emailEl); const s=getSelection(); s.removeAllRanges(); s.addRange(r); copyBtn.textContent='Selected, press Ctrl+C'; setTimeout(()=>copyBtn.textContent='Copy email', 2600); };
    try{ navigator.clipboard.writeText(emailEl.textContent.trim()).then(done, select); }catch(e){ select(); }
  });

  /* ---------- project window tilt ---------- */
  // Every project window leans toward the text beside it (data-tilt="left" for windows on the left).
  if(!reduce) document.querySelectorAll('.window:not(.game-win)').forEach(win=>{   // the game window stays flat so timing reads true
    const rest = `rotateY(${win.dataset.tilt === 'left' ? 8 : -8}deg) rotateX(4deg)`;
    win.addEventListener('pointermove', e=>{
      const r = win.getBoundingClientRect();
      const x = (e.clientX-r.left)/r.width-.5, y=(e.clientY-r.top)/r.height-.5;
      win.style.transform = `rotateY(${x*12}deg) rotateX(${-y*10}deg) translateZ(10px)`;
    });
    win.addEventListener('pointerleave', ()=>{ win.style.transform = rest; });
    win.style.transform = rest;
  });

  /* ---------- GSAP ---------- */
  const playhead = document.getElementById('playhead');
  const clips = [...document.querySelectorAll('.clip')];
  // The timeline's width is read once (and on resize), not on every scroll update: reading layout
  // in the middle of scroll animations forces the browser to recalculate the page each time.
  const tl = document.getElementById('tl');
  const scroller = tl.parentElement;
  // When the sequence is wider than its window (phones), it follows the playhead: the timeline pans so the
  // playhead stays centred while the page scrolls, instead of making the visitor swipe sideways.
  let tlWidth, viewW, follow = false, lastP = 0;
  function measureTl(){
    scroller.classList.remove('follow'); tl.style.setProperty('--pan', 0);
    tlWidth = tl.clientWidth; viewW = scroller.clientWidth;
    follow = !!(window.gsap && window.ScrollTrigger) && tlWidth > viewW + 1;
    scroller.classList.toggle('follow', follow);
  }
  measureTl();
  addEventListener('resize', ()=>{ measureTl(); setPlayhead(lastP); });
  function setPlayhead(p){
    lastP = p;
    const laneStart = 92, w = tlWidth - laneStart, x = laneStart + w*p;
    playhead.style.left = x + 'px';
    if(follow) tl.style.setProperty('--pan', Math.max(0, Math.min(tlWidth - viewW, x - viewW/2)).toFixed(1));
    clips.forEach(c=>{
      const l = parseFloat(c.style.left)/100, wd = parseFloat(c.style.width)/100;
      c.classList.toggle('live', p>=l && p<=l+wd);
    });
  }
  if(window.gsap && window.ScrollTrigger){
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.create({trigger:'#timeline .suite',start:'top 80%',end:'bottom 25%',scrub:true,onUpdate:s=>setPlayhead(s.progress)});
    if(!reduce){
      const heroBits = '.hero .eyebrow, .hero .role, .hero .lead, .hero .ctas';
      if(introHold){
        // the intro lands the name itself; the rest of the hero rises in after the cut
        gsap.set(heroBits,{autoAlpha:0,y:24});
        intro.reveal.then(()=>gsap.to(heroBits,{autoAlpha:1,y:0,duration:1,ease:'power3.out',stagger:.08,delay:.35}));
      } else if(!intro.active){
        gsap.from('h1 .line > span',{yPercent:105,duration:1.2,ease:'expo.out',stagger:.1,delay:.15});
        gsap.from(heroBits,{y:24,duration:1,ease:'power3.out',stagger:.08,delay:.45});
      }
      // gentle drift on section headings; kept under the heading's 22px bottom margin so it never
      // slides onto the paragraph below, even mid-scroll
      gsap.utils.toArray('section h2').forEach(h=>{
        gsap.fromTo(h,{y:16},{y:-10,ease:'none',scrollTrigger:{trigger:h,start:'top bottom',end:'bottom top',scrub:true}});
      });
    }
    // Scroll positions are measured once at startup; the page keeps moving after that (web fonts
    // swapping in, the intro finishing, images and the game window sizing themselves), which left
    // every scroll effect aimed at the wrong spot. Re-measure whenever the page's height changes.
    let rt = 0;
    const remeasure = ()=>{ clearTimeout(rt); rt = setTimeout(()=>ScrollTrigger.refresh(), 150); };
    if(document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
    if(intro.done) intro.done.then(remeasure);
    if('ResizeObserver' in window){
      let lastH = 0;
      new ResizeObserver(()=>{ const h = document.body.scrollHeight; if(Math.abs(h - lastH) > 2){ lastH = h; remeasure(); } }).observe(document.body);
    }
  } else { setPlayhead(.35); }
  setPlayhead(0);

  /* ---------- WebGL: "clip galaxy" ----------
     Cards (thumbnails of the work) ride spiral arms outward from the name, like a conveyor.
     Thin guide lines with comet pulses trace the arms. The cursor bulges nearby cards, a click
     sends a ripple through them, and scrolling boosts their speed and flies the camera in. */
  let gl = null;
  let glitchKick = ()=>{};
  let drawBudget = 1000/60;   // set by the render loop at the bottom from the screen's refresh rate
  let frameBudget = 1000/60;  // drawBudget, or one refresh while scrolling (the galaxy draws every refresh then)
  let galaxyAsleep = false, galaxySleep = ()=>{}, galaxyWake = ()=>{};   // galaxy rests while the light world is showing
  const perfInfo = {pr: ()=>0, gpu: '-'};   // filled in by the galaxy, shown by the ?perf readout
  // full-size video player with sound, opened by clicking a video card
  // With flowSrc, the CapCut flow plays muted under the edit, kept in sync with it.
  let lightboxOpen = false;
  function openLightbox(src, flowSrc){
    lightboxOpen = true;
    const box = document.createElement('div');
    box.className = 'lightbox'; box.setAttribute('role','dialog'); box.setAttribute('aria-modal','true'); box.setAttribute('aria-label','Video');
    box.innerHTML = '<button class="lightbox-close" aria-label="Close video">×</button><div class="lightbox-stack' + (flowSrc ? ' pair' : '') + '">'
      + '<video class="lb-main" controls autoplay playsinline></video>'
      + (flowSrc ? '<p class="lb-tag">CapCut flow</p><video class="lb-flow" muted playsinline></video>' : '') + '</div>';
    const v = box.querySelector('.lb-main'); v.src = src;
    const f = box.querySelector('.lb-flow');
    if(f){
      f.src = flowSrc;
      const sync = ()=>{ if(!f.duration || !v.duration) return;
        const target = v.currentTime*f.duration/v.duration;
        if(Math.abs(f.currentTime - target) > .2) f.currentTime = target; };
      v.addEventListener('play', ()=>{ sync(); f.play().catch(()=>{}); });
      v.addEventListener('pause', ()=> f.pause());
      v.addEventListener('seeked', sync);
      v.addEventListener('timeupdate', sync);
    }
    const close = ()=>{ lightboxOpen = false; v.pause(); if(f) f.pause(); box.classList.remove('on'); setTimeout(()=>box.remove(), 250); removeEventListener('keydown', onKey); };
    const onKey = e=>{ if(e.key === 'Escape') close(); };
    box.addEventListener('click', e=>{ if(e.target === box || e.target.closest('.lightbox-close')) close(); });
    addEventListener('keydown', onKey);
    document.body.appendChild(box);
    requestAnimationFrame(()=>box.classList.add('on'));
    box.querySelector('.lightbox-close').focus();
  }
  const hud = document.createElement('div');
  hud.className = 'hud'; hud.setAttribute('aria-hidden','true');
  document.body.appendChild(hud);
  try{
    if(!window.THREE) throw new Error('no three');
    const canvas = document.getElementById('gl');
    // No full-canvas antialiasing (cards draw their own smooth edges). Resolution follows the screen up to
    // 2x; the quality ladder below lowers it on devices that can't keep up (the graphics chip also decodes
    // the videos, so drawing must leave it headroom).
    const renderer = new THREE.WebGLRenderer({canvas,antialias:false,alpha:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    renderer.setSize(innerWidth,innerHeight,false);
    const scene = new THREE.Scene();
    // Orthographic camera in CSS pixels, origin at the screen center, y up.
    const camera = new THREE.OrthographicCamera(-innerWidth/2, innerWidth/2, innerHeight/2, -innerHeight/2, -10, 10);

    const TAU = Math.PI*2, rnd = Math.random;
    const HOT = '#ff3d7f', ICE = '#38e1ff', VIO = '#8a5cff', OK = '#3ddc97', WARN = '#ffb547', INK = '#0b0a16';

    /* ----- card images: drawn thumbnails + your own pictures, packed into one texture atlas ----- */
    // Drawers work in a 384x216 space; each atlas cell is that size times SC, so cards stay sharp.
    const CW = 384, CH = 216, PADC = 8;
    const big = renderer.capabilities.maxTextureSize >= 4096;
    const SC = big ? 1.5 : .75;
    const CELLW = Math.round(CW*SC), CELLH = Math.round(CH*SC);
    const atlas = document.createElement('canvas');
    atlas.width = big ? 4096 : 2048; atlas.height = big ? 2048 : 1024;
    const COLS = Math.floor(atlas.width/(CELLW+PADC)), ROWS = Math.floor(atlas.height/(CELLH+PADC));
    const ax = atlas.getContext('2d');
    // Atlas slots: wide cards take one cell, tall (phone) cards take two cells stacked.
    const used = new Array(COLS*ROWS).fill(false);
    function alloc(tall){
      for(let col=0; col<COLS; col++) for(let row=0; row < ROWS - (tall ? 1 : 0); row++){
        const a = row*COLS + col, b = a + COLS;
        if(!used[a] && (!tall || !used[b])){
          used[a] = true; if(tall) used[b] = true;
          return {x: col*(CELLW+PADC), y: row*(CELLH+PADC), w: CELLW, h: tall ? CELLH*2 + PADC : CELLH};
        }
      }
      return null;
    }
    // meta = where a card's picture sits in the atlas (in texture coordinates) + its shape
    function region(rect, w, h, aspect, logical){
      return {rect, pw:w, ph:h, aspect, logical,
              u0: rect.x/atlas.width, du: w/atlas.width, dv: h/atlas.height, v0: 1 - (rect.y + h)/atlas.height};
    }
    const MONO = '"JetBrains Mono", ui-monospace, monospace', DISP = '"Unbounded", "Arial Black", sans-serif';

    const thumbs = [
      ['CUT_ON_THE_BEAT / GAME', (c)=>{ // project 01: the rhythm game
        c.fillStyle = '#0b0a16'; c.fillRect(0,0,CW,CH);
        const pX = 112, rulerY = 46, laneT = 58, laneH = 76, audT = 144, audH = 44, pps = 118, beat = 60/112;
        // HUD
        c.font = '500 9px '+MONO; c.fillStyle = '#9d98b6'; c.fillText('SCORE', 10, 20);
        c.fillStyle = '#eeeaf6'; c.fillText('012480', 48, 20);
        c.fillStyle = HOT; c.font = '700 10px '+MONO; c.textAlign = 'center'; c.fillText('24 COMBO  ×3', CW/2, 20);
        c.fillStyle = '#eeeaf6'; c.font = '500 9px '+MONO; c.textAlign = 'right'; c.fillText('00:00:14:09', CW-10, 20); c.textAlign = 'left';
        c.fillStyle = 'rgba(238,234,246,.08)'; c.fillRect(0, 32, CW, 1);
        // ruler
        for(let b=0; b<16; b++){ const x = 20 + b*beat*pps; c.fillStyle = b%4 ? 'rgba(238,234,246,.14)' : 'rgba(238,234,246,.35)'; c.fillRect(x, rulerY-(b%4?5:10), 1, b%4?5:10); }
        c.fillStyle = 'rgba(238,234,246,.1)'; c.fillRect(0, rulerY, CW, 1);
        c.fillStyle = 'rgba(238,234,246,.035)'; c.fillRect(0, laneT, CW, laneH); c.fillRect(0, audT, CW, audH);
        // clips: lit behind the playhead, outlined ahead of it
        const cuts = [-1.5,-1,0,.5,1,2,2.5,3,4], cols = [HOT, ICE, VIO];
        for(let i=0;i<cuts.length-1;i++){
          const x0 = pX + cuts[i]*beat*pps + 2, x1 = pX + cuts[i+1]*beat*pps - 2, k = cols[i%3];
          if(cuts[i] < 0 || (cuts[i] === 0)){ c.save(); c.shadowColor = k; c.shadowBlur = 14; c.fillStyle = k; c.fillRect(x0, laneT+6, x1-x0, laneH-12); c.restore(); }
          else { c.globalAlpha = .14; c.fillStyle = k; c.fillRect(x0, laneT+6, x1-x0, laneH-12); c.globalAlpha = 1; c.strokeStyle = k; c.strokeRect(x0+.5, laneT+6.5, x1-x0-1, laneH-13);
            c.fillStyle = '#eeeaf6'; c.fillRect(Math.round(x0-2), laneT, 2, laneH); }
        }
        // A1 waveform
        for(let b=0;b<34;b++){ const x = 20 + b*beat*pps/2, hh = (b%2 ? .25 : .55)*audH; c.fillStyle = b%2 ? 'rgba(138,92,255,.25)' : 'rgba(138,92,255,.55)'; c.fillRect(x-1.5, audT+(audH-hh)/2, 3, hh); }
        c.font = '600 9px '+MONO; c.fillStyle = 'rgba(238,234,246,.55)'; c.fillText('V1', 6, laneT+12); c.fillText('A1', 6, audT+11);
        // playhead + judgement
        c.save(); c.shadowColor = ICE; c.shadowBlur = 16; c.fillStyle = '#eeeaf6'; c.fillRect(pX-1, rulerY-12, 2, audT+audH-rulerY+12);
        c.beginPath(); c.moveTo(pX-7, rulerY-14); c.lineTo(pX+7, rulerY-14); c.lineTo(pX, rulerY-5); c.closePath(); c.fill(); c.restore();
        c.fillStyle = ICE; c.font = '800 15px '+DISP; c.fillText('PERFECT', pX + 16, laneT - 2 + 18);
        // progress
        c.fillStyle = 'rgba(238,234,246,.1)'; c.fillRect(10, CH-10, CW-20, 2); c.fillStyle = VIO; c.fillRect(10, CH-10, (CW-20)*.42, 2);
      }],
      ['RANKED_CLUTCH.clip', (c)=>{ // game HUD
        const g = c.createRadialGradient(CW/2,CH/2,10,CW/2,CH/2,CW*.7); g.addColorStop(0,'#1d3550'); g.addColorStop(1,'#07060f');
        c.fillStyle = g; c.fillRect(0,0,CW,CH);
        c.strokeStyle = ICE; c.lineWidth = 2; c.beginPath(); c.moveTo(CW/2-12,CH/2); c.lineTo(CW/2-4,CH/2); c.moveTo(CW/2+4,CH/2); c.lineTo(CW/2+12,CH/2); c.moveTo(CW/2,CH/2-12); c.lineTo(CW/2,CH/2-4); c.moveTo(CW/2,CH/2+4); c.lineTo(CW/2,CH/2+12); c.stroke();
        c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(14,CH-30,130,12); c.fillStyle = OK; c.fillRect(16,CH-28,96,8);
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(CW-44,40,28,0,TAU); c.stroke();
        c.fillStyle = HOT; c.beginPath(); c.arc(CW-50,34,3,0,TAU); c.fill();
        c.fillStyle = WARN; c.font = '900 30px '+DISP; c.textAlign = 'center'; c.fillText('CLUTCH', CW/2, 62); c.textAlign = 'left';
        c.fillStyle = '#fff'; c.font = '600 11px '+MONO; c.fillText('1v3  ·  ACE', 14, 22);
      }],
    ];
    function gauss(){ return (rnd()+rnd()+rnd()-1.5)/1.5; }
    const drawnCount = thumbs.length;
    thumbs.forEach(t=>{ t[2] = region(alloc(false), CELLW, CELLH, 16/9, true); });
    function drawCell(i){
      const [, draw, m] = thumbs[i], R = m.rect;
      if(!draw) return;   // the video entry has nothing to draw into the atlas
      ax.save(); ax.translate(R.x, R.y);
      ax.clearRect(0,0,R.w,R.h); ax.beginPath(); ax.rect(0,0,m.pw,m.ph); ax.clip();
      if(m.logical) ax.scale(SC, SC);   // drawn thumbnails use the 384x216 space
      draw(ax, m.pw, m.ph); ax.restore();
    }
    function drawAtlas(){ for(let i=0;i<thumbs.length;i++) drawCell(i); }
    drawAtlas();
    const tex = new THREE.CanvasTexture(atlas);
    // mipmaps: cards are usually drawn smaller than their atlas cell, and without them shrinking a picture
    // skips pixels, which reads as jagged and low-res. The atlas only changes while pictures load.
    tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>{ drawAtlas(); tex.needsUpdate = true; });

    // Your own pictures (see GALLERY at the top of this file). They show up more often than drawn cards.
    // Browsers block reading local files into WebGL, so this only runs when the site is served (Live Server, hosting).
    let photoKinds = [];
    // Share of cards showing your pictures grows with how many you add (10% each, up to 65%),
    // so a couple of pictures don't repeat all over the galaxy.
    const photoShare = ()=> Math.min(.65, photoKinds.length*.1);
    const pickKind = ()=> photoKinds.length && rnd() < photoShare()
      ? photoKinds[Math.floor(rnd()*photoKinds.length)]
      : (rnd() < .2 ? 0 : Math.floor(rnd()*drawnCount)); // 0 = the Cut on the Beat game, shown a bit more often
    // Each picture loads with up to 2 retries; picsSettled resolves when all are done (or after 2s),
    // and only then does the video start downloading, so it can't crowd the pictures out.
    const picLoads = location.protocol !== 'file:' ? GALLERY.map(item => loadPic(item, 0)) : [];
    const picsSettled = Promise.race([Promise.all(picLoads), new Promise(r => setTimeout(r, 2000))]);
    function loadPic(item, attempt){ return new Promise(done=>{
      const img = new Image();
      img.onload = async ()=>{
        try{ await img.decode(); }catch(e){}   // make sure the pixels are ready before drawing
        // optional crop [x, y, w, h] as fractions of the picture
        const [cx, cy, cw, ch] = item.crop || [0, 0, 1, 1];
        const sx = cx*img.naturalWidth, sy = cy*img.naturalHeight, sw = cw*img.naturalWidth, sh = ch*img.naturalHeight;
        const srcAsp = sw/sh, tall = srcAsp < 1.1;
        const rect = alloc(tall);
        if(!rect){ console.warn('Galaxy is full, skipping:', item.src); return done(); }
        let w = rect.w, h = rect.h, asp;
        if(tall){ // phone shots keep their own shape
          asp = Math.max(.42, srcAsp);
          h = rect.h; w = h*asp; if(w > rect.w){ w = rect.w; h = w/asp; }
        } else {  // wide shots keep theirs too, within 1.3:1 to 2.4:1
          asp = Math.min(2.4, Math.max(1.3, srcAsp));
          if(asp < rect.w/rect.h){ h = rect.h; w = h*asp; } else { w = rect.w; h = w/asp; }
        }
        const k = thumbs.length;
        thumbs.push([item.label, (c, pw, ph)=>{
          // cover-crop into the card, keeping the focus point
          const s = Math.max(pw/sw, ph/sh), dw = sw*s, dh = sh*s;
          c.imageSmoothingQuality = 'high';
          c.drawImage(img, sx, sy, sw, sh, (pw - dw)*(item.focusX ?? .5), (ph - dh)*(item.focusY ?? .5), dw, dh);
        }, region(rect, Math.round(w), Math.round(h), asp, false)]);
        drawCell(k); tex.needsUpdate = true;
        photoKinds.push(k);
        // swap a few cards over to the new picture right away
        cards.forEach((cd, i)=>{ if(!isVid(cd.kind) && rnd() < .1){ cd.kind = k; setCell(i); } });
        done();
      };
      img.onerror = ()=>{
        if(attempt < 2) setTimeout(()=> loadPic(item, attempt + 1).then(done), 600*(attempt + 1));
        else { console.warn('Galaxy image could not load:', item.src); done(); }
      };
      img.src = attempt ? item.src + (item.src.includes('?') ? '&' : '?') + 'retry=' + attempt : item.src;
    }); }

    /* ----- layout ----- */
    const ARMS = 6, TURNS = 1.05;
    let W = innerWidth, H = innerHeight, halfDiag, trackR, birthR, outR, hCap;
    function layout(){
      W = innerWidth; H = innerHeight;
      halfDiag = Math.hypot(W,H)/2;
      trackR = halfDiag*.7;     // radius over which each arm makes TURNS revolutions
      birthR = halfDiag*.08;    // cards are born just around the name
      outR = halfDiag*1.25;     // and leave once fully off screen
      hCap = isMobile() ? Math.max(54, H*.1) : Math.max(70, H*.16);
    }
    layout();
    const armTheta = (arm, r)=> arm/ARMS*TAU + (r/trackR)*TURNS*TAU;

    /* ----- guide lines: spiral arms with traveling comet pulses ----- */
    const lineGroup = new THREE.Group();
    scene.add(lineGroup);
    const lineUniforms = {uTime:{value:0}, uWave:{value:0}, uFade:{value:0}};
    const lineMat = new THREE.ShaderMaterial({
      uniforms: lineUniforms, transparent:true, depthTest:false, depthWrite:false,
      vertexShader: `
        attribute float aAlong; attribute float aArm; attribute float aR; attribute float aKind;
        varying float vAlong; varying float vArm; varying float vR; varying float vKind;
        void main(){ vAlong = aAlong; vArm = aArm; vR = aR; vKind = aKind;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `
        uniform float uTime; uniform float uWave; uniform float uFade;
        varying float vAlong; varying float vArm; varying float vR; varying float vKind;
        void main(){
          vec3 hot = vec3(1.,.24,.5), ice = vec3(.22,.88,1.), vio = vec3(.54,.36,1.);
          float a = vKind > .5 ? .16 : .13;
          vec3 col = vec3(.93,.92,.96);
          if(vKind < .5){
            // comets: sharp head, long tail, racing outward along each arm
            float x = fract(vAlong*1.6 - uTime*.19 - vArm*.38);
            float pulse = smoothstep(.9, 1., x) * step(x, .995);
            vec3 pc = mix(hot, ice, fract(vArm*.37 + .2));
            pc = mix(pc, vio, .3*sin(vArm*2.1)+.3);
            col = mix(col, pc, pulse);
            a += pulse*.8;
          }
          a *= smoothstep(uWave, uWave - 140., vR);       // intro reveal
          a *= smoothstep(30., 140., vR);                 // fade out under the name
          a *= uFade;
          gl_FragColor = vec4(col, a);
        }`
    });
    function buildLines(){
      lineGroup.children.slice().forEach(o=>{ o.geometry.dispose(); lineGroup.remove(o); });
      const seg = (pts, along, arm, rr, kind)=>{
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pts,3));
        g.setAttribute('aAlong', new THREE.Float32BufferAttribute(along,1));
        g.setAttribute('aArm', new THREE.Float32BufferAttribute(arm,1));
        g.setAttribute('aR', new THREE.Float32BufferAttribute(rr,1));
        g.setAttribute('aKind', new THREE.Float32BufferAttribute(new Array(rr.length).fill(kind),1));
        return g;
      };
      // arm curves
      for(let a=0;a<ARMS;a++){
        const pts = [], al = [], am = [], rr = [];
        for(let i=0;i<=260;i++){
          const r = birthR*.5 + (outR - birthR*.5)*(i/260), t = armTheta(a, r);
          pts.push(Math.cos(t)*r, Math.sin(t)*r, 0); al.push(r/outR); am.push(a); rr.push(r);
        }
        lineGroup.add(new THREE.Line(seg(pts,al,am,rr,0), lineMat));
      }
      // tick marks across the outer half of each arm + dashed construction circle
      const tp = [], ta = [], tm = [], tr = [];
      for(let a=0;a<ARMS;a++) for(let k=0;k<16;k++){
        const r = trackR*.5 + (outR*.95 - trackR*.5)*(k/15), t = armTheta(a, r);
        const t2 = armTheta(a, r+1), dx = Math.cos(t2)*(r+1) - Math.cos(t)*r, dy = Math.sin(t2)*(r+1) - Math.sin(t)*r;
        const L = Math.hypot(dx,dy), nx = -dy/L, ny = dx/L, s = k%4===0 ? 9 : 4.5;
        const x = Math.cos(t)*r, y = Math.sin(t)*r;
        tp.push(x-nx*s, y-ny*s, 0, x+nx*s, y+ny*s, 0); ta.push(0,0); tm.push(a,a); tr.push(r,r);
      }
      const cr = outR*.56*.8;
      for(let i=0;i<120;i+=2){
        const t1 = i/120*TAU, t2 = (i+1)/120*TAU;
        tp.push(Math.cos(t1)*cr, Math.sin(t1)*cr, 0, Math.cos(t2)*cr, Math.sin(t2)*cr, 0); ta.push(0,0); tm.push(0,0); tr.push(cr,cr);
      }
      lineGroup.add(new THREE.LineSegments(seg(tp,ta,tm,tr,1), lineMat));
    }
    buildLines();

    /* ----- cards ----- */
    const MAXN = 64;
    let N = 0;
    const cards = [];
    function cardCount(){
      const n = Math.round(48 * (W*H)/1.3e6);
      return Math.max(isMobile() ? 18 : 26, Math.min(isMobile() ? 30 : 56, n));
    }
    function makeCards(){
      N = cardCount(); cards.length = 0;
      const perArm = Math.ceil(N/ARMS);
      for(let i=0;i<N;i++){
        const arm = i % ARMS, slot = Math.floor(i/ARMS);
        cards.push({ arm, u: ((slot + arm*.38) / perArm) % 1, kind: i < drawnCount ? i : pickKind(),
                     seed: rnd()*100, flare: 0, x:0, y:0, w:0, h:0, rot:0, a:0 });
      }
    }
    makeCards();

    const base = new THREE.PlaneGeometry(1,1,12,8);
    const cg = new THREE.InstancedBufferGeometry();
    cg.setIndex(base.index);
    cg.setAttribute('position', base.attributes.position);
    cg.setAttribute('uv', base.attributes.uv);
    // aA = x, y, rotation, alpha · aB = width, height, flare, hover · aC = picture region in the atlas · aT = glow tint
    const aA = new Float32Array(MAXN*4), aB = new Float32Array(MAXN*4), aC = new Float32Array(MAXN*4), aT = new Float32Array(MAXN);
    const attA = new THREE.InstancedBufferAttribute(aA,4), attB = new THREE.InstancedBufferAttribute(aB,4),
          attC = new THREE.InstancedBufferAttribute(aC,4), attT = new THREE.InstancedBufferAttribute(aT,1);
    attA.setUsage(THREE.DynamicDrawUsage); attB.setUsage(THREE.DynamicDrawUsage);
    cg.setAttribute('aA', attA); cg.setAttribute('aB', attB); cg.setAttribute('aC', attC); cg.setAttribute('aT', attT);
    function setCell(i){
      const m = thumbs[cards[i].kind][2];
      aC[i*4] = m.u0; aC[i*4+1] = m.v0; aC[i*4+2] = m.du; aC[i*4+3] = m.dv;
      attC.needsUpdate = true;
    }
    // Followers: extra cards drawn after the N regular ones, glued under a leader card (video + its flow).
    const followers = [];   // {leader: card index, kind, st: current placement}
    function setFollowerCells(){
      followers.forEach((fw, j)=>{
        const m = thumbs[fw.kind][2], o = (N + j)*4;
        aC[o] = m.u0; aC[o+1] = m.v0; aC[o+2] = m.du; aC[o+3] = m.dv;
        aT[N + j] = aT[fw.leader];
      });
      attC.needsUpdate = true; attT.needsUpdate = true;
      cg.instanceCount = N + followers.length;
    }
    function fillStatic(){
      for(let i=0;i<N;i++){ setCell(i); aT[i] = i % 3; }
      attT.needsUpdate = true;
      setFollowerCells();
    }
    fillStatic();

    const ripples = [new THREE.Vector4(0,0,-99,0),new THREE.Vector4(0,0,-99,0),new THREE.Vector4(0,0,-99,0),new THREE.Vector4(0,0,-99,0)];
    let ripI = 0;
    const cardUniforms = {
      uTex:{value:tex}, uVid0:{value:null}, uVid1:{value:null}, uVid2:{value:null},
      uMouse:{value:new THREE.Vector2(9999,9999)}, uWarp:{value:.16}, uNow:{value:0}, uRip:{value:ripples},
      uGlitch:{value:0}, uTime:{value:0}, uFade:{value:1}
    };
    const cardMat = new THREE.ShaderMaterial({
      uniforms: cardUniforms, transparent:true, depthTest:false, depthWrite:false,
      vertexShader: `
        attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute float aT;
        uniform vec2 uMouse; uniform float uWarp; uniform float uNow; uniform vec4 uRip[4];
        uniform float uGlitch; uniform float uTime;
        varying vec2 vP; varying vec2 vSize; varying vec2 vCell; varying vec2 vCellSize; varying float vAlpha; varying float vFlare; varying float vHover; varying float vTint;
        float hash(float n){ return fract(sin(n)*43758.5453); }
        void main(){
          vec2 sz = aB.xy;
          vec2 p = position.xy*(sz + vec2(34.));         // margin around the card holds its glow
          vP = p;
          float c = cos(aA.z), s = sin(aA.z);
          vec2 wp = aA.xy + vec2(c*p.x - s*p.y, s*p.x + c*p.y);
          // cursor: lens bulge, as if the surface lifts toward you
          vec2 dm = wp - uMouse; float dd = dot(dm,dm);
          wp += dm*uWarp*exp(-dd/(190.*190.));
          // click ripples: a ring of displacement pushing outward
          for(int i=0;i<4;i++){
            vec4 R = uRip[i]; float age = uNow - R.z;
            if(age > 0. && age < 1.8){
              vec2 d = wp - R.xy; float L = length(d);
              float band = exp(-pow((L - age*900.)/120., 2.))*(1. - age/1.8);
              wp += d/(L + 1.)*band*28.;
            }
          }
          // section-cut glitch: tear horizontal bands sideways
          if(uGlitch > 0.){
            float bnd = floor(wp.y/38. + floor(uTime*30.)*7.13);
            float r = hash(bnd);
            wp.x += (r - .5)*140.*step(.55, r)*uGlitch;
          }
          vSize = sz; vCell = aC.xy; vCellSize = aC.zw; vTint = aT; vAlpha = aA.w; vFlare = aB.z; vHover = aB.w;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(wp, 0., 1.);
        }`,
      fragmentShader: `
        uniform sampler2D uTex; uniform sampler2D uVid0; uniform sampler2D uVid1; uniform sampler2D uVid2; uniform float uGlitch; uniform float uTime; uniform float uFade;
        varying vec2 vP; varying vec2 vSize; varying vec2 vCell; varying vec2 vCellSize; varying float vAlpha; varying float vFlare; varying float vHover; varying float vTint;
        float hash(float n){ return fract(sin(n)*43758.5453); }
        // vCell.x = -1, -2, -3 marks a video card using video texture 0, 1, 2.
        // Everything is sampled and blended, with no if/return: some Windows (DirectX) drivers
        // turn a texture read inside a branch into garbage, which shows up as black cards.
        vec3 tap(vec2 l){
          vec2 lv = clamp(l, .002, .998);
          vec3 pic = texture2D(uTex, vCell + clamp(l, .004, .996)*vCellSize).rgb;
          vec3 v0 = texture2D(uVid0, lv).rgb, v1 = texture2D(uVid1, lv).rgb, v2 = texture2D(uVid2, lv).rgb;
          float w0 = 1. - step(.5, abs(vCell.x + 1.)), w1 = 1. - step(.5, abs(vCell.x + 2.)), w2 = 1. - step(.5, abs(vCell.x + 3.));
          return mix(pic, v0*w0 + v1*w1 + v2*w2, step(vCell.x, -.5));
        }
        void main(){
          // phone-shaped cards get rounder corners
          float rad = vSize.x < vSize.y ? min(16., vSize.x*.09) : min(10., vSize.y*.12);
          vec2 q = abs(vP) - (vSize*.5 - rad);
          float sd = length(max(q,0.)) + min(max(q.x,q.y),0.) - rad;   // rounded-rect distance in px
          vec3 tint = vTint < .5 ? vec3(1.,.24,.5) : (vTint < 1.5 ? vec3(.22,.88,1.) : vec3(.54,.36,1.));
          if(sd > 0.){
            // neon glow around the card
            float g = exp(-sd/8.)*(.28 + vHover*.4 + vFlare*.5);
            gl_FragColor = vec4(tint, g*vAlpha*uFade);
            return;
          }
          vec2 l = vP/vSize + .5;
          // chromatic split, stronger near the cursor, on ripples and during glitch cuts
          float ab = .006 + vFlare*.05 + uGlitch*.06;
          vec2 o = (l - .5)*ab;
          vec3 col = vec3(tap(l + o).r, tap(l).g, tap(l - o).b);
          if(uGlitch > 0.){
            float fr = floor(uTime*24.);
            float b = hash(floor(gl_FragCoord.y/(4. + 26.*hash(fr))) + fr);
            col = mix(col, tint*1.3, step(.8, b)*uGlitch);
          }
          col *= .82 + vHover*.25 + vFlare*.35;
          if(vCell.x < -.5 && vCell.y > -1.5){
            // pulsing red "recording" dot in the top-left corner of video cards (not on flow cards)
            vec2 dp = vP - vec2(-vSize.x*.5 + 14., vSize.y*.5 - 14.);
            float dot = 1. - smoothstep(3.5, 5., length(dp));
            col = mix(col, vec3(1., .17, .29), dot*(.65 + .35*sin(uTime*5.)));
          }
          col = mix(col, vec3(.95), smoothstep(-2.5, -.5, sd)*(.3 + vHover*.5));  // hairline edge
          float edgeA = 1. - smoothstep(-1., 0., sd);
          gl_FragColor = vec4(col, edgeA*vAlpha*uFade);
        }`
    });
    const cardMesh = new THREE.Mesh(cg, cardMat);
    cardMesh.frustumCulled = false;
    scene.add(cardMesh);

    /* ----- video cards ----- */
    // Each video gets two pinned cards on opposite arms. A video with a flow gets the flow glued under it.
    const vidSlots = ['uVid0','uVid1','uVid2'];
    let slotN = 0;
    const vidEntries = [];   // {cfg, kind, flowKind}
    // Video entry k rides arm k and the opposite arm k+3, using the last card on each arm,
    // so video cards draw after (on top of) the regular ones.
    const lastOnArm = arm => { for(let i=N-1;i>=0;i--) if(i % ARMS === arm) return i; return -1; };
    const pinsFor = k => [lastOnArm(k % ARMS), lastOnArm((k + 3) % ARMS)];
    function isVid(k){ return k >= 0 && !!(thumbs[k] && thumbs[k][2].video); }
    function entryOfKind(k){ return vidEntries.find(e => e.kind === k); }
    function pinVideoCards(){
      followers.length = 0;
      vidEntries.forEach((e, ei)=>{
        if(e.kind < 0) return;
        pinsFor(ei).forEach((ci, j)=>{
          if(!cards[ci]) return;
          cards[ci].kind = e.kind; cards[ci].u = (j ? .6 : .18) + ei*.12; setCell(ci);
          if(e.flowKind >= 0) followers.push({leader: ci, kind: e.flowKind, st: null});
        });
      });
      setFollowerCells();
    }
    // A video element + a texture that refreshes only on new decoded frames (no black frames).
    function makeVideo(src, onReady){
      if(slotN >= vidSlots.length){ console.warn('Only 3 galaxy videos are supported:', src); return null; }
      const slot = slotN++;
      const vid = document.createElement('video');
      vid.muted = true; vid.loop = true; vid.playsInline = true;
      vid.setAttribute('playsinline', ''); vid.setAttribute('muted', ''); vid.preload = 'auto';
      let done = false;
      const ready = ()=>{
        if(done) return; done = true;
        const vtex = new THREE.Texture(vid);
        vtex.minFilter = THREE.LinearFilter; vtex.magFilter = THREE.LinearFilter; vtex.generateMipmaps = false;
        vtex.format = THREE.RGBAFormat; vtex.needsUpdate = true;   // RGBA keeps the browser's fast GPU upload path for video
        if(vid.requestVideoFrameCallback){
          // The clips are 60fps, but at card size 30 uploads a second look the same and halve the GPU work
          // (three videos x 60 uploads/s competes with scrolling on laptop graphics).
          let lastUp = -1;
          const onFrame = (_, meta)=>{
            const mt = meta ? meta.mediaTime : vid.currentTime;
            if(mt < lastUp || mt - lastUp >= 1/31){ vtex.needsUpdate = true; lastUp = mt; }
            vid.requestVideoFrameCallback(onFrame);
          };
          vid.requestVideoFrameCallback(onFrame);
        } else setInterval(()=>{ if(vid.readyState >= 2 && !vid.paused) vtex.needsUpdate = true; }, 33);
        cardUniforms[vidSlots[slot]].value = vtex;
        onReady(vid, slot);
      };
      if(vid.requestVideoFrameCallback) vid.requestVideoFrameCallback(()=>ready());
      else vid.addEventListener('playing', ready, {once:true});
      if(reduce){   // reduced motion: one still frame, no playback
        vid.addEventListener('loadedmetadata', ()=>{ vid.currentTime = .5; }, {once:true});
        vid.addEventListener('seeked', ready, {once:true});
      }
      picsSettled.then(()=>{ vid.src = src; if(!reduce) vid.play().catch(()=>{}); });
      return vid;
    }
    const vidMeta = (vid, slot, isFlow)=>{
      const asp = vid.videoWidth/vid.videoHeight;
      return {aspect: asp < 1.1 ? Math.max(.42, asp) : Math.min(2.4, Math.max(1.3, asp)),
              video:true, u0: -1 - slot, v0: isFlow ? -2 : -1, du:1, dv:1};
    };
    if(location.protocol !== 'file:') GALAXY_VIDEOS.forEach(cfg=>{
      const e = {cfg, kind:-1, flowKind:-1};
      vidEntries.push(e);
      let main = null, flow = null, mainMeta, flowMeta;
      const tryPin = ()=>{
        if(!main || (cfg.flow && !flow) || e.kind >= 0) return;
        e.kind = thumbs.length;
        thumbs.push([cfg.label + '  ·  CLICK TO WATCH', null, mainMeta]);
        if(flow){ e.flowKind = thumbs.length; thumbs.push([cfg.label + '  ·  CLICK TO WATCH', null, flowMeta]); }
        pinVideoCards();
      };
      const mv = makeVideo(cfg.src, (vid, slot)=>{ main = vid; mainMeta = vidMeta(vid, slot, false); tryPin(); });
      e.vids = [mv];
      if(cfg.flow){
        const fv = makeVideo(cfg.flow.src, (vid, slot)=>{ flow = vid; flowMeta = vidMeta(vid, slot, true); tryPin(); });
        e.vids.push(fv);
        // Keep the flow in step with the edit (they differ slightly in length) WITHOUT seeking:
        // seeking mid-clip makes the decoder rebuild from the last keyframe, which shows as a stall.
        // The flow plays at the speed that makes both clips the same length, small drift is fixed
        // by nudging that speed, and it only jumps back to 0 (a keyframe, so cheap) when the edit loops.
        if(mv && fv){
          fv.loop = false;   // the edit's loop drives the flow's restart, so the two never wrap separately
          let lastT = 0, lastNudge = 0;
          const keep = ()=>{
            if(mv.duration && fv.duration){
              const base = fv.duration/mv.duration, t = mv.currentTime;
              if(t < lastT - 1){                       // the edit just looped
                fv.currentTime = 0; fv.playbackRate = base;
                if(!mv.paused && fv.paused) fv.play().catch(()=>{});
              } else if(!mv.paused && fv.ended && t < mv.duration - .5){
                // the flow ran out early (e.g. the tab was in the background): put it back where the edit is
                fv.currentTime = t*base; fv.play().catch(()=>{});
              } else if(performance.now() - lastNudge > 250){
                lastNudge = performance.now();
                const drift = fv.currentTime - t*base;  // > 0: flow is ahead
                if(Math.abs(drift) > 1.5 && !fv.ended) fv.currentTime = t*base;   // way off (rare): hard fix
                fv.playbackRate = base*(1 - Math.max(-.06, Math.min(.06, drift*.5)));
              }
              lastT = t;
            }
            if(mv.requestVideoFrameCallback) mv.requestVideoFrameCallback(keep);
          };
          if(mv.requestVideoFrameCallback) mv.requestVideoFrameCallback(keep);
          else setInterval(keep, 100);
        }
      }
    });

    // Only decode videos someone can see: pause an entry when none of its cards are on screen,
    // when the galaxy has faded behind the page, or while a video is open full size.
    function updateVideoPlayback(opacity){
      if(reduce) return;
      vidEntries.forEach((e, ei)=>{
        if(e.kind < 0 || !e.vids || !e.vids[0]) return;
        const show = !lightboxOpen && opacity > .1 && pinsFor(ei).some(ci=>{
          const c = cards[ci];
          if(!c || c.kind !== e.kind || c.aa < .05) return false;
          const below = e.flowKind >= 0 ? c.h*1.15 : 0;   // the flow card hangs under the video
          return Math.abs(c.x) < W/2 + c.w/2 && c.y + c.h/2 > -H/2 && c.y - c.h/2 - below < H/2;
        });
        // Pause only after the cards have been off screen for a while, so a card skimming the edge
        // doesn't stop and restart its video over and over (each restart is a visible hiccup).
        const m = e.vids[0], t = performance.now();
        if(show) e.lastSeen = t;
        // On devices that measured too slow (quality ladder rung 1+), video cards hold their current frame
        // while the page is scrolling and play on ~0.6s after it stops: decoding them is the biggest cost.
        if(TIERS[tier].vidHold && t - lastScrollAt < 600){
          if(!m.paused) e.vids.forEach(v => v && v.pause());
          return;
        }
        if(show && m.paused){
          e.vids.forEach(v => v && v.play().catch(()=>{}));   // the flow's speed sync catches it up smoothly
        } else if(!show && !m.paused && (lightboxOpen || t - (e.lastSeen || 0) > 2000)){
          e.vids.forEach(v => v && v.pause());
        }
      });
    }

    /* ----- faint stars ----- */
    const SN = 500, sp = new Float32Array(SN*3);
    for(let i=0;i<SN;i++){ sp[i*3] = (rnd()-.5)*2400; sp[i*3+1] = (rnd()-.5)*1600; sp[i*3+2] = 0; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp,3));
    const starMat = new THREE.PointsMaterial({color:0xb9b3ff,size:1.6,sizeAttenuation:false,transparent:true,opacity:.5,depthTest:false,depthWrite:false});
    const stars = new THREE.Points(sg, starMat);
    stars.renderOrder = -1;
    scene.add(stars);

    /* ----- resize ----- */
    let lastW = innerWidth, lastH = innerHeight;
    addEventListener('resize', ()=>{
      if(innerWidth === lastW && Math.abs(innerHeight - lastH) < 150) return;
      lastW = innerWidth; lastH = innerHeight;
      renderer.setSize(innerWidth,innerHeight,false);   // keeps the adaptive pixel ratio
      camera.left = -innerWidth/2; camera.right = innerWidth/2; camera.top = innerHeight/2; camera.bottom = -innerHeight/2;
      camera.updateProjectionMatrix();
      layout(); buildLines(); makeCards(); fillStatic(); pinVideoCards();
    });

    /* ----- input ----- */
    // scrollPos = where the page is; smoothScroll = an eased copy the galaxy follows, so a mouse wheel's
    // ~100px jumps become a glide instead of making every card jump at once.
    let scrollPos = scrollY, smoothScroll = scrollY, lastScroll = scrollY, boost = 0, hovered = -1, hoverLabel = '';
    addEventListener('scroll', ()=>{ scrollPos = scrollY; }, {passive:true});
    const mouseOn = {v:false};
    addEventListener('pointermove', ()=>{ mouseOn.v = true; });
    document.documentElement.addEventListener('pointerleave', ()=>{ mouseOn.v = false; });
    if(!reduce) addEventListener('pointerdown', e=>{
      const R = ripples[ripI++ % 4];
      R.set(e.clientX - innerWidth/2, innerHeight/2 - e.clientY, performance.now()/1000, 0);
    });
    // which card is under a screen point (topmost = biggest), or -1
    function cardAt(px, py){
      let hit = -1;
      for(let i=0;i<N;i++){
        const cd = cards[i]; if(cd.a < .5) continue;
        const c = Math.cos(-cd.rot), s = Math.sin(-cd.rot), dx = px - cd.x, dy = py - cd.y;
        const lx = dx*c - dy*s, ly = dx*s + dy*c;
        if(Math.abs(lx) < cd.w/2 && Math.abs(ly) < cd.h/2 && (hit < 0 || cd.h > cards[hit].h)) hit = i;
      }
      for(const fw of followers){
        const f = fw.st; if(!f || cards[fw.leader].a < .5) continue;
        const c = Math.cos(-f.rot), s = Math.sin(-f.rot), dx = px - f.x, dy = py - f.y;
        if(Math.abs(dx*c - dy*s) < f.w/2 && Math.abs(dx*s + dy*c) < f.h/2) return fw.leader;
      }
      return hit;
    }
    // click a video card (anywhere not on a link or button) -> watch it full size with sound
    addEventListener('click', e=>{
      if(e.target.closest('a,button,input,textarea,.lightbox')) return;
      if(+canvas.style.opacity < .5) return;
      const i = cardAt(e.clientX - innerWidth/2, innerHeight/2 - e.clientY);
      const en = i >= 0 ? entryOfKind(cards[i].kind) : null;
      if(en) openLightbox(en.cfg.src, en.cfg.flow && en.cfg.flow.src);
    });

    /* ----- per frame ----- */
    let lastTime = 0, glitchT = 0, introStart = -1, rot = 0, lastOpacity = '', lastVidCheck = 0;
    glitchKick = ()=>{ glitchT = 1; };
    // asleep = scrolled past the hero: canvas hidden (so the browser stops compositing it), nothing drawn, videos paused
    galaxySleep = ()=>{
      if(galaxyAsleep) return;
      galaxyAsleep = true; lastTime = 0;
      canvas.style.visibility = 'hidden';
      vidEntries.forEach(e => e.vids && e.vids.forEach(v => v && v.pause()));
      hoverLabel = ''; hud.classList.remove('on'); document.body.classList.remove('over-video');
    };
    galaxyWake = ()=>{
      galaxyAsleep = false;
      canvas.style.visibility = '';   // videos restart from updateVideoPlayback once their cards are on screen
    };
    const mx = {x:9999, y:9999};
    /* Automatic quality ladder, so every visitor's device gets as much as it can handle.
       Measured in the page: if frames keep arriving late, it steps down, cheapest-to-notice first, and
       never steps back up during a visit (each change is a small hitch). Strong computers stay on rung 0.
       Every rung keeps the galaxy redrawing on every screen refresh: lower resolution with smooth motion
       felt far better than sharp cards moving at half rate (tested by eye on an Intel laptop + touchpad). */
    const prBase = Math.min(devicePixelRatio, 2);
    const TIERS = [
      {pr: 1,   vidHold: false},   // 0 full quality
      {pr: 1,   vidHold: true},    // 1 video cards hold their frame while scrolling, play on after
      {pr: .8,  vidHold: true},    // 2 galaxy drawn at fewer pixels and scaled up; moving cards hide it
      {pr: .64, vidHold: true},    // 3
      {pr: .5,  vidHold: true},    // 4
      {pr: .4,  vidHold: true},    // 5
    ];
    const tierPR = t => Math.max(.4, prBase*TIERS[t].pr);
    let tier = 0, winStart = 0, winFrames = 0, winLate = 0, forcedPR = 0;
    const testOpts = {noBoost: false, noZoom: false};   // only changed from the ?perf testing hooks
    perfInfo.gpu = (()=>{ try{ const c = renderer.getContext(), d = c.getExtension('WEBGL_debug_renderer_info');
      return d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?'; }catch(e){ return '?'; } })();
    // Where to start, so weaker devices don't stutter for the first seconds while it adapts:
    // - integrated / phone graphics chips start at rung 1 (full resolution, videos hold while scrolling);
    //   low-power phones (4 cores or fewer) at rung 2
    // - a device that settled on a rung in the last 7 days starts one rung above it (remembered in this
    //   browser only), so it can climb back if the earlier visit was a bad moment
    if(/Intel|Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Microsoft Basic/i.test(perfInfo.gpu)) tier = 1;
    if(isMobile() && (navigator.hardwareConcurrency || 8) <= 4) tier = Math.max(tier, 2);
    const QKEY = 'galaxy-quality-v2';   // v1 could get stuck on the lowest rung; v2 starts everyone fresh
    try{ localStorage.removeItem('galaxy-quality-v1'); }catch(e){}
    try{ const q = JSON.parse(localStorage.getItem(QKEY) || 'null');
      if(q && Date.now() - q.t < 7*864e5 && q.tier >= 0 && q.tier < TIERS.length) tier = Math.max(tier, q.tier - 1); }catch(e){}
    perfInfo.pr = () => forcedPR || tierPR(tier);
    perfInfo.tier = () => tier;
    // testing hooks for the ?perf readout, e.g. __galaxyPR(.5) or __galaxyTier(3)
    if(/[?&]perf\b/.test(location.search)){
      window.__galaxyPR = x => { forcedPR = x; renderer.setPixelRatio(x); renderer.setSize(innerWidth, innerHeight, false); };
      window.__galaxyTier = n => { tier = n; if(!forcedPR){ renderer.setPixelRatio(tierPR(n)); renderer.setSize(innerWidth, innerHeight, false); } };
      window.__galaxyForget = () => { try{ localStorage.removeItem(QKEY); }catch(e){} };
      window.__galaxyTest = testOpts;   // e.g. __galaxyTest.noBoost = true
    }
    if(tierPR(tier) !== prBase){ renderer.setPixelRatio(tierPR(tier)); renderer.setSize(innerWidth, innerHeight, false); }
    let cleanWins = 0, climbs = 0, droppedAfterClimb = false, settleUntil = 0;
    const setTier = (next)=>{
      const oldPR = tierPR(tier); tier = next;
      try{ localStorage.setItem(QKEY, JSON.stringify({tier, t: Date.now()})); }catch(e){}
      if(tierPR(tier) !== oldPR && !forcedPR){ renderer.setPixelRatio(tierPR(tier)); renderer.setSize(innerWidth, innerHeight, false); }
      settleUntil = performance.now() + 1500;   // a resolution change is itself a hitch: don't judge it
    };
    function adaptResolution(gapMs, nowMs){
      // Ignore pauses that aren't the graphics chip being slow: a covered or background window makes the
      // browser throttle frames (100ms+), and judging those dropped the resolution for nothing.
      if(gapMs <= 0 || gapMs > 100 || document.hidden || !document.hasFocus() || nowMs < settleUntil) return;
      // Count late frames over 1-second windows. A device that can't keep up is late on a large share of
      // frames all the time; a fast one only has the odd one-off hitch (an image decoding, a video
      // starting), which must not cost it quality for the rest of the visit.
      // "Late" means slower than 60fps-ish: on a 120/144Hz screen, missing an occasional 7ms refresh still
      // looks smooth, and chasing it used to drag sharp cards down to the lowest rung.
      winFrames++; if(gapMs > Math.max(frameBudget, 1000/60)*1.5) winLate++;
      if(!winStart) winStart = nowMs;
      if(nowMs - winStart < 1000 || winFrames < 30) return;
      const share = winLate/winFrames;
      winStart = nowMs; winFrames = 0; winLate = 0;
      if(share > .1 && tier < TIERS.length - 1){             // more than 10% of frames late: step down
        cleanWins = 0; if(climbs) droppedAfterClimb = true;
        setTier(Math.min(TIERS.length - 1, tier + (share > .4 ? 2 : 1)));   // clearly struggling: jump two rungs
        return;
      }
      // Comfortably on time for 6 seconds in a row: try one rung sharper (at most twice a visit, and never
      // again once a climb had to be undone, so it can't see-saw).
      cleanWins = share < .03 ? cleanWins + 1 : 0;
      if(cleanWins >= 6 && tier > 0 && climbs < 2 && !droppedAfterClimb){ cleanWins = 0; climbs++; setTier(tier - 1); }
    }
    gl = function(time){
      if(lastTime) adaptResolution(time - lastTime, time);
      const dt = Math.min(.1, lastTime ? (time - lastTime)/1000 : 1/60);
      lastTime = time;
      const now = time/1000;   // the frame's own timestamp: every card moves by exactly one frame's worth, no clock jitter
      if(introStart < 0) introStart = now;
      const intro = reduce ? 1 : Math.min(1, (now - introStart)/3.6);
      const wave = (1 - Math.pow(1 - intro, 2))*outR*1.15;   // reveal radius sweeping outward

      // scrolling: speed boost (cards rush outward) + fly-in zoom + dim once past the hero
      smoothScroll += (scrollPos - smoothScroll)*(1 - Math.exp(-dt*22));   // light easing: smooths wheel jumps without trailing the page
      if(Math.abs(scrollPos - smoothScroll) < .5) smoothScroll = scrollPos;
      const sv = Math.abs(smoothScroll - lastScroll)/Math.max(dt, .001); lastScroll = smoothScroll;
      const s = Math.min(smoothScroll/innerHeight, 2.5);
      // The galaxy flies in and dims as you leave the hero, then stays behind the rest of the page as a
      // soft backdrop (like the light world's rings) instead of vanishing. Down there it calms: less of the
      // scroll rush, videos hold their frame, and the render loop draws it at about half rate.
      const settle = (x => x*x*(3 - 2*x))(Math.min(1, s/1.1));
      boost += (Math.min(sv/1500, 1)*(1 - settle*.7) - boost)*(1 - Math.exp(-dt*(sv > 1 ? 6 : 1.5)));
      if(testOpts.noBoost) boost = 0;
      const zoom = testOpts.noZoom ? 1 : 1 + settle*.5;
      const op = (1 - (1 - (isMobile() ? .22 : .28))*settle).toFixed(3);
      if(op !== lastOpacity){ canvas.style.opacity = op; lastOpacity = op; }
      const belowHero = scrollPos > innerHeight*1.1;

      const speed = reduce ? .004 : .016*(1 + boost*7);
      rot += dt*(reduce ? .003 : .028*(1 + boost*2));
      lineGroup.rotation.z = rot;
      lineGroup.scale.setScalar(zoom);

      // mouse in centered pixel space, eased
      const tmx = mouseOn.v ? tx - innerWidth/2 : 9999, tmy = mouseOn.v ? innerHeight/2 - ty : 9999;
      if(mx.x === 9999 || tmx === 9999){ mx.x = tmx; mx.y = tmy; }
      else { const kk = 1 - Math.exp(-dt*14); mx.x += (tmx - mx.x)*kk; mx.y += (tmy - mx.y)*kk; }
      cardUniforms.uMouse.value.set(mx.x, mx.y);

      hovered = -1;
      for(let i=0;i<N;i++){
        const cd = cards[i];
        cd.u += speed*dt;
        if(cd.u >= 1){ cd.u -= 1; if(!isVid(cd.kind)){ cd.kind = pickKind(); setCell(i); } }
        let r = birthR + cd.u*(outR - birthR);
        // intro: cards slide the last stretch outward as the wave uncovers them
        const rev = Math.min(1, Math.max(0, (wave - r)/220));
        r *= 1 - (1 - rev)*.12;
        const t = armTheta(cd.arm, r) + rot;
        let x = Math.cos(t)*r*zoom, y = Math.sin(t)*r*zoom;
        // floating drift
        x += Math.sin(now*.25*TAU + cd.seed)*6; y += Math.cos(now*.21*TAU + cd.seed*1.3)*6;
        let h = Math.min(hCap, Math.max(16, r*.24))*zoom, w = h*16/9;
        const asp = thumbs[cd.kind][2].aspect;
        if(asp < 1){ h *= 1.75; w = h*asp; }   // tall phone card
        else w = h*asp;
        if(isVid(cd.kind)){ h *= 1.18; w *= 1.18; }   // video cards are a bit bigger
        // cursor tug toward the pointer
        const dx = mx.x - x, dy = mx.y - y, d = Math.hypot(dx, dy);
        if(d < 280){ const f = (1 - d/280)*10; x += dx/(d+1)*f; y += dy/(d+1)*f; }
        // ripple flare
        let fl = cd.flare*Math.exp(-dt*3);
        for(const R of ripples){ const age = now - R.z; if(age > 0 && age < 1.8){
          const band = Math.exp(-Math.pow((Math.hypot(x - R.x, y - R.y) - age*900)/140, 2))*(1 - age/1.8);
          fl = Math.max(fl, band); } }
        if(d < 220) fl = Math.max(fl, (1 - d/220)*.6);
        cd.flare = fl;
        let rotA = Math.sin(t*1.3 + cd.seed)*.06;
        // fades: born near the name, revealed by the intro wave
        const a = Math.min(1, Math.max(0, (r - birthR)/90)) * Math.min(1, Math.max(0, (wave - r)/140));
        // keep the middle calm so the name and intro text stay readable
        const calm = isMobile() ? .2 : .3;
        const aa = a * (calm + (1 - calm)*Math.min(1, Math.max(0, (r - birthR)/(halfDiag*.42 - birthR))));
        // hover test (in the card's own frame)
        const lx = (mx.x - x)*Math.cos(-rotA) - (mx.y - y)*Math.sin(-rotA), ly = (mx.x - x)*Math.sin(-rotA) + (mx.y - y)*Math.cos(-rotA);
        if(a > .5 && Math.abs(lx) < w/2 && Math.abs(ly) < h/2 && (hovered < 0 || h > cards[hovered].h)) hovered = i;
        cd.x = x; cd.y = y; cd.w = w; cd.h = h; cd.rot = rotA; cd.a = a; cd.aa = aa;
      }
      // flow cards hang under their leader, in the leader's own (tilted) frame
      const placeFollower = (fw, sc)=>{
        const L = cards[fw.leader], rot = fw.leader === hovered ? 0 : L.rot;
        const w = L.w*sc, lh = L.h*sc, h = w/thumbs[fw.kind][2].aspect, gap = 5*sc;
        const off = lh/2 + gap + h/2;
        fw.st = {x: L.x + Math.sin(rot)*off, y: L.y - Math.cos(rot)*off, w, h, rot};
      };
      followers.forEach(fw=>{
        placeFollower(fw, 1);
        // hovering the flow counts as hovering the pair
        const f = fw.st, L = cards[fw.leader], c = Math.cos(-f.rot), s2 = Math.sin(-f.rot), dx = mx.x - f.x, dy = mx.y - f.y;
        if(L.a > .5 && Math.abs(dx*c - dy*s2) < f.w/2 && Math.abs(dx*s2 + dy*c) < f.h/2) hovered = fw.leader;
      });
      for(let i=0;i<N;i++){
        const cd = cards[i], hv = i === hovered ? 1 : 0, sc = hv ? 1.08 : 1;
        aA[i*4] = cd.x; aA[i*4+1] = cd.y; aA[i*4+2] = hv ? 0 : cd.rot; aA[i*4+3] = cd.aa;
        aB[i*4] = cd.w*sc; aB[i*4+1] = cd.h*sc; aB[i*4+2] = cd.flare; aB[i*4+3] = hv;
      }
      followers.forEach((fw, j)=>{
        const L = cards[fw.leader], hv = fw.leader === hovered ? 1 : 0;
        placeFollower(fw, hv ? 1.08 : 1);
        const f = fw.st, o = (N + j)*4;
        aA[o] = f.x; aA[o+1] = f.y; aA[o+2] = f.rot; aA[o+3] = L.aa;
        aB[o] = f.w; aB[o+1] = f.h; aB[o+2] = L.flare; aB[o+3] = hv;
      });
      attA.needsUpdate = true; attB.needsUpdate = true;

      if(now - lastVidCheck > .25){ lastVidCheck = now; updateVideoPlayback(belowHero ? 0 : +op); }

      // hover label next to the cursor
      const hk = hovered >= 0 ? cards[hovered].kind : -1;
      const label = hk >= 0 && +op > .5 ? (isVid(hk) ? '▶ ' : '■ ') + thumbs[hk][0] : '';
      if(label !== hoverLabel){ hoverLabel = label; hud.textContent = label; hud.classList.toggle('on', !!label);
        document.body.classList.toggle('over-video', isVid(hk) && !!label); }
      if(label) hud.style.transform = `translate(${tx + 18}px,${ty + 18}px)`;

      glitchT = Math.max(0, glitchT - dt*2);
      const gv = glitchT > 0 ? Math.min(1, glitchT*1.6)*(Math.random() < .8 ? 1 : .25) : 0;
      cardUniforms.uGlitch.value = gv;
      cardUniforms.uTime.value = now; cardUniforms.uNow.value = now;
      lineUniforms.uTime.value = now; lineUniforms.uWave.value = wave; lineUniforms.uFade.value = 1;
      stars.rotation.z = rot*.3;
      renderer.render(scene, camera);
    };
  }catch(err){
    console.error(err);
    document.documentElement.classList.add('no-gl');
  }

  /* ---------- glitch cut between sections ---------- */
  if(!reduce && window.ScrollTrigger){
    const cutEl = document.createElement('div');
    cutEl.className = 'cut'; cutEl.setAttribute('aria-hidden','true');
    cutEl.innerHTML = '<b></b>'; // cut label
    document.body.appendChild(cutEl);
    const label = cutEl.querySelector('b');
    let lastCut = 0, offTimer;
    const restart = (el, cls)=>{ el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

    function cut(sec, i){
      const now = performance.now();
      if(now - lastCut < 700 || now - t0 < 1000) return; // no cut on page load or rapid jumps
      if(document.documentElement.classList.contains('light')) return;   // the light world doesn't glitch
      lastCut = now;
      label.textContent = '■ CUT ' + pad(i+1) + ' / ' + sec.id.toUpperCase();
      restart(cutEl, 'on');
      const h = sec.querySelector('h2');
      if(h){ h.dataset.text = h.textContent; restart(h, 'cut-glitch'); }
      clearTimeout(offTimer);
      offTimer = setTimeout(()=>{ cutEl.classList.remove('on'); h && h.classList.remove('cut-glitch'); }, 1000);
      glitchKick();
    }

    document.querySelectorAll('section[id]').forEach((sec, i)=>{
      ScrollTrigger.create({
        trigger: sec, start: 'top 55%', end: 'bottom 55%',
        onEnter: ()=>cut(sec, i), onEnterBack: ()=>cut(sec, i)
      });
    });
  }

  // Cap the galaxy at ~60-80 fps: on 120/144Hz screens, redrawing every refresh starves the video decoders.
  // It draws on every Nth screen refresh (N from the measured refresh rate), never "after X ms":
  // a time threshold sits right at the frame interval on 144Hz, so scroll jitter made it skip
  // frames unevenly (72fps <-> 48fps) and the cards stuttered.
  // While the page is scrolling, the galaxy draws on EVERY refresh: the page text scrolls at the screen's
  // full rate (144Hz here), and cards updating at half that rate behind it look like they lag the page.
  let lastRaf = 0, frameN = 0, every = 1, lastScrollAt = -1e9;
  addEventListener('scroll', ()=>{ lastScrollAt = performance.now(); }, {passive:true});
  const gaps = [];
  function loop(time){
    tick();
    cx += (tx-cx)*.2; cy += (ty-cy)*.2;
    cur.style.transform = `translate(${cx}px,${cy}px)`;
    if(document.documentElement.classList.contains('light')){   // in the light dimension: the galaxy rests
      galaxySleep(); lastRaf = 0; requestAnimationFrame(loop); return;
    }
    if(galaxyAsleep) galaxyWake();   // back from the light world
    if(lastRaf){
      const g = time - lastRaf;
      if(g > 2 && g < 40){ gaps.push(g); if(gaps.length > 90) gaps.shift(); }
      if(gaps.length >= 30 && frameN % 60 === 0){   // re-check the refresh rate now and then (window moved to another screen)
        const med = gaps.slice().sort((a,b)=>a-b)[gaps.length >> 1];
        every = Math.max(1, Math.round(12.5/med));   // 60Hz -> 1, 120Hz -> 2, 144Hz -> 2, 165Hz -> 2, 240Hz -> 3
        drawBudget = every*med;
      }
    }
    lastRaf = time;
    // below the hero the galaxy is a dim backdrop: half rate is plenty and leaves the graphics chip to the page
    const step = scrollY > innerHeight*1.1 ? Math.max(2, every) : performance.now() - lastScrollAt < 500 ? 1 : every;
    if(gaps.length >= 30) frameBudget = drawBudget/every*step;   // what "on time" means for the rate we're drawing at right now
    if(gl && !introHold && !document.hidden && frameN++ % step === 0){   // galaxy starts its reveal at the intro's cut
      const t0 = performance.now(); gl(time);
      if(perf) perf.draw(time, performance.now() - t0);
    }
    requestAnimationFrame(loop);
  }

  /* ---------- ?perf : on-screen performance readout (add ?perf to the address to see it) ---------- */
  const perf = /[?&]perf\b/.test(location.search) ? (()=>{
    const box = document.createElement('pre');
    box.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:200;margin:0;padding:8px 10px;background:rgba(0,0,0,.82);color:#7CFC9A;font:11px/1.45 monospace;pointer-events:none;white-space:pre';
    document.body.appendChild(box);
    let draws = [], js = [], worst = 0, lastDraw = 0, lastShow = 0, scrolling = 0;
    addEventListener('scroll', ()=>{ scrolling = performance.now(); }, {passive:true});
    return {draw(t, ms){
      if(lastDraw){ const g = t - lastDraw; draws.push(g); worst = Math.max(worst, g); }
      lastDraw = t; js.push(ms);
      const now = performance.now();
      if(now - lastShow < 500 || !draws.length) return;
      const avg = draws.reduce((a,b)=>a+b, 0)/draws.length, late = draws.filter(g => g > drawBudget*1.5).length;
      box.textContent =
        `galaxy fps   ${(1000/avg).toFixed(0)}  (target ${(1000/drawBudget).toFixed(0)})\n` +
        `late frames  ${late}/${draws.length}   worst ${worst.toFixed(0)} ms\n` +
        `js per frame ${(js.reduce((a,b)=>a+b,0)/js.length).toFixed(1)} ms\n` +
        `refresh      ${(1000/(drawBudget/every)).toFixed(0)} Hz, draw every ${every}\n` +
        `resolution   ${perfInfo.pr().toFixed(2)}x  (screen ${devicePixelRatio}x, ${innerWidth}x${innerHeight})\n` +
        `quality rung ${perfInfo.tier ? perfInfo.tier() : '-'} of 5  (0 = full)\n` +
        `scrolling    ${now - scrolling < 300 ? 'YES' : 'no'}\n` +
        `gpu          ${String(perfInfo.gpu).replace(/^ANGLE \(|\)$/g,'').slice(0, 60)}`;
      draws = []; js = []; worst = 0; lastShow = now;
    }};
  })() : null;
  requestAnimationFrame(loop);
})();
