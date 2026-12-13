const test = require('node:test');
const assert = require('node:assert');
require('../game.js');

const { createGame, CONFIG, BEST_KEY } = globalThis.BlobHop;

function memoryStore(initial) {
  const data = Object.assign({}, initial);
  return { data, get: key => (key in data ? data[key] : null), set: (key, value) => { data[key] = value; } };
}

function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function run(game, seconds) {
  for (let i = 0; i < Math.round(seconds * 60); i++) game.step(1 / 60);
}

// Standing still: the first spikes come and the run ends.
function crash(game) {
  for (let i = 0; i < 60 * 20 && game.state.mode === 'play'; i++) game.step(1 / 60);
  assert.equal(game.state.mode, 'over');
}

test('the run restarts after every crash, not just the first two', () => {
  const game = createGame({ random: seeded(1) });
  game.press(); game.release();
  for (let round = 0; round < 6; round++) {
    crash(game);
    game.press(); game.release();
    assert.equal(game.state.mode, 'over', 'a press right after the crash is ignored');
    run(game, CONFIG.restartDelay + 0.05);
    game.press(); game.release();
    assert.equal(game.state.mode, 'play', `restart #${round + 1}`);
    assert.equal(game.state.score, 0);
  }
});

test('points come for passing an obstacle, not for its appearing', () => {
  const game = createGame({ random: seeded(2) });
  game.press(); game.release();
  assert.equal(game.state.score, 0);
  game.state.obstacles[0].x = CONFIG.blob.x - 120;
  game.step(1 / 60);
  assert.equal(game.state.score, 1);
  assert.ok(game.state.speed > CONFIG.startSpeed);
});

test('one double jump in the air, then a press waits for the landing', () => {
  const game = createGame({ random: seeded(3) });
  game.press(); game.release();
  assert.equal(game.state.vy, -CONFIG.jump);
  run(game, 0.1);
  game.press(); game.release();
  assert.equal(game.state.vy, -CONFIG.airJump);
  assert.equal(game.state.airJumps, 0);
  run(game, 0.05);
  const vy = game.state.vy;
  game.press(); game.release();
  assert.equal(game.state.vy, vy);
  assert.ok(game.state.buffer > 0);
});

test('holding the jump goes higher than a tap', () => {
  function peak(hold) {
    const game = createGame({ random: seeded(4) });
    game.press();
    if (!hold) game.release();
    let top = game.state.y;
    for (let i = 0; i < 60; i++) { game.step(1 / 60); top = Math.min(top, game.state.y); }
    return top;
  }
  assert.ok(peak(true) < peak(false) - 40);
});

test('the best score is read from the old key and saved under one key', () => {
  const store = memoryStore({ 'blobhop-best': '7' });
  const game = createGame({ random: seeded(5), store });
  assert.equal(game.state.best, 7);
  game.press(); game.release();
  game.state.score = 9;
  crash(game);
  assert.ok(game.state.newBest);
  assert.equal(store.data[BEST_KEY], String(game.state.best));
  assert.equal(createGame({ store }).state.best, game.state.best);
});

test('a bubble adds points and the combo grows with a streak', () => {
  const game = createGame({ random: seeded(6) });
  game.press(); game.release();
  game.state.obstacles = [];
  game.state.nextGap = 1e9;
  for (let i = 0; i < 8; i++) {
    game.state.bubbles.push({ x: CONFIG.blob.x, y: game.state.y, p: -Math.PI / 2, taken: false, missed: false });
    game.step(1 / 60);
  }
  assert.equal(game.state.streak, 8);
  assert.equal(game.state.combo, 3);
  assert.equal(game.state.score, 1 + 1 + 1 + 2 + 2 + 2 + 2 + 3);
});

test('pause stops the world and a press only resumes', () => {
  const game = createGame({ random: seeded(7) });
  game.press(); game.release();
  run(game, 0.6);
  game.pause();
  const x = game.state.obstacles[0].x, y = game.state.y;
  run(game, 1);
  assert.equal(game.state.obstacles[0].x, x);
  assert.equal(game.state.y, y);
  game.press(); game.release();
  assert.equal(game.state.paused, false);
  assert.equal(game.state.y, y);
});
