// Deterministic screenshot staging for SKYBRIDGE WORKS.
//
// Each shot plays the real rules forward from a fresh world with an
// autopilot that uses the same placePart() the mouse uses, then steps
// the physics a fixed number of times. The same seed always gives the
// same frame. Shots:
//   cover    — the bridge, the cart mid-gap, Melony aboard, balloons up
//   collapse — a tower of oops, mid-collapse after the bomb goes off
//   build    — a half-built bridge, ghost beam, snap guides, toolbar big
//   result   — Melony delivered, WIN banner, stars, stats

import { createWorld, placePart, stepWorld, setPip, STEP, snap } from './world.js';

const M = window.Matter;

/** A gentle motor: a small push on a set of bodies, every step. */
function pushBodies(bodies, fx) {
  for (const b of bodies) {
    if (b && !b.isStatic) M.Body.applyForce(b, b.position, { x: fx * b.mass, y: 0 });
  }
}

/** Give a set of bodies the same starting velocity. */
function launch(bodies, vx, vy = 0) {
  for (const b of bodies) {
    if (b && !b.isStatic) M.Body.setVelocity(b, { x: vx, y: vy });
  }
}

function stepN(state, n, drive = null) {
  state.trace = state.trace ?? [];
  state.detail = state.detail ?? [];
  for (let i = 0; i < n; i += 1) {
    if (drive) drive(i);
    stepWorld(state, STEP);
    if (i % 25 === 0 || i === n - 1) {
      state.trace.push({
        step: i,
        melony: state.melony ? [Math.round(state.melony.position.x), Math.round(state.melony.position.y)] : null,
        chaos: Math.round(state.chaos),
        oops: state.oops,
        won: state.won,
      });
    }
    // First 40 steps: every body, so a wild body shows up immediately.
    if (i < 40) {
      state.detail.push({
        step: i,
        melony: state.melony
          ? [Math.round(state.melony.position.x), Math.round(state.melony.position.y),
             Math.round(state.melony.velocity.x * 10) / 10, Math.round(state.melony.velocity.y * 10) / 10]
          : null,
        bodies: state.parts.flatMap((p) => p.bodies.map((b) => [
          p.def.id,
          Math.round(b.position.x), Math.round(b.position.y),
          Math.round(b.angle * 100) / 100,
          Math.round(b.speed * 10) / 10,
        ])),
      });
    }
  }
}

/** Five welded deck beams across the gap, steel in the middle.
 *  Deck top (443) sits 3px below the island top (440), so a cart rolls
 *  onto it with a tiny drop instead of slamming into a lip. */
function buildBridge(state) {
  placePart(state, 'beam', 400, 450);
  placePart(state, 'steel', 520, 450);
  placePart(state, 'steel', 640, 450);
  placePart(state, 'steel', 760, 450);
  placePart(state, 'beam', 880, 450);
}

/** A cart: two wheels, a beam deck, Melony riding on top.
 *  The wheels start 8px above the ground (they drop gently instead of
 *  popping out of an overlap), the beam sits 1px above the wheel tops. */
function buildCart(state, balloons = 0) {
  placePart(state, 'wheel', 110, 410);
  placePart(state, 'wheel', 190, 410);
  const deck = placePart(state, 'beam', 150, 380);
  if (state.melony) M.Body.setPosition(state.melony, { x: 150, y: 345 });
  for (let i = 0; i < balloons; i += 1) {
    placePart(state, 'balloon', 120 + i * 60, 356);
  }
  const cartBodies = [
    ...state.parts.filter((p) => ['wheel', 'beam'].includes(p.def.id) && p.bodies[0]?.position.x < 260)
      .flatMap((p) => p.bodies),
    state.melony,
  ];
  return { deck, cartBodies };
}

