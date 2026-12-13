// Browser glue: canvas sizing, input (tap, mouse, keyboard), sound, saving.
(function () {
  const { createGame, W, H } = window.BlobHop;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const MUTE_KEY = 'blobhop_muted';
  let muted = store.get(MUTE_KEY) === '1';

  /* Sound: tiny synth notes, no files */

  let audio = null;
  function audioContext() {
    try {
      if (!audio) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return null;
        audio = new Context();
      }
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { return null; }
    return audio;
  }

  function tone(type, from, to, duration, volume, delay) {
    const a = audioContext();
    if (!a) return;
    const at = a.currentTime + (delay || 0);
    const osc = a.createOscillator(), gain = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + duration);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain).connect(a.destination);
    osc.start(at); osc.stop(at + duration + 0.02);
  }

  const SOUNDS = {
    jump() { tone('sine', 380, 760, 0.14, 0.12); },
    double() { tone('sine', 560, 1120, 0.14, 0.1); tone('triangle', 840, 1400, 0.1, 0.05, 0.03); },
    land() { tone('sine', 160, 90, 0.08, 0.07); },
    pop() { tone('sine', 900, 1500, 0.06, 0.1); tone('triangle', 1500, 2200, 0.05, 0.05, 0.02); },
    over() { tone('sawtooth', 300, 70, 0.5, 0.07); tone('sine', 200, 60, 0.4, 0.1); },
    best() { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f * 1.01, 0.18, 0.08, 0.15 + i * 0.09)); },
    click() { tone('triangle', 520, 700, 0.06, 0.06); }
  };

  function sound(kind) {
    if (muted || !SOUNDS[kind]) return;
    try { SOUNDS[kind](); } catch (e) { /* no sound */ }
  }

  const lang = (navigator.language || 'ru').toLowerCase().startsWith('ru') ? 'ru' : 'en';
  const game = createGame({ lang, store, sound, muted });

  function toggleMute() {
    muted = !muted;
    store.set(MUTE_KEY, muted ? '1' : '0');
    game.setMuted(muted);
    if (!muted) sound('click');
  }

  /* Screen */

  function resize() {
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = Math.round(W * scale) + 'px';
    canvas.style.height = Math.round(H * scale) + 'px';
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(H * scale * dpr);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  /* Input: a tap or click anywhere, Space / ↑ / W / Enter on a keyboard. Holding jumps higher. */

  function toGame(e) {
    const box = canvas.getBoundingClientRect();
    return { x: (e.clientX - box.left) * W / box.width, y: (e.clientY - box.top) * H / box.height };
  }

  window.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button > 0) return;
    e.preventDefault();
    audioContext();
    const p = toGame(e);
    const button = game.uiAt(p.x, p.y);
    if (button === 'sound') { toggleMute(); return; }
    if (button === 'pause') { game.togglePause(); return; }
    game.press();
  }, { passive: false });
  window.addEventListener('pointerup', () => game.release());
  window.addEventListener('pointercancel', () => game.release());
  // A button let go outside the window never sends pointerup: the jump must not stay held.
  window.addEventListener('pointerout', e => { if (!e.relatedTarget) game.release(); });

  const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW', 'Enter', 'NumpadEnter'];
  const isJump = (code, key) => JUMP_KEYS.includes(code) || key === ' ' || key === 'Spacebar';

  // One place for keys, whether they come to this page or from the site the game is shown in.
  function key(type, code, keyName, repeat) {
    if (isJump(code, keyName)) {
      if (type === 'keyup') { game.release(); return true; }
      if (!repeat) { audioContext(); game.press(); }
      return true;
    }
    if (type !== 'keydown' || repeat) return false;
    // In a dotop post Escape closes the player, as it does on the page around it.
    if (code === 'Escape' && window.parent !== window) { window.parent.postMessage({ type: 'dotop:escape' }, '*'); return true; }
    if (code === 'KeyP' || code === 'Escape') { game.togglePause(); return true; }
    if (code === 'KeyM') { toggleMute(); return true; }
    return false;
  }
  window.addEventListener('keydown', e => { if (key('keydown', e.code, e.key, e.repeat)) e.preventDefault(); });
  window.addEventListener('keyup', e => { if (key('keyup', e.code, e.key, false)) e.preventDefault(); });

  // On dotop the game plays in a frame: keys pressed while the page around it has the focus arrive as messages.
  window.addEventListener('message', e => {
    const data = e.data;
    if (e.source !== window.parent || window.parent === window || !data || data.type !== 'dotop:key') return;
    if (data.event === 'keydown' || data.event === 'keyup') key(data.event, String(data.code || ''), String(data.key || ''), Boolean(data.repeat));
  });

  // Leaving the tab or the game's frame pauses a run instead of losing it.
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.pause(); });
  window.addEventListener('blur', () => { game.release(); game.pause(); });
  try { window.focus(); } catch (e) {}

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
