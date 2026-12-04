/* ===== Cut on the Beat =====
   A small rhythm game that lives in the Project 01 window.
   A timeline scrolls under a fixed playhead while a real recording plays; press any key, click or tap
   as each cut marker crosses the playhead.
   - The music is a public-domain recording (Musopen) of Grieg's In the Hall of the Mountain King, trimmed
     to its closing minute and only downloaded when the visitor presses Play.
   - The chart was built offline from the recording's own note attacks, so the cuts speed up with the music.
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

  /* ----- the songs. Note times are in ms from the start of each trimmed file, as the onset detector
     stamped them; it reads an attack ~33 ms early (measured with a synthetic click), so that's added back. ----- */
  const ms = s=>s.split(',').map(v=>v/1000 + .033);
  const SONGS = [
    {id:'mountain', name:'Mountain King', by:'Grieg', file:'audio/mountain-king.mp3', ci:.56,
     notes:ms('3290,3510,3721,4120,4538,4778,4968,5147,5356,5575,5775,5984,6234,6593,7042,7391,7602,7850,8159,8400,8608,8909,9177,9676,10035,10394,10823,11164,11572,11912,12340,12700,13069,13407,13837,14136,14555,14894,15323,15612,16121,16301,16721,17030,17219,17448,17758,18246,18477,18956,19204,19424,19724,19914,20322,20602,20911,21301,21709,21978,22358,22697,23066,23376,23804,24103,24602,24802,25171,25501,25840,26179,26429,26828,27186,27505,27846,28124,28554,28813,29153,29471,29850,30159,30510,30828,31188,31486,31896,32156,32534,32834,33373,33831,34111,34430,34750,35179,35447,35798,36046,36406,36706,37064,37313,37563,37962,38262,38611,38980,39259,39598,39897,40147,40507,40865,41125,41514,41744,42133,42363,42741,42980,43240,43569,43750,44158,44478,44757,44937,45336,46223,46492,47192,47441,48199,48478,48738,49008,49417,49695,50155,50403,51122,51352,52110,52539,52838,53307,53576,53836,54026,54286,55003,55203,55921,56161,56431,56680,56930,57179,57427,57677,59324,59574,59812,60062,60591,60901')}
  ];
  SONGS.forEach(s=>{ s.end = s.notes[s.notes.length - 1] + 2.2; s.buf = null; s.wave = null; });
  let song = SONGS[0];
  const first = ()=> song.notes[0];

  const PERFECT = .05, GOOD = .105, WINDOW = .15;     // seconds either side of the cut
  const GRADES = [[.92, 'Final Cut'], [.75, "Director's Cut"], [.55, 'Rough Cut'], [0, 'Needs a recut']];

  /* ----- state ----- */
  let mode = 'idle';                                   // idle | loading | play | paused | end
  let notes = [], next = 0, score = 0, combo = 0, maxCombo = 0, nPerfect = 0, nGood = 0, nMiss = 0;
  let pops = [], sparks = [], shake = 0, flash = 0;
  // the visitor's own top 10, kept on this device only (no server, nothing about the player is stored)
  const BOARD_KEY = 'cotb-board', BOARD_MAX = 10;
  let board = [], lastEntry = null;
  try {
    const raw = JSON.parse(localStorage.getItem(BOARD_KEY) || 'null');
    if(Array.isArray(raw)) board = raw.filter(e=>e && typeof e.score === 'number').slice(0, BOARD_MAX);
    else {                                                         // carry over a best score saved by the earlier version
      const old = JSON.parse(localStorage.getItem('cotb-best') || '{}');
      if(old && old.mountain && typeof old.mountain.score === 'number') board = [{score:old.mountain.score, grade:old.mountain.grade, acc:null, d:null}];
    }
  } catch(e){}
  const saveBoard = ()=>{ try { localStorage.setItem(BOARD_KEY, JSON.stringify(board)); } catch(e){} };
  function reset(){
    notes = song.notes.map(t=>({t, r:null, at:0}));
    next = 0; score = 0; combo = 0; maxCombo = 0; nPerfect = 0; nGood = 0; nMiss = 0;
    pops = []; sparks = []; shake = 0; flash = 0;
  }
  reset();

  /* ----- audio ----- */
  let ac = null, comp = null, music = null, src = null, noiseBuf = null, t0 = 0;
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

  // fetch + decode on demand, once per song; also boil the recording down to a waveform for the A1 track
  function load(s){
    if(s.buf) return Promise.resolve(s.buf);
    if(s.loading) return s.loading;
    const get = ()=>fetch(s.file).then(r=>{ if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
    s.loading = get().catch(()=>new Promise(r=>setTimeout(r, 600)).then(get))     // one retry for a dropped connection
      .then(b=>new Promise((ok, no)=>{ const p = ac.decodeAudioData(b, ok, no); if(p && p.catch) p.catch(no); }))
      .then(buf=>{
        const bin = Math.round(buf.sampleRate/40), n = Math.ceil(buf.length/bin), w = new Float32Array(n);
        for(let c=0; c<buf.numberOfChannels; c++){
          const d = buf.getChannelData(c);
          for(let i=0; i<n; i++){ let m = 0; for(let j=i*bin, e=Math.min(d.length, j + bin); j<e; j += 4){ const v = d[j] < 0 ? -d[j] : d[j]; if(v > m) m = v; } if(m > w[i]) w[i] = m; }
        }
        let mx = 0; for(const v of w) if(v > mx) mx = v;
        for(let i=0;i<n;i++) w[i] = Math.sqrt(w[i]/(mx || 1));     // sqrt so quiet passages still show
        s.wave = w; s.buf = buf; return buf;
      })
      .finally(()=>{ s.loading = null; });
    return s.loading;
  }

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
  function snip(){ if(ac) noiseHit(comp, ac.currentTime, 'highpass', 3200, .8, .07, .035); }
  function playSong(){
    stopSong();
    music = ac.createGain(); music.connect(ac.destination);
    src = ac.createBufferSource(); src.buffer = song.buf; src.connect(music);
    t0 = ac.currentTime + .12;
    music.gain.setValueAtTime(0, t0); music.gain.linearRampToValueAtTime(.9, t0 + .25);
    src.start(t0, 0);
  }
  function stopSong(fade){
    if(!src) return;
    const s = src, m = music; src = null; music = null;
    try {
      if(fade){ const t = ac.currentTime; m.gain.cancelScheduledValues(t); m.gain.setValueAtTime(m.gain.value, t); m.gain.linearRampToValueAtTime(0, t + fade); s.stop(t + fade + .05); }
      else s.stop();
    } catch(e){}
    setTimeout(()=>m.disconnect(), ((fade || 0) + .2)*1000);
  }

  /* ----- game flow ----- */
  let token = 0;
  function pick(s){
    if(mode === 'loading' || mode === 'play') return;
    if(!audioInit()){ showUI('Sorry', 'No sound here', 'This browser has no Web Audio support, so the game can\'t keep time.'); return; }
    song = s;
    const my = ++token;
    if(ac.state === 'suspended') ac.resume().catch(()=>{});   // unlock audio inside the click
    if(!s.buf){ mode = 'loading'; showUI('Loading', s.name, 'Fetching the recording…'); setSongs(false); }
    load(s).then(()=>{
      if(my !== token) return;
      if(document.hidden || !inView){ mode = 'idle'; showIdle(); return; }
      start();
    }, ()=>{
      if(my !== token) return;
      mode = 'idle'; showUI('Hmm', 'Couldn\'t load the song', 'Check the connection and try again.'); setSongs(true);
    });
  }
  // Starts the round once audio is unlocked. If the browser still holds audio back (the tap that picked the
  // song didn't count, or it expired during a slow download), ask for one more tap instead of hanging.
  function start(){
    reset();
    const go = ()=>{ if(mode !== 'loading' && mode !== 'ready' && mode !== 'idle' && mode !== 'end') return;
      playSong(); mode = 'play'; stage.classList.add('playing'); run(); };
    if(ac.state === 'running'){ go(); return; }
    mode = 'loading';
    ac.resume().then(()=>{ if(ac.state === 'running') go(); }, ()=>{});
    setTimeout(()=>{
      if(mode === 'loading' && ac.state !== 'running'){
        mode = 'ready'; showUI('Ready', song.name, 'Your browser needs one more tap to play sound.', 'Start'); setSongs(false);
      }
    }, 800);
  }
  function pause(){
    if(mode !== 'play') return;
    mode = 'paused'; stage.classList.remove('playing');
    if(ac) ac.suspend();
    showUI('Paused', song.name, 'Pick it back up where you left off.', 'Resume');
    setSongs(false);
  }
  function resume(){
    if(mode !== 'paused') return;
    const go = ()=>{ mode = 'play'; stage.classList.add('playing'); run(); };
    ac.resume().then(go, go);
  }
  function finish(){
    mode = 'end'; stage.classList.remove('playing');
    stopSong(.6);
    const total = notes.length, acc = (nPerfect + nGood*.6)/total;
    const grade = GRADES.find(([min])=>acc >= min)[1];
    const entry = {score, grade, acc:Math.round(acc*100), d:Date.now()};
    board.push(entry); board.sort((a, b)=>b.score - a.score); board = board.slice(0, BOARD_MAX); saveBoard();
    const rank = board.indexOf(entry);
    lastEntry = rank >= 0 ? entry : null;
    const place = rank === 0 ? (board.length > 1 ? 'New best! #1 on your board' : 'First score on your board')
                : rank > 0 ? `#${rank + 1} on your board`
                : `Your top ${BOARD_MAX} starts at ${board[board.length - 1].score.toLocaleString('en-US')}`;
    result = [grade, score.toLocaleString('en-US') + ' pts',
      `${entry.acc}% accuracy · ${nPerfect} perfect · ${nGood} good · ${nMiss} missed · best combo ${maxCombo}`, null, place];
    showResult();
    draw(song.end, false);
  }
  let result = null;
  function showResult(){ showUI(...result); setSongs(true); }
  function showUI(kicker, title, msg, btn, bestTxt){
    uiKicker.textContent = kicker; uiTitle.textContent = title; uiMsg.textContent = msg;
    uiBtn.hidden = !btn; if(btn) uiBtn.textContent = btn;
    uiBest.textContent = bestTxt || '';
  }

  // between rounds: Play + Leaderboard buttons, the visitor's best, and the recording credit
  const actions = document.createElement('div'); actions.className = 'game-actions';
  uiBtn.before(actions); actions.appendChild(uiBtn);
  const lbBtn = document.createElement('button'); lbBtn.type = 'button'; lbBtn.className = 'btn ghost game-btn game-lb-btn';
  actions.appendChild(lbBtn);
  const boardEl = document.createElement('ol'); boardEl.className = 'game-board'; boardEl.hidden = true;
  uiMsg.after(boardEl);
  const credit = document.createElement('p'); credit.className = 'game-credit';
  credit.textContent = 'Recording: Musopen (public domain)';
  uiBest.after(credit);
  let boardOpen = false;
  function setSongs(on){
    credit.hidden = !on; lbBtn.hidden = !on; boardEl.hidden = true; boardOpen = false;
    if(!on) return;
    lbBtn.textContent = 'Leaderboard';
    uiBtn.hidden = false; uiBtn.textContent = mode === 'end' ? 'Play again' : 'Play';
    if(!uiBest.textContent && board.length) uiBest.textContent = `Best: ${board[0].score.toLocaleString('en-US')} · ${board[0].grade}`;
  }
  const fmtDate = d=> d ? new Date(d).toLocaleDateString(undefined, {day:'numeric', month:'short'}) : '';
  function showBoard(){
    showUI('Leaderboard', `Your top ${BOARD_MAX}`, board.length ? '' : 'No scores yet. Play a round to get on the board.');
    setSongs(true);
    boardEl.replaceChildren(...board.map((e, i)=>{
      const li = document.createElement('li'); if(e === lastEntry) li.className = 'me';
      [String(i + 1), e.score.toLocaleString('en-US'), e.grade || '', fmtDate(e.d)].forEach((t, k)=>{
        const sp = document.createElement('span'); sp.textContent = t; li.appendChild(sp); });
      return li;
    }));
    uiBest.textContent = ''; credit.hidden = true;
    boardEl.hidden = !board.length; boardOpen = true;
    lbBtn.textContent = 'Back';
    stage.classList.add('board');
  }
  function closeBoard(){
    stage.classList.remove('board');
    if(mode === 'end' && result) showResult(); else showIdle();
  }
  lbBtn.addEventListener('click', ()=>{ if(boardOpen) closeBoard(); else showBoard(); });
  function showIdle(){
    showUI('Playable · sound on', 'Cut on the Beat',
      "Grieg's In the Hall of the Mountain King, and it keeps speeding up. " +
      (touchOnly ? 'Tap' : 'Press any key (or click)') + ' as each cut hits the playhead.');
    setSongs(true);
  }
  showIdle();

  uiBtn.addEventListener('click', ()=>{
    if(mode === 'paused') resume();
    else if(mode === 'idle' || mode === 'end'){ stage.classList.remove('board'); pick(song); }
    else if(mode === 'ready'){ ac.resume().then(()=>{ if(mode === 'ready') start(); }, ()=>{}); }
  });

  function judge(n, r, d){
    n.r = r; n.at = performance.now();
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
    if(mode !== 'play') return;
    if(e.key === 'Escape'){ pause(); return; }
    if(e.repeat || e.ctrlKey || e.metaKey || e.altKey || ['Tab','Shift','Control','Alt','Meta','AltGraph','OS'].includes(e.key)) return;
    e.preventDefault();                                  // Space / arrows must not scroll the page mid-round
    hit(e);
  });
  stage.addEventListener('pointerdown', e=>{
    if(mode !== 'play' || e.button > 0) return;
    e.preventDefault(); hit(e);
  });
  document.addEventListener('visibilitychange', ()=>{ if(document.hidden) pause(); });

  /* ----- sizing and visibility ----- */
  let W = 0, H = 0, dpr = 1, inView = false;
  function resize(){
    const r = stage.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    stage.classList.toggle('compact', W < 520 || H < 330);
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W*dpr); canvas.height = Math.round(H*dpr);
    if(!running) draw(mode === 'end' ? song.end : idleT(), mode !== 'end');
  }
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([en])=>{
    inView = en.isIntersecting && en.intersectionRatio >= .4;
    if(mode === 'play' && !inView) pause();
    if(inView) run();
  }, {threshold:[0, .4, 1]}).observe(stage);

  /* ----- drawing ----- */
  const pad = n=>String(n).padStart(2, '0');
  // the idle demo loops through the current song's chart
  const idleT = ()=>{ const a = first() - 1, len = song.end - a - 1; return reduce ? a + 6 : a + (performance.now()/1000 % len); };
  function rr(x, y, w, h, r){ g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }

  function draw(t, demo){
    const small = W < 480;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
    if(shake > .1){ g.translate((Math.random() - .5)*shake, (Math.random() - .5)*shake); }

    const hudH = small ? 30 : 36, rulerY = hudH + 14, laneTop = rulerY + 12;
    const laneH = Math.round(H*.34), audTop = laneTop + laneH + 10, audH = Math.max(18, H - audTop - 22);
    const pps = Math.max(170, W*.48), playX = Math.round(W*.27);
    const X = tt=>playX + (tt - t)*pps;
    const tMin = t - playX/pps - .2, tMax = t + (W - playX)/pps + .2;

    // ruler: a tick every half second, a timecode every two
    g.font = `500 ${small ? 9 : 10}px ${MONO}`; g.textBaseline = 'alphabetic';
    for(let k = Math.max(0, Math.floor(tMin*2)); k/2 < tMax && k/2 < song.end + 2; k++){
      const x = X(k/2), big = k % 4 === 0;
      g.fillStyle = big ? 'rgba(238,234,246,.35)' : 'rgba(238,234,246,.14)';
      g.fillRect(Math.round(x), rulerY - (big ? 10 : 5), 1, big ? 10 : 5);
      if(big){ g.fillStyle = C.muted; g.fillText('00:' + pad(k/2), x + 4, rulerY - 3); }
    }
    g.fillStyle = 'rgba(238,234,246,.1)'; g.fillRect(0, rulerY, W, 1);

    // lanes
    g.fillStyle = 'rgba(238,234,246,.035)'; rr(0, laneTop, W, laneH, 8); g.fill();
    g.fillStyle = 'rgba(238,234,246,.025)'; rr(0, audTop, W, audH, 6); g.fill();

    // clips: each cut starts a new clip; the clip lights up when you make its cut
    const now = performance.now();
    g.textBaseline = 'middle';
    for(let i=0; i<notes.length; i++){
      const n = notes[i], end = i < notes.length - 1 ? notes[i+1].t : n.t + 1;
      if(end < tMin || n.t > tMax) continue;
      const x0 = X(n.t) + 2, x1 = X(end) - 2, w = x1 - x0; if(w < 2) continue;
      const col = CLIPC[i % 3], r = demo ? (n.t < t ? 'perfect' : null) : n.r;
      if(r === 'perfect' || r === 'good'){
        g.save(); if(!small){ g.shadowColor = col; g.shadowBlur = r === 'perfect' ? 18 : 8; }
        g.globalAlpha = r === 'perfect' ? 1 : .7; g.fillStyle = col; rr(x0, laneTop + 6, w, laneH - 12, 6); g.fill(); g.restore();
        if(w > 64){ g.fillStyle = C.bg; g.font = `700 ${small ? 9 : 11}px ${MONO}`; g.fillText('CLIP ' + pad(i + 1), x0 + 10, laneTop + laneH/2); }
      } else if(r === 'miss'){
        g.fillStyle = 'rgba(157,152,182,.12)'; rr(x0, laneTop + 6, w, laneH - 12, 6); g.fill();
        g.save(); g.clip(); g.strokeStyle = 'rgba(157,152,182,.22)'; g.lineWidth = 1; g.beginPath();
        for(let hx = x0 - laneH; hx < x1; hx += 9){ g.moveTo(hx, laneTop + laneH); g.lineTo(hx + laneH, laneTop); } g.stroke(); g.restore();
      } else {
        g.globalAlpha = .12; g.fillStyle = col; rr(x0, laneTop + 6, w, laneH - 12, 6); g.fill(); g.globalAlpha = 1;
        g.strokeStyle = col; g.lineWidth = 1; rr(x0 + .5, laneTop + 6.5, w - 1, laneH - 13, 6); g.stroke();
        if(w > 64){ g.fillStyle = col; g.font = `700 ${small ? 9 : 11}px ${MONO}`; g.fillText('CLIP ' + pad(i + 1), x0 + 10, laneTop + laneH/2); }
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
    // A1: the recording's own waveform once it's loaded (a placeholder pulse before that), cuts drawn on top
    const wv = song.wave, mid = audTop + audH/2;
    if(wv){
      const step = Math.max(1, Math.round(4/(pps/40)));         // about one bar every 4px
      g.fillStyle = 'rgba(138,92,255,.5)';
      for(let i = Math.max(0, Math.floor(tMin*40/step)*step); i < wv.length && i/40 < tMax; i += step){
        let m = 0; for(let j=i; j<i+step && j<wv.length; j++) if(wv[j] > m) m = wv[j];
        const hh = Math.max(1, m*(audH - 6)); g.fillRect(X(i/40) - 1, mid - hh/2, 2, hh);
      }
    } else {
      g.fillStyle = 'rgba(138,92,255,.22)';
      for(let k = Math.max(0, Math.floor(tMin*4)); k/4 < tMax; k++){ const hh = (k % 2 ? .25 : .5)*audH; g.fillRect(X(k/4) - 1.5, mid - hh/2, 3, hh); }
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

    // count-in: 3 2 1 CUT, timed so CUT lands on the first cut
    const cin = first() - 4*song.ci;
    if(!demo && t >= cin - .2 && t < first() + .3){
      const k = Math.max(0, Math.min(3, Math.floor((t - cin)/song.ci))), frac = Math.max(0, (t - cin)/song.ci - k);
      g.globalAlpha = Math.max(0, 1 - frac*.6); g.fillStyle = k === 3 ? C.hot : C.fg;
      g.font = `900 ${small ? 34 : 52}px ${DISP}`;
      g.fillText(['3','2','1','CUT'][k], W*.62, laneTop + laneH/2 + 4);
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
    g.fillStyle = gr; g.fillRect(10, H - 10, (W - 20)*Math.max(0, Math.min(1, t/song.end)), 2);
    g.textAlign = 'left';
  }

  /* ----- loop: runs only while on screen (and, when idle, only if motion is welcome) ----- */
  let running = false, last = 0;
  function run(){
    if(running) return;
    if(!inView && mode !== 'play') return;
    if((mode === 'idle' || mode === 'loading') && reduce){ draw(idleT(), true); return; }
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
      if(t > song.end){ running = false; finish(); return; }
    } else if(mode === 'idle' || mode === 'loading'){
      draw(idleT(), true);
    } else { running = false; return; }
    if(!inView && mode !== 'play'){ running = false; return; }
    requestAnimationFrame(loop);
  }
  resize();
})();
