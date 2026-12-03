// The world of SKYBRIDGE WORKS: Matter.js physics, floating islands,
// part placement, the three challenges, stress faces, particles and Pip.
//
// One fixed logical stage, 1280x720. The sea sits at the bottom; anything
// that touches it is lost. Islands, the cloud dock and the sky beacon are
// static. Everything the player builds is dynamic and can be tested,
// broken and rebuilt.

import { makeStreams, pick, range } from './rng.js';
import { PARTS, partById } from './parts.js';

const M = window.Matter;

export const STAGE_W = 1280;
export const STAGE_H = 720;
export const SEA_Y = 690;
export const GRID = 10;
export const STEP = 1000 / 60;

export const CHALLENGES = [
  {
    id: 'melony', name: "Don't Drop Melony", short: 'MELONY',
    goal: 'Bridge the gap so Melony the watermelon rolls to the flag.',
    budget: 300, hint: 'Beams + wheels = a cart. Ropes help it hang on.',
  },
  {
    id: 'tower', name: 'Tower of Oops', short: 'TOWER',
    goal: 'Stack a tower tall enough to touch the sky beacon.',
    budget: 300, hint: 'Wide base, light top. Steel at the bottom.',
  },
  {
    id: 'yeet', name: 'Yeet the Crate', short: 'YEET',
    goal: 'Lift the crate up to the clouds — dock height or higher.',
    budget: 300, hint: 'Balloons lift, thrusters push. Glue it all together.',
  },
  {
    id: 'free', name: "Pip's Playground", short: 'FREE',
    goal: 'Free play. Build something ridiculous. Pip is watching.',
    budget: 600, hint: 'No goal, no judgement. Except Pip. Pip judges.',
  },
];

const PIP_LINES = {
  idle: [
    'Boss, the crane is ready when you are.',
    'I have seen bridges. This is not one yet.',
    'Measure twice, glue once.',
  ],
  cheer: [
    'WOOO! Did you SEE that?!',
    'Melony lives! MELONY LIVES!',
    'I knew it! I always believed! (I did not.)',
  ],
  faint: [
    'That bridge had the structural integrity of wet spaghetti!',
    'Oops. Again.',
    'Somebody call the melon medic.',
  ],
  sweat: [
    'That beam is SCREAMING, boss.',
    'Stress at ninety percent! My feathers!',
    'Easy... easy... do NOT sneeze near it.',
  ],
  win: [
    'MELONY SURVIVED! Somebody frame this!',
    'Top of the sky! I am basically an engineer now.',
    'Three stars! I am putting this on my resume.',
  ],
};

/** Build a fresh world for a challenge. Returns the state object. */
export function createWorld(seed, challengeId) {
  const streams = makeStreams(seed);
  const engine = M.Engine.create({
    positionIterations: 8,
    velocityIterations: 6,
  });
  engine.gravity.y = 1;

  const world = engine.world;
  const challenge = CHALLENGES.find((c) => c.id === challengeId) ?? CHALLENGES[0];

  const state = {
    seed,
    challenge,
    engine,
    world,
    streams,
    parts: [],
    joints: [],
    particles: [],
    statics: [],
    clouds: [],
    decor: [],
    melony: null,
    crate: null,
    flag: { x: 1120, y: 398 },
    beacon: { x: 170, y: 132 },
    dock: { x: 980, y: 200, w: 200, h: 26 },
    score: 0,
    spent: 0,
    oops: 0,
    chaos: 0,
    time: 0,
    running: true,
    won: false,
    winAt: 0,
    stars: 0,
    splatted: false,
    shake: 0,
    slowmo: 0,
    pipMood: 'idle',
    pipLine: PIP_LINES.idle[0],
    pipTimer: 0,
    selected: 'beam',
    ghost: null,
    mouse: { x: 640, y: 360, down: false, inStage: false },
    thrustersOn: false,
    muted: false,
    nextId: 1,
    banner: null,
    toast: null,
    toastAt: 0,
    seaLosses: 0,
    maxStress: 0,
    hideIntro: false,
    events: [],
  };

  buildIslands(state);
  buildDecor(state);
  placeChallengeActors(state);
  wireCollisions(state);
  return state;
}

