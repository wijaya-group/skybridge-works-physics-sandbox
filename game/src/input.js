// Mouse and keyboard input for SKYBRIDGE WORKS.
//
// The canvas is a fixed 1280x720 stage scaled to the window; every
// pointer event is mapped back into stage coordinates. Clicking places
// the selected part on the 20px grid, right-click deletes (half refund),
// number keys pick a part, Space pauses, T fires thrusters, R restarts.

import { STAGE_W, STAGE_H, snap, inBuildArea, placePart, removePart, detonate, canAfford, setPip, goalProgress } from './world.js';
import { partById } from './parts.js';

const TOOLBAR_Y = 596;
const TOOLBAR_SLOTS_X = 22;
const SLOT_W = 96;
const SLOT_GAP = 8;

export function attachInput(canvas, state, sfx, onReset) {
  const toStage = (clientX, clientY) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * STAGE_W,
      y: ((clientY - r.top) / r.height) * STAGE_H,
    };
  };

  const updateGhost = () => {
    const m = state.mouse;
    if (!m.inStage || !inBuildArea(m.x, m.y)) { state.ghost = null; return; }
    const def = partById(state.selected);
    state.ghost = {
      def,
      x: snap(m.x),
      y: snap(m.y),
      ok: canAfford(state, def),
    };
  };

  canvas.addEventListener('mousemove', (ev) => {
    const p = toStage(ev.clientX, ev.clientY);
    state.mouse.x = p.x;
    state.mouse.y = p.y;
    state.mouse.inStage = true;
    updateGhost();
  });
  canvas.addEventListener('mouseleave', () => {
    state.mouse.inStage = false;
    state.ghost = null;
  });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
  canvas.addEventListener('mousedown', (ev) => {
    sfx.unlock();
    const p = toStage(ev.clientX, ev.clientY);
    state.mouse.x = p.x;
    state.mouse.y = p.y;
    // Toolbar clicks pick a part.
    if (p.y >= TOOLBAR_Y + 10 && p.y <= TOOLBAR_Y + 106) {
      const idx = Math.floor((p.x - TOOLBAR_SLOTS_X) / (SLOT_W + SLOT_GAP));
      if (idx >= 0 && idx < 10 && p.x - TOOLBAR_SLOTS_X - idx * (SLOT_W + SLOT_GAP) < SLOT_W) {
        state.selected = partById(['beam', 'steel', 'wheel', 'rope', 'thruster', 'balloon', 'bomb', 'ball', 'block', 'glue'][idx]).id;
        sfx.snap();
        updateGhost();
        return;
      }
    }
    // Challenge pills.
    if (p.y >= 66 && p.y <= 92) {
      const ids = ['melony', 'tower', 'yeet', 'free'];
      const idx = Math.floor((p.x - 10) / 82);
      if (idx >= 0 && idx < 4 && p.x - 10 - idx * 82 < 74) {
        onReset(ids[idx]);
        return;
      }
    }
    if (ev.button === 2) {
      // Right-click: delete the part under the cursor, half refund.
      const hit = partAt(state, p.x, p.y);
      if (hit) {
        removePart(state, hit);
        sfx.pop();
      }
      return;
    }
    if (ev.button !== 0) return;
    // Clicking a bomb detonates it.
    const hit = partAt(state, p.x, p.y);
    if (hit?.def.id === 'bomb') {
      detonate(state, hit);
      sfx.boom();
      return;
    }
    if (!inBuildArea(p.x, p.y)) return;
    const part = placePart(state, state.selected, p.x, p.y);
    if (part) {
      sfx.snap();
      if (state.pipMood === 'idle' && state.parts.length % 5 === 0) setPip(state, 'idle');
    } else {
      sfx.thud();
    }
    updateGhost();
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    const k = ev.key.toLowerCase();
    const byKey = { 1: 'beam', 2: 'steel', 3: 'wheel', 4: 'rope', 5: 'thruster', 6: 'balloon', 7: 'bomb', 8: 'ball', 9: 'block', 0: 'glue' };
    if (byKey[k]) {
      state.selected = byKey[k];
      sfx.snap();
      updateGhost();
      return;
    }
    if (k === ' ') {
      ev.preventDefault();
      state.running = !state.running;
    } else if (k === 't') {
      state.thrustersOn = !state.thrustersOn;
      sfx.boing();
    } else if (k === 'r') {
      onReset(state.challenge.id);
    } else if (k === 'm') {
      sfx.muted = !sfx.muted;
    } else if (k === 'escape') {
      state.selected = 'beam';
      updateGhost();
    }
  });
  window.addEventListener('keyup', (ev) => {
    if (ev.key.toLowerCase() === 't') state.thrustersOn = false;
  });
}

/** The topmost player part whose body contains the point. */
function partAt(state, x, y) {
  for (let i = state.parts.length - 1; i >= 0; i -= 1) {
    const part = state.parts[i];
    for (const body of part.bodies) {
      if (window.Matter.Bounds.contains(body.bounds, { x, y })) return part;
    }
  }
  return null;
}

/** Announce the live state for screen readers. */
export function statusText(state) {
  return `${state.challenge.name}. Score ${state.score}. ${state.parts.length} parts. ` +
    `Budget $${state.challenge.budget - state.spent} left. ` +
    `Goal ${Math.round(goalProgress(state) * 100)} percent. ` +
    (state.won ? `Won with ${state.stars} stars.` : 'Build, then test.');
}
