// Bootstrap for SKYBRIDGE WORKS.
//
// ?shot=cover|collapse|build|result stages one deterministic screenshot
// scene and paints it twice, then sets window.__shotReady. Without a
// shot, the game runs interactively: a fixed-timestep loop, mouse and
// keyboard input, and a live status line for screen readers.

import { createWorld, stepWorld, resetWorld, STEP } from './world.js';
import { drawWorld } from './render.js';
import { attachInput, statusText } from './input.js';
import { stageShot } from './shots.js';
import { Sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = 1280;
canvas.height = 720;

window.__shotReady = false;
window.__pageError = null;
window.addEventListener('error', (ev) => { window.__pageError = String(ev.message ?? ev.error); });
window.addEventListener('unhandledrejection', (ev) => { window.__pageError = String(ev.reason); });

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shot = params.get('shot');
const statusEl = document.getElementById('status');

const sfx = new Sfx();
let state;
if (shot) {
  state = stageShot(shot, seed);
} else {
  state = createWorld(seed, params.get('challenge') ?? 'melony');
}

/** Restart on a challenge, keeping the same state object so input keeps working. */
function onReset(challengeId) {
  const fresh = resetWorld(seed, challengeId);
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, fresh);
  window.__game = state;
}

attachInput(canvas, state, sfx, onReset);
window.__game = state;

/** A small summary the capture script can log, to tune the staging. */
function shotSummary() {
  return {
    shot: shot ?? 'play',
    score: state.score,
    parts: state.parts.length,
    spent: state.spent,
    won: state.won,
    stars: state.stars,
    time: Math.round(state.time * 10) / 10,
    oops: state.oops,
    chaos: Math.round(state.chaos),
    melony: state.melony ? { x: Math.round(state.melony.position.x), y: Math.round(state.melony.position.y) } : null,
    crate: state.crate ? { x: Math.round(state.crate.position.x), y: Math.round(state.crate.position.y) } : null,
    events: state.events.slice(-12),
    trace: (state.trace ?? []).slice(-8),
    detail: (state.detail ?? []).slice(0, 40),
  };
}
window.__shotSummary = shotSummary;

function paint() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawWorld(ctx, state);
}

if (shot) {
  paint();
  requestAnimationFrame(() => {
    paint();
    window.__shotReady = true;
  });
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(100, now - last);
    last = now;
    if (state.running) {
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard < 5) {
        stepWorld(state, STEP);
        acc -= STEP;
        guard += 1;
      }
      if (guard >= 5) acc = 0;
    }
    paint();
    if (statusEl) statusEl.textContent = statusText(state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
