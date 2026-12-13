// Promo art for Blob Hop: the cover, a wide banner, feature slides, a backdrop and real game screens.
// Open press/index.html; with ?save the pictures are also written next to this file (by the local
// preview server's POST /save). Everything is drawn with the game's own painting (window.BlobHop.paint).
(async function () {
  const { createGame, paint, TEXT } = window.BlobHop;
  const { css, themes } = paint;
  const DISPLAY = '"Unbounded", ' + paint.font;
  const TAU = Math.PI * 2;

  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function seeded(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  function stars(rand, n, w, h) { return Array.from({ length: n }, () => ({ x: rand() * w, y: rand() * h, r: 0.5 + rand() * 1.4, p: rand() * TAU })); }
  function ambient(rand, n, w, h) { return Array.from({ length: n }, () => ({ x: rand() * w, y: rand() * h, r: 3 + rand() * 9, p: rand() * TAU })); }

  function logo(ctx, text, x, y, size, align, angle) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle || 0);
    ctx.font = '900 ' + size + 'px ' + DISPLAY;
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    const width = ctx.measureText(text).width, left = ctx.textAlign === 'center' ? -width / 2 : 0;
    ctx.fillStyle = 'rgba(8,4,26,0.5)'; ctx.fillText(text, size * 0.03, size * 0.09);
    ctx.lineWidth = size * 0.15; ctx.strokeStyle = '#1b1035'; ctx.strokeText(text, 0, 0);
    const g = ctx.createLinearGradient(left, -size * 0.8, left + width, 0);
    g.addColorStop(0, '#7cf2c8'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#ff9ccc');
    ctx.fillStyle = g; ctx.fillText(text, 0, 0);
    ctx.restore();
    return width;
  }

  function caption(ctx, lines, x, y, size, color) {
    ctx.save();
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.font = '900 ' + size + 'px ' + DISPLAY;
    lines.forEach((line, i) => {
      const ly = y + i * size * 1.12;
      ctx.lineWidth = size * 0.16; ctx.strokeStyle = 'rgba(16,8,40,0.85)'; ctx.strokeText(line, x, ly);
      ctx.fillStyle = color || '#ffffff'; ctx.fillText(line, x, ly);
    });
    ctx.restore();
  }

  function subline(ctx, text, x, y, size, align) {
    ctx.save();
    ctx.textAlign = align || 'center';
    ctx.font = '700 ' + size + 'px ' + paint.font;
    ctx.fillStyle = 'rgba(10,6,30,0.55)'; ctx.fillText(text, x + 2, y + 3);
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillText(text, x, y);
    ctx.restore();
  }

  function chip(ctx, text, x, y, size, bg, fg) {
    ctx.save();
    ctx.font = '800 ' + size + 'px ' + paint.font;
    const w = ctx.measureText(text).width + size * 1.6, h = size * 2;
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(x, y - h / 2, w, h, h / 2); ctx.fill();
    ctx.fillStyle = fg; ctx.textBaseline = 'middle'; ctx.fillText(text, x + size * 0.8, y + 1);
    ctx.restore();
    return w;
  }

  function sparkle(ctx, x, y, r, color) {
    ctx.save();
    ctx.fillStyle = color || '#fff6d6';
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
    ctx.restore();
  }

  function ring(ctx, x, y, r, color, width) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  }

  function trail(ctx, points) {
    for (const [x, y, r, a] of points) {
      ctx.strokeStyle = css([124, 242, 200], a); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
      ctx.fillStyle = css([124, 242, 200], a * 0.2); ctx.fill();
      ctx.fillStyle = css([255, 255, 255], a * 0.8);
      ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, Math.max(0.6, r * 0.25), 0, TAU); ctx.fill();
    }
  }

  function path(ctx, points, color) {
    ctx.save();
    ctx.setLineDash([2, 5]); ctx.lineCap = 'round'; ctx.lineWidth = 2; ctx.strokeStyle = color;
    ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    ctx.restore();
  }

  // A scene in game units on a 1080×1350 picture: 360×450 units, the floor at 313 (y 940 on the picture).
  function tallScene(themeIndex, seed, draw) {
    const c = canvas(1080, 1350), ctx = c.getContext('2d'), rand = seeded(seed), th = themes[themeIndex];
    const ground = 313;
    ctx.save(); ctx.scale(3, 3);
    paint.sky(ctx, th, { w: 360, ground, time: 1.3, stars: stars(rand, 70, 360, ground - 70), ambient: ambient(rand, 9, 360, ground), moon: { x: 300, y: 58, r: 22 } });
    paint.land(ctx, th, { w: 360, h: 450, ground, farX: seed * 37, nearX: seed * 91, groundX: seed * 7 });
    draw(ctx, ground, th);
    ctx.restore();
    return { c, ctx, th };
  }

  /* 1. Cover: everything that matters sits in the middle (the feed shows it tall, the post page wide). */
  function cover() {
    const { c, ctx } = tallScene(0, 11, (ctx, ground) => {
      paint.urchin(ctx, 52, 196, 13, 0.5);
      paint.spikes(ctx, 238, [{ dx: 0, w: 24, h: 30 }, { dx: 22, w: 24, h: 44 }, { dx: 44, w: 24, h: 30 }], ground);
      paint.bubble(ctx, 98, 238, 11); paint.bubble(ctx, 76, 270, 8); paint.bubble(ctx, 262, 208, 12); paint.bubble(ctx, 292, 240, 8);
      trail(ctx, [[134, 292, 5, 0.8], [118, 300, 4, 0.6], [104, 304, 3, 0.45], [146, 304, 3, 0.7]]);
      paint.blob(ctx, 180, 268, 34, { vy: -300, grounded: false, ground });
      sparkle(ctx, 248, 168, 5); sparkle(ctx, 112, 196, 4); sparkle(ctx, 300, 132, 3, '#ffd0e6');
    });
    logo(ctx, 'Blob', 540, 450, 158, 'center', -0.04);
    logo(ctx, 'Hop', 560, 600, 158, 'center', -0.04);
    sparkle(ctx, 800, 340, 22); sparkle(ctx, 286, 540, 14, '#ffd0e6');
    return c;
  }

  /* 2–4. Feature slides: a caption on top, the scene under it. */
  function slideDouble() {
    const { c, ctx } = tallScene(1, 23, (ctx, ground, th) => {
      paint.spikes(ctx, 150, [{ dx: 0, w: 24, h: 30 }, { dx: 22, w: 24, h: 44 }], ground);
      paint.spikes(ctx, 236, [{ dx: 0, w: 24, h: 36 }, { dx: 22, w: 24, h: 24 }, { dx: 44, w: 24, h: 44 }], ground);
      path(ctx, [[60, 291], [82, 255], [108, 236], [132, 232], [150, 238], [170, 214], [196, 200], [220, 200]], css(th.line, 0.85));
      ring(ctx, 150, 252, 16, css([124, 242, 200], 0.9), 2.5);
      ring(ctx, 150, 252, 26, css([124, 242, 200], 0.4), 1.5);
      trail(ctx, [[140, 262, 4, 0.8], [160, 266, 3, 0.7], [150, 274, 5, 0.6], [132, 270, 3, 0.5]]);
      paint.bubble(ctx, 262, 190, 11); paint.bubble(ctx, 296, 214, 9);
      paint.blob(ctx, 222, 200, 30, { vy: -380, grounded: false, ground });
    });
    caption(ctx, ['Двойной', 'прыжок'], 540, 310, 80);
    subline(ctx, 'Тапни ещё раз прямо в воздухе', 540, 452, 34);
    return c;
  }

  function slideBubbles() {
    const { c, ctx } = tallScene(2, 37, (ctx, ground) => {
      const arc = [[96, 262], [128, 228], [164, 212], [200, 214], [236, 232], [268, 264]];
      arc.forEach(([x, y], i) => { if (i !== 2) paint.bubble(ctx, x, y, 11); });
      ring(ctx, 164, 212, 20, 'rgba(255,255,255,0.9)', 2.2);
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.fillStyle = 'rgba(190,240,255,0.9)'; ctx.beginPath(); ctx.arc(164 + Math.cos(a) * 30, 212 + Math.sin(a) * 30, 2, 0, TAU); ctx.fill(); }
      paint.spikes(ctx, 154, [{ dx: 0, w: 24, h: 36 }, { dx: 22, w: 24, h: 24 }], ground);
      trail(ctx, [[132, 236, 4, 0.8], [118, 246, 3, 0.6], [124, 258, 5, 0.5]]);
      paint.blob(ctx, 160, 222, 30, { vy: -200, grounded: false, ground });
      ctx.font = '800 20px ' + paint.font; ctx.textAlign = 'center';
      ctx.fillStyle = '#ffcf5a'; ctx.fillText('+3', 236, 200);
      ctx.fillStyle = '#ffffff'; ctx.fillText('+2', 106, 208);
    });
    caption(ctx, ['Лови', 'пузыри'], 540, 310, 80);
    ctx.save();
    ctx.translate(540, 450);
    ctx.fillStyle = '#ffcf5a'; ctx.beginPath(); ctx.roundRect(-150, -34, 300, 68, 34); ctx.fill();
    ctx.fillStyle = '#2a1a05'; ctx.font = '900 36px ' + DISPLAY; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Комбо ×4', 0, 2);
    ctx.restore();
    return c;
  }

  function slideUrchins() {
    const { c, ctx } = tallScene(3, 51, (ctx, ground) => {
      paint.urchin(ctx, 176, 222, 15, 0.9, ground);
      paint.urchin(ctx, 290, 277, 15, 0.2, ground);
      [146, 176, 206].forEach(x => paint.bubble(ctx, x, 287, 10));
      paint.blob(ctx, 112, 291, 22, { grounded: true, ground });
      ctx.save();
      ctx.font = '800 15px ' + paint.font; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillText('пройди под', 176, 196);
      ctx.fillText('перепрыгни', 290, 248);
      ctx.restore();
    });
    caption(ctx, ['Обходи', 'ежей'], 540, 310, 80);
    subline(ctx, 'Под высоким не прыгай', 540, 452, 34);
    return c;
  }

  /* 5. A wide banner, 1232×706 (the size of an update's capsule). */
  function banner() {
    const c = canvas(1232, 706), ctx = c.getContext('2d'), rand = seeded(5), th = themes[0];
    const ground = 300;
    ctx.save(); ctx.scale(2, 2);
    paint.sky(ctx, th, { w: 616, ground, time: 2, stars: stars(rand, 90, 616, ground - 60), ambient: ambient(rand, 12, 616, ground), moon: { x: 560, y: 62, r: 24 } });
    paint.land(ctx, th, { w: 616, h: 353, ground, farX: 300, nearX: 520, groundX: 20 });
    paint.spikes(ctx, 468, [{ dx: 0, w: 24, h: 30 }, { dx: 22, w: 24, h: 44 }], ground);
    paint.urchin(ctx, 572, 186, 14, 0.6, ground);
    paint.bubble(ctx, 388, 196, 11); paint.bubble(ctx, 424, 170, 11); paint.bubble(ctx, 520, 190, 9);
    path(ctx, [[372, 278], [396, 236], [424, 214], [452, 206], [480, 210], [508, 228]], css(th.line, 0.7));
    trail(ctx, [[436, 238], [420, 246], [428, 256]].map(([x, y], i) => [x, y, 4 - i, 0.8 - i * 0.15]));
    paint.blob(ctx, 462, 214, 34, { vy: -420, grounded: false, ground });
    ctx.restore();
    // The left half darkens a little under the words.
    const shade = ctx.createLinearGradient(0, 0, 720, 0);
    shade.addColorStop(0, 'rgba(14,8,40,0.55)'); shade.addColorStop(1, 'rgba(14,8,40,0)');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, 720, 600);
    logo(ctx, 'Blob Hop', 76, 268, 112, 'left', -0.03);
    subline(ctx, 'Прыгай. Лови пузыри. Не лопни.', 80, 350, 34, 'left');
    let x = 80;
    x += chip(ctx, 'Бесплатно', x, 430, 22, '#7cf2c8', '#10302a') + 14;
    x += chip(ctx, 'В браузере', x, 430, 22, 'rgba(255,255,255,0.16)', '#ffffff') + 14;
    chip(ctx, 'Тап или пробел', x, 430, 22, 'rgba(255,255,255,0.16)', '#ffffff');
    sparkle(ctx, 640, 150, 14); sparkle(ctx, 90, 120, 9, '#ffd0e6');
    return c;
  }

  /* 6. A backdrop for the whole post page: the night sky with bubbles, no ground. */
  function backdrop() {
    const c = canvas(1080, 1920), ctx = c.getContext('2d'), rand = seeded(77), th = themes[0];
    ctx.save(); ctx.scale(3, 3);
    paint.sky(ctx, th, { w: 360, ground: 640, time: 0.4, stars: stars(rand, 120, 360, 640), ambient: ambient(rand, 26, 360, 640), moon: { x: 290, y: 96, r: 30 } });
    ctx.restore();
    const fade = ctx.createLinearGradient(0, 900, 0, 1920);
    fade.addColorStop(0, 'rgba(14,10,36,0)'); fade.addColorStop(1, 'rgba(14,10,36,0.85)');
    ctx.fillStyle = fade; ctx.fillRect(0, 0, 1080, 1920);
    return c;
  }

  /* 7. Real game screens, 1080×1920, staged in the game itself. */
  function gameShot(stage) {
    const c = canvas(1080, 1920), ctx = c.getContext('2d');
    const game = createGame({ lang: 'ru', random: seeded(stage.seed || 3) });
    stage(game, game.state);
    ctx.setTransform(3, 0, 0, 3, 0, 0);
    game.draw(ctx);
    return c;
  }

  function particle(s, kind, x, y, o) {
    o = o || {};
    s.particles.push({ kind, x, y, vx: 0, vy: 0, g: 0, r: o.r || 3, life: o.life || 0.5, max: o.max || 0.8, color: o.color || [255, 255, 255], text: o.text || '', spin: o.spin || 0, a: o.a || 0 });
  }

  function shotPlay() {
    return gameShot((game, s) => {
      game.press(); game.release();
      s.time = 3.1; s.score = 14; s.best = 31; s.combo = 2; s.streak = 5; s.speed = 300;
      s.y = 420; s.vy = -260; s.grounded = false; s.squash = 0;
      s.obstacles = [{ type: 'spikes', x: 70, w: 70, spikes: [{ dx: 0, w: 24, h: 35 }, { dx: 22, w: 24, h: 46 }, { dx: 44, w: 24, h: 24 }], passed: false },
        { type: 'spikes', x: 318, w: 24, spikes: [{ dx: 0, w: 24, h: 35 }], passed: false }];
      s.bubbles = [{ x: 145, y: 396, p: 0 }, { x: 185, y: 428, p: 1.6 }];
      particle(s, 'ring', 105, 404, { r: 14, life: 0.5, max: 0.8 });
      particle(s, 'text', 108, 376, { text: '+2', color: [255, 207, 90], life: 0.7 });
      [[66, 430, 4], [52, 444, 3], [60, 456, 5], [40, 452, 2.5]].forEach(([x, y, r], i) => particle(s, 'bubble', x, y, { r, color: [124, 242, 200], life: 0.5 - i * 0.08, max: 0.5 }));
    });
  }

  function shotUrchins() {
    return gameShot((game, s) => {
      game.press(); game.release();
      s.time = 5.4; s.score = 27; s.best = 31; s.combo = 1; s.speed = 360;
      s.theme = 1; s.themeFrom = 1; s.themeMix = 1;
      s.y = 498; s.vy = 0; s.grounded = true;
      s.obstacles = [{ type: 'orb', x: 150, r: 15, high: true, baseY: 400, bob: 14, phase: 0.2, passed: false },
        { type: 'orb', x: 286, r: 15, high: false, baseY: 484, bob: 7, phase: 1.4, passed: false }];
      s.bubbles = [{ x: 150, y: 494, p: 0 }, { x: 180, y: 494, p: 1 }];
      particle(s, 'ring', 120, 492, { r: 12, life: 0.4, max: 0.8 });
      particle(s, 'text', 122, 462, { text: '+1', life: 0.7 });
    });
  }

  function shotRecord() {
    return gameShot((game, s) => {
      game.press(); game.release();
      s.time = 9.2; s.score = 42; s.best = 42; s.newBest = true;
      s.theme = 2; s.themeFrom = 2; s.themeMix = 1;
      s.mode = 'over'; s.overT = 1.4; s.y = 470;
      s.obstacles = [{ type: 'spikes', x: 96, w: 46, spikes: [{ dx: 0, w: 24, h: 46 }, { dx: 22, w: 24, h: 35 }], passed: false }];
      const colors = [[255, 122, 182], [255, 207, 90], [124, 242, 200], [130, 200, 255]];
      const rand = seeded(9);
      for (let i = 0; i < 46; i++) particle(s, 'confetti', 20 + rand() * 320, 40 + rand() * 520, { r: 3 + rand() * 3, color: colors[i % 4], life: 1.2, max: 1.6, a: rand() * TAU });
      for (let i = 0; i < 12; i++) particle(s, 'bubble', 60 + rand() * 70, 420 + rand() * 80, { r: 3 + rand() * 6, color: [124, 242, 200], life: 0.5, max: 0.9 });
    });
  }

  function shotTitle() {
    return gameShot((game, s) => {
      s.time = 0.35; s.best = 31; s.y = 470; s.vy = -150; s.grounded = false;
    });
  }

  await document.fonts.load('900 80px "Unbounded"');
  const pictures = [
    ['cover.png', cover()], ['slide-double.png', slideDouble()], ['slide-bubbles.png', slideBubbles()], ['slide-urchins.png', slideUrchins()],
    ['banner.png', banner()], ['backdrop.png', backdrop()],
    ['shot-title.png', shotTitle()], ['shot-play.png', shotPlay()], ['shot-urchins.png', shotUrchins()], ['shot-record.png', shotRecord()]
  ];
  const out = document.getElementById('out');
  for (const [name, c] of pictures) {
    const figure = document.createElement('figure');
    const img = new Image(); img.src = c.toDataURL('image/png'); img.alt = name;
    const label = document.createElement('figcaption'); label.textContent = name + ' · ' + c.width + '×' + c.height;
    figure.append(img, label); out.append(figure);
  }
  window.promo = pictures;
  if (location.search.includes('save')) {
    for (const [name, c] of pictures) {
      const blob = await new Promise(resolve => c.toBlob(resolve, 'image/png'));
      await fetch('/save?name=' + name, { method: 'POST', body: blob });
    }
  }
  document.getElementById('state').textContent = 'Готово: ' + pictures.length + (location.search.includes('save') ? ', сохранено' : '');
})();
