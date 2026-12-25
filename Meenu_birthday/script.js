/* ==========================================================================
   HAPPY BIRTHDAY, DADI MA — 26th December
   Vanilla JavaScript · Canvas magic · Countdown · Lightbox
   Organized into small, self-contained modules for easy editing.
   ========================================================================== */
(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     0. SHARED HELPERS & DEVICE AWARENESS
     ------------------------------------------------------------------------ */
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;

  const reducedMotion = () => motionQuery.matches;
  const isSmallScreen = () => window.innerWidth < 640;
  const random = (min, max) => min + Math.random() * (max - min);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

  /** Deterministic PRNG so the tree keeps the same shape after resizing. */
  function mulberry32(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Resize a canvas to CSS pixels at a capped device pixel ratio. */
  function fitCanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width, height };
  }

  /** Draw a small four-pointed golden sparkle. */
  function drawSparkle(ctx, x, y, size, color, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.quadraticCurveTo(x + size * 0.18, y - size * 0.18, x + size, y);
    ctx.quadraticCurveTo(x + size * 0.18, y + size * 0.18, x, y + size);
    ctx.quadraticCurveTo(x - size * 0.18, y + size * 0.18, x - size, y);
    ctx.quadraticCurveTo(x - size * 0.18, y - size * 0.18, x, y - size);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     0B. MIDNIGHT LOCK (12:00 AM IST) — front-page countdown overlay
     Uses online IST time (with offset) so device clock drift doesn't matter.
     ------------------------------------------------------------------------ */
  const PREVIEW_UNLOCK = false; // Set true to test the unlocked page anytime.

  const lockOverlay = document.getElementById('birthday-lock-overlay');
  const lockContent = document.getElementById('birthday-content');
  const lockDays = document.getElementById('lock-days');
  const lockHours = document.getElementById('lock-hours');
  const lockMins = document.getElementById('lock-mins');
  const lockSecs = document.getElementById('lock-secs');
  const lockNow = document.getElementById('lock-now');

  // Target unlock timestamp: 12:00 AM IST on December 26, 2026.
  const LOCK_TARGET_MS = new Date('2026-12-26T00:00:00+05:30').getTime();
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

  function pad2(n) {
    return String(Math.max(0, n)).padStart(2, '0');
  }

  function formatISTDateTime(ms) {
    // Format the given epoch ms as IST date/time (independent of visitor timezone).
    const ist = new Date(ms + IST_OFFSET_MS);
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const dayName = days[ist.getUTCDay()];
    const day = ist.getUTCDate();
    const month = months[ist.getUTCMonth()];
    const year = ist.getUTCFullYear();
    let h = ist.getUTCHours();
    const m = pad2(ist.getUTCMinutes());
    const s = pad2(ist.getUTCSeconds());
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${dayName}, ${day} ${month} ${year}, ${h}:${m}:${s} ${ampm} IST`;
  }

  function setLockCountdown(msLeft) {
    const total = Math.max(0, Math.floor(msLeft / 1000));
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (lockDays) lockDays.textContent = pad2(days);
    if (lockHours) lockHours.textContent = pad2(hours);
    if (lockMins) lockMins.textContent = pad2(mins);
    if (lockSecs) lockSecs.textContent = pad2(secs);
  }

  function unlockBirthdaySite() {
    document.body.classList.remove('is-locked');
    if (lockContent) lockContent.setAttribute('aria-hidden', 'false');
    if (lockOverlay) {
      lockOverlay.classList.add('is-unlocking');
      lockOverlay.setAttribute('aria-hidden', 'true');
    }
  }

  async function fetchOnlineTimeMs() {
    // Primary: time.now (CORS-enabled JSON). Uses unixtime (seconds) or datetime.
    try {
      const res = await fetch('https://time.now/developer/api/time?timezone=Asia/Kolkata', {
        cache: 'no-store',
        mode: 'cors'
      });
      if (!res.ok) throw new Error('time.now HTTP ' + res.status);
      const data = await res.json();
      if (typeof data.unixtime === 'number') return data.unixtime * 1000;
      if (data.datetime) {
        const ms = Date.parse(data.datetime);
        if (Number.isFinite(ms)) return ms;
      }
    } catch (_) {
      // fall through to backup
    }

    // Backup: worldclock.com
    try {
      const res = await fetch('https://www.worldclock.com/?wc_api=time&tz=Asia/Kolkata', {
        cache: 'no-store',
        mode: 'cors'
      });
      if (!res.ok) throw new Error('worldclock HTTP ' + res.status);
      const data = await res.json();
      // Common shapes: { unixtime: <sec> } or { utc_unixtime: <sec> }
      if (typeof data.unixtime === 'number') return data.unixtime * 1000;
      if (typeof data.utc_unixtime === 'number') return data.utc_unixtime * 1000;
      if (data.datetime) {
        const ms = Date.parse(data.datetime);
        if (Number.isFinite(ms)) return ms;
      }
    } catch (_) {
      // fall through to local fallback
    }

    // Final fallback: device clock.
    return Date.now();
  }

  async function startMidnightLock() {
    if (!lockOverlay || !lockContent) return;

    if (PREVIEW_UNLOCK) {
      setLockCountdown(0);
      if (lockNow) lockNow.textContent = formatISTDateTime(Date.now());
      unlockBirthdaySite();
      return;
    }

    // Show an immediate local estimate so the UI isn't empty while fetching.
    let timeOffset = 0;
    const syncedNow = () => Date.now() + timeOffset;

    function tick() {
      const nowMs = syncedNow();
      if (lockNow) lockNow.textContent = formatISTDateTime(nowMs);

      const remaining = LOCK_TARGET_MS - nowMs;
      if (remaining <= 0) {
        setLockCountdown(0);
        unlockBirthdaySite();
        return true;
      }
      setLockCountdown(remaining);
      return false;
    }

    // Initial tick (local estimate); HTML/CSS already keep the page locked by default.
    if (tick()) return;

    // Fetch real-world IST time once, compute offset, then keep ticking locally.
    const serverTimeMs = await fetchOnlineTimeMs();
    timeOffset = serverTimeMs - Date.now();

    if (tick()) return;

    const intervalId = window.setInterval(() => {
      if (tick()) window.clearInterval(intervalId);
    }, 1000);
  }

  startMidnightLock();

  /* ------------------------------------------------------------------------
     1. WINTER NIGHT SKY — stars, snow / starlight dust & orbiting golden mote
     ------------------------------------------------------------------------ */
  const skyCanvas = document.getElementById('sky-canvas');
  let sky = fitCanvas(skyCanvas);
  let stars = [];
  let flakes = [];
  let skyFrame = null;
  let lastSkyTime = 0;

  function seedSky() {
    const starCount = isSmallScreen() ? 40 : 85;
    const flakeCount = reducedMotion() ? 0 : (isSmallScreen() ? 22 : 58);

    stars = Array.from({ length: starCount }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: random(0.5, 1.7),
      phase: random(0, Math.PI * 2),
      speed: random(0.6, 2.2),
    }));

    flakes = Array.from({ length: flakeCount }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: random(0.7, 2.6),
      vy: random(0.008, 0.032),
      vx: random(-0.006, 0.006),
      phase: random(0, Math.PI * 2),
      golden: Math.random() < 0.35,
    }));
  }

  /** Golden snitch-inspired mote: a tiny winged orb drifting on a Lissajous path. */
  function drawOrbitingMote(ctx, w, h, t) {
    const x = w * 0.76 + Math.sin(t * 0.32) * w * 0.14;
    const y = h * 0.24 + Math.cos(t * 0.48) * h * 0.09;
    const wing = Math.sin(t * 14) * 0.35;

    // Faint trail of starlight dust behind the mote
    for (let i = 1; i <= 7; i++) {
      const px = w * 0.76 + Math.sin((t - i * 0.06) * 0.32) * w * 0.14;
      const py = h * 0.24 + Math.cos((t - i * 0.06) * 0.48) * h * 0.09;
      ctx.beginPath();
      ctx.arc(px, py, 2.2 - i * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 224, 150, ${0.32 - i * 0.04})`;
      ctx.fill();
    }

    // Translucent fluttering wings
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = 'rgba(255, 240, 200, 0.75)';
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.scale(dir, 1);
      ctx.rotate(wing);
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.quadraticCurveTo(14, -10, 26, -4);
      ctx.quadraticCurveTo(18, 4, 2, 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Glowing golden core
    const halo = ctx.createRadialGradient(x, y, 0, x, y, 28);
    halo.addColorStop(0, 'rgba(255, 232, 165, 0.9)');
    halo.addColorStop(0.35, 'rgba(233, 197, 120, 0.38)');
    halo.addColorStop(1, 'rgba(233, 197, 120, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, 28, 0, Math.PI * 2);
    ctx.fill();

    drawSparkle(ctx, x, y, 6, '#fff6d8', 0.95);
  }

  function drawSky(timeMs) {
    const { ctx, width: w, height: h } = sky;
    const t = timeMs / 1000;
    ctx.clearRect(0, 0, w, h);

    // Twinkling stars
    for (const s of stars) {
      const alpha = reducedMotion() ? 0.6 : 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 246, 224, ${alpha})`;
      ctx.fill();
    }

    // Drifting winter snowflakes + warm golden starlight dust
    for (const f of flakes) {
      const px = f.x * w + Math.sin(t * 0.7 + f.phase) * 9;
      const py = f.y * h;
      ctx.beginPath();
      ctx.arc(px, py, f.r, 0, Math.PI * 2);
      ctx.fillStyle = f.golden
        ? `rgba(255, 216, 138, ${0.35 + 0.3 * Math.sin(t + f.phase)})`
        : 'rgba(246, 244, 255, 0.45)';
      ctx.fill();
    }

    drawOrbitingMote(ctx, w, h, reducedMotion() ? 0 : t);

    if (reducedMotion() || document.hidden) {
      skyFrame = null;
      return;
    }

    // Advance flake positions (normalized so resizing needs no rebuild)
    const dt = Math.min(0.05, (timeMs - (lastSkyTime || timeMs)) / 1000);
    lastSkyTime = timeMs;
    for (const f of flakes) {
      f.y += f.vy * dt * (h / 900);
      f.x += f.vx * dt;
      if (f.y > 1.02) {
        f.y = -0.02;
        f.x = Math.random();
      }
      if (f.x < -0.02) f.x = 1.02;
      if (f.x > 1.02) f.x = -0.02;
    }

    skyFrame = requestAnimationFrame(drawSky);
  }

  function startSky() {
    if (skyFrame !== null) cancelAnimationFrame(skyFrame);
    skyFrame = null;
    lastSkyTime = 0;
    skyFrame = requestAnimationFrame(drawSky);
  }

  /* ------------------------------------------------------------------------
     2. FLOATING CANDLES IN THE SKY (lightweight DOM + CSS animations)
     ------------------------------------------------------------------------ */
  const candleSky = document.getElementById('candle-sky');
  let candleCount = -1;

  function buildFloatingCandles() {
    const target = reducedMotion() ? 0 : (isSmallScreen() ? 5 : 11);
    if (target === candleCount) return;
    candleCount = target;
    candleSky.innerHTML = '';

    for (let i = 0; i < target; i++) {
      const el = document.createElement('div');
      el.className = 'sky-candle';
      el.style.setProperty('--x', `${random(3, 94).toFixed(1)}%`);
      el.style.setProperty('--duration', `${random(18, 32).toFixed(1)}s`);
      el.style.setProperty('--delay', `${(-random(0, 30)).toFixed(1)}s`);
      el.style.setProperty('--opacity', random(0.3, 0.65).toFixed(2));
      el.style.setProperty('--scale', random(0.7, 1.25).toFixed(2));
      el.innerHTML =
        '<span class="sky-candle__halo"></span>' +
        '<span class="sky-candle__flame"></span>' +
        '<span class="sky-candle__body"></span>';
      candleSky.appendChild(el);
    }
  }

  /* ------------------------------------------------------------------------
     3. ENCHANTED GROWING TREE (HTML Canvas)
     Branches grow from trunk to tips, then winter blossoms bloom.
     ------------------------------------------------------------------------ */
  const treeCanvas = document.getElementById('tree-canvas');
  let tree = fitCanvas(treeCanvas);
  let treeSegments = [];
  let treeBlossoms = [];
  let treeSparks = [];
  let treeStart = performance.now();
  let treeFrame = null;
  let treeVisible = true;

  const TREE_DURATION = 3.6; // seconds from seedling to full bloom
  const BLOSSOM_TINTS = ['#ffe8ae', '#fff6dd', '#f0c987', '#f6d5c8', '#e9b7a6'];

  function buildTreeGeometry() {
    const { width: w, height: h } = tree;
    const rand = mulberry32(2612); // 26th December seed
    const maxDepth = isSmallScreen() ? 6 : 7;
    treeSegments = [];
    treeBlossoms = [];

    function grow(x, y, len, angle, depth, thickness) {
      if (depth > maxDepth || len < 3) return;
      const x2 = x + Math.cos(angle) * len;
      const y2 = y + Math.sin(angle) * len;
      const start = depth * 0.34;
      treeSegments.push({
        x1: x, y1: y, x2, y2, depth, thickness,
        start, dur: 0.45,
      });

      // Blossoms settle on the outer twigs
      if (depth >= maxDepth - 1 && rand() < 0.72) {
        treeBlossoms.push({
          x: x2,
          y: y2,
          size: 2.8 + rand() * 3.6,
          bloom: start + 0.38 + rand() * 0.25,
          tint: BLOSSOM_TINTS[Math.floor(rand() * BLOSSOM_TINTS.length)],
          phase: rand() * Math.PI * 2,
        });
      }

      // Two (occasionally three near the base) child branches
      const children = depth < 2 && rand() < 0.3 ? 3 : 2;
      const spread = 0.42 + rand() * 0.2;
      for (let i = 0; i < children; i++) {
        const offset = children === 2
          ? (i === 0 ? -spread : spread)
          : (i - 1) * spread * 0.9;
        const nextAngle = angle + offset + (rand() - 0.5) * 0.16;
        const nextLen = len * (0.68 + rand() * 0.12);
        grow(x2, y2, nextLen, nextAngle, depth + 1, thickness * 0.68);
      }
    }

    const baseLen = Math.min(h * 0.25, w * 0.23);
    grow(w / 2, h - 8, baseLen, -Math.PI / 2, 0, Math.max(4.5, w * 0.015));

    // Drifting sparks around the canopy
    const sparkCount = isSmallScreen() ? 12 : 26;
    treeSparks = Array.from({ length: sparkCount }, () => ({
      x: random(0.14, 0.86),
      y: random(0.12, 0.88),
      size: random(1.2, 3),
      speed: random(0.012, 0.035),
      phase: random(0, Math.PI * 2),
    }));
  }

  function drawBlossom(ctx, b, t) {
    const appear = easeOutCubic((t - b.bloom) / 0.6);
    if (appear <= 0) return;
    const pulse = reducedMotion() ? 1 : 0.9 + 0.12 * Math.sin(t * 2.2 + b.phase);
    const r = b.size * appear * pulse;

    // Soft golden aura behind each blossom
    const glow = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r * 3.4);
    glow.addColorStop(0, 'rgba(255, 226, 155, 0.45)');
    glow.addColorStop(1, 'rgba(255, 226, 155, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 3.4, 0, Math.PI * 2);
    ctx.fill();

    // Five delicate petals
    ctx.fillStyle = b.tint;
    ctx.globalAlpha = appear * 0.92;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + b.phase;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * r * 0.72, b.y + Math.sin(a) * r * 0.72, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e8b45c';
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTree(timeMs) {
    const { ctx, width: w, height: h } = tree;
    const t = reducedMotion() ? TREE_DURATION : clamp((timeMs - treeStart) / 1000, 0, TREE_DURATION);
    ctx.clearRect(0, 0, w, h);

    // Gentle moonlit ground glow
    const ground = ctx.createRadialGradient(w / 2, h - 4, 0, w / 2, h - 4, w * 0.42);
    ground.addColorStop(0, 'rgba(233, 197, 120, 0.18)');
    ground.addColorStop(1, 'rgba(233, 197, 120, 0)');
    ctx.fillStyle = ground;
    ctx.beginPath();
    ctx.ellipse(w / 2, h - 4, w * 0.42, h * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineCap = 'round';
    for (const s of treeSegments) {
      const p = easeOutCubic((t - s.start) / s.dur);
      if (p <= 0) continue;
      const ex = s.x1 + (s.x2 - s.x1) * p;
      const ey = s.y1 + (s.y2 - s.y1) * p;

      ctx.strokeStyle = s.depth < 2 ? '#6d4c33' : (s.depth < 4 ? '#9b7048' : '#c79a5b');
      ctx.lineWidth = Math.max(0.8, s.thickness);
      ctx.shadowColor = 'rgba(255, 214, 130, 0.35)';
      ctx.shadowBlur = s.depth >= 4 ? 10 : 3;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // Blossoms appear after their twigs finish growing
    for (const b of treeBlossoms) drawBlossom(ctx, b, t);

    // Golden sparks floating around the tree
    const sparkAlpha = clamp((t - 1.1) / 1.2, 0, 1);
    if (sparkAlpha > 0) {
      for (const sp of treeSparks) {
        const drift = reducedMotion() ? 0 : t * sp.speed;
        const y = ((sp.y - drift + 1) % 1) * h;
        const x = sp.x * w + (reducedMotion() ? 0 : Math.sin(t * 1.4 + sp.phase) * 12);
        const twinkle = reducedMotion() ? 0.7 : 0.4 + 0.6 * Math.sin(t * 3 + sp.phase);
        drawSparkle(ctx, x, y, sp.size, '#ffe6a8', sparkAlpha * twinkle);
      }
    }

    if (!reducedMotion() && treeVisible) {
      treeFrame = requestAnimationFrame(drawTree);
    } else {
      treeFrame = null;
    }
  }

  function startTree() {
    if (treeFrame !== null) cancelAnimationFrame(treeFrame);
    treeFrame = null;
    treeFrame = requestAnimationFrame(drawTree);
  }

  /* ------------------------------------------------------------------------
     4. WAND-SPARK CURSOR TRAIL (toggleable, throttled & capped)
     ------------------------------------------------------------------------ */
  const sparkCanvas = document.getElementById('spark-canvas');
  const sparkToggle = document.getElementById('spark-toggle');
  let spark = fitCanvas(sparkCanvas);
  let sparks = [];
  let sparkFrame = null;
  let lastPointer = { x: -999, y: -999, time: 0 };

  // Default on desktop, off on touch / small screens / reduced motion
  let sparksEnabled = !reducedMotion() && !coarsePointer && !isSmallScreen();

  function syncSparkToggle() {
    sparkToggle.setAttribute('aria-pressed', String(sparksEnabled));
  }

  function addSparks(x, y, amount) {
    if (!sparksEnabled || reducedMotion()) return;
    const cap = isSmallScreen() ? 35 : 90;
    for (let i = 0; i < amount; i++) {
      if (sparks.length >= cap) sparks.shift();
      sparks.push({
        x: x + random(-5, 5),
        y: y + random(-5, 5),
        vx: random(-0.9, 0.9),
        vy: random(-1.5, -0.2),
        size: random(1.6, 4.6),
        life: 1,
        decay: random(0.018, 0.035),
        star: Math.random() < 0.55,
        color: Math.random() < 0.7 ? '#ffe4a3' : '#fff9e9',
      });
    }
    if (sparkFrame === null) sparkFrame = requestAnimationFrame(updateSparks);
  }

  function updateSparks() {
    const { ctx, width: w, height: h } = spark;
    ctx.clearRect(0, 0, w, h);

    sparks = sparks.filter((p) => p.life > 0);
    for (const p of sparks) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.012; // gentle float then settle
      p.life -= p.decay;
      const alpha = clamp(p.life, 0, 1);
      if (alpha <= 0) continue;
      if (p.star) {
        drawSparkle(ctx, p.x, p.y, p.size * alpha, p.color, alpha);
      } else {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.45 * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    sparks = sparks.filter((p) => p.life > 0);

    if (sparks.length > 0 && !document.hidden) {
      sparkFrame = requestAnimationFrame(updateSparks);
    } else {
      spark.ctx.clearRect(0, 0, w, h);
      sparkFrame = null;
    }
  }

  function handlePointerMove(e) {
    const now = performance.now();
    const x = e.clientX;
    const y = e.clientY;
    const distance = Math.hypot(x - lastPointer.x, y - lastPointer.y);
    if (distance < 16 || now - lastPointer.time < 26) return;
    lastPointer = { x, y, time: now };
    addSparks(x, y, isSmallScreen() ? 1 : 2);
  }

  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  sparkToggle.addEventListener('click', () => {
    sparksEnabled = !sparksEnabled;
    if (!sparksEnabled) {
      sparks = [];
      spark.ctx.clearRect(0, 0, spark.width, spark.height);
    }
    syncSparkToggle();
  });

  /* ------------------------------------------------------------------------
     5. CELEBRATION CONFETTI & SPARKS (HTML Canvas)
     ------------------------------------------------------------------------ */
  const confettiCanvas = document.getElementById('confetti-canvas');
  let confetti = fitCanvas(confettiCanvas);
  let confettiBits = [];
  let confettiFrame = null;
  const CONFETTI_COLORS = ['#ffe4a3', '#e9c578', '#f6ecd7', '#2f6b52', '#8f3040', '#fff9e9'];

  function launchConfetti() {
    if (reducedMotion()) return;
    const { width: w, height: h } = confetti;
    const count = isSmallScreen() ? 90 : 200;

    for (let i = 0; i < count; i++) {
      // Two side cannons plus a soft shower from above
      const origin = i % 3;
      const x = origin === 0 ? w * 0.08 : (origin === 1 ? w * 0.92 : random(0, w));
      const y = origin === 2 ? random(-60, h * 0.15) : h * 0.72;
      const angle = origin === 0
        ? random(-Math.PI * 0.48, -Math.PI * 0.12)
        : (origin === 1 ? random(-Math.PI * 0.88, -Math.PI * 0.52) : random(0, Math.PI * 2));
      const speed = origin === 2 ? random(0.5, 3) : random(5, 13);

      confettiBits.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        w: random(4, 9),
        h: random(6, 14),
        rot: random(0, Math.PI * 2),
        spin: random(-0.18, 0.18),
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        shape: Math.random() < 0.28 ? 'star' : 'ribbon',
        life: 1,
        decay: random(0.0035, 0.007),
      });
    }

    if (confettiFrame === null) confettiFrame = requestAnimationFrame(updateConfetti);
  }

  function updateConfetti() {
    const { ctx, width: w, height: h } = confetti;
    ctx.clearRect(0, 0, w, h);

    confettiBits = confettiBits.filter((p) => p.life > 0 && p.y < h + 40);
    for (const p of confettiBits) {
      p.vx *= 0.992;
      p.vy = p.vy * 0.992 + 0.16; // gravity
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.spin;
      p.life -= p.decay;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = clamp(p.life, 0, 1);
      if (p.shape === 'star') {
        drawSparkle(ctx, 0, 0, p.w * 1.15, p.color, clamp(p.life, 0, 1));
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }

    if (confettiBits.length > 0 && !document.hidden) {
      confettiFrame = requestAnimationFrame(updateConfetti);
    } else {
      confettiBits = [];
      ctx.clearRect(0, 0, w, h);
      confettiFrame = null;
    }
  }

  /* ------------------------------------------------------------------------
     6. CAKE WISH & 3 → 2 → 1 COUNTDOWN
     ------------------------------------------------------------------------ */
  const wishBtn = document.getElementById('wish-btn');
  const wishBtnLabel = document.getElementById('wish-btn-label');
  const wishHint = document.getElementById('wish-hint');
  const countdown = document.getElementById('countdown');
  const countdownNumber = document.getElementById('countdown-number');
  const cake = document.getElementById('cake');
  const letter = document.getElementById('wish-letter');

  let wishBusy = false;
  let wishCast = false;
  const timers = [];

  function later(fn, ms) {
    const id = window.setTimeout(fn, ms);
    timers.push(id);
    return id;
  }

  function showCount(value) {
    countdownNumber.textContent = String(value);
    // Restart the CSS pop animation for each number
    countdownNumber.style.animation = 'none';
    void countdownNumber.offsetWidth;
    countdownNumber.style.animation = '';
  }

  function castWish() {
    if (wishBusy) return;
    wishBusy = true;
    wishBtn.disabled = true;
    wishHint.textContent = 'Counting down… close your eyes and wish, Dadi Ma.';
    countdown.hidden = false;

    const step = reducedMotion() ? 650 : 950;
    showCount(3);
    later(() => showCount(2), step);
    later(() => showCount(1), step * 2);
    later(() => {
      countdown.hidden = true;
      cake.classList.add('blown');
      wishCast = true;
      launchConfetti();
      letter.classList.add('revealed');

      wishBtnLabel.textContent = 'Relight & Wish Again';
      wishBtn.disabled = false;
      wishBusy = false;
      wishHint.textContent = 'Your wish is on its way to the stars ✦';

      later(() => {
        letter.scrollIntoView({
          behavior: reducedMotion() ? 'auto' : 'smooth',
          block: 'center',
        });
      }, 650);
    }, step * 3);
  }

  function relightCandles() {
    cake.classList.remove('blown');
    letter.classList.remove('revealed');
    wishCast = false;
    wishBtnLabel.textContent = 'Make a Wish · Lumos';
    wishHint.textContent = 'Five candles are waiting for your wish, Dadi Ma.';
    cake.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
  }

  wishBtn.addEventListener('click', () => {
    if (wishCast) relightCandles();
    else castWish();
  });

  /* ------------------------------------------------------------------------
     7. SCROLL REVEAL (glowing ink / parchment entrance)
     ------------------------------------------------------------------------ */
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reducedMotion()) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    revealEls.forEach((el) => revealObserver.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // Pause the tree's RAF loop while its section is off-screen
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      treeVisible = entries[0].isIntersecting;
      if (treeVisible && !reducedMotion() && treeFrame === null) startTree();
    }, { threshold: 0.01 }).observe(treeCanvas);
  }

  /* ------------------------------------------------------------------------
     8. 8-PHOTO LIGHTBOX (Next / Previous, Keyboard Arrows, Touch Swipe)
     ------------------------------------------------------------------------ */
  const cards = Array.from(document.querySelectorAll('.photo-card'));
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const lightboxCounter = document.getElementById('lightbox-counter');
  const lightboxClose = document.getElementById('lightbox-close');
  const lightboxPrev = document.getElementById('lightbox-prev');
  const lightboxNext = document.getElementById('lightbox-next');
  const lightboxContent = lightbox.querySelector('.lightbox__content');

  let currentPhoto = 0;
  let lastFocused = null;
  let closeTimer = null;

  function photoData(index) {
    const card = cards[index];
    const img = card.querySelector('img');
    const caption = card.querySelector('.photo-card__caption').textContent.trim();
    return { src: img.currentSrc || img.src, alt: img.alt, caption };
  }

  function renderPhoto(index) {
    currentPhoto = (index + cards.length) % cards.length;
    const data = photoData(currentPhoto);
    lightboxImg.src = data.src;
    lightboxImg.alt = data.alt;
    lightboxCaption.textContent = data.caption;
    lightboxCounter.textContent = `${String(currentPhoto + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
  }

  function openLightbox(index) {
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    lastFocused = document.activeElement;
    renderPhoto(index);
    lightbox.hidden = false;
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => lightbox.classList.add('open'));
    lightboxClose.focus();
  }

  function closeLightbox() {
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    closeTimer = window.setTimeout(() => {
      lightbox.hidden = true;
      closeTimer = null;
    }, 300);
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  }

  cards.forEach((card, index) => {
    card.addEventListener('click', () => openLightbox(index));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLightbox(index);
      }
    });
  });

  lightboxClose.addEventListener('click', closeLightbox);
  lightboxPrev.addEventListener('click', () => renderPhoto(currentPhoto - 1));
  lightboxNext.addEventListener('click', () => renderPhoto(currentPhoto + 1));
  lightbox.querySelector('[data-lightbox-close]').addEventListener('click', closeLightbox);

  document.addEventListener('keydown', (e) => {
    if (lightbox.hidden) return;
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowLeft') renderPhoto(currentPhoto - 1);
    else if (e.key === 'ArrowRight') renderPhoto(currentPhoto + 1);
  });

  // Touch swipe support inside the lightbox
  let touchStart = null;
  lightboxContent.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  }, { passive: true });

  lightboxContent.addEventListener('touchend', (e) => {
    if (!touchStart || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStart.x;
    const dy = e.changedTouches[0].clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      renderPhoto(currentPhoto + (dx < 0 ? 1 : -1));
    }
  }, { passive: true });

  /* Graceful offline placeholder if a network image cannot load */
  const FALLBACK_SVG =
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#1d2852"/><stop offset="1" stop-color="#0b122b"/>' +
      '</linearGradient></defs><rect width="600" height="450" fill="url(#g)"/>' +
      '<text x="300" y="215" text-anchor="middle" font-size="56" fill="#e9c578">✦</text>' +
      '<text x="300" y="265" text-anchor="middle" font-size="22" font-family="Georgia,serif" ' +
      'font-style="italic" fill="#f6ecd7">Replace with your photo</text></svg>'
    );

  cards.forEach((card) => {
    const img = card.querySelector('img');
    img.addEventListener('error', () => {
      if (img.src !== FALLBACK_SVG) img.src = FALLBACK_SVG;
    });
  });

  /* ------------------------------------------------------------------------
     9. RESIZE / VISIBILITY / MOTION-PREFERENCE HANDLING
     ------------------------------------------------------------------------ */
  function handleResize() {
    const progress = clamp((performance.now() - treeStart) / 1000 / TREE_DURATION, 0, 1);

    sky = fitCanvas(skyCanvas);
    spark = fitCanvas(sparkCanvas);
    confetti = fitCanvas(confettiCanvas);
    tree = fitCanvas(treeCanvas);

    seedSky();
    buildTreeGeometry();
    // Preserve how far the tree has already grown
    treeStart = performance.now() - progress * TREE_DURATION * 1000;
    buildFloatingCandles();

    if (!reducedMotion()) {
      startSky();
      if (treeVisible) startTree();
    } else {
      drawSky(0);
      drawTree(0);
    }
  }

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(handleResize, 160);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (skyFrame !== null) cancelAnimationFrame(skyFrame);
      skyFrame = null;
      if (treeFrame !== null) cancelAnimationFrame(treeFrame);
      treeFrame = null;
      if (confettiFrame !== null) cancelAnimationFrame(confettiFrame);
      confettiFrame = null;
    } else {
      if (!reducedMotion()) {
        startSky();
        if (treeVisible) startTree();
        if (confettiBits.length > 0 && confettiFrame === null) {
          confettiFrame = requestAnimationFrame(updateConfetti);
        }
      }
    }
  });

  // React if the user turns on "Reduce Motion" while the page is open
  motionQuery.addEventListener?.('change', () => {
    buildFloatingCandles();
    if (reducedMotion()) {
      sparksEnabled = false;
      syncSparkToggle();
      sparks = [];
      if (skyFrame !== null) cancelAnimationFrame(skyFrame);
      skyFrame = null;
      if (treeFrame !== null) cancelAnimationFrame(treeFrame);
      treeFrame = null;
      drawSky(0);
      drawTree(0);
    } else {
      startSky();
      startTree();
    }
  });

  /* ------------------------------------------------------------------------
     10. INITIALIZE
     ------------------------------------------------------------------------ */
  syncSparkToggle();
  seedSky();
  buildFloatingCandles();
  buildTreeGeometry();
  startSky();
  startTree();
})();
