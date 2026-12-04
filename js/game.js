/* ===== Cut on the Beat =====
   A small rhythm game that lives in the Project 01 window.
   A timeline scrolls under a fixed playhead while a beat plays; press any key, click or tap
   as each cut marker crosses the playhead.
   - The music is synthesized live with the Web Audio API (no audio files), so it costs nothing to load.
   - Timing is judged against the audio clock (not the screen), corrected for the device's output
     latency and for how long the input event took to arrive.
   - It only listens to the keyboard while a round is running, pauses itself if the visitor scrolls
     away or switches tabs, and only animates while it's on screen. */
(function(){
  const stage = document.getElementById('game');
  if(!stage) return;
  const canvas = stage.querySelector('canvas'), g = canvas.getContext('2d');
  const ui = stage.querySelector('.game-ui');
  const uiKicker = ui.querySelector('.game-kicker'), uiTitle = ui.querySelector('.game-title');
  const uiMsg = ui.querySelector('.game-msg'), uiBtn = ui.querySelector('.game-btn'), uiBest = ui.querySelector('.game-best');

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touchOnly = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  const MONO = '"JetBrains Mono", ui-monospace, monospace', DISP = '"Unbounded", "Arial Black", sans-serif';
  const C = {hot:'#ff3d7f', ice:'#38e1ff', vio:'#8a5cff', fg:'#eeeaf6', muted:'#9d98b6', ok:'#3ddc97', warn:'#ffb547', bg:'#0b0a16'};
  const CLIPC = [C.hot, C.ice, C.vio];

  /* ----- the chart: one bar of count-in, then 16 bars that get busier ----- */
  const BPM = 112, SPB = 60/BPM, COUNT = 4;
  const BARS = [[0,2],[0,1,2,3],[0,2],[0,1,2,3],[0,2,3],[0,1,2,3],[0,1,2,2.5,3],[0,1,2,3],
                [0,1.5,2,3],[0,.5,1,2,3],[0,2,3],[0,1.5,3],[0,1,2,2.5,3],[0,.5,1,1.5,2,3],[0,1.5,2,3],[0,1,2,3]];
  const NOTE_T = [];
  BARS.forEach((p, bar)=>p.forEach(o=>NOTE_T.push((COUNT + bar*4 + o)*SPB)));
  NOTE_T.push((COUNT + BARS.length*4)*SPB);          // final downbeat
  const END = NOTE_T[NOTE_T.length - 1] + 1.6;
  const TOTAL_BEATS = COUNT + BARS.length*4 + 1;
  const PENTA = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];   // A minor pentatonic
  const MEL = NOTE_T.map((t, i)=>PENTA[[0,2,4,3,5,4,2,1][i % 8] + (Math.floor(i/16) % 2)]);
  const ROOTS = [110, 87.31, 130.81, 98];             // A, F, C, G

  /* ----- footage: frames from Destiny's edits, each clip on the timeline is one shot -----
     c = [x, y, w, h] crop as fractions of the picture; the order mixes wide shots and close-ups. */
  const SHOTS = [
    {src:'images/galaxy/kvaratskhelia-title-frame.jpg', c:[0, .018, 1, .982]},
    {src:'images/galaxy/capcut-bellingham-flow.jpg',    c:[0, .147, 1, .285]},
    {src:'images/galaxy/capcut-halftone-flow.jpg',      c:[0, .134, 1, .283]},
    {src:'images/galaxy/kvaratskhelia-title-frame.jpg', c:[.1, .02, .5, .62]},
    {src:'images/galaxy/capcut-bellingham-flow.jpg',    c:[.42, .15, .5, .25]},
    {src:'images/galaxy/capcut-halftone-flow.jpg',      c:[.05, .134, .55, .2]},
    {src:'images/galaxy/kvaratskhelia-title-frame.jpg', c:[0, .2, .8, .7]},
  ];
  const imgs = {};
  let footageAsked = false;
  function loadFootage(){
    if(footageAsked) return; footageAsked = true;
    [...new Set(SHOTS.map(s=>s.src))].forEach(src=>{
      const im = new Image(); im.decoding = 'async';
      im.onload = ()=>{ imgs[src] = im; if(!running) draw(mode === 'end' ? END : idleT(), mode !== 'end'); };
      im.src = src;
    });
  }
  const shotOf = i=>SHOTS[i % SHOTS.length];
  // draw a shot "cover"-fitted into a box; zoom > 1 punches in around the shot's centre
  function drawShot(sh, x, y, w, h, zoom){
    const im = imgs[sh.src]; if(!im) return false;
    const [cx, cy, cw, ch] = sh.c, iw = im.naturalWidth, ih = im.naturalHeight;
    let sw = cw*iw, shh = ch*ih;
    const box = w/h;
    if(sw/shh > box) sw = shh*box; else shh = sw/box;
    sw /= (zoom || 1); shh /= (zoom || 1);
    const sx = cx*iw + (cw*iw - sw)/2, sy = cy*ih + (ch*ih - shh)/2;
    g.drawImage(im, sx, sy, sw, shh, x, y, w, h);
    return true;
  }

  const PERFECT = .05, GOOD = .105, WINDOW = .15;     // seconds either side of the beat
  const GRADES = [[.92, 'Final Cut'], [.75, "Director's Cut"], [.55, 'Rough Cut'], [0, 'Needs a recut']];

  /* ----- state ----- */
  let mode = 'idle';                                   // idle | play | paused | end
  let notes = [], next = 0, score = 0, combo = 0, maxCombo = 0, nPerfect = 0, nGood = 0, nMiss = 0;
  let pops = [], sparks = [], shake = 0, flash = 0;
  let best = null;
  try { best = JSON.parse(localStorage.getItem('cotb-best') || 'null'); } catch(e){}
  function reset(){
    notes = NOTE_T.map(t=>({t, r:null, at:0}));
    next = 0; score = 0; combo = 0; maxCombo = 0; nPerfect = 0; nGood = 0; nMiss = 0;
    pops = []; sparks = []; shake = 0; flash = 0;
  }
  reset();

  /* ----- audio ----- */
  let ac = null, comp = null, bus = null, noiseBuf = null, t0 = 0;
  function audioInit(){
    if(ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return false;
    ac = new AC();
    comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for(let i=0;i<d.length;i++) d[i] = Math.random()*2 - 1;
    return true;
  }
  const latency = ()=> ac ? (ac.outputLatency || ac.baseLatency || 0) : 0;
  // song time as the visitor hears it right now
  const songT = ()=> ac ? ac.currentTime - t0 - latency() : 0;

  function env(node, t, peak, decay){
    const gn = ac.createGain();
    gn.gain.setValueAtTime(peak, t); gn.gain.exponentialRampToValueAtTime(.001, t + decay);
    node.connect(gn); return gn;
  }
  function noiseHit(out, t, type, freq, q, peak, decay){
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    s.connect(f); env(f, t, peak, decay).connect(out);
    s.start(t); s.stop(t + decay + .02);
  }
  function tone(out, t, type, freq, peak, decay, freqEnd){
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if(freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + decay*.5);
    env(o, t, peak, decay).connect(out);
    o.start(t); o.stop(t + decay + .02);
  }
  function bass(out, t, freq){
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = 5;
    o.connect(f); env(f, t, .2, .22).connect(out);
    o.start(t); o.stop(t + .25);
  }
  // schedules the whole song (or, for the replay, everything from `from` seconds on)
  function scheduleSong(from){
    from = from || 0;
    if(bus) bus.disconnect();
    bus = ac.createGain(); bus.gain.value = .5; bus.connect(comp);
    t0 = ac.currentTime + .3 - from;
    for(let b=0; b<TOTAL_BEATS; b++){
      const t = t0 + b*SPB;
      if(b*SPB < from - .01) continue;
      if(b < COUNT){ tone(bus, t, 'square', b === 0 ? 1568 : 1175, .12, .06); continue; }
      tone(bus, t, 'sine', 150, .9, .26, 45);                                   // kick
      noiseHit(bus, t, 'highpass', 7500, .7, .12, .04);                          // hats
      noiseHit(bus, t + SPB/2, 'highpass', 7500, .7, .2, .05);
      if(b < TOTAL_BEATS - 1) bass(bus, t + SPB/2, ROOTS[Math.floor((b - COUNT)/4) % 4]);
    }
    NOTE_T.forEach((nt, i)=>{                                                   // every cut is audible
      if(nt < from - .01) return;
      const t = t0 + nt, last = i === NOTE_T.length - 1;
      noiseHit(bus, t, 'bandpass', 1900, .9, .42, .11);
      tone(bus, t, 'triangle', MEL[i], .2, last ? 1.2 : .32);
      if(last) tone(bus, t, 'triangle', MEL[i]*1.5, .12, 1.2);
    });
  }
  function snip(){ if(ac && bus) noiseHit(bus, ac.currentTime, 'highpass', 3200, .8, .1, .035); }

  /* ----- game flow ----- */
  function start(){
    if(!audioInit()){ showUI('Sorry', 'No sound here', 'This browser has no Web Audio support, so the game can\'t keep time.', null); return; }
    reset();
    const go = ()=>{ scheduleSong(); mode = 'play'; stage.classList.add('playing'); run(); };
    if(ac.state === 'suspended') ac.resume().then(go, go); else go();
  }
  function pause(){
    if(mode !== 'play') return;
    mode = 'paused'; stage.classList.remove('playing');
    if(ac) ac.suspend();
    showUI('Paused', 'Paused', 'Pick it back up where you left off.', 'Resume');
  }
  function resume(){
    if(mode !== 'paused') return;
    const go = ()=>{ mode = 'play'; stage.classList.add('playing'); run(); };
    ac.resume().then(go, go);
  }
  // round over: score it, then roll the replay of the edit the visitor just cut
  let results = null;
  const REPLAY_FROM = (COUNT + 8*4)*SPB;               // the last 8 bars, the busiest part
  function finish(){
    const total = notes.length, acc = (nPerfect + nGood*.6)/total;
    const grade = GRADES.find(([min])=>acc >= min)[1];
    const isBest = !best || score > best.score;
    if(isBest){ best = {score, grade}; try { localStorage.setItem('cotb-best', JSON.stringify(best)); } catch(e){} }
    results = {acc, grade, isBest, score};
    mode = 'replay'; stage.classList.add('playing');
    scheduleSong(REPLAY_FROM);
    run();
  }
  function showResults(){
    if(bus){ bus.disconnect(); bus = null; }
    mode = 'end'; stage.classList.remove('playing');
    const r = results;
    showUI(r.grade, r.score.toLocaleString('en-US') + ' pts',
      `${Math.round(r.acc*100)}% accuracy · ${nPerfect} perfect · ${nGood} good · ${nMiss} missed · best combo ${maxCombo}`,
      'Play again', r.isBest ? 'New best!' : bestLine());
    draw(END, false);
  }

  /* ----- the replay: your cuts, played back as an edit of Destiny's footage ----- */
  // A hit cuts to the next shot at the moment you pressed (early or late shows); a missed cut means the shot holds.
  function drawReplay(t){
    const small = W < 480;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    let k = -1, cutAt = REPLAY_FROM, missAt = -1;
    for(let i=0; i<notes.length; i++){
      const n = notes[i];
      if(n.t > t + .2) break;
      if(n.r === 'perfect' || n.r === 'good'){ const ca = n.t + (n.d || 0); if(ca <= t){ k = i; cutAt = Math.max(ca, REPLAY_FROM); } }
      else if(n.r === 'miss' && n.t <= t && n.t >= REPLAY_FROM) missAt = n.t;
    }
    const since = Math.max(0, t - cutAt);
    const zoom = reduce ? 1.02 : 1.05 + .12*Math.exp(-since*7) + since*.025;
    if(!drawShot(shotOf(Math.max(0, k)), 0, 0, W, H, zoom)){ g.fillStyle = CLIPC[Math.max(0, k) % 3]; g.fillRect(0, 0, W, H); }
    // grade: a touch of contrast and a vignette, so stills read like a finished edit
    const vg = g.createRadialGradient(W/2, H/2, Math.min(W, H)*.3, W/2, H/2, Math.max(W, H)*.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    // the cut itself: a white flash on a perfect, a quick dip on a good one
    const kn = k >= 0 ? notes[k] : null;
    if(kn && since < .3){ g.globalAlpha = (kn.r === 'perfect' ? .55 : .25)*Math.exp(-since*14); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    // letterbox + HUD
    const bar = Math.round(H*.08);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, bar); g.fillRect(0, H - bar, W, bar);
    g.font = `600 ${small ? 9 : 11}px ${MONO}`; g.textBaseline = 'middle';
    g.fillStyle = C.hot; g.beginPath(); g.arc(14, bar/2, 4, 0, Math.PI*2); g.fill();
    g.fillStyle = C.fg; g.textAlign = 'left'; g.fillText('YOUR CUT · REPLAY', 24, bar/2);
    const f = Math.max(0, Math.floor((t - REPLAY_FROM)*24));
    g.textAlign = 'right'; g.fillText('00:00:' + pad(Math.floor(f/24) % 60) + ':' + pad(f % 24), W - 12, bar/2);
    g.textAlign = 'left';
    if(missAt > 0 && t - missAt < .5 && missAt > cutAt){ g.fillStyle = C.hot; g.fillText('MISSED CUT · SHOT HOLDS', 12, H - bar/2); }
    else if(kn){ g.fillStyle = kn.r === 'perfect' ? C.ice : C.warn; g.fillText(`CUT ${pad(k + 1)} · ${kn.r === 'perfect' ? 'ON THE BEAT' : (kn.d < 0 ? 'EARLY' : 'LATE') + ' ' + Math.round(Math.abs(kn.d)*1000) + 'MS'}`, 12, H - bar/2); }
    g.textAlign = 'right'; g.fillStyle = 'rgba(238,234,246,.6)';
    g.fillText(touchOnly ? 'TAP TO SKIP' : 'ANY KEY TO SKIP', W - 12, H - bar/2);
    // end card
    const endT = NOTE_T[NOTE_T.length - 1];
    if(t > endT + .25){
      const a = Math.min(1, (t - endT - .25)/.5);
      g.globalAlpha = a*.85; g.fillStyle = '#000'; g.fillRect(0, bar, W, H - bar*2);
      g.globalAlpha = a; g.textAlign = 'center'; g.fillStyle = C.fg;
      g.font = `800 ${small ? 18 : 26}px ${DISP}`; g.fillText('Cut by you.', W/2, H/2 - 8);
      g.font = `500 ${small ? 9 : 11}px ${MONO}`; g.fillStyle = C.muted; g.fillText('FOOTAGE · EDITS BY DESTINY OKORO', W/2, H/2 + 18);
      g.globalAlpha = 1;
    }
    g.textAlign = 'left';
    // progress
    g.fillStyle = 'rgba(238,234,246,.15)'; g.fillRect(0, H - 2, W, 2);
    g.fillStyle = C.hot; g.fillRect(0, H - 2, W*Math.max(0, Math.min(1, (t - REPLAY_FROM)/(END - REPLAY_FROM))), 2);
  }
  const bestLine = ()=> best ? `Best: ${best.score.toLocaleString('en-US')} · ${best.grade}` : '';
  function showUI(kicker, title, msg, btn, bestTxt){
    uiKicker.textContent = kicker; uiTitle.textContent = title; uiMsg.textContent = msg;
    uiBtn.hidden = !btn; if(btn) uiBtn.textContent = btn;
    uiBest.textContent = bestTxt === undefined ? bestLine() : bestTxt;
  }
  function showIdle(){
    showUI('Playable · sound on', 'Cut on the Beat',
      touchOnly ? 'Tap anywhere in the window as each cut hits the playhead.'
                : 'Press any key (or click) as each cut hits the playhead.', 'Play');
  }
  showIdle();

  uiBtn.addEventListener('click', ()=>{ if(mode === 'paused') resume(); else start(); });

  function judge(n, r, d){
    n.r = r; n.at = performance.now(); n.d = r === 'miss' ? 0 : d;
    const base = r === 'perfect' ? 300 : r === 'good' ? 100 : 0;
    if(r === 'miss'){ combo = 0; nMiss++; }
    else {
      combo++; maxCombo = Math.max(maxCombo, combo);
      if(r === 'perfect') nPerfect++; else nGood++;
      score += base*(1 + Math.min(3, Math.floor(combo/10)));
      snip();
      if(!reduce){ shake = r === 'perfect' ? 4 : 2; }
      flash = 1;
      const k = sparks.length < 120 ? (r === 'perfect' ? 14 : 7) : 0;
      for(let i=0;i<k;i++){ const a = Math.random()*Math.PI*2, s = 60 + Math.random()*220;
        sparks.push({x:0, y:0, vx:Math.cos(a)*s, vy:Math.sin(a)*s - 40, life:1, c:CLIPC[notes.indexOf(n) % 3]}); }
    }
    const label = r === 'perfect' ? 'PERFECT' : r === 'good' ? (d < 0 ? 'GOOD · EARLY' : 'GOOD · LATE') : 'MISS';
    pops.push({text:label, c: r === 'perfect' ? C.ice : r === 'good' ? C.warn : C.muted, born:performance.now()});
    if(pops.length > 4) pops.shift();
  }
  function hit(e){
    if(mode !== 'play') return;
    const lag = e && e.timeStamp ? Math.max(0, Math.min(.1, (performance.now() - e.timeStamp)/1000)) : 0;
    const t = songT() - lag;
    let bestN = null, bestD = Infinity;
    for(let i=next; i<notes.length; i++){
      const n = notes[i]; if(n.t - t > WINDOW) break;
      if(n.r) continue;
      const d = t - n.t;
      if(Math.abs(d) <= WINDOW && Math.abs(d) < Math.abs(bestD)){ bestN = n; bestD = d; }
    }
    if(!bestN) return;                                   // a press between cuts costs nothing
    const ad = Math.abs(bestD);
    judge(bestN, ad <= PERFECT ? 'perfect' : ad <= GOOD ? 'good' : 'miss', bestD);
  }

  /* ----- input (only while a round runs) ----- */
  addEventListener('keydown', e=>{
    if(mode === 'replay'){
      if(e.ctrlKey || e.metaKey || e.altKey || ['Tab','Shift','Control','Alt','Meta','AltGraph','OS'].includes(e.key)) return;
      e.preventDefault(); showResults(); return;
    }
    if(mode !== 'play') return;
    if(e.key === 'Escape'){ pause(); return; }
    if(e.repeat || e.ctrlKey || e.metaKey || e.altKey || ['Tab','Shift','Control','Alt','Meta','AltGraph','OS'].includes(e.key)) return;
    e.preventDefault();                                  // Space / arrows must not scroll the page mid-round
    hit(e);
  });
  stage.addEventListener('pointerdown', e=>{
    if(e.button > 0) return;
    if(mode === 'replay'){ e.preventDefault(); showResults(); return; }
    if(mode !== 'play') return;
    e.preventDefault(); hit(e);
  });
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) return; if(mode === 'replay') showResults(); else pause(); });

  /* ----- sizing and visibility ----- */
  let W = 0, H = 0, dpr = 1, inView = false;
  function resize(){
    const r = stage.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W*dpr); canvas.height = Math.round(H*dpr);
    if(!running) draw(idleT(), true);
  }
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([en])=>{
    inView = en.isIntersecting && en.intersectionRatio >= .4;
    if(en.isIntersecting) loadFootage();
    if(mode === 'play' && !inView) pause();
    if(mode === 'replay' && !inView) showResults();
    if(inView) run();
  }, {threshold:[0, .4, 1]}).observe(stage);

  /* ----- drawing ----- */
  const pad = n=>String(n).padStart(2, '0');
  const idleT = ()=> reduce ? COUNT*SPB + 5.2 : (COUNT*SPB + performance.now()/1000 % (END - COUNT*SPB - 1));
  function rr(x, y, w, h, r){ g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }

  function draw(t, demo){
    const small = W < 480;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
    if(shake > .1){ g.translate((Math.random() - .5)*shake, (Math.random() - .5)*shake); }

    const hudH = small ? 30 : 36, rulerY = hudH + 14, laneTop = rulerY + 12;
    const laneH = Math.round(H*.42), audTop = laneTop + laneH + 10, audH = Math.max(16, H - audTop - 22);
    const pps = Math.max(170, W*.48), playX = Math.round(W*.27);
    const X = tt=>playX + (tt - t)*pps;
    const tMin = t - playX/pps - .2, tMax = t + (W - playX)/pps + .2;

    // ruler: a tick every beat, a timecode every bar
    g.font = `500 ${small ? 9 : 10}px ${MONO}`; g.textBaseline = 'alphabetic';
    for(let b = Math.max(0, Math.floor(tMin/SPB)); b*SPB < tMax && b < TOTAL_BEATS + 4; b++){
      const x = X(b*SPB), bar = b % 4 === 0;
      g.fillStyle = bar ? 'rgba(238,234,246,.35)' : 'rgba(238,234,246,.14)';
      g.fillRect(Math.round(x), rulerY - (bar ? 10 : 5), 1, bar ? 10 : 5);
      if(bar){ g.fillStyle = C.muted; g.fillText('00:' + pad(Math.floor(b*SPB)), x + 4, rulerY - 3); }
    }
    g.fillStyle = 'rgba(238,234,246,.1)'; g.fillRect(0, rulerY, W, 1);

    // lanes
    g.fillStyle = 'rgba(238,234,246,.035)'; rr(0, laneTop, W, laneH, 8); g.fill();
    g.fillStyle = 'rgba(238,234,246,.025)'; rr(0, audTop, W, audH, 6); g.fill();

    // clips: each cut starts a new clip; the clip lights up when you make its cut
    const now = performance.now();
    g.textBaseline = 'middle';
    for(let i=0; i<notes.length; i++){
      const n = notes[i], end = i < notes.length - 1 ? notes[i+1].t : n.t + 2*SPB;
      if(end < tMin || n.t > tMax) continue;
      const x0 = X(n.t) + 2, x1 = X(end) - 2, w = x1 - x0; if(w < 2) continue;
      const col = CLIPC[i % 3], r = demo ? (n.t < t ? 'perfect' : null) : n.r;
      const cy = laneTop + 6, chh = laneH - 12;
      // the shot itself (bright once cut, dimmed while it waits, washed out if the cut was missed)
      g.save(); rr(x0, cy, w, chh, 6); g.clip();
      g.globalAlpha = r === 'perfect' || r === 'good' ? 1 : r === 'miss' ? .22 : .38;
      const hasImg = drawShot(shotOf(i), x0, cy, w, chh, 1);
      if(!hasImg){ g.globalAlpha = r === 'perfect' || r === 'good' ? .9 : .12; g.fillStyle = col; g.fillRect(x0, cy, w, chh); }
      g.globalAlpha = 1;
      if(r === 'miss'){
        g.fillStyle = 'rgba(11,10,22,.45)'; g.fillRect(x0, cy, w, chh);
        g.strokeStyle = 'rgba(157,152,182,.28)'; g.lineWidth = 1; g.beginPath();
        for(let hx = x0 - laneH; hx < x1; hx += 9){ g.moveTo(hx, laneTop + laneH); g.lineTo(hx + laneH, laneTop); } g.stroke();
      } else if(!r){ g.globalAlpha = .16; g.fillStyle = col; g.fillRect(x0, cy, w, chh); g.globalAlpha = 1; }
      g.restore();
      // frame + label chip
      g.save();
      if((r === 'perfect' || r === 'good') && !small){ g.shadowColor = col; g.shadowBlur = r === 'perfect' ? 16 : 7; }
      g.strokeStyle = r === 'miss' ? 'rgba(157,152,182,.35)' : col; g.lineWidth = r && r !== 'miss' ? 2 : 1;
      rr(x0 + .5, cy + .5, w - 1, chh - 1, 6); g.stroke(); g.restore();
      if(w > 58){
        const label = 'CLIP ' + pad(i + 1); g.font = `700 ${small ? 8 : 10}px ${MONO}`;
        const lw = g.measureText(label).width + 10;
        g.fillStyle = r === 'miss' ? 'rgba(157,152,182,.5)' : col; rr(x0 + 5, cy + 5, lw, small ? 14 : 16, 4); g.fill();
        g.fillStyle = C.bg; g.fillText(label, x0 + 10, cy + 5 + (small ? 7 : 8));
      }
    }
    // cut markers: a line through the lane with a handle on the ruler
    for(const n of notes){
      if(n.t < tMin || n.t > tMax) continue;
      const x = Math.round(X(n.t)), r = demo ? (n.t < t ? 'perfect' : null) : n.r;
      if(r === 'perfect' || r === 'good') continue;
      g.fillStyle = r === 'miss' ? 'rgba(157,152,182,.35)' : C.fg;
      g.fillRect(x - 1, laneTop, 2, laneH);
      g.beginPath(); g.moveTo(x, rulerY + 1); g.lineTo(x + 6, rulerY + 7); g.lineTo(x, rulerY + 13); g.lineTo(x - 6, rulerY + 7); g.closePath(); g.fill();
    }
    // A1: the beat as a waveform, cuts drawn taller
    for(let b = Math.max(0, Math.floor(tMin/SPB*2)); b*SPB/2 < tMax && b < TOTAL_BEATS*2; b++){
      const x = X(b*SPB/2), kick = b % 2 === 0, hh = (kick ? .55 : .25)*audH;
      g.fillStyle = kick ? 'rgba(138,92,255,.55)' : 'rgba(138,92,255,.25)';
      g.fillRect(x - 1.5, audTop + (audH - hh)/2, 3, hh);
    }
    for(let i=0;i<notes.length;i++){
      const n = notes[i]; if(n.t < tMin || n.t > tMax) continue;
      g.fillStyle = CLIPC[i % 3]; g.fillRect(X(n.t) - 1.5, audTop + 3, 3, audH - 6);
    }
    // track names
    g.font = `600 ${small ? 9 : 10}px ${MONO}`; g.fillStyle = 'rgba(238,234,246,.55)';
    g.fillText('V1', 8, laneTop + 12); g.fillText('A1', 8, audTop + 10);

    // playhead
    const glow = flash;
    g.save(); g.shadowColor = glow > .05 ? C.ice : C.fg; g.shadowBlur = 10 + glow*20;
    g.fillStyle = C.fg; g.fillRect(playX - 1, rulerY - 12, 2, audTop + audH - rulerY + 12);
    g.beginPath(); g.moveTo(playX - 7, rulerY - 14); g.lineTo(playX + 7, rulerY - 14); g.lineTo(playX, rulerY - 5); g.closePath(); g.fill();
    g.restore();

    // sparks and judgement text
    for(const s of sparks){ g.globalAlpha = Math.max(0, s.life); g.fillStyle = s.c; g.fillRect(playX + s.x - 1.5, laneTop + laneH/2 + s.y - 1.5, 3, 3); }
    g.globalAlpha = 1;
    g.textAlign = 'center';
    pops.forEach((p, i)=>{
      const age = (now - p.born)/1000; if(age > .7) return;
      g.globalAlpha = 1 - age/.7; g.fillStyle = p.c;
      g.font = `800 ${small ? 12 : 15}px ${DISP}`;
      g.fillText(p.text, Math.min(W - 70, Math.max(70, playX + 40)), laneTop - 2 + laneH*.5 - 26 - age*28 + (i === pops.length - 1 ? 0 : -4));
    });
    g.globalAlpha = 1;

    // count-in
    if(!demo && t < COUNT*SPB && t > -.3){
      const k = Math.max(0, Math.floor(t/SPB)), frac = (t/SPB) - k;
      g.globalAlpha = 1 - frac*.6; g.fillStyle = k === 3 ? C.hot : C.fg;
      g.font = `900 ${small ? 34 : 52}px ${DISP}`;
      g.fillText(['3','2','1','CUT'][Math.min(3, k)], W*.62, laneTop + laneH/2 + 4);
      g.globalAlpha = 1;
    }

    // HUD
    g.textBaseline = 'middle'; g.font = `500 ${small ? 9 : 11}px ${MONO}`;
    g.textAlign = 'left'; g.fillStyle = C.muted; g.fillText('SCORE', 10, hudH/2);
    g.fillStyle = C.fg; g.fillText(String(demo ? 12480 : score).padStart(6, '0'), small ? 50 : 60, hudH/2);
    const f = Math.max(0, Math.floor(t*24));
    g.textAlign = 'right'; g.fillStyle = C.fg; g.fillText('00:00:' + pad(Math.floor(f/24) % 60) + ':' + pad(f % 24), W - 10, hudH/2);
    const showCombo = demo ? 24 : combo;
    if(showCombo >= 2){
      const mult = 1 + Math.min(3, Math.floor(showCombo/10));
      g.textAlign = 'center'; g.fillStyle = mult > 1 ? C.hot : C.fg;
      g.font = `700 ${small ? 10 : 12}px ${MONO}`;
      g.fillText(`${showCombo} COMBO${mult > 1 ? '  ×' + mult : ''}`, W/2, hudH/2);
    }
    g.fillStyle = 'rgba(238,234,246,.08)'; g.fillRect(0, hudH, W, 1);
    // song progress
    g.fillStyle = 'rgba(238,234,246,.1)'; g.fillRect(10, H - 10, W - 20, 2);
    const gr = g.createLinearGradient(10, 0, W - 10, 0); gr.addColorStop(0, C.hot); gr.addColorStop(.5, C.vio); gr.addColorStop(1, C.ice);
    g.fillStyle = gr; g.fillRect(10, H - 10, (W - 20)*Math.max(0, Math.min(1, t/END)), 2);
    g.textAlign = 'left';
  }

  /* ----- loop: runs only while on screen (and, when idle, only if motion is welcome) ----- */
  let running = false, last = 0;
  function run(){
    if(running) return;
    if(!inView && mode !== 'play') return;
    if(mode === 'idle' && reduce){ draw(idleT(), true); return; }
    if(mode === 'paused' || mode === 'end') return;
    running = true; last = performance.now();
    requestAnimationFrame(loop);
  }
  function loop(nowMs){
    const dt = Math.min(.05, (nowMs - last)/1000); last = nowMs;
    if(mode === 'play'){
      const t = songT();
      for(; next < notes.length; next++){                // cuts that slipped past the playhead
        const n = notes[next];
        if(n.r) continue;
        if(t - n.t > WINDOW) judge(n, 'miss', 1); else break;
      }
      for(const s of sparks){ s.x += s.vx*dt; s.y += s.vy*dt; s.vy += 420*dt; s.life -= dt*1.8; }
      sparks = sparks.filter(s=>s.life > 0);
      shake *= Math.exp(-dt*18); flash *= Math.exp(-dt*7);
      draw(t, false);
      if(t > END){ running = false; finish(); return; }
    } else if(mode === 'replay'){
      const t = songT();
      drawReplay(t);
      if(t > END){ running = false; showResults(); return; }
    } else if(mode === 'idle'){
      draw(idleT(), true);
    } else { running = false; return; }
    if(!inView && mode !== 'play'){ running = false; return; }
    requestAnimationFrame(loop);
  }
  resize();
  // test hook, only with ?gamedebug in the address: lets a script fake a round's results and draw any frame
  if(/[?&]gamedebug\b/.test(location.search)) window.__cotb = {
    notes: ()=>notes, NOTE_T, END, REPLAY_FROM, drawReplay, draw, loadFootage,
    fakeRound(seed){ let s = seed || 1; const rnd = ()=>(s = (s*16807) % 2147483647)/2147483647;
      notes.forEach(n=>{ const x = rnd(); n.r = x < .6 ? 'perfect' : x < .85 ? 'good' : 'miss'; n.d = n.r === 'good' ? (rnd() - .5)*.18 : n.r === 'perfect' ? (rnd() - .5)*.06 : 0; }); }
  };
})();