/** Static terrain: two grass-topped islands, a stepping islet, the dock. */
function buildIslands(state) {
  const { world } = state;
  const add = (body, kind) => {
    body.plugin = { kind };
    M.Composite.add(world, body);
    state.statics.push(body);
    return body;
  };
  // Left island: grass slab + rock belly.
  add(M.Bodies.rectangle(150, 530, 380, 180, { isStatic: true, friction: 0.9 }), 'island');
  add(M.Bodies.trapezoid(150, 648, 250, 64, 0.35, { isStatic: true, friction: 0.9 }), 'rock');
  // Right island, same shape, mirrored.
  add(M.Bodies.rectangle(1130, 530, 380, 180, { isStatic: true, friction: 0.9 }), 'island');
  add(M.Bodies.trapezoid(1130, 648, 250, 64, 0.35, { isStatic: true, friction: 0.9 }), 'rock');
  // A small stepping islet low in the gap, for the brave.
  add(M.Bodies.rectangle(640, 592, 150, 40, { isStatic: true, friction: 0.9 }), 'islet');
  add(M.Bodies.trapezoid(640, 622, 100, 24, 0.3, { isStatic: true, friction: 0.9 }), 'rock');
  // Cloud dock: a wooden deck floating high on the right.
  add(M.Bodies.rectangle(1080, 213, 200, 26, { isStatic: true, friction: 0.9 }), 'dock');
  // Invisible side walls keep runaway parts on stage.
  add(M.Bodies.rectangle(-30, 360, 20, 760, { isStatic: true }), 'wall');
  add(M.Bodies.rectangle(1310, 360, 20, 760, { isStatic: true }), 'wall');
}

/** Seeded flowers, grass tufts, pebbles and drifting clouds. */
function buildDecor(state) {
  const rnd = state.streams.decor;
  for (let i = 0; i < 26; i += 1) {
    const onRight = rnd() > 0.5;
    state.decor.push({
      x: onRight ? 960 + rnd() * 300 : 10 + rnd() * 300,
      y: 440,
      kind: pick(rnd, ['flower', 'tuft', 'pebble', 'tuft']),
      hue: pick(rnd, ['#ff6b9d', '#ffd166', '#ffffff', '#ff8fa3']),
      s: 0.7 + rnd() * 0.7,
    });
  }
  const crnd = state.streams.clouds;
  for (let i = 0; i < 7; i += 1) {
    state.clouds.push({
      x: crnd() * STAGE_W,
      y: 30 + crnd() * 110,
      s: 0.6 + crnd() * 1.1,
      v: 0.08 + crnd() * 0.16,
    });
  }
}

/** Melony, the crate and the flag, per challenge. */
function placeChallengeActors(state) {
  const { world } = state;
  if (state.challenge.id === 'melony' || state.challenge.id === 'free') {
    state.melony = M.Bodies.circle(150, 400, 26, {
      density: 0.0012, restitution: 0.2, friction: 0.7, label: 'melony',
    });
    M.Composite.add(world, state.melony);
  }
  if (state.challenge.id === 'yeet') {
    state.crate = M.Bodies.rectangle(150, 408, 52, 52, {
      density: 0.002, restitution: 0.1, friction: 0.7, label: 'crate',
      chamfer: { radius: 6 },
    });
    M.Composite.add(world, state.crate);
  }
  if (state.challenge.id === 'tower') {
    // A spare block to the side, so the tower has something to stand on.
    state.crate = M.Bodies.rectangle(280, 408, 52, 52, {
      density: 0.002, restitution: 0.1, friction: 0.7, label: 'crate',
      chamfer: { radius: 6 },
    });
    M.Composite.add(world, state.crate);
  }
}

