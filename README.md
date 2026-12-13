# Blob Hop

A one-tap browser game: a jelly blob hops over spikes, dodges urchins and catches bubbles.
Play it at <https://doxoinc.github.io/blob-hop/>.

## Controls

- Tap, click, `Space`, `↑`, `W` or `Enter` — jump; once more in the air — double jump.
- Hold the jump to go higher.
- `P` or `Esc` — pause, `M` — sound on and off. Leaving the tab pauses the run.

## What is in it

- Spikes in groups of one to three and urchins: jump over a low one, stay on the ground under a high one.
- Bubbles give points; catching them in a row raises the combo up to ×4.
- Speed grows with every obstacle; the sky changes colour every 15 points.
- Effects: squash and stretch, blinking eyes, dust, bubble trail, pops, screen shake, confetti for a new best.

## Files

- `game.js` — logic and drawing, no browser APIs (runs in Node for the tests).
- `main.js` — canvas sizing, input, synth sounds, saving the best score.

## Tests

```sh
npm test
```
