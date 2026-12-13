// Browser glue: canvas sizing, input, sound, saving.
(function () {
  const { createGame, W, H } = window.BlobHop;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let audio = null;

  function sound(kind) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'triangle';
      o.frequency.value = kind === 'jump' ? 520 : 160;
      g.gain.setValueAtTime(0.12, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + (kind === 'jump' ? 0.12 : 0.4));
      o.connect(g).connect(audio.destination);
      o.start(); o.stop(audio.currentTime + 0.4);
    } catch (e) { /* no sound */ }
  }

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const lang = (navigator.language || 'ru').toLowerCase().startsWith('ru') ? 'ru' : 'en';
  const game = createGame({ lang, store, sound });

  function resize() {
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = Math.round(W * scale) + 'px';
    canvas.style.height = Math.round(H * scale) + 'px';
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(H * scale * dpr);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  const press = e => { e.preventDefault(); game.tap(); };
  canvas.addEventListener('pointerdown', press);
  window.addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'ArrowUp') press(e); });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.step(dt);
    game.draw(ctx);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