/** Collision hooks: impacts make dust, hard hits splat Melony, pops pop. */
function wireCollisions(state) {
  M.Events.on(state.engine, 'collisionStart', (ev) => {
    for (const pair of ev.pairs) {
      const a = pair.bodyA;
      const b = pair.bodyB;
      const speed = Math.hypot(
        a.velocity.x - b.velocity.x,
        a.velocity.y - b.velocity.y,
      );
      if (speed > 3) {
        const at = pair.collision.supports[0] ?? { x: (a.position.x + b.position.x) / 2, y: (a.position.y + b.position.y) / 2 };
        puff(state, at.x, at.y, Math.min(10, Math.floor(speed)), 'dust');
        if (speed > 7) state.chaos = Math.min(100, state.chaos + 6);
      }
      const melon = a.label === 'melony' ? a : b.label === 'melony' ? b : null;
      if (melon && speed > 16 && !state.splatted) splatMelony(state, melon);
      for (const body of [a, b]) {
        if (body.plugin?.partId) {
          const part = state.parts.find((p) => p.id === body.plugin.partId);
          // No popping in the first second: a fresh placement overlaps
          // what it lands on and settles with a hard shove.
          if (part?.def.id === 'balloon' && speed > 9 && state.time - part.born > 1) popBalloon(state, part);
        }
      }
    }
  });
}

function splatMelony(state, body) {
  state.splatted = true;
  state.oops += 1;
  state.chaos = Math.min(100, state.chaos + 30);
  state.shake = 14;
  puff(state, body.position.x, body.position.y, 26, 'splat');
  setPip(state, 'faint');
  state.banner = null;
  state.toast = { text: 'MELONY SPLATTED! Oops. Again.', at: state.time };
  state.events.push('melony-splat');
}

function popBalloon(state, part) {
  removePart(state, part, true);
  puff(state, part.bodies[0].position.x, part.bodies[0].position.y, 12, 'pop');
  state.events.push('balloon-pop');
}

/** Snap a point to the 20px grid. */
export function snap(v) {
  return Math.round(v / GRID) * GRID;
}

/** Is a point inside the buildable stage (not on the HUD or toolbar)? */
export function inBuildArea(x, y) {
  return x > 8 && x < STAGE_W - 8 && y > 96 && y < 586;
}

/** Can the player afford this part right now? */
export function canAfford(state, def) {
  return state.spent + def.cost <= state.challenge.budget;
}

/**
 * Place a part at stage coordinates, the same code the mouse and the
 * autopilot both use. Returns the part, or null when it cannot be placed.
 */
