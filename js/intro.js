/* ===== Intro: "render" sequence =====
   Plays on every page load, before the site. Stardust swirls while the page loads, then
   resolves left to right into the hero name, landing on the exact pixels of the real <h1>.
   On "cut", the dust bursts outward along the galaxy's spin, the backdrop fades and the real name
   takes its place, and the card galaxy starts its reveal from behind it.
   - First visit of a browser session: at 100% the name holds as a title screen ("Press any key to play",
     "Tap anywhere to play" on touch-only devices) until any key, click, tap, scroll or swipe.
     Later loads in the same session run straight through.
   - Click, tap, scroll or press any key during loading to skip.
   - Skipped automatically for reduced-motion users and deep links (#work)
     (decided by the small script in <head>, so those visitors never see a flash of it).
   - ?intro forces it even then.
   - Particle count is sized per device (screen area, CPU cores, memory) and halves itself if the
     first frames come in slow. */
(function(){
  const root = document.documentElement;
  const el = document.getElementById('intro');
  const api = window.siteIntro = {active:false, revealed:true, t0:0, reveal:Promise.resolve(), done:Promise.resolve()};
  if(!el) return;
  if(root.classList.contains('no-intro')){ el.remove(); return; }

  let resolveReveal, resolveDone;
  api.active = true; api.revealed = false; api.t0 = performance.now();
  api.reveal = new Promise(r => resolveReveal = r);
  api.done = new Promise(r => resolveDone = r);
  if('scrollRestoration' in history) history.scrollRestoration = 'manual';
  scrollTo(0, 0);

  const canvas = el.querySelector('.intro-fx'), ctx = canvas.getContext('2d');
  const pctEl = el.querySelector('.intro-pct'), labelEl = el.querySelector('.intro-label');
  const barEl = el.querySelector('.intro-bar i'), tcEl = el.querySelector('.intro-tc');
  const skipBtn = el.querySelector('.intro-skip');
  const pressEl = el.querySelector('.intro-press'), pressTxt = el.querySelector('.intro-press-txt');
  // Title screen ("press any key to play") only on the first visit of a browser session;
  // reloads and return visits in the same session run straight through.
  const SEEN = 'introPlayed';
  let gate = true;
  try { gate = !sessionStorage.getItem(SEEN); } catch(e){}
  const markSeen = ()=>{ try { sessionStorage.setItem(SEEN, '1'); } catch(e){} };
  // touch-only devices tap; anything with a mouse or trackpad gets "press any key" (a tap still works there too)
  const touchOnly = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  if(pressTxt && touchOnly) pressTxt.textContent = 'Tap anywhere to play';
  const h1 = document.querySelector('.hero h1');
  if(h1) h1.style.opacity = '0';

  /* ----- device budget ----- */
  let W = innerWidth, H = innerHeight;
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
  const weak = cores <= 4 || mem <= 2;
  let budget = Math.min(4200, Math.max(1900, W*H/380));
  if(weak) budget *= .65;
  if(W < 760) budget = Math.min(budget, 1800);
  budget = Math.round(budget);
  const dustN = Math.round(budget*.18);
  const dpr = Math.min(devicePixelRatio || 1, weak ? 1.5 : 2);
  function sizeCanvas(){
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W*dpr); canvas.height = Math.round(H*dpr);
  }
  sizeCanvas();

  // colors: 0 ink white, 1 hot, 2 ice, 3 violet, 4 background dust
  const COLORS = ['#eeeaf6', '#ff3d7f', '#38e1ff', '#8a5cff', 'rgba(185,179,255,.5)'];
  const pick = (weights)=>{ let r = Math.random(); for(let i=0;i<weights.length;i++){ if((r -= weights[i][1]) <= 0) return weights[i][0]; } return weights[0][0]; };
  const FILL_MIX = [[0,.7],[1,.12],[2,.1],[3,.08]];
  const LINE_MIX = [[2,.45],[0,.35],[3,.2]];

  /* ----- particles ----- */
  const P = [];
  for(let i=0;i<budget + dustN;i++){
    const a = Math.random()*Math.PI*2, r = Math.sqrt(Math.random())*Math.hypot(W, H)*.55;
    P.push({x: W/2 + Math.cos(a)*r, y: H/2 + Math.sin(a)*r, vx:0, vy:0,
            tx:0, ty:0, has:false, delay:0, c:4, s: .9 + Math.random()*1.1, tw: Math.random()*6.28});
  }
  let buckets = [[],[],[],[],[]];
  const rebucket = ()=>{ buckets = [[],[],[],[],[]]; for(const p of P) buckets[p.c].push(p); };
  rebucket();

  /* ----- targets: the real <h1>, letter by letter ----- */
  // Each character is drawn where the browser actually placed it (via Range rects), so the
  // particle name lines up with the real heading underneath, whatever the font or screen.
  function sampleTargets(){
    if(!h1) return null;
    const spans = [...h1.querySelectorAll('.line > span')];
    if(!spans.length) return null;
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    const o = off.getContext('2d');
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    const range = document.createRange();
    spans.forEach(span=>{
      const node = span.firstChild; if(!node || node.nodeType !== 3) return;
      const cs = getComputedStyle(span), fs = parseFloat(cs.fontSize);
      const probe = document.createElement('i');
      probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
      span.appendChild(probe);
      const base = probe.getBoundingClientRect().bottom;
      probe.remove();
      o.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      o.textBaseline = 'alphabetic';
      const outline = span.classList.contains('outline');
      o.fillStyle = '#f00'; o.strokeStyle = '#0f0'; o.lineWidth = Math.max(3, fs*.035); o.lineJoin = 'round';
      for(let i=0;i<node.length;i++){
        range.setStart(node, i); range.setEnd(node, i + 1);
        const r = range.getClientRects()[0]; if(!r) continue;
        if(outline) o.strokeText(node.data[i], r.left, base); else o.fillText(node.data[i], r.left, base);
        x0 = Math.min(x0, r.left - fs*.1); x1 = Math.max(x1, r.right + fs*.1);
        y0 = Math.min(y0, base - fs); y1 = Math.max(y1, base + fs*.3);
      }
    });
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(W, Math.ceil(x1)); y1 = Math.min(H, Math.ceil(y1));
    if(x1 <= x0 || y1 <= y0) return null;
    const bw = x1 - x0, bh = y1 - y0, d = o.getImageData(x0, y0, bw, bh).data;
    let ink = 0;
    for(let i=0;i<d.length;i+=4) if(d[i] > 128 || d[i+1] > 128) ink++;
    if(!ink) return null;
    const step = Math.max(1, Math.floor(Math.sqrt(ink/budget)));
    const out = [];
    for(let y=0;y<bh;y+=step) for(let x=0;x<bw;x+=step){
      const k = (y*bw + x)*4;
      if(d[k] > 128) out.push(x0 + x, y0 + y, 0);
      else if(d[k+1] > 128) out.push(x0 + x, y0 + y, 1);
    }
    // random subset of exactly `budget` (or fewer) points, shuffled
    const n = out.length/3, idx = [...Array(n).keys()];
    for(let i=n-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    const m = Math.min(n, budget), T = [];
    for(let i=0;i<m;i++){ const k = idx[i]*3; T.push({x: out[k] + (Math.random() - .5)*step*.5, y: out[k+1] + (Math.random() - .5)*step*.5, line: out[k+2]}); }
    return {T, minX: x0, spanX: bw};
  }
  let targeted = false, formStart = 0, maxDelay = .75;
  function assignTargets(first){
    const res = sampleTargets(); if(!res) return false;
    const {T, minX, spanX} = res;
    for(let i=0;i<P.length;i++){
      const p = P[i];
      if(i < T.length){
        const t = T[i];
        p.tx = t.x; p.ty = t.y;
        if(first || !p.has){
          p.has = true;
          p.c = pick(t.line ? LINE_MIX : FILL_MIX);
          // letters resolve left to right, like a render progressing
          p.delay = ((t.x - minX)/spanX)*maxDelay + Math.random()*.12;
        }
      } else if(p.has){ p.has = false; p.c = 4; }
    }
    rebucket();
    return true;
  }

  /* ----- input ----- */
  const mouse = {x:-9999, y:-9999};
  const onMove = e => { mouse.x = e.clientX; mouse.y = e.clientY; };
  const onSkip = e => {
    if(e && e.type === 'keydown'){
      // a lone modifier (e.g. Alt while alt-tabbing away) isn't a "press"
      if(phase === 'await' && ['Alt', 'Control', 'Meta', 'Shift', 'AltGraph', 'OS'].includes(e.key)) return;
      if([' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'End', 'Home'].includes(e.key)) e.preventDefault();
    }
    // on the title screen the press plays the full cut; earlier input skips the intro quickly
    beginExit(phase !== 'await');
  };
  addEventListener('pointermove', onMove, {passive:true});
  addEventListener('pointerdown', onSkip);
  addEventListener('keydown', onSkip);
  addEventListener('wheel', onSkip, {passive:true});
  addEventListener('touchmove', onSkip, {passive:true});
  const onScroll = ()=>{ if(scrollY > 40) beginExit(true); };
  addEventListener('scroll', onScroll, {passive:true});
  if(skipBtn) skipBtn.addEventListener('click', ()=>beginExit(true));
  const onResize = ()=>{ sizeCanvas(); if(targeted && phase !== 'exit') assignTargets(false); };
  addEventListener('resize', onResize);
  // the real font arriving (or swapping) moves the heading: glide the particles to the new spots
  const onFonts = ()=>{ if(targeted && phase !== 'exit') assignTargets(false); };
  if(document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', onFonts);

  /* ----- loading milestones ----- */
  let fontsReady = false, loaded = document.readyState === 'complete';
  if(!loaded) addEventListener('load', ()=>{ loaded = true; }, {once:true});
  const fontWait = document.fonts && document.fonts.load
    ? Promise.race([document.fonts.load('900 100px Unbounded'), new Promise(r => setTimeout(r, 1300))])
    : Promise.resolve();
  fontWait.then(()=>{ fontsReady = true; }, ()=>{ fontsReady = true; });

  /* ----- timeline ----- */
  const MIN_TOTAL = 2.1, HARD_CAP = 5.2, HOLD = .32;
  let phase = 'dust', start = 0, last = 0, shown = 0, readyAt = 0, exitAt = 0, fast = false;
  let slowFrames = 0, frameCount = 0, thinned = false;
  const pad = n => String(n).padStart(2, '0');
  function setLabel(t){ if(labelEl.textContent !== t) labelEl.textContent = t; }

  function beginExit(skipped){
    if(phase === 'exit') return;
    phase = 'exit'; fast = !!skipped; exitAt = last || performance.now();
    api.revealed = true; markSeen();
    el.classList.remove('await');
    el.classList.add('out'); if(fast) el.classList.add('fast');
    setLabel('Play'); pctEl.textContent = '100%'; barEl.style.transform = 'scaleX(1)';
    const cx = W/2, cy = H/2;
    for(const p of P){
      let dx = p.x - cx, dy = p.y - cy; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      const sp = (p.has ? 260 : 120) + Math.random()*(p.has ? 640 : 200);
      // outward plus a counter-clockwise swirl, the same way the galaxy turns
      p.vx = dx*sp + dy*sp*.65; p.vy = dy*sp - dx*sp*.65;
    }
    if(h1){ h1.style.transition = `opacity ${fast ? .3 : .55}s ease ${fast ? 0 : .05}s`; h1.style.opacity = '1'; }
    resolveReveal();
  }
  // 100%: hold the finished name on screen like a game's title screen until the visitor presses something
  function awaitPress(){
    phase = 'await'; setLabel('Ready');
    el.classList.add('await');
    if(pressEl) pressEl.addEventListener('click', ()=>beginExit(false));
  }
  function finish(){
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerdown', onSkip);
    removeEventListener('keydown', onSkip);
    removeEventListener('wheel', onSkip);
    removeEventListener('touchmove', onSkip);
    removeEventListener('scroll', onScroll);
    removeEventListener('resize', onResize);
    if(document.fonts && document.fonts.removeEventListener) document.fonts.removeEventListener('loadingdone', onFonts);
    if(h1){ h1.style.transition = ''; h1.style.opacity = ''; }
    if('scrollRestoration' in history) history.scrollRestoration = 'auto';
    el.remove();
    resolveDone();
  }

  function frame(now){
    if(!start){ start = now; last = now; }
    const dt = Math.min(1/30, (now - last)/1000); last = now;
    const t = (now - start)/1000;

    // device check: if the first frames are slow, drop half the particles (once)
    if(!thinned && phase !== 'exit' && frameCount++ > 5){
      if(dt > 1/40) slowFrames++;
      if(frameCount > 40){
        thinned = true;
        if(slowFrames > 12){ for(let i=P.length-1;i>=0;i-=2) P.splice(i, 1); rebucket(); }
      }
    }

    if(phase === 'dust' && fontsReady && t > .35){
      if(assignTargets(true)){ targeted = true; phase = 'form'; formStart = t; setLabel('Rendering'); }
      else if(t > 1.5) beginExit(false);   // nothing to land on: just reveal the site
    }
    const formT = phase === 'form' || phase === 'hold' || phase === 'await' ? t - formStart : 0;
    const formed = targeted && formT > maxDelay + .95;
    if(phase === 'form' && formed && loaded && t > MIN_TOTAL - HOLD){ phase = 'hold'; readyAt = t; setLabel('Ready'); }
    if(phase === 'hold' && t - readyAt > HOLD) gate ? awaitPress() : beginExit(false);
    if((phase === 'dust' || phase === 'form' || phase === 'hold') && t > HARD_CAP) targeted && gate ? awaitPress() : beginExit(false);

    // progress readout tracks real milestones (fonts, page load, letters formed)
    if(phase !== 'exit'){
      const target = Math.min(.35, .12 + t*.12) + (fontsReady ? .15 : 0) + (loaded ? .3 : 0)
        + (targeted ? Math.min(1, formT/(maxDelay + .95))*.2 : 0);
      shown += (Math.min(1, target) - shown)*(1 - Math.exp(-dt*7));
      if(phase === 'hold' || phase === 'await') shown = 1;
      pctEl.textContent = String(Math.floor(shown*100)).padStart(3, '0') + '%';
      barEl.style.transform = `scaleX(${shown.toFixed(3)})`;
    }
    const f = Math.floor((now - api.t0)/1000*24);
    tcEl.textContent = '00:00:' + pad(Math.floor(f/24)%60) + ':' + pad(f%24);

    // physics
    const cx = W/2, cy = H/2;
    const ex = phase === 'exit' ? (now - exitAt)/1000 : 0;
    for(const p of P){
      if(phase === 'exit'){
        const drag = Math.exp(-dt*1.1);
        p.vx *= drag; p.vy *= drag;
      } else if(p.has && formT > p.delay){
        // spring to the letter (slight overshoot = sparkle as it lands)
        p.vx += ((p.tx - p.x)*70 - p.vx*12.5)*dt;
        p.vy += ((p.ty - p.y)*70 - p.vy*12.5)*dt;
      } else {
        // slow counter-clockwise swirl around the center
        const dx = p.x - cx, dy = p.y - cy, L = Math.hypot(dx, dy) + 60;
        const sw = 34 + 9000/L;
        p.vx += ((dy/L)*sw - p.vx)*dt*1.5;
        p.vy += ((-dx/L)*sw - p.vy)*dt*1.5;
      }
      if(phase !== 'exit'){
        const mx = p.x - mouse.x, my = p.y - mouse.y, md = mx*mx + my*my;
        if(md < 6400){ const L = Math.sqrt(md) || 1, k = (1 - L/80)*2600*dt; p.vx += mx/L*k; p.vy += my/L*k; }   // cursor pushes dust away
      }
      p.x += p.vx*dt; p.y += p.vy*dt;
    }

    // draw: one path per color, additive so dense letters glow
    const fadeDur = fast ? .4 : .9;
    const alpha = phase === 'exit' ? Math.max(0, 1 - ex/fadeDur) : 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    const tw = now/1000*3;
    for(let c=0;c<COLORS.length;c++){
      const b = buckets[c]; if(!b.length) continue;
      ctx.fillStyle = COLORS[c]; ctx.beginPath();
      for(const p of b){
        const s = c === 4 ? p.s*(.7 + .3*Math.sin(tw + p.tw)) : p.s*1.25;
        ctx.rect(p.x - s/2, p.y - s/2, s, s);
      }
      ctx.fill();
    }

    if(phase === 'exit' && ex > fadeDur + .05){ finish(); return; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
