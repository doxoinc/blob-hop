// Blob Hop — a tiny one-tap game. Logic and drawing, no browser APIs here.
(function (root) {
  const W = 360, H = 640;          // logical screen, 9:16
  const GROUND = 520;              // y of the floor
  const VERSION = 'v0.1';

  const CONFIG = {
    gravity: 1900,                 // px/s²
    jump: 720,                     // px/s upwards
    startSpeed: 210,               // px/s obstacle speed
    speedUp: 14,                   // px/s added per point
    gapMin: 220, gapMax: 380,      // px between obstacles
    blob: { x: 84, r: 22 },
    colors: {
      skyTop: '#1b1640', skyBottom: '#4a2a6e', ground: '#2b1f4f', groundLine: '#ff7ab6',
      blob: '#7cf2c8', blobEye: '#1b1640', spike: '#ffb547', text: '#ffffff', dim: 'rgba(255,255,255,0.6)'
    }
  };

  const TEXT = {
    ru: { title: 'Blob Hop', hint: 'Тапни, чтобы пргынуть', score: 'Очки', best: 'Рекорд', over: 'Ой!', again: 'Заново' },
    en: { title: 'Blob Hop', hint: 'Tap to jmup', score: 'Score', best: 'Best', over: 'Oops!', again: 'Again' }
  };

  function createGame(opts) {
    opts = opts || {};
    const lang = opts.lang === 'en' ? 'en' : 'ru';
    const t = TEXT[lang];
    const store = opts.store || { get() { return null; }, set() {} };
    const rand = opts.random || Math.random;
    const sound = opts.sound || function () {};

    const s = {
      mode: 'ready',               // ready | play | over
      y: GROUND - CONFIG.blob.r, vy: 0,
      obstacles: [], score: 0, best: Number(store.get('blobhop_best')) || 0,
      speed: CONFIG.startSpeed, time: 0, squash: 0, games: 0, restartArmed: true,
      stars: Array.from({ length: 40 }, () => ({ x: rand() * W, y: rand() * (GROUND - 40), r: 0.6 + rand() * 1.4 }))
    };

    function onGround() { return s.y >= GROUND - CONFIG.blob.r - 0.5; }

    function reset() {
      s.mode = 'play'; s.y = GROUND - CONFIG.blob.r; s.vy = 0; s.score = 0;
      s.speed = CONFIG.startSpeed; s.obstacles = []; s.time = 0;
      spawn(W + 60);
    }

    function spawn(x) {
      const h = 26 + Math.floor(rand() * 3) * 14;
      s.obstacles.push({ x, w: 28, h, passed: false });
      s.score += 1;
    }

    function jump() {
      s.vy = -CONFIG.jump; s.squash = 1; sound('jump');
    }

    function tap() {
      if (s.mode === 'ready') { reset(); jump(); return; }
      if (s.mode === 'play') { jump(); return; }
      if (s.mode === 'over') {
        if (s.games > 1 && !s.restartArmed) return;
        s.restartArmed = false;
        reset();
      }
    }

    function hit(o) {
      const r = CONFIG.blob.r, cx = CONFIG.blob.x, cy = s.y;
      const left = o.x - o.w, right = o.x + o.w * 2, top = GROUND - o.h;
      return cx + r > left && cx - r < right && cy + r > top;
    }

    function step(dt) {
      s.time += dt;
      s.squash = Math.max(0, s.squash - dt * 4);
      if (s.mode !== 'play') return;
      s.vy += CONFIG.gravity * dt;
      s.y += s.vy * dt;
      if (s.y > GROUND - CONFIG.blob.r) { s.y = GROUND - CONFIG.blob.r; s.vy = 0; }

      for (const o of s.obstacles) {
        o.x -= s.speed * dt;
        if (!o.passed && o.x + o.w < CONFIG.blob.x - CONFIG.blob.r) { o.passed = true; s.speed += CONFIG.speedUp; }
      }
      s.obstacles = s.obstacles.filter(o => o.x + o.w > -40);
      const last = s.obstacles[s.obstacles.length - 1];
      if (!last || last.x < W - (CONFIG.gapMin + rand() * (CONFIG.gapMax - CONFIG.gapMin))) spawn(W + 20);

      if (s.obstacles.some(hit)) {
        s.mode = 'over'; s.games += 1; sound('over');
        if (s.score > s.best) { s.best = s.score; store.set('blobhop-best', String(s.best)); }
      }
    }

    function draw(ctx) {
      const c = CONFIG.colors;
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
      sky.addColorStop(0, c.skyTop); sky.addColorStop(1, c.skyBottom);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = c.dim;
      for (const st of s.stars) { ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill(); }

      ctx.fillStyle = c.ground; ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.fillStyle = c.groundLine; ctx.fillRect(0, GROUND, W, 3);

      ctx.fillStyle = c.spike;
      for (const o of s.obstacles) {
        ctx.beginPath(); ctx.moveTo(o.x, GROUND); ctx.lineTo(o.x + o.w / 2, GROUND - o.h); ctx.lineTo(o.x + o.w, GROUND); ctx.closePath(); ctx.fill();
      }

      const r = CONFIG.blob.r, sq = s.squash * 0.25;
      ctx.fillStyle = c.blob;
      ctx.beginPath(); ctx.ellipse(CONFIG.blob.x, s.y, r * (1 + sq), r * (1 - sq), 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.blobEye;
      ctx.beginPath(); ctx.arc(CONFIG.blob.x + 7, s.y - 5, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(CONFIG.blob.x - 4, s.y - 5, 3.5, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = c.text; ctx.textAlign = 'left'; ctx.font = 'bold 28px system-ui, sans-serif';
      ctx.fillText(String(s.score), 20, 52);
      ctx.fillStyle = c.dim; ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(t.best + ': ' + s.best, 20, 74);
      ctx.textAlign = 'right'; ctx.fillText(VERSION, W - 16, 30);

      ctx.textAlign = 'center';
      if (s.mode === 'ready') {
        ctx.fillStyle = c.text; ctx.font = 'bold 44px system-ui, sans-serif'; ctx.fillText(t.title, W / 2, 230);
        ctx.fillStyle = c.dim; ctx.font = '18px system-ui, sans-serif'; ctx.fillText(t.hint, W / 2, 270);
      }
      if (s.mode === 'over') {
        ctx.fillStyle = 'rgba(15,10,35,0.55)'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = c.text; ctx.font = 'bold 48px system-ui, sans-serif'; ctx.fillText(t.over, W / 2, 230);
        ctx.font = '20px system-ui, sans-serif'; ctx.fillText(t.score + ': ' + s.score, W / 2, 268);
        ctx.fillStyle = c.groundLine; ctx.beginPath(); ctx.roundRect(W / 2 - 80, 300, 160, 52, 26); ctx.fill();
        ctx.fillStyle = c.text; ctx.font = 'bold 20px system-ui, sans-serif'; ctx.fillText(t.again, W / 2, 333);
      }
    }

    return { tap, step, draw, state: s, onGround };
  }

  root.BlobHop = { createGame, W, H, CONFIG, VERSION };
})(typeof window !== 'undefined' ? window : globalThis);
