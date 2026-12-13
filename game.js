// Blob Hop — a one-tap game about a jelly blob that hops over spikes, dodges urchins and catches bubbles.
// Logic and drawing only, no browser APIs here: the tests run it in Node (tests/game.test.js).
(function (root) {
  const W = 360, H = 640;          // logical screen, 9:16
  const GROUND = 520;              // y of the floor
  const VERSION = 'v0.2';
  const BEST_KEY = 'blobhop_best';
  const OLD_BEST_KEYS = ['blobhop-best'];
  const TAU = Math.PI * 2;
  const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  const CONFIG = {
    gravity: 1900,                 // px/s²
    holdGravity: 0.62,             // share of gravity while the jump is held on the way up
    jump: 700,                     // px/s upwards from the ground
    airJump: 620,                  // the one jump in the air
    buffer: 0.12,                  // s: a press just before landing jumps on landing
    startSpeed: 220, speedUp: 6, maxSpeed: 520,
    blob: { x: 90, r: 22 },
    bubble: 11,
    restartDelay: 0.55,            // s after a crash before a press restarts
    themeEvery: 15                 // points between sky changes
  };

  const THEMES = [
    { top: '#1b1640', bottom: '#4a2a6e', far: '#2c2160', near: '#3a2870', ground: '#251a48', line: '#ff7ab6', glow: '#ffd0e6' },
    { top: '#0c2140', bottom: '#1d5f86', far: '#173c66', near: '#1f4f7a', ground: '#132a48', line: '#6fe7ff', glow: '#d2f7ff' },
    { top: '#2a0f33', bottom: '#b2416a', far: '#5a1f4f', near: '#76285a', ground: '#2e1232', line: '#ffcf5a', glow: '#ffecb8' },
    { top: '#0d2420', bottom: '#2a7a63', far: '#164238', near: '#1d5547', ground: '#10291f', line: '#a6ff7a', glow: '#e2ffd2' }
  ];

  const MINT = [124, 242, 200], WHITE = [255, 255, 255], GOLD = [255, 207, 90], PINK = [255, 122, 182], SKY = [130, 200, 255];

  const TEXT = {
    ru: {
      title: 'Blob Hop', hint: 'Тапни или нажми пробел',
      tips: ['Ещё тап в воздухе — двойной прыжок', 'Держи дольше — прыжок выше', 'Лови пузыри, обходи ежей'],
      score: 'Очки', best: 'Рекорд', over: 'Ой!', again: 'Заново', againHint: 'Пробел или тап',
      newBest: 'Новый рекорд!', paused: 'Пауза', resume: 'Тапни или нажми пробел', combo: 'Комбо'
    },
    en: {
      title: 'Blob Hop', hint: 'Tap or press Space',
      tips: ['Tap again in the air to double jump', 'Hold to jump higher', 'Catch bubbles, dodge urchins'],
      score: 'Score', best: 'Best', over: 'Oops!', again: 'Again', againHint: 'Space or tap',
      newBest: 'New best!', paused: 'Paused', resume: 'Tap or press Space', combo: 'Combo'
    }
  };

  function hex(color) { const n = parseInt(color.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  const THEME_RGB = THEMES.map(theme => Object.fromEntries(Object.entries(theme).map(([key, value]) => [key, hex(value)])));
  function css(c, a) { const rgb = c.map(Math.round).join(','); return a === undefined ? 'rgb(' + rgb + ')' : 'rgba(' + rgb + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; }
  function ease(k) { return k * k * (3 - 2 * k); }

  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    const ex = ax + dx * t - px, ey = ay + dy * t - py;
    return Math.sqrt(ex * ex + ey * ey);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* Painting: the pieces of the picture, also used for the promo art (press/). Sizes are in game units. */

  function paintSky(ctx, c, o) {
    const w = o.w, ground = o.ground, time = o.time || 0;
    const sky = ctx.createLinearGradient(0, 0, 0, ground);
    sky.addColorStop(0, css(c.top)); sky.addColorStop(1, css(c.bottom));
    ctx.fillStyle = sky; ctx.fillRect(-20, -20, w + 40, ground + 20);
    for (const st of o.stars || []) {
      ctx.fillStyle = css(WHITE, 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(time * 2 + st.p)));
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, TAU); ctx.fill();
    }
    if (o.moon !== false) {
      const mx = o.moon ? o.moon.x : w - 82, my = o.moon ? o.moon.y : 128, mr = o.moon && o.moon.r ? o.moon.r : 26;
      const halo = ctx.createRadialGradient(mx, my, mr * 0.25, mx, my, mr * 4.6);
      halo.addColorStop(0, css(c.glow, 0.35)); halo.addColorStop(1, css(c.glow, 0));
      ctx.fillStyle = halo; ctx.fillRect(mx - mr * 4.6, my - mr * 4.6, mr * 9.2, mr * 9.2);
      ctx.fillStyle = css(c.glow, 0.9); ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
      ctx.fillStyle = css(c.top, 0.14);
      ctx.beginPath(); ctx.arc(mx - mr * 0.3, my - mr * 0.2, mr * 0.23, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + mr * 0.35, my + mr * 0.3, mr * 0.15, 0, TAU); ctx.fill();
    }
    for (const b of o.ambient || []) {
      const x = b.x + Math.sin(time * 1.3 + b.p) * 6;
      ctx.strokeStyle = css(WHITE, 0.14); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, b.y, b.r, 0, TAU); ctx.stroke();
      ctx.fillStyle = css(WHITE, 0.2);
      ctx.beginPath(); ctx.arc(x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.25, 0, TAU); ctx.fill();
    }
  }

  function hillPath(ctx, w, ground, offset, base, amp, freq) {
    ctx.beginPath(); ctx.moveTo(-20, ground);
    for (let x = -20; x <= w + 20; x += 10) {
      const u = (x + offset) * freq;
      ctx.lineTo(x, base - amp * (0.55 + 0.45 * Math.sin(u)) - amp * 0.25 * Math.sin(u * 2.7 + 1));
    }
    ctx.lineTo(w + 20, ground); ctx.closePath();
  }

  function paintLand(ctx, c, o) {
    const w = o.w, h = o.h, ground = o.ground;
    hillPath(ctx, w, ground, o.farX || 0, ground - 60, 90, 0.012); ctx.fillStyle = css(c.far); ctx.fill();
    hillPath(ctx, w, ground, o.nearX || 0, ground - 10, 60, 0.02); ctx.fillStyle = css(c.near); ctx.fill();
    ctx.fillStyle = css(c.ground); ctx.fillRect(-20, ground, w + 40, h - ground + 20);
    ctx.fillStyle = css(c.near, 0.6);
    const off = (o.groundX || 0) % 48;
    for (let x = -off - 48; x < w + 48; x += 48) {
      ctx.beginPath(); ctx.ellipse(x + 12, ground + 26, 10, 3, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + 36, ground + 60, 14, 4, 0, 0, TAU); ctx.fill();
    }
    const glow = ctx.createLinearGradient(0, ground - 16, 0, ground + 2);
    glow.addColorStop(0, css(c.line, 0)); glow.addColorStop(1, css(c.line, 0.32));
    ctx.fillStyle = glow; ctx.fillRect(-20, ground - 16, w + 40, 18);
    ctx.fillStyle = css(c.line); ctx.fillRect(-20, ground, w + 40, 3);
  }

  function paintBubble(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.6, 'rgba(160,230,255,0.18)'); g.addColorStop(1, 'rgba(160,230,255,0.5)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(220,250,255,0.85)'; ctx.lineWidth = Math.max(1.5, r * 0.13); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.28, r * 0.16, -0.6, 0, TAU); ctx.fill();
  }

  // spikes: [{ dx, w, h }] from x along the ground.
  function paintSpikes(ctx, x, spikes, ground) {
    const width = spikes.reduce((most, spike) => Math.max(most, spike.dx + spike.w), 0);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(x + width / 2, ground + 3, width / 2 + 4, 4, 0, 0, TAU); ctx.fill();
    for (const spike of spikes) {
      const x0 = x + spike.dx, tx = x0 + spike.w / 2, ty = ground - spike.h;
      const g = ctx.createLinearGradient(0, ty, 0, ground);
      g.addColorStop(0, '#ffe38f'); g.addColorStop(1, '#ff8a3d');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x0, ground); ctx.lineTo(tx, ty); ctx.lineTo(x0 + spike.w, ground); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(x0 + spike.w * 0.17, ground); ctx.lineTo(tx, ty + 4); ctx.lineTo(tx - 1, ground); ctx.closePath(); ctx.fill();
    }
  }

  function paintUrchin(ctx, x, y, r, turn, ground) {
    if (ground !== undefined) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(x, ground + 3, r * 0.93, r * 0.2, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#ff5f7e';
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = turn + i * Math.PI / 12, len = i % 2 ? r * 0.95 : r * 1.45;
      const px = x + Math.cos(a) * len, py = y + Math.sin(a) * len;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    const k = r / 15;
    const body = ctx.createRadialGradient(x - 4 * k, y - 5 * k, 2 * k, x, y, r);
    body.addColorStop(0, '#ffb3c2'); body.addColorStop(1, '#e2345c');
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    for (const ex of [-6, 3]) {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + ex * k, y - k, 3.8 * k, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2a0d1c'; ctx.beginPath(); ctx.arc(x + (ex - 1.4) * k, y - 0.5 * k, 2 * k, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = '#2a0d1c'; ctx.lineWidth = 1.8 * k; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 10 * k, y - 7 * k); ctx.lineTo(x - 3 * k, y - 5 * k); ctx.moveTo(x + 7 * k, y - 7 * k); ctx.lineTo(x + k, y - 5 * k); ctx.stroke();
  }

  // The blob, centre (x, y), radius r. look: vy, squash, time, grounded, blink; ground — where its shadow falls.
  function paintBlob(ctx, x, y, r, look) {
    look = look || {};
    const vy = look.vy || 0, squash = look.squash || 0, time = look.time || 0, grounded = look.grounded !== false;
    const k0 = r / 22;
    if (look.ground !== undefined) {
      const air = look.ground - r - y, near = Math.max(0.25, 1 - air / (220 * k0));
      ctx.fillStyle = css([0, 0, 0], 0.28 * near);
      ctx.beginPath(); ctx.ellipse(x, look.ground + 2 * k0, r * 1.1 * near, 5 * k0 * near, 0, 0, TAU); ctx.fill();
    }
    const stretch = Math.max(-0.22, Math.min(0.28, -vy / 1500));
    const wobble = grounded ? Math.sin(time * 7) * 0.035 : 0;
    const k = squash * 0.35;
    ctx.save();
    ctx.translate(x, y + r);   // squash around the feet, so the blob stays on the floor
    ctx.rotate(grounded ? 0 : Math.max(-0.25, Math.min(0.25, vy / 3000)));
    ctx.scale((1 - stretch * 0.55 + k + wobble) * k0, (1 + stretch - k - wobble) * k0);
    ctx.translate(0, -22);
    const R = 22;
    const glow = ctx.createRadialGradient(0, 0, R * 0.6, 0, 0, R * 1.8);
    glow.addColorStop(0, 'rgba(124,242,200,0.25)'); glow.addColorStop(1, 'rgba(124,242,200,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, R * 1.8, 0, TAU); ctx.fill();
    const body = ctx.createRadialGradient(-7, -9, 3, 0, 0, R * 1.15);
    body.addColorStop(0, '#dafff1'); body.addColorStop(0.45, '#7cf2c8'); body.addColorStop(1, '#2fbf98');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -R);
    ctx.bezierCurveTo(R * 0.75, -R, R * 1.05, -R * 0.2, R, R * 0.45);
    ctx.bezierCurveTo(R * 0.9, R * 1.15, -R * 0.9, R * 1.15, -R, R * 0.45);
    ctx.bezierCurveTo(-R * 1.05, -R * 0.2, -R * 0.75, -R, 0, -R);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-9, -11, 6, 3.4, -0.6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-14, -4, 1.6, 0, TAU); ctx.fill();
    const open = look.blink ? 0.15 : 1, gaze = Math.max(-2, Math.min(2, vy / 300));
    for (const ex of [1, 12]) {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(ex, -5, 4.6, 5.4 * open, 0, 0, TAU); ctx.fill();
      if (open > 0.5) {
        ctx.fillStyle = '#1b1640'; ctx.beginPath(); ctx.arc(ex + 1.5, -5 + gaze, 2.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + 2.4, -6.2 + gaze, 0.9, 0, TAU); ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(255,105,170,0.62)';
    ctx.beginPath(); ctx.ellipse(-5, 4, 4, 2.4, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(17, 4, 3.4, 2.2, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#1b1640'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    ctx.beginPath();
    if (grounded) ctx.arc(7, 3, 4, 0.2 * Math.PI, 0.8 * Math.PI);
    else ctx.arc(7, 6, 2.4, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function createGame(opts) {
    opts = opts || {};
    const lang = opts.lang === 'en' ? 'en' : 'ru';
    const t = TEXT[lang];
    const store = opts.store || { get() { return null; }, set() {} };
    const rand = opts.random || Math.random;
    const sound = opts.sound || function () {};
    const R = CONFIG.blob.r, BX = CONFIG.blob.x, FLOOR = GROUND - R;

    // The best score: older versions wrote it under another key, the larger one wins.
    function readBest() {
      let best = 0;
      for (const key of [BEST_KEY].concat(OLD_BEST_KEYS)) best = Math.max(best, Number(store.get(key)) || 0);
      return best;
    }

    const s = {
      mode: 'ready',               // ready | play | over
      paused: false, muted: Boolean(opts.muted),
      y: FLOOR, vy: 0, grounded: true, airJumps: 1, buffer: 0, holding: false, hopT: 0.8,
      obstacles: [], bubbles: [], particles: [],
      score: 0, best: readBest(), newBest: false, streak: 0, combo: 1, games: 0,
      speed: CONFIG.startSpeed, scroll: 70, time: 0, overT: 0, nextGap: 0,
      squash: 0, shake: 0, flash: 0, scorePop: 0, comboPop: 0,
      groundX: 0, farX: 0, nearX: 0, trailT: 0, blinkIn: 2, blinkT: 0,
      theme: 0, themeFrom: 0, themeMix: 1,
      stars: Array.from({ length: 46 }, () => ({ x: rand() * W, y: rand() * (GROUND - 140), r: 0.5 + rand() * 1.4, p: rand() * TAU })),
      ambient: Array.from({ length: 12 }, () => ({ x: rand() * W, y: rand() * GROUND, r: 3 + rand() * 9, v: 12 + rand() * 22, p: rand() * TAU }))
    };

    /* Effects */

    function emit(kind, x, y, o) {
      o = o || {};
      if (s.particles.length > 320) s.particles.shift();
      const life = o.life || 0.6;
      s.particles.push({ kind, x, y, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0, r: o.r || 3, life, max: life, color: o.color || WHITE, text: o.text || '', spin: o.spin || 0, a: rand() * TAU });
    }

    function burst(kind, x, y, count, o) {
      for (let i = 0; i < count; i++) {
        const angle = rand() * TAU, speed = (o.speed || 120) * (0.4 + rand() * 0.8);
        emit(kind, x, y, {
          vx: Math.cos(angle) * speed + (o.vx || 0), vy: Math.sin(angle) * speed + (o.vy || 0), g: o.g || 0,
          r: (o.r || 3) * (0.6 + rand() * 0.8), life: (o.life || 0.6) * (0.7 + rand() * 0.6), color: o.color
        });
      }
    }

    function dust(count, power) {
      for (let i = 0; i < count; i++) {
        emit('dot', BX + (rand() - 0.5) * 30, GROUND - 2, {
          vx: (rand() - 0.5) * 140 * power - s.scroll * 0.3, vy: -40 - rand() * 90 * power, g: 420,
          r: 2 + rand() * 3, life: 0.35 + rand() * 0.3, color: [230, 220, 255]
        });
      }
    }

    function setTheme(index) {
      if (index === s.theme) return;
      s.themeFrom = s.theme; s.theme = index; s.themeMix = 0;
    }

    /* The blob */

    function groundJump() {
      s.vy = -CONFIG.jump; s.grounded = false; s.squash = -0.6;
      dust(7, 1); sound('jump');
    }

    function airJump() {
      s.vy = -CONFIG.airJump; s.airJumps -= 1; s.squash = -0.5;
      emit('ring', BX, s.y + R * 0.6, { r: 10, life: 0.35, color: MINT });
      burst('bubble', BX, s.y + R * 0.5, 6, { speed: 90, vy: 60, r: 4, life: 0.6, color: MINT });
      sound('double');
    }

    function land(impact) {
      const k = Math.min(1, impact / 900);
      if (k < 0.25) return;
      s.squash = 0.9 * k;
      dust(Math.round(4 + 6 * k), k);
      if (s.mode === 'play') sound('land');
    }

    /* The world */

    function rightOf(o) { return o.type === 'orb' ? o.x + o.r : o.x + o.w; }
    function orbY(o) { return o.baseY + Math.sin(s.time * 2.4 + o.phase) * o.bob; }
    function bubbleY(b) { return b.y + Math.sin(s.time * 3 + b.p) * 4; }

    function addBubble(x, y) { s.bubbles.push({ x, y, p: rand() * TAU, taken: false, missed: false }); }

    function spawnObstacle(x) {
      let o;
      if (s.score >= 6 && rand() < 0.24) {
        // An urchin: a low one is jumped over, under a high one the blob stays on the ground.
        const high = rand() < 0.5;
        o = { type: 'orb', x: x + 15, r: 15, high, baseY: high ? GROUND - 120 : GROUND - 36, bob: high ? 14 : 7, phase: rand() * TAU, passed: false };
      } else {
        const most = s.score < 4 ? 1 : s.score < 14 ? 2 : 3;
        const count = 1 + Math.floor(rand() * most);
        const spikes = [];
        let w = 0;
        for (let i = 0; i < count; i++) { spikes.push({ dx: w, w: 24, h: 24 + Math.floor(rand() * 3) * 11 }); w += 22; }
        o = { type: 'spikes', x, w: w + 2, spikes, passed: false };
      }
      s.obstacles.push(o);
      s.nextGap = 180 + s.speed * 0.5 + rand() * 170;
      placeBubbles(o);
    }

    function placeBubbles(o) {
      const mid = o.type === 'orb' ? o.x : o.x + o.w / 2;
      const roll = rand();
      if (o.type === 'orb' && o.high) {
        if (roll < 0.7) for (let i = -1; i <= 1; i++) addBubble(mid + i * 30, GROUND - 26);
      } else if (roll < 0.55) {
        addBubble(mid - 40, GROUND - 92); addBubble(mid, GROUND - 124); addBubble(mid + 40, GROUND - 92);
      } else if (roll < 0.75 && s.score >= 3) {
        addBubble(rightOf(o) + s.nextGap * 0.5, GROUND - 225);
      }
    }

    function hits(o) {
      if (o.type === 'orb') return Math.hypot(o.x - BX, orbY(o) - s.y) < R * 0.8 + o.r * 1.15;
      for (const spike of o.spikes) {
        const x0 = o.x + spike.dx, tx = x0 + spike.w / 2, ty = GROUND - spike.h;
        if (segDist(BX, s.y, x0, GROUND, tx, ty) < R * 0.8 || segDist(BX, s.y, tx, ty, x0 + spike.w, GROUND) < R * 0.8) return true;
      }
      return false;
    }

    function addPoints(n) { s.score += n; s.scorePop = 1; }

    function takeBubble(b, y) {
      b.taken = true;
      s.streak += 1;
      const combo = Math.min(4, 1 + Math.floor(s.streak / 4));
      if (combo > s.combo) s.comboPop = 1;
      s.combo = combo;
      addPoints(combo);
      emit('ring', b.x, y, { r: 12, life: 0.3, color: WHITE });
      burst('dot', b.x, y, 8, { speed: 140, r: 2.2, life: 0.4, color: [190, 240, 255] });
      emit('text', b.x, y - 14, { vy: -60, life: 0.8, text: '+' + combo, color: combo > 1 ? GOLD : WHITE });
      sound('pop');
    }

    function start() {
      s.mode = 'play'; s.paused = false;
      s.y = FLOOR; s.vy = 0; s.grounded = true; s.airJumps = 1; s.buffer = 0;
      s.obstacles = []; s.bubbles = [];
      s.score = 0; s.streak = 0; s.combo = 1; s.newBest = false; s.overT = 0;
      s.speed = CONFIG.startSpeed;
      setTheme(0);
      spawnObstacle(W + 80);
    }

    function crash() {
      s.mode = 'over'; s.overT = 0; s.games += 1; s.holding = false; s.buffer = 0;
      s.shake = 1; s.flash = 0.7;
      burst('bubble', BX, s.y, 22, { speed: 260, r: 6, life: 0.9, g: -60, color: MINT });
      burst('dot', BX, s.y, 14, { speed: 200, r: 3, life: 0.6, g: 300, color: [200, 255, 235] });
      emit('ring', BX, s.y, { r: 16, life: 0.45, color: MINT });
      sound('over');
      if (s.score > s.best) {
        s.best = s.score; s.newBest = true;
        store.set(BEST_KEY, String(s.best));
        const colors = [PINK, GOLD, MINT, SKY];
        for (let i = 0; i < 40; i++) {
          emit('confetti', W / 2 + (rand() - 0.5) * 200, 150, {
            vx: (rand() - 0.5) * 260, vy: -120 - rand() * 220, g: 380, r: 3 + rand() * 3,
            life: 1.6 + rand() * 0.8, spin: (rand() - 0.5) * 12, color: colors[i % 4]
          });
        }
        sound('best');
      }
    }

    /* Input */

    function press() {
      if (s.paused) { s.paused = false; return; }
      s.holding = true;
      if (s.mode === 'ready') { start(); groundJump(); return; }
      if (s.mode === 'play') {
        if (s.grounded) groundJump();
        else if (s.airJumps > 0) airJump();
        else s.buffer = CONFIG.buffer;
        return;
      }
      if (s.overT >= CONFIG.restartDelay) { start(); sound('click'); }
    }

    function release() { s.holding = false; }
    function pause() { if (s.mode === 'play') { s.paused = true; s.holding = false; } }
    function togglePause() { if (s.paused) s.paused = false; else pause(); }
    function setMuted(muted) { s.muted = Boolean(muted); }

    // The round buttons at the top right, in game coordinates.
    function uiAt(x, y) {
      if (Math.hypot(x - (W - 28), y - 30) < 24) return 'sound';
      if (s.mode === 'play' && Math.hypot(x - (W - 72), y - 30) < 22) return 'pause';
      return null;
    }

    /* Time */

    function step(dt) {
      dt = Math.max(0, Math.min(0.05, dt || 0));
      if (s.paused) return;
      s.time += dt;
      s.squash += (0 - s.squash) * Math.min(1, dt * 10);
      s.shake = Math.max(0, s.shake - dt * 2.5);
      s.flash = Math.max(0, s.flash - dt * 3);
      s.scorePop = Math.max(0, s.scorePop - dt * 4);
      s.comboPop = Math.max(0, s.comboPop - dt * 3);
      s.themeMix = Math.min(1, s.themeMix + dt / 1.6);
      s.blinkIn -= dt;
      if (s.blinkIn <= 0) { s.blinkT = 0.14; s.blinkIn = 1.8 + rand() * 2.6; }
      s.blinkT = Math.max(0, s.blinkT - dt);

      const target = s.mode === 'play' ? s.speed : s.mode === 'ready' ? 70 : 0;
      s.scroll += (target - s.scroll) * Math.min(1, dt * (s.mode === 'over' ? 3 : 6));
      s.groundX += s.scroll * dt; s.farX += s.scroll * 0.12 * dt; s.nearX += s.scroll * 0.35 * dt;

      for (const b of s.ambient) {
        b.y -= b.v * dt; b.x -= s.scroll * 0.08 * dt;
        if (b.y < -20) { b.y = GROUND + 10; b.x = rand() * W; }
        if (b.x < -20) b.x += W + 40;
      }
      for (const p of s.particles) {
        p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.kind === 'bubble') p.vx *= 1 - Math.min(1, dt * 2);
      }
      s.particles = s.particles.filter(p => p.life > 0);

      if (s.mode === 'over') { s.overT += dt; return; }

      // On the title screen the blob hops by itself now and then.
      if (s.mode === 'ready' && s.grounded) {
        s.hopT -= dt;
        if (s.hopT <= 0) { s.vy = -360; s.grounded = false; s.hopT = 1.2 + rand() * 0.8; }
      }
      if (!s.grounded) {
        s.vy += CONFIG.gravity * (s.holding && s.vy < 0 && s.mode === 'play' ? CONFIG.holdGravity : 1) * dt;
        s.y += s.vy * dt;
        if (s.y >= FLOOR) {
          const impact = s.vy;
          s.y = FLOOR; s.vy = 0; s.grounded = true; s.airJumps = 1;
          land(impact);
          if (s.buffer > 0 && s.mode === 'play') { s.buffer = 0; groundJump(); }
        }
      }
      s.buffer = Math.max(0, s.buffer - dt);
      if (s.mode !== 'play') return;

      if (!s.grounded) {
        s.trailT -= dt;
        if (s.trailT <= 0) {
          s.trailT = 0.05;
          emit('bubble', BX - R * 0.6, s.y + (rand() - 0.5) * R, { vx: -s.speed * 0.5, vy: -20, r: 2 + rand() * 3, life: 0.5, color: MINT });
        }
      }

      const dx = s.speed * dt;
      for (const o of s.obstacles) {
        o.x -= dx;
        if (!o.passed && rightOf(o) < BX - R) {
          o.passed = true;
          addPoints(1);
          s.speed = Math.min(CONFIG.maxSpeed, s.speed + CONFIG.speedUp);
        }
      }
      s.obstacles = s.obstacles.filter(o => rightOf(o) > -60);
      for (const b of s.bubbles) {
        b.x -= dx;
        if (b.taken) continue;
        const y = bubbleY(b);
        if (Math.hypot(b.x - BX, y - s.y) < R + CONFIG.bubble) takeBubble(b, y);
        else if (!b.missed && b.x < BX - R - CONFIG.bubble) { b.missed = true; s.streak = 0; s.combo = 1; }
      }
      s.bubbles = s.bubbles.filter(b => !b.taken && b.x > -30);

      const last = s.obstacles[s.obstacles.length - 1];
      if (!last || rightOf(last) < W - s.nextGap) spawnObstacle(W + 30);
      setTheme(Math.floor(s.score / CONFIG.themeEvery) % THEMES.length);
      if (s.obstacles.some(hits)) crash();
    }

    /* Drawing */

    function themeNow() {
      const a = THEME_RGB[s.themeFrom], b = THEME_RGB[s.theme], k = ease(s.themeMix), out = {};
      for (const key in b) out[key] = a[key].map((v, i) => v + (b[key][i] - v) * k);
      return out;
    }

    function drawSky(ctx, c) { paintSky(ctx, c, { w: W, ground: GROUND, time: s.time, stars: s.stars, ambient: s.ambient }); }
    function drawLand(ctx, c) { paintLand(ctx, c, { w: W, h: H, ground: GROUND, farX: s.farX, nearX: s.nearX, groundX: s.groundX }); }
    function drawObstacles(ctx) {
      for (const o of s.obstacles) {
        if (o.type === 'spikes') paintSpikes(ctx, o.x, o.spikes, GROUND);
        else paintUrchin(ctx, o.x, orbY(o), o.r, s.time * 2 + o.phase, GROUND);
      }
    }
    function drawBlob(ctx) {
      paintBlob(ctx, BX, s.y, R, { vy: s.vy, squash: s.squash, time: s.time, grounded: s.grounded, blink: s.blinkT > 0, ground: GROUND });
    }

    function drawParticles(ctx, front) {
      for (const p of s.particles) {
        if ((p.kind === 'text' || p.kind === 'confetti') !== front) continue;
        const k = Math.max(0, p.life / p.max);
        if (p.kind === 'dot') {
          ctx.fillStyle = css(p.color, k * 0.9);
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + 0.5 * k), 0, TAU); ctx.fill();
        } else if (p.kind === 'bubble') {
          ctx.strokeStyle = css(p.color, 0.85 * k); ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.stroke();
          ctx.fillStyle = css(p.color, 0.18 * k); ctx.fill();
          ctx.fillStyle = css(WHITE, 0.8 * k);
          ctx.beginPath(); ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, Math.max(0.6, p.r * 0.25), 0, TAU); ctx.fill();
        } else if (p.kind === 'ring') {
          ctx.strokeStyle = css(p.color, k); ctx.lineWidth = 3 * k + 0.5;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r + (1 - k) * 34, 0, TAU); ctx.stroke();
        } else if (p.kind === 'text') {
          ctx.fillStyle = css(p.color, Math.min(1, k * 1.6)); ctx.font = '800 18px ' + FONT; ctx.textAlign = 'center';
          ctx.fillText(p.text, p.x, p.y);
        } else if (p.kind === 'confetti') {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a + p.spin * (p.max - p.life));
          ctx.fillStyle = css(p.color, Math.min(1, k * 2)); ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
          ctx.restore();
        }
      }
    }

    function iconButton(ctx, x, y, kind) {
      ctx.fillStyle = css(WHITE, 0.14); ctx.beginPath(); ctx.arc(x, y, 17, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      if (kind === 'pause') {
        ctx.fillRect(x - 6, y - 7, 4, 14); ctx.fillRect(x + 2, y - 7, 4, 14);
        return;
      }
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 4); ctx.lineTo(x - 5, y - 4); ctx.lineTo(x, y - 9); ctx.lineTo(x, y + 9); ctx.lineTo(x - 5, y + 4); ctx.lineTo(x - 9, y + 4);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      if (s.muted) { ctx.moveTo(x + 4, y - 4); ctx.lineTo(x + 10, y + 4); ctx.moveTo(x + 10, y - 4); ctx.lineTo(x + 4, y + 4); }
      else { ctx.arc(x + 1, y, 5, -0.9, 0.9); ctx.moveTo(x + 1 + Math.cos(-0.9) * 9, y + Math.sin(-0.9) * 9); ctx.arc(x + 1, y, 9, -0.9, 0.9); }
      ctx.stroke();
    }

    function drawHud(ctx) {
      ctx.textAlign = 'center';
      if (s.mode !== 'ready') {
        const grow = 1 + s.scorePop * 0.25;
        ctx.save(); ctx.translate(W / 2, 62); ctx.scale(grow, grow);
        ctx.font = '800 46px ' + FONT;
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillText(String(s.score), 0, 3);
        ctx.fillStyle = '#fff'; ctx.fillText(String(s.score), 0, 0);
        ctx.restore();
        // Past the old best the line counts along with the score, in gold.
        const beating = s.mode === 'play' && s.score > s.best && s.best > 0;
        ctx.font = '600 13px ' + FONT; ctx.fillStyle = beating ? css(GOLD) : css(WHITE, 0.65);
        ctx.fillText(t.best + ': ' + Math.max(s.best, s.score), W / 2, 84);
        if (s.combo > 1 && s.mode === 'play') {
          const grow2 = 1 + s.comboPop * 0.3;
          ctx.save(); ctx.translate(W / 2, 110); ctx.scale(grow2, grow2);
          ctx.fillStyle = css(GOLD); roundRect(ctx, -46, -13, 92, 26, 13); ctx.fill();
          ctx.fillStyle = '#2a1a05'; ctx.font = '800 14px ' + FONT; ctx.fillText(t.combo + ' ×' + s.combo, 0, 5);
          ctx.restore();
        }
      }
      iconButton(ctx, W - 28, 30, 'sound');
      if (s.mode === 'play') iconButton(ctx, W - 72, 30, 'pause');
      ctx.textAlign = 'right'; ctx.font = '500 11px ' + FONT; ctx.fillStyle = css(WHITE, 0.35);
      ctx.fillText(VERSION, W - 12, H - 12);
    }

    function drawReady(ctx) {
      ctx.textAlign = 'center';
      ctx.save();
      ctx.translate(W / 2, 190 + Math.sin(s.time * 2.2) * 6);
      ctx.rotate(Math.sin(s.time * 1.4) * 0.03);
      ctx.font = '900 58px ' + FONT;
      ctx.lineJoin = 'round'; ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(20,10,40,0.55)';
      ctx.strokeText(t.title, 0, 0);
      const g = ctx.createLinearGradient(-120, -40, 120, 10);
      g.addColorStop(0, '#7cf2c8'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#ff9ccc');
      ctx.fillStyle = g; ctx.fillText(t.title, 0, 0);
      ctx.restore();
      ctx.font = '700 18px ' + FONT; ctx.fillStyle = css(WHITE, 0.72 + 0.28 * Math.sin(s.time * 4));
      ctx.fillText(t.hint, W / 2, 246);
      ctx.font = '500 13px ' + FONT; ctx.fillStyle = css(WHITE, 0.65);
      t.tips.forEach((tip, i) => ctx.fillText(tip, W / 2, 290 + i * 21));
      if (s.best > 0) {
        ctx.font = '700 14px ' + FONT; ctx.fillStyle = css(GOLD);
        ctx.fillText('★ ' + t.best + ': ' + s.best, W / 2, 372);
      }
    }

    function drawOver(ctx, c) {
      const k = Math.min(1, s.overT / 0.35), e = 1 - Math.pow(1 - k, 3);
      ctx.fillStyle = 'rgba(12,8,30,' + (0.5 * e).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.globalAlpha = e; ctx.translate(0, (1 - e) * 40);
      const px = 40, py = 180, pw = 280, ph = 260;
      ctx.fillStyle = 'rgba(32,22,66,0.92)'; roundRect(ctx, px, py, pw, ph, 26); ctx.fill();
      ctx.strokeStyle = css(c.line, 0.6); ctx.lineWidth = 2; ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff'; ctx.font = '900 44px ' + FONT; ctx.fillText(t.over, W / 2, py + 58);
      ctx.fillStyle = css(WHITE, 0.6); ctx.font = '600 13px ' + FONT; ctx.fillText(t.score.toUpperCase(), W / 2, py + 92);
      ctx.fillStyle = '#fff'; ctx.font = '800 40px ' + FONT; ctx.fillText(String(s.score), W / 2, py + 132);
      ctx.fillStyle = s.newBest ? css(GOLD) : css(WHITE, 0.6); ctx.font = '700 14px ' + FONT;
      ctx.fillText(s.newBest ? '★ ' + t.newBest : t.best + ': ' + s.best, W / 2, py + 158);
      const armed = s.overT >= CONFIG.restartDelay, grow = armed ? 1 + Math.sin(s.time * 6) * 0.04 : 1;
      ctx.save(); ctx.translate(W / 2, py + 202); ctx.scale(grow, grow);
      ctx.fillStyle = css(c.line, armed ? 1 : 0.4); roundRect(ctx, -90, -26, 180, 52, 26); ctx.fill();
      ctx.fillStyle = '#1b1640'; ctx.font = '800 20px ' + FONT; ctx.fillText(t.again, 0, 7);
      ctx.restore();
      ctx.fillStyle = css(WHITE, 0.5); ctx.font = '500 12px ' + FONT; ctx.fillText(t.againHint, W / 2, py + 246);
      ctx.restore();
    }

    function drawPause(ctx) {
      ctx.fillStyle = 'rgba(12,8,30,0.6)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff'; ctx.font = '900 40px ' + FONT; ctx.fillText(t.paused, W / 2, 280);
      ctx.fillStyle = css(WHITE, 0.7); ctx.font = '600 15px ' + FONT; ctx.fillText(t.resume, W / 2, 316);
    }

    function draw(ctx) {
      const c = themeNow();
      ctx.save();
      if (s.shake > 0) {
        const m = s.shake * s.shake * 9;
        ctx.translate(Math.sin(s.time * 83) * m, Math.cos(s.time * 71) * m);
      }
      drawSky(ctx, c);
      drawLand(ctx, c);
      for (const b of s.bubbles) paintBubble(ctx, b.x, bubbleY(b), CONFIG.bubble * (1 + Math.sin(s.time * 5 + b.p) * 0.06));
      drawObstacles(ctx);
      drawParticles(ctx, false);
      if (s.mode !== 'over') drawBlob(ctx);
      drawParticles(ctx, true);
      ctx.restore();
      drawHud(ctx);
      if (s.mode === 'ready') drawReady(ctx);
      if (s.mode === 'over') drawOver(ctx, c);
      if (s.paused) drawPause(ctx);
      if (s.flash > 0) { ctx.fillStyle = css(WHITE, s.flash * 0.5); ctx.fillRect(0, 0, W, H); }
    }

    return { press, tap: press, release, pause, togglePause, setMuted, uiAt, step, draw, state: s, onGround: () => s.grounded };
  }

  const paint = { sky: paintSky, land: paintLand, bubble: paintBubble, spikes: paintSpikes, urchin: paintUrchin, blob: paintBlob, themes: THEME_RGB, css, font: FONT };
  root.BlobHop = { createGame, W, H, GROUND, CONFIG, VERSION, BEST_KEY, TEXT, paint };
})(typeof window !== 'undefined' ? window : globalThis);
