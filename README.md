# Blob Hop

A one-tap browser game: a jelly blob hops over spikes, dodges urchins and catches bubbles.
Play it at <https://doxoinc.github.io/blob-hop/>.

<p>
  <img src="press/shot-title.png" width="200" alt="Title screen">
  <img src="press/shot-play.png" width="200" alt="Jumping over spikes for bubbles">
  <img src="press/shot-urchins.png" width="200" alt="Urchins">
  <img src="press/shot-record.png" width="200" alt="A new best">
</p>

## Controls

- Tap, click, `Space`, `↑`, `W` or `Enter` — jump; once more in the air — double jump.
- Hold the jump to go higher.
- `P` or `Esc` — pause, `M` — sound on and off. Leaving the tab pauses the run. Inside a dotop post `Esc` closes the
  player instead (the game asks the page with a `{ type: 'dotop:escape' }` message).

## What is in it

- Spikes in groups of one to three and urchins: jump over a low one, stay on the ground under a high one.
- Bubbles give points; catching them in a row raises the combo up to ×4.
- Speed grows with every obstacle; the sky changes colour every 15 points.
- Effects: squash and stretch, blinking eyes, dust, bubble trail, pops, screen shake, confetti for a new best.

## Files

- `game.js` — logic and drawing, no browser APIs (runs in Node for the tests).
- `main.js` — canvas sizing, input, synth sounds, saving the best score. Inside a dotop post it also takes keys the
  page around it forwards (`{ type: 'dotop:key' }` messages), so Space works even when the frame has lost the focus.
- `press/` — promo art drawn with the game's own painting: open `press/index.html` (served over http) to see the
  cover, slides, banner, backdrop and screens; `press/index.html?save` writes them back with a server that takes
  `POST /save`.

## Tests

```sh
npm test
```