export function placePart(state, defId, x, y, angle = 0) {
  const def = partById(defId);
  if (!inBuildArea(x, y) || !canAfford(state, def)) return null;
  const px = snap(x);
  const py = snap(y);
  const id = state.nextId;
  state.nextId += 1;
  const part = { id, def, bodies: [], joints: [], strain: 0, born: state.time, angle };
  const tag = { partId: id };

  if (def.shape === 'beam') {
    const density = def.material === 'steel' ? 0.0028 : 0.0011;
    const body = M.Bodies.rectangle(px, py, def.w, def.h, {
      density, friction: 0.6, restitution: 0.05, angle,
      chamfer: { radius: 4 },
    });
    body.plugin = tag;
    part.bodies = [body];
  } else if (def.shape === 'wheel') {
    const body = M.Bodies.circle(px, py, def.r, {
      density: 0.0016, friction: 0.35, frictionStatic: 0.2, restitution: 0.25,
    });
    body.plugin = tag;
    part.bodies = [body];
  } else if (def.shape === 'rope') {
    let prev = null;
    let anchor = M.Bodies.circle(px, py, 4, { isStatic: true, label: 'anchor' });
    anchor.plugin = tag;
    M.Composite.add(state.world, anchor);
    part.bodies.push(anchor);
    for (let i = 0; i < def.links; i += 1) {
      const link = M.Bodies.circle(px, py + (i + 1) * def.linkLen, 5, {
        density: 0.0006, friction: 0.4, collisionFilter: { group: -id },
      });
      link.plugin = tag;
      M.Composite.add(state.world, link);
      part.bodies.push(link);
      const c = M.Constraint.create({
        bodyA: prev ?? anchor, bodyB: link,
        pointA: prev ? { x: 0, y: 0 } : { x: 0, y: 0 },
        pointB: { x: 0, y: -def.linkLen / 2 },
        length: def.linkLen, stiffness: 1, damping: 0.05,
      });
      M.Composite.add(state.world, c);
      part.joints.push(c);
      prev = link;
    }
    // A hook at the end so things can hang from it.
    const hook = M.Bodies.circle(px, py + (def.links + 1) * def.linkLen, 8, {
      density: 0.001, friction: 0.5,
    });
    hook.plugin = tag;
    M.Composite.add(state.world, hook);
    part.bodies.push(hook);
    const c = M.Constraint.create({
      bodyA: prev, bodyB: hook, length: def.linkLen, stiffness: 1, damping: 0.05,
    });
    M.Composite.add(state.world, c);
    part.joints.push(c);
  } else if (def.shape === 'thruster') {
    const body = M.Bodies.rectangle(px, py, def.w, def.h, {
      density: 0.0018, friction: 0.5, chamfer: { radius: 6 },
    });
    body.plugin = tag;
    part.bodies = [body];
    part.firing = false;
  } else if (def.shape === 'balloon') {
    // A proper balloon: heavy envelope, strong drag, one fixed lift.
    // One balloon cannot lift a crate; two can, slowly; three fly.
    // A free balloon rises gently instead of rocketing away.
    const body = M.Bodies.circle(px, py, def.r, {
      density: 0.002, friction: 0.2, frictionAir: 0.1, restitution: 0.4,
    });
    body.plugin = tag;
    part.bodies = [body];
  } else if (def.shape === 'bomb') {
    const body = M.Bodies.circle(px, py, def.r, {
      density: 0.0016, friction: 0.5, restitution: 0.2,
    });
    body.plugin = tag;
    part.bodies = [body];
    part.fuse = def.fuse;
  } else if (def.shape === 'ball') {
    const body = M.Bodies.circle(px, py, def.r, {
      density: 0.001, friction: 0.3, restitution: 0.9,
    });
    body.plugin = tag;
    part.bodies = [body];
  } else if (def.shape === 'block') {
    const body = M.Bodies.rectangle(px, py, def.w, def.h, {
      density: 0.0024, friction: 0.8, restitution: 0.05, chamfer: { radius: 5 },
    });
    body.plugin = tag;
    part.bodies = [body];
  } else if (def.shape === 'glue') {
    // Glue finds the two nearest dynamic bodies and springs them together.
    const near = nearestBodies(state, px, py, def.reach, 2);
    if (near.length < 2) return null;
    const c = M.Constraint.create({
      bodyA: near[0], bodyB: near[1],
      pointA: { x: px - near[0].position.x, y: py - near[0].position.y },
      pointB: { x: px - near[1].position.x, y: py - near[1].position.y },
      length: Math.hypot(near[0].position.x - near[1].position.x, near[0].position.y - near[1].position.y),
      stiffness: 0.06, damping: 0.12,
    });
    M.Composite.add(state.world, c);
    part.joints.push(c);
    part.gluePoint = { x: px, y: py };
    part.bodies = [];
  }

  for (const body of part.bodies) {
    if (!M.Composite.get(state.world, body.id, 'body')) M.Composite.add(state.world, body);
  }
  if (def.shape !== 'glue') weldToNeighbours(state, part);
  state.parts.push(part);
  state.spent += def.cost;
  state.events.push(`placed:${def.id}`);
  return part;
}