function stageCover(seed) {
  const state = createWorld(seed, 'melony');
  state.hideIntro = true;
  buildBridge(state);
  // A bouncy ball and a spare thruster on the left island, a free
  // balloon drifting above the right island (it rises gently and ends
  // mid-sky, clear of the HUD).
  placePart(state, 'ball', 30, 410);
  placePart(state, 'ball', 1000, 410);
  placePart(state, 'thruster', 70, 410);
  placePart(state, 'balloon', 1030, 410);
  const { cartBodies } = buildCart(state, 0);
  // Roll the cart onto the bridge and keep it rolling; capture mid-gap
  // (105 steps puts Melony around x 650, the middle of the bridge).
  launch(cartBodies, 1.8);
  stepN(state, 105, () => pushBodies(cartBodies, 0.0008));
  setPip(state, 'cheer');
  return state;
}

function stageCollapse(seed) {
  const state = createWorld(seed, 'tower');
  state.hideIntro = true;
  // A tall, proud, doomed tower: blocks and beams, kept just short of the
  // beacon (top ~188, beacon at 150) so it does NOT win before the blast.
  // The base blocks start 8px above the ground and drop gently.
  placePart(state, 'block', 150, 410);
  placePart(state, 'block', 150, 370);
  placePart(state, 'block', 150, 330);
  placePart(state, 'beam', 150, 300);
  placePart(state, 'block', 150, 270);
  placePart(state, 'beam', 150, 240);
  placePart(state, 'block', 150, 210);
  // A second stubby column and a bystander ball on the island.
  placePart(state, 'block', 220, 410);
  placePart(state, 'block', 220, 370);
  placePart(state, 'ball', 270, 410);
  // The bomb wedged INSIDE the tower at mid-height: when it goes off it
  // blows the top half away from the base. Its fuse is 180 steps.
  placePart(state, 'bomb', 170, 310);
  // Capture 60 steps after the blast: the top half mid-air, separating.
  stepN(state, 240);
  // Pip faints when the bomb goes off (detonate sets it); make sure the
  // mood reads even if the fuse timing shifted.
  if (state.pipMood !== 'faint') setPip(state, 'faint');
  return state;
}

function stageBuild(seed) {
  const state = createWorld(seed, 'melony');
  state.hideIntro = true;
  // Half a bridge (steel, so it holds as a cantilever), and the next
  // parts waiting on the island where nothing can fall in the sea.
  // Melony keeps her distance: the wheels sit well clear of her.
  placePart(state, 'steel', 400, 450);
  placePart(state, 'steel', 520, 450);
  placePart(state, 'block', 210, 410);
  placePart(state, 'wheel', 260, 410);
  placePart(state, 'wheel', 320, 410);
  // Ghost preview: the next beam, snapped, with guides, mid-placement.
  state.selected = 'beam';
  state.mouse = { x: 640, y: 450, down: false, inStage: true };
  state.ghost = { def: { id: 'beam', name: 'Noodle Beam', cost: 10, shape: 'beam', w: 120, h: 14 }, x: snap(640), y: snap(450), ok: true };
  stepN(state, 420);
  return state;
}

function stageResult(seed) {
  const state = createWorld(seed, 'melony');
  state.hideIntro = true;
  buildBridge(state);
  const { cartBodies } = buildCart(state, 0);
  // Drive the cart gently to the flag, then let the win play out.
  // The motor cuts out near the flag so the cart arrives, not crashes.
  launch(cartBodies, 1.2);
  let guard = 0;
  while (!state.won && guard < 1200) {
    if (state.melony && state.melony.position.x < 1060) pushBodies(cartBodies, 0.0004);
    stepWorld(state, STEP);
    guard += 1;
  }
  stepN(state, 90);
  return state;
}

/** Stage one of the four named shots and return its state. */
export function stageShot(name, seed = 7) {
  if (name === 'collapse') return stageCollapse(seed);
  if (name === 'build') return stageBuild(seed);
  if (name === 'result') return stageResult(seed);
  return stageCover(seed);
}

export const SHOT_NAMES = ['cover', 'collapse', 'build', 'result'];
