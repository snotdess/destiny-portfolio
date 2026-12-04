/* The light dimension: "The Empyrean".
   The opposite of the dark galaxy. Where the galaxy scatters cards through a black void, this is order
   around a source of light:
   - an ophanim ("wheel within a wheel"): gold rings of light dust turning on different axes around a
     white core, with brighter beads spaced along each ring;
   - Doré's Paradiso rose: faint concentric tiers of light around it, which the rings settle into as
     you scroll (the wheels flatten into one rose seen from above);
   - a Turrell-style colour field behind everything instead of black: dawn at the top of the page,
     plain daylight in the middle, lavender dusk at the contact section.
   The crossing between the worlds: a point of light grows out of the galaxy's centre until the screen
   is white, then the rings form out of that light. Going back, darkness closes in from the edges.
   Like the galaxy it adapts to the device: weaker graphics chips get fewer particles and fewer pixels,
   and it lowers its own resolution if frames keep arriving late. */
(function(){
  const root = document.documentElement;
  const btn = document.getElementById('dim');
  if(!btn) return;
  const label = btn.querySelector('span');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI*2;
  const isLight = () => root.classList.contains('light');

  /* ---------- colour field ---------- */
  const sky = document.createElement('div');
  sky.className = 'sky'; sky.setAttribute('aria-hidden', 'true');
  sky.innerHTML = '<i class="sky-dawn"></i><i class="sky-dusk"></i>';
  document.body.insertBefore(sky, document.body.firstChild);
  const dawn = sky.children[0], dusk = sky.children[1];
  function paintSky(){
    if(!isLight()) return;
    const max = Math.max(1, root.scrollHeight - innerHeight);
    const p = Math.min(1, Math.max(0, scrollY/max));
    dawn.style.opacity = Math.max(0, 1 - p*2.2).toFixed(3);
    dusk.style.opacity = Math.max(0, (p - .55)/.45).toFixed(3);
  }
  addEventListener('scroll', paintSky, {passive:true});
  addEventListener('resize', paintSky);

  /* ---------- the 3D scene, built the first time someone crosses over ---------- */
  let world3 = null;
  function build(){
    if(!window.THREE) return null;
    const canvas = document.createElement('canvas');
    canvas.id = 'light'; canvas.setAttribute('aria-hidden', 'true');
    sky.after(canvas);
    let renderer;
    try{ renderer = new THREE.WebGLRenderer({canvas, antialias:false, alpha:true, powerPreference:'high-performance'}); }
    catch(e){ canvas.remove(); return null; }

    // Device budget, decided up front so weak devices never start out stuttering
    const gpu = (()=>{ try{ const c = renderer.getContext(), d = c.getExtension('WEBGL_debug_renderer_info');
      return d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : ''; }catch(e){ return ''; } })();
    const phone = innerWidth < 760 || matchMedia('(pointer:coarse)').matches;
    const weakChip = /Intel|Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Microsoft Basic/i.test(gpu);
    const lowPhone = phone && (navigator.hardwareConcurrency || 8) <= 4;
    const density = lowPhone ? .4 : (weakChip || phone) ? .6 : 1;
    const prBase = Math.min(devicePixelRatio || 1, 2);
    const PRS = [1, .8, .64, .5];
    let rung = lowPhone ? 2 : weakChip ? 1 : 0;
    const pr = () => Math.max(.5, prBase*PRS[rung]);
    renderer.setPixelRatio(pr());

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, .1, 60);
    camera.position.set(0, 0, 6);
    const world = new THREE.Group(); scene.add(world);
    const shared = {uTime:{value:0}, uForm:{value:0}, uHalfH:{value:400}};

    /* light dust: shared by the rings and the rose */
    const dustVS = `
      uniform float uTime, uForm, uHalfH, uR;
      attribute vec3 aData;   // size, seed, drift speed along the ring
      attribute vec3 aCol;
      varying vec3 vCol; varying float vA; varying float vBead;
      void main(){
        float seed = aData.y;
        float e = clamp((uForm - seed*.4)/.6, 0., 1.); e = e*e*(3. - 2.*e);
        float ang = position.x + uTime*aData.z + (1. - e)*2.4;   // swirls out of the core as it forms
        float r = (uR + position.y)*e;
        vec4 mv = modelViewMatrix*vec4(cos(ang)*r, sin(ang)*r, position.z*e, 1.);
        gl_Position = projectionMatrix*mv;
        vBead = step(.05, aData.x);
        float tw = mix(.7 + .3*sin(uTime*(1.4 + seed*2.2) + seed*40.), 1., vBead);   // dust shimmers, beads hold
        gl_PointSize = max(1.5, aData.x*tw*projectionMatrix[1][1]*uHalfH/-mv.z);
        vCol = aCol; vA = e;
      }`;
    const dustFS = `
      uniform float uFade;
      varying vec3 vCol; varying float vA; varying float vBead;
      void main(){
        float d = length(gl_PointCoord - .5)*2.;
        float a = mix(smoothstep(1., .1, d), smoothstep(1., .6, d)*.4 + smoothstep(.45, .3, d)*.6, vBead);
        vec3 c = mix(vCol, vec3(1., .985, .94), smoothstep(.5, .15, d)*vBead);   // beads: white heart, gold halo
        a *= vA*uFade;
        if(a < .01) discard;
        gl_FragColor = vec4(c, a);
      }`;
    function dust(R, pos, data, col, order){
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aData', new THREE.Float32BufferAttribute(data, 3));
      g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
      const m = new THREE.ShaderMaterial({
        uniforms: {uTime:shared.uTime, uForm:shared.uForm, uHalfH:shared.uHalfH, uR:{value:R}, uFade:{value:1}},
        vertexShader: dustVS, fragmentShader: dustFS, transparent:true, depthTest:false, depthWrite:false
      });
      const p = new THREE.Points(g, m); p.renderOrder = order; p.frustumCulled = false;
      return p;
    }
    const GOLDS = [[.62,.43,.12],[.80,.60,.22],[.90,.74,.40],[.96,.86,.62],[.78,.47,.40]];
    const pickGold = s => GOLDS[s < .3 ? 0 : s < .62 ? 1 : s < .84 ? 2 : s < .96 ? 3 : 4];

    /* the ophanim: rings of different sizes tumbling on their own axes (amplitudes and speeds
       picked so they never line up into a flat disc on their own) */
    const RINGS = [
      {r:1.00, n:2600, w:.028, beads:16, ax:1.15, ay:.35, fx:.11, fy:.07, px:0,   py:1.2, spin: .035},
      {r:.90,  n:2200, w:.024, beads:12, ax:.40,  ay:1.25, fx:.08, fy:.12, px:2.1, py:0,   spin:-.05},
      {r:.80,  n:1900, w:.022, beads:10, ax:.95,  ay:.95, fx:.13, fy:.09, px:4.0, py:2.6, spin: .06},
      {r:.38,  n:900,  w:.018, beads:6,  ax:.7,   ay:.6,  fx:.17, fy:.15, px:1.3, py:3.3, spin:-.09},
    ];
    const rings = RINGS.map((cfg, k)=>{
      const n = Math.round(cfg.n*density), pos = [], data = [], col = [];
      for(let i = 0; i < n; i++){
        const s = Math.random(), g = Math.random() + Math.random() - 1;   // spread thickest at the ring's centre line
        pos.push(Math.random()*TAU, g*cfg.w, (Math.random() + Math.random() - 1)*cfg.w*.8);
        data.push(.012 + Math.random()*.02, Math.random(), (cfg.spin + (Math.random() - .5)*.03));
        col.push(...pickGold(s));
      }
      for(let i = 0; i < cfg.beads; i++){                               // bright beads, evenly spaced
        pos.push(i/cfg.beads*TAU, 0, 0);
        data.push(.075, i/cfg.beads*.4, cfg.spin);
        col.push(.86, .62, .2);
      }
      const holder = new THREE.Group();
      const pts = dust(cfg.r, pos, data, col, 3 + k);
      holder.add(pts);
      // a hairline circle holds the ring's shape between the dust
      const lg = new THREE.BufferGeometry(), lp = [];
      for(let i = 0; i < 256; i++){ const a = i/256*TAU; lp.push(Math.cos(a)*cfg.r, Math.sin(a)*cfg.r, 0); }
      lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
      const lm = new THREE.LineBasicMaterial({color:0xb08430, transparent:true, opacity:0, depthTest:false, depthWrite:false});
      const line = new THREE.LineLoop(lg, lm); line.renderOrder = 2;
      holder.add(line);
      world.add(holder);
      return {cfg, holder, pts, line};
    });

    /* Doré's rose: tiers of faint light in the plane, from just outside the wheels to past the screen edge */
    const rose = (()=>{
      const pos = [], data = [], col = [];
      const tiers = 11;
      for(let t = 0; t < tiers; t++){
        const R = 1.22 + t*.17 + t*t*.008, n = Math.round((140 + t*40)*density);
        for(let i = 0; i < n; i++){
          pos.push(i/n*TAU + t*.37, (Math.random() - .5)*.025, 0);
          data.push(.011 + Math.random()*.012 + (i % 9 === 0 ? .01 : 0), .25 + t/tiers*.75, (t % 2 ? -1 : 1)*.012);
          col.push(...pickGold(.35 + Math.random()*.6));
        }
      }
      const p = dust(0, pos, data, col, 1);
      world.add(p);
      return p;
    })();

    /* the source of light at the centre */
    const glowTex = (()=>{
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const x = c.getContext('2d'), g = x.createRadialGradient(128,128,0,128,128,128);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(.12, 'rgba(255,253,246,.95)');
      g.addColorStop(.32, 'rgba(255,236,196,.45)');
      g.addColorStop(.6, 'rgba(250,214,160,.12)');
      g.addColorStop(1, 'rgba(250,214,160,0)');
      x.fillStyle = g; x.fillRect(0,0,256,256);
      return new THREE.CanvasTexture(c);
    })();
    const core = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex, transparent:true, depthTest:false, depthWrite:false}));
    core.renderOrder = 2; world.add(core);

    /* light rays fanning out behind everything */
    const rays = (()=>{
      const pos = [], tt = [], N = 22;
      for(let i = 0; i < N; i++){
        const a = i/N*TAU + Math.random()*.2, w = .015 + Math.random()*.05, L = 5 + Math.random()*3;
        pos.push(0,0,0,  Math.cos(a - w)*L, Math.sin(a - w)*L, 0,  Math.cos(a + w)*L, Math.sin(a + w)*L, 0);
        const s = .5 + Math.random()*.5; tt.push(0, s, 1, s, 1, s);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aT', new THREE.Float32BufferAttribute(tt, 2));
      const m = new THREE.ShaderMaterial({
        uniforms:{uOp:{value:0}},
        vertexShader:`attribute vec2 aT; varying vec2 vT; void main(){ vT = aT; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader:`uniform float uOp; varying vec2 vT; void main(){ float a = pow(1. - vT.x, 1.6)*vT.y*uOp; gl_FragColor = vec4(1., .99, .95, a*.5); }`,
        transparent:true, depthTest:false, depthWrite:false
      });
      const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 0; mesh.position.z = -.6; mesh.frustumCulled = false;
      world.add(mesh);
      return mesh;
    })();

    /* motes rising slowly through the light, like dust in a sunbeam */
    const motes = (()=>{
      const n = Math.round(240*density), pos = [], sd = [];
      for(let i = 0; i < n; i++){ pos.push((Math.random() - .5)*9, Math.random()*6 - 3, (Math.random() - .5)*4); sd.push(Math.random()); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aSeed', new THREE.Float32BufferAttribute(sd, 1));
      const m = new THREE.ShaderMaterial({
        uniforms:{uTime:shared.uTime, uHalfH:shared.uHalfH, uOp:{value:0}},
        vertexShader:`uniform float uTime, uHalfH; attribute float aSeed; varying float vA;
          void main(){ vec3 p = position;
            p.y = mod(p.y + 3. + uTime*(.05 + aSeed*.08), 6.) - 3.;
            p.x += sin(uTime*.3 + aSeed*30.)*.15;
            vec4 mv = modelViewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*mv;
            gl_PointSize = max(1.5, (.02 + aSeed*.03)*projectionMatrix[1][1]*uHalfH/-mv.z);
            vA = smoothstep(3., 2., abs(p.y))*(.35 + .65*fract(aSeed*7.)); }`,
        fragmentShader:`uniform float uOp; varying float vA; void main(){ float d = length(gl_PointCoord - .5)*2.;
          float a = smoothstep(1., 0., d)*vA*uOp; if(a < .01) discard; gl_FragColor = vec4(.93, .78, .48, a); }`,
        transparent:true, depthTest:false, depthWrite:false
      });
      const p = new THREE.Points(g, m); p.renderOrder = 8; p.frustumCulled = false;
      scene.add(p);   // not in `world`: they don't tilt with the wheels
      return p;
    })();

    /* the work, set on the wheels: screenshots in ivory mats with a gilt edge, like small icons hung
       on the rings. Four on the outer ring, four on the next, offset so they never stack. They face
       the viewer as the wheels turn, and fold into the rings' beads as the wheels flatten. */
    const KINRED = 'https://kinred.vercel.app', TALLY = 'https://tally-nine-eta.vercel.app';
    const CARD_DEFS = [
      {ring:0, src:'images/projects/kinred-home.jpg', label:'Kinred · home', link:KINRED},
      {ring:0, src:'images/projects/tally-today.jpg', label:'Tally · today', link:TALLY},
      {ring:0, src:'images/galaxy/kvaratskhelia-title-frame.jpg', label:'Edit · Kvaratskhelia', crop:[0,.018,1,.982], link:'#work'},
      {ring:0, src:'images/galaxy/capcut-halftone-flow.jpg', label:'Edit · halftone print', crop:[0,.134,1,.283], link:'#work'},
      {ring:1, src:'images/galaxy/kinred-requests.jpg', label:'Kinred · live requests', link:KINRED},
      {ring:1, src:'images/galaxy/tally-week.jpg', label:'Tally · this week', crop:[.14,.04,.715,.775], link:TALLY},
      {ring:1, src:'images/galaxy/capcut-bellingham-flow.jpg', label:'Edit · Bellingham', crop:[0,.147,1,.285], link:'#work'},
      {ring:1, src:'images/galaxy/tally-cover.jpg', label:'Tally · notebook', crop:[.347,.102,.307,.755], link:TALLY},
    ].filter((d, i) => density >= .6 || i % 4 !== 3);   // the lowest-power phones carry six
    const CW = density >= 1 ? 560 : 400;   // texture width, in pixels
    const cards = [];
    CARD_DEFS.forEach((d, i)=>{
      const onRing = CARD_DEFS.filter(x => x.ring === d.ring), slot = onRing.indexOf(d);
      const angle = slot/onRing.length*TAU + (d.ring ? TAU/onRing.length/2 : 0) + .35;
      const mat = new THREE.SpriteMaterial({transparent:true, opacity:0, depthTest:false, depthWrite:false});
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      const R = RINGS[d.ring].r;
      sp.position.set(Math.cos(angle)*R, Math.sin(angle)*R, 0);
      rings[d.ring].holder.add(sp);
      const card = {def:d, sp, aspect:1, ready:false};
      cards.push(card);
      if(location.protocol === 'file:') return;
      const img = new Image();
      img.onload = ()=>{
        const [cx, cy, cw, ch] = d.crop || [0, 0, 1, 1];
        const sx = cx*img.naturalWidth, sy = cy*img.naturalHeight, sw = cw*img.naturalWidth, sh = ch*img.naturalHeight;
        const asp = Math.min(1.9, Math.max(.62, sw/sh));
        const pad = Math.round(CW*.055), iw = CW - pad*2, ih = Math.round(iw/asp), H = ih + pad*2;
        const c = document.createElement('canvas'); c.width = CW; c.height = H;
        const g = c.getContext('2d');
        g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, CW, H);                       // ivory mat
        const s = Math.max(iw/sw, ih/sh);                                       // cover-fit the picture
        const dw = sw*s, dh = sh*s;
        g.save(); g.beginPath(); g.rect(pad, pad, iw, ih); g.clip();
        g.drawImage(img, sx, sy, sw, sh, pad + (iw - dw)/2, pad + (ih - dh)/2, dw, dh);
        g.fillStyle = 'rgba(255,244,220,.12)'; g.fillRect(pad, pad, iw, ih);    // a breath of warm light over it
        g.restore();
        const gold = g.createLinearGradient(0, 0, CW, H);
        gold.addColorStop(0, '#c99a3e'); gold.addColorStop(.5, '#f0d48c'); gold.addColorStop(1, '#a87420');
        g.strokeStyle = gold; g.lineWidth = Math.max(2, CW/180);
        g.strokeRect(g.lineWidth/2, g.lineWidth/2, CW - g.lineWidth, H - g.lineWidth);   // gilt outer edge
        g.lineWidth = 1; g.strokeStyle = 'rgba(168,116,32,.55)';
        g.strokeRect(pad - 3.5, pad - 3.5, iw + 7, ih + 7);                      // fine inner line
        const tex = new THREE.CanvasTexture(c);
        tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
        mat.map = tex; mat.needsUpdate = true;
        card.aspect = CW/H; card.ready = true; sp.visible = true;
      };
      img.src = d.src;
    });
    const cardW = () => phone ? .34 : .36;   // in ring units (the outer ring's radius is 1)

    // hover: a label follows the pointer, and a real link sits under it. Opening the project with a
    // script (window.open) looks like a pop-up ad to ad blockers, which stop it; a link the visitor
    // actually clicks is never blocked.
    const tip = document.createElement('div');
    tip.className = 'hud light-tip'; tip.setAttribute('aria-hidden', 'true');
    document.body.appendChild(tip);
    const cardLink = document.createElement('a');
    cardLink.className = 'light-link'; cardLink.tabIndex = -1;   // keyboard users have the same links in the Work section
    document.body.appendChild(cardLink);
    let overUI = false;   // pointer is on the page's own buttons/links: they win over the cards behind them
    const UI = 'a,button,input,textarea,.game,.window,.lightbox';
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    let hoverCard = null, ptrIn = false, px = 0, py = 0;
    const cursorEl = document.querySelector('.cursor');
    function pickCard(){
      let hit = null;
      if(ptrIn && !overUI && running && scrollY < innerHeight*.6){
        ray.setFromCamera(ndc, camera);
        const live = cards.filter(c => c.sp.visible && c.sp.material.opacity > .5).map(c => c.sp);
        const h = ray.intersectObjects(live, false)[0];
        if(h) hit = cards.find(c => c.sp === h.object);
      }
      if(hit !== hoverCard){
        hoverCard = hit;
        tip.textContent = hit ? hit.def.label : '';
        if(hit){
          const ext = hit.def.link[0] !== '#';
          cardLink.href = hit.def.link;
          if(ext){ cardLink.target = '_blank'; cardLink.rel = 'noopener noreferrer'; }
          else { cardLink.removeAttribute('target'); cardLink.removeAttribute('rel'); }
          cardLink.setAttribute('aria-label', hit.def.label);
        }
        cardLink.classList.toggle('on', !!hit);
        tip.style.transform = `translate(${px + 18}px,${py + 18}px)`;
        tip.classList.toggle('on', !!hit);
        if(cursorEl) cursorEl.classList.toggle('big', !!hit);
      }
    }
    addEventListener('pointermove', e=>{
      ptrIn = e.pointerType === 'mouse';
      px = e.clientX; py = e.clientY;
      cardLink.style.transform = `translate(${px - 36}px,${py - 36}px)`;
      const under = document.elementsFromPoint ? document.elementsFromPoint(px, py).find(el => el !== cardLink) : e.target;
      overUI = !!(under && under.closest && under.closest(UI));
      ndc.set(px/innerWidth*2 - 1, -(py/innerHeight)*2 + 1);
      if(hoverCard) tip.style.transform = `translate(${px + 18}px,${py + 18}px)`;
    }, {passive:true});
    cardLink.addEventListener('click', ()=>{ hoverCard = null; tip.classList.remove('on'); cardLink.classList.remove('on'); });
    const wp = new THREE.Vector3();

    /* sizing: the wheels fill most of the screen's short side */
    let fit = 1;
    function resize(){
      renderer.setPixelRatio(pr());
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
      const visH = 2*camera.position.z*Math.tan(camera.fov*Math.PI/360), visW = visH*camera.aspect;
      fit = Math.min(visH*.44, visW*.45);
      shared.uHalfH.value = innerHeight*pr()/2;
    }
    addEventListener('resize', ()=>{ if(running) resize(); });

    /* pointer: the wheels lean gently toward it */
    const ptr = {x:0, y:0, ex:0, ey:0};
    addEventListener('pointermove', e=>{ ptr.x = e.clientX/innerWidth - .5; ptr.y = e.clientY/innerHeight - .5; }, {passive:true});

    /* frame-time watcher: steps resolution down (never up) if frames keep arriving late */
    let winStart = 0, winN = 0, winLate = 0, settle = 0;
    function watch(gap, now){
      if(gap <= 0 || gap > 100 || document.hidden || !document.hasFocus() || now < settle) return;
      winN++; if(gap > 1000/60*1.5) winLate++;
      if(!winStart) winStart = now;
      if(now - winStart < 1500 || winN < 40) return;
      const share = winLate/winN; winStart = now; winN = winLate = 0;
      if(share > .15 && rung < PRS.length - 1){ rung++; resize(); settle = now + 1500; }
    }

    let running = false, raf = 0, last = 0, formT0 = -1, clock = 0, smooth = scrollY;
    const smooth01 = x => { x = Math.min(1, Math.max(0, x)); return x*x*(3 - 2*x); };
    const floorOp = phone ? .3 : .38;   // how strongly the settled rings stay behind the rest of the page
    function frame(time){
      if(!running) return;
      raf = requestAnimationFrame(frame);
      if(document.hidden){ last = 0; return; }
      // Below the hero the rings are a slow, calm backdrop: drawn at ~30fps, which leaves the graphics
      // chip to the page (and looks the same, since nothing there moves fast).
      const below = scrollY > innerHeight*1.1;
      if(below && last && time - last < 31) return;
      if(last && !below) watch(time - last, time);
      const dt = Math.min(.1, last ? (time - last)/1000 : 1/60); last = time;
      clock += dt*(reduce ? .25 : 1);
      if(formT0 < 0) formT0 = time;
      const form = reduce ? 1 : Math.min(1, (time - formT0)/2600);
      shared.uTime.value = clock; shared.uForm.value = form;

      smooth += (scrollY - smooth)*(1 - Math.exp(-dt*10));
      const s = Math.max(0, smooth/innerHeight);
      const fl = smooth01(s/.85);   // the wheels settle into the rose...
      // ...and stay: no fade-out like the galaxy. They ease back to a soft backdrop behind the page.
      canvas.style.opacity = (1 - (1 - floorOp)*smooth01(s/1.1)).toFixed(3);

      const k = 1 - Math.exp(-dt*3); ptr.ex += (ptr.x - ptr.ex)*k; ptr.ey += (ptr.y - ptr.ey)*k;
      world.scale.setScalar(fit*(1 + fl*.18));
      world.rotation.set(ptr.ey*.25*(1 - fl), ptr.ex*.3*(1 - fl), clock*.02);
      const ease = 1 - Math.pow(1 - form, 3);
      rings.forEach(({cfg, holder, line})=>{
        const t = clock;
        holder.rotation.x = (cfg.ax*Math.sin(t*cfg.fx + cfg.px))*(1 - fl);
        holder.rotation.y = (cfg.ay*Math.sin(t*cfg.fy + cfg.py))*(1 - fl);
        holder.rotation.z = t*cfg.spin*.5;
        line.scale.setScalar(ease);
        line.material.opacity = (.28 + fl*.12)*ease;   // flat, the hairlines firm up: neat concentric circles
      });
      rose.material.uniforms.uFade.value = (.28 + .72*fl)*ease;

      // cards arrive once the rings have formed, and fold into the rings as they flatten
      const cardIn = smooth01((form - .55)/.45);
      cards.forEach(c=>{
        if(!c.ready) return;
        const vis = cardIn*(1 - fl);
        c.sp.visible = vis > .01;
        if(!c.sp.visible) return;
        const w = cardW()*(.55 + .45*cardIn)*(1 - fl*.8);
        c.sp.scale.set(w, w/c.aspect, 1);
        c.sp.getWorldPosition(wp);
        const back = wp.z < 0;   // on the far side of its wheel: behind the dust, a little dimmer
        c.sp.renderOrder = back ? 2.5 : 7.5;
        c.sp.material.opacity = vis*(back ? .78 : 1);
      });
      pickCard();

      // the core starts as the white flash of the crossing and shrinks to a steady source
      const flash = 1 - form;
      core.scale.setScalar((.85 + flash*flash*9 + Math.sin(clock*1.3)*.03)*(1 - fl*.35));
      rays.rotation.z = clock*.015;
      rays.material.uniforms.uOp.value = ease*(1 - fl);   // rays belong to the hero; the backdrop stays clean
      rays.visible = fl < .99;
      motes.material.uniforms.uOp.value = ease;
      renderer.render(scene, camera);
    }
    return {
      show(fresh){
        running = true; if(fresh) formT0 = -1; last = 0; smooth = scrollY;
        resize(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
      },
      hide(){ running = false; cancelAnimationFrame(raf); hoverCard = null; tip.classList.remove('on'); cardLink.classList.remove('on'); },
      get rung(){ return rung; }
    };
  }

  /* ---------- the crossing ---------- */
  let busy = false;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // each step ends on time even if the browser stops painting mid-way (tab switched, frames stalled),
  // so nobody is ever left on a blank white or black screen
  const play = (el, kf, opt) => {
    if(!el.animate) return wait(opt.duration);
    const a = el.animate(kf, Object.assign({fill:'forwards'}, opt));
    return Promise.race([a.finished.catch(()=>{}), wait(opt.duration + 400)]);
  };
  function veil(cls){
    const v = document.createElement('div');
    v.className = 'veil ' + cls; v.setAttribute('aria-hidden', 'true');
    document.body.appendChild(v);
    return v;
  }
  function setLabel(){
    const on = isLight();
    const full = on ? 'Return to the dark' : 'Enter the light';
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', full);
    label.textContent = narrow.matches ? (on ? 'Dark' : 'Light') : full;   // phones: short, so the name fits on one line
  }
  const narrow = matchMedia('(max-width:520px)');
  narrow.addEventListener ? narrow.addEventListener('change', setLabel) : narrow.addListener(setLabel);
  function top(){ try{ scrollTo({top:0, behavior:'instant'}); }catch(e){ scrollTo(0, 0); } }
  function swapCopy(toLight){
    document.querySelectorAll('[data-light]').forEach(el=>{
      if(el.dataset.dark == null) el.dataset.dark = el.textContent;
      el.textContent = toLight ? el.dataset.light : el.dataset.dark;
    });
  }
  // The light world's typeface (a Garamond, the type of old engraved books like Dore's Dante) is only
  // fetched when someone crosses over: dark-only visits don't download it.
  let serif = null;
  function loadSerif(){
    if(serif) return serif;
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&display=swap';
    document.head.appendChild(l);
    serif = new Promise(r=>{ l.onload = r; l.onerror = r; })
      .then(()=> document.fonts ? Promise.all(['500 1em "Cormorant Garamond"','italic 500 1em "Cormorant Garamond"','600 1em "Cormorant Garamond"'].map(f=>document.fonts.load(f))) : 0)
      .catch(()=>{});
    return serif;
  }
  function swap(toLight){
    top();
    swapCopy(toLight);
    root.classList.toggle('light', toLight);
    setLabel();
    if(toLight){
      paintSky();
      if(!world3) world3 = build();
      if(world3) world3.show(true);
    } else if(world3) world3.hide();
    if(window.ScrollTrigger) setTimeout(()=>ScrollTrigger.refresh(), 60);
  }

  async function toLight(){
    const font = loadSerif();
    const v = veil('to-light');
    if(reduce) await play(v, [{opacity:0}, {opacity:1}], {duration:300});
    else {
      // a point of light opens at the centre of the galaxy, pulses once, then floods the screen
      const cover = Math.hypot(innerWidth, innerHeight)/24*1.25;
      await play(v, [{transform:'translate(-50%,-50%) scale(0)', opacity:0}, {transform:'translate(-50%,-50%) scale(1.4)', opacity:1, offset:.45}, {transform:'translate(-50%,-50%) scale(1)', opacity:1}], {duration:800, easing:'ease-out'});
      await play(v, [{transform:'translate(-50%,-50%) scale(1)'}, {transform:`translate(-50%,-50%) scale(${cover})`}], {duration:950, easing:'cubic-bezier(.7,0,.84,0)'});
    }
    await Promise.race([font, wait(1500)]);   // usually already here; never hold the white screen long
    swap(true);
    await wait(120);
    await play(v, [{opacity:1}, {opacity:0}], {duration: reduce ? 300 : 1500, easing:'ease-out'});
    v.remove();
  }
  async function toDark(){
    const v = veil('to-dark');
    const d = Math.hypot(innerWidth, innerHeight)*1.15;
    if(reduce) await play(v, [{opacity:0}, {opacity:1}], {duration:300});
    else await play(v, [{width:d + 'px', height:d + 'px'}, {width:'0px', height:'0px'}], {duration:1100, easing:'cubic-bezier(.6,0,.9,.4)'});   // darkness closes in from the edges
    swap(false);
    await wait(150);
    await play(v, [{opacity:1}, {opacity:0}], {duration: reduce ? 300 : 900, easing:'ease-out'});
    v.remove();
  }
  btn.addEventListener('click', async ()=>{
    if(busy || document.getElementById('intro')) return;   // not while the title screen is still up
    busy = true;
    try{ await (isLight() ? toDark() : toLight()); } finally { busy = false; }
  });
  setLabel();
})();