/** The bodies nearest a point, dynamic ones first. */
function nearestBodies(state, x, y, reach, count) {
  const all = M.Composite.allBodies(state.world)
    .filter((b) => !b.isStatic && b.label !== 'anchor')
    .map((b) => ({ b, d: Math.hypot(b.position.x - x, b.position.y - y) }))
    .filter((e) => e.d < reach)
    .sort((a, b) => a.d - b.d);
  return all.slice(0, count).map((e) => e.b);
}

/**
 * Weld a fresh part to whatever it touches, so beams join into structures
 * instead of sliding off each other. Rectangular parts get TWO weld
 * points, 48px apart along the joint, so the joint is rigid and cannot
 * hinge. A round part (wheel, ball, bomb, balloon) gets ONE pin joint
 * anchored at its CENTRE, so it spins freely instead of flinging whatever
 * it is tied to as it rolls. Two round things just bump; round parts
 * never weld to the static islands, so a wheel placed on the ground
 * still rolls.
 */
function weldToNeighbours(state, part) {
  if (part.def.shape === 'rope') return;
  const main = part.bodies[0];
  if (!main) return;
  const mainRound = (main.circleRadius ?? 0) > 0;
  const others = M.Composite.allBodies(state.world)
    .filter((b) => b !== main && b.plugin?.partId !== part.id);
  let welds = 0;
  for (const other of others) {
    if (welds >= 4) break;
    const otherRound = (other.circleRadius ?? 0) > 0;
    if ((mainRound || otherRound) && other.isStatic) continue;
    if (mainRound && otherRound) continue;
    // Overlap box, expanded 8px so touching bodies weld.
    const ox0 = Math.max(main.bounds.min.x, other.bounds.min.x);
    const ox1 = Math.min(main.bounds.max.x, other.bounds.max.x);
    const oy0 = Math.max(main.bounds.min.y, other.bounds.min.y);
    const oy1 = Math.min(main.bounds.max.y, other.bounds.max.y);
    if (ox1 - ox0 < -8 || oy1 - oy0 < -8) continue;
    const mx = (ox0 + ox1) / 2;
    const my = (oy0 + oy1) / 2;
    // Anchor pairs [ax, ay, bx, by] in world coordinates, plus the rest
    // length the constraint is born with.
    let pairs;
    if (mainRound || otherRound) {
      const roundBody = mainRound ? main : other;
      const flatBody = mainRound ? other : main;
      const fx = Math.max(flatBody.bounds.min.x, Math.min(flatBody.bounds.max.x, mx));
      const fy = Math.max(flatBody.bounds.min.y, Math.min(flatBody.bounds.max.y, my));
      // A pin joint is born at the anchors' real distance: a zero-length
      // pin between points that start apart would yank the bodies
      // together violently on the first step.
      const rx = roundBody.position.x;
      const ry = roundBody.position.y;
      const len = Math.hypot(rx - fx, ry - fy);
      pairs = mainRound
        ? [[rx, ry, fx, fy, len]]
        : [[fx, fy, rx, ry, len]];
    } else {
      // Rigid joint: two points 48px apart along the longer axis of the
      // pair, so the joint resists rotation. Anchors may sit a little
      // outside a body; Matter still enforces them. Both anchors start
      // at the same world point, so the rest length is zero.
      const wide = (main.bounds.max.x - main.bounds.min.x) + (other.bounds.max.x - other.bounds.min.x)
        >= (main.bounds.max.y - main.bounds.min.y) + (other.bounds.max.y - other.bounds.min.y);
      const pts = wide ? [[mx - 24, my], [mx + 24, my]] : [[mx, my - 24], [mx, my + 24]];
      pairs = pts.map(([x, y]) => [x, y, x, y, 0]);
    }
    for (const [ax, ay, bx, by, len] of pairs) {
      if (welds >= 4) break;
      const c = M.Constraint.create({
        bodyA: main, bodyB: other,
        pointA: { x: ax - main.position.x, y: ay - main.position.y },
        pointB: { x: bx - other.position.x, y: by - other.position.y },
        length: len, stiffness: 0.9, damping: 0.2,
      });
      c.plugin = { breakAt: part.def.material === 'steel' ? 60 : 40, owner: part.id };
      M.Composite.add(state.world, c);
      part.joints.push(c);
      welds += 1;
    }
  }
}

/** Remove a part and all its bodies and joints. */
export function removePart(state, part, silent = false) {
  for (const body of part.bodies) M.Composite.remove(state.world, body);
  for (const j of part.joints) M.Composite.remove(state.world, j);
  state.parts = state.parts.filter((p) => p !== part);
  if (!silent) {
    state.spent = Math.max(0, state.spent - Math.floor(part.def.cost / 2));
  }
}

/** Detonate a bomb: radial impulse, particles, shake, whistle. */
export function detonate(state, part) {
  if (!part || part.def.id !== 'bomb') return;
  const at = part.bodies[0].position;
  removePart(state, part, true);
  for (const body of M.Composite.allBodies(state.world)) {
    if (body.isStatic) continue;
    const d = Math.hypot(body.position.x - at.x, body.position.y - at.y);
    if (d < 300 && d > 1) {
      const push = (1 - d / 300) * 0.2 * body.mass;
      M.Body.applyForce(body, body.position, {
        x: ((body.position.x - at.x) / d) * push,
        y: ((body.position.y - at.y) / d) * push - push * 0.6,
      });
    }
  }
  puff(state, at.x, at.y, 30, 'boom');
  state.shake = 16;
  state.chaos = Math.min(100, state.chaos + 25);
  state.oops += 1;
  setPip(state, 'faint');
  state.events.push('bomb');
}

/** Spawn a burst of particles of one kind at a point. */
export function puff(state, x, y, n, kind) {
  const rnd = state.streams.dust;
  const colors = {
    dust: ['#d9c49a', '#c9b184', '#e8dcc0'],
    splat: ['#ff5d73', '#2f9e44', '#ff8787'],
    pop: ['#ff6b9d', '#ffd166', '#ffffff'],
    boom: ['#ff922b', '#ffd43b', '#868e96', '#343a40'],
    spark: ['#ffd43b', '#fff3bf', '#ff922b'],
    confetti: ['#ff6b9d', '#ffd166', '#4dabf7', '#69db7c', '#9775fa'],
  }[kind] ?? ['#ffffff'];
  for (let i = 0; i < n; i += 1) {
    if (state.particles.length > 420) return;
    state.particles.push({
      x, y,
      vx: (rnd() - 0.5) * (kind === 'confetti' ? 6 : 9),
      vy: kind === 'confetti' ? -2 - rnd() * 5 : -1 - rnd() * 5,
      life: 0.6 + rnd() * 0.9,
      age: 0,
      size: 2 + rnd() * (kind === 'confetti' ? 6 : 5),
      color: colors[Math.floor(rnd() * colors.length) % colors.length],
      kind,
    });
  }
}

/** Pip's mood + a fresh line. */
export function setPip(state, mood) {
  state.pipMood = mood;
  const lines = PIP_LINES[mood] ?? PIP_LINES.idle;
  state.pipLine = pick(state.streams.jokes, lines);
  state.pipTimer = 0;
}

/** Live progress toward the current challenge's goal, 0..1. */
export function goalProgress(state) {
  if (state.won) return 1;
  const c = state.challenge.id;
  if (c === 'melony') {
    if (!state.melony || state.splatted) return state.won ? 1 : 0;
    return Math.max(0, Math.min(1, (state.melony.position.x - 60) / (state.flag.x - 60)));
  }
  if (c === 'tower') {
    let top = 440;
    for (const p of state.parts) {
      for (const b of p.bodies) top = Math.min(top, b.bounds.min.y);
    }
    return Math.max(0, Math.min(1, (440 - top) / (440 - 150)));
  }
  if (c === 'yeet') {
    if (!state.crate) return 0;
    return Math.max(0, Math.min(1, (440 - state.crate.position.y) / (440 - 200)));
  }
  return 0;
}

/** The worst beam strain right now, 0..1. */
export function currentStress(state) {
  let worst = 0;
  for (const p of state.parts) {
    if (p.def.shape === 'beam') worst = Math.max(worst, p.strain);
  }
  return worst;
}

/** Stars for a win: fast and thrifty earns three. */
function starsFor(state) {
  if (state.time < 60 && state.parts.length <= 16) return 3;
  if (state.time < 120) return 2;
  return 1;
}

function declareWin(state) {
  state.won = true;
  state.winAt = state.time;
  state.stars = starsFor(state);
  state.slowmo = 1.6;
  state.score += 200 + state.stars * 50;
  setPip(state, 'win');
  state.banner = {
    title: state.challenge.id === 'melony' ? 'MELONY SURVIVED!' : state.challenge.id === 'tower' ? 'TOWER TOUCHED THE SKY!' : 'CRATE DELIVERED!',
    sub: 'Pip is putting this on his resume.',
  };
  const cx = state.challenge.id === 'melony' ? state.flag.x : state.challenge.id === 'yeet' ? 1080 : 170;
  const cy = state.challenge.id === 'melony' ? 380 : state.challenge.id === 'yeet' ? 180 : 130;
  puff(state, cx, cy, 60, 'confetti');
  state.events.push('win');
}

/** One fixed physics step plus all the game logic around it. */
export function stepWorld(state, dtMs) {
  const dt = dtMs * (state.slowmo > 0 ? 0.35 : 1);
  if (state.slowmo > 0) state.slowmo -= dtMs / 1000;
  state.time += dt / 1000;
  state.pipTimer += dt / 1000;

  // Thrusters push while held, balloons always lift a little. A balloon's
  // lift is an absolute upward force on itself; the weld constraints
  // transmit it to whatever the balloon is tied to.
  for (const part of state.parts) {
    if (part.def.id === 'thruster' && state.thrustersOn) {
      const b = part.bodies[0];
      M.Body.applyForce(b, b.position, { x: 0, y: -0.002 * b.mass });
      part.firing = true;
      if (state.streams.dust() < 0.4) {
        state.particles.push({
          x: b.position.x + (state.streams.dust() - 0.5) * 20,
          y: b.position.y + 16, vx: (state.streams.dust() - 0.5) * 1.5, vy: 2 + state.streams.dust() * 2,
          life: 0.4, age: 0, size: 3 + state.streams.dust() * 3, color: '#ffa94d', kind: 'flame',
        });
      }
    } else if (part.def.id === 'thruster') part.firing = false;
    if (part.def.id === 'balloon') {
      // One fixed lift per balloon: enough to matter, small enough that
      // a free balloon rises gently (its drag caps the speed) and one
      // balloon alone cannot lift a crate.
      const b = part.bodies[0];
      M.Body.applyForce(b, b.position, { x: 0, y: -0.008 });
    }
    if (part.def.id === 'bomb' && part.fuse !== undefined) {
      part.fuse -= 1;
      if (part.fuse <= 0) detonate(state, part);
    }
  }

  M.Engine.update(state.engine, dt);

  // Strain: how far each weld is stretched past its rest length.
  for (const part of state.parts) {
    let strain = 0;
    for (const j of part.joints) {
      if (!j.bodyA || !j.bodyB) continue;
      const ax = j.bodyA.position.x + (j.pointA?.x ?? 0);
      const ay = j.bodyA.position.y + (j.pointA?.y ?? 0);
      const bx = j.bodyB.position.x + (j.pointB?.x ?? 0);
      const by = j.bodyB.position.y + (j.pointB?.y ?? 0);
      const len = Math.hypot(ax - bx, ay - by);
      const rest = j.length ?? 0;
      const stretch = Math.max(0, len - rest);
      strain = Math.max(strain, stretch / 16);
      const limit = j.plugin?.breakAt;
      if (limit && stretch > limit) {
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2;
        M.Composite.remove(state.world, j);
        part.joints = part.joints.filter((x) => x !== j);
        puff(state, mx, my, 8, 'spark');
        state.chaos = Math.min(100, state.chaos + 8);
        state.events.push('joint-break');
        if (state.pipMood !== 'faint') setPip(state, 'sweat');
      }
    }
    part.strain = Math.min(1, strain);
  }
  state.maxStress = Math.max(state.maxStress, currentStress(state));

  // Score ticks up with progress; a moving build is a living build.
  const prog = goalProgress(state);
  state.score = Math.max(state.score, Math.floor(prog * 150) + state.parts.length * 2);

  // Chaos decays; Pip calms down when nothing is exploding.
  state.chaos = Math.max(0, state.chaos - 0.05);
  if (state.chaos < 15 && state.pipMood === 'sweat' && state.pipTimer > 4) setPip(state, 'idle');
  if (state.shake > 0) state.shake = Math.max(0, state.shake - 0.6);

  // Anything that falls in the sea is gone, and counts as an oops.
  const lost = [];
  for (const part of [...state.parts]) {
    for (const body of part.bodies) {
      if (body.position.y > SEA_Y + 12 && !body.isStatic) { lost.push(part); break; }
    }
  }
  for (const part of lost) {
    puff(state, part.bodies[0]?.position.x ?? 640, SEA_Y, 10, 'dust');
    removePart(state, part, true);
    state.seaLosses += 1;
    state.oops += 1;
    state.events.push('sea-loss');
    if (state.pipMood === 'idle') setPip(state, 'sweat');
  }
  if (state.melony && state.melony.position.y > SEA_Y + 8 && !state.splatted) {
    splatMelony(state, state.melony);
  }

  // Particles age and fall.
  for (const p of state.particles) {
    p.age += dt / 1000;
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.kind === 'confetti' ? 0.12 : 0.22;
    p.vx *= 0.98;
  }
  state.particles = state.particles.filter((p) => p.age < p.life && p.y < STAGE_H + 20);

  // Clouds drift.
  for (const c of state.clouds) {
    c.x += c.v;
    if (c.x > STAGE_W + 120) c.x = -120;
  }

  // Win checks.
  if (!state.won && !state.splatted) {
    const c = state.challenge.id;
    if (c === 'melony' && state.melony) {
      const d = Math.hypot(state.melony.position.x - state.flag.x, state.melony.position.y - (state.flag.y + 20));
      if (d < 78) declareWin(state);
    } else if (c === 'tower') {
      // The tower must be STILL at the beacon: flying debris does not
      // count, only a structure standing there for half a second.
      let top = 440;
      let topBody = null;
      for (const p of state.parts) {
        for (const b of p.bodies) {
          if (b.bounds.min.y < top) { top = b.bounds.min.y; topBody = b; }
        }
      }
      if (state.crate && state.crate.bounds.min.y < top) { top = state.crate.bounds.min.y; topBody = state.crate; }
      const speed = topBody ? Math.hypot(topBody.velocity.x, topBody.velocity.y) : 99;
      if (top < 158 && speed < 1.2) state.towerStill = (state.towerStill ?? 0) + 1;
      else state.towerStill = 0;
      if ((state.towerStill ?? 0) > 30) declareWin(state);
    } else if (c === 'yeet' && state.crate) {
      // The crate must reach dock height (y < 215), anywhere across the
      // sky: balloons lift straight up, so the goal is altitude, and the
      // cloud dock marks the height to beat.
      const cr = state.crate.position;
      if (cr.y < 215) declareWin(state);
    }
  }

  // Toasts fade after a few seconds.
  if (state.toast && state.time - state.toast.at > 4) state.toast = null;
}

/** Reset the world to a fresh challenge of the same kind. */
export function resetWorld(seed, challengeId) {
  return createWorld(seed, challengeId);
}

export { PARTS };
