// All canvas drawing for SKYBRIDGE WORKS.
//
// Layers, back to front: sunset sky, sun and clouds, islands and decor,
// the dock / beacon / flag, the player's parts (each beam wearing its
// strain as a face), Melony and the crate, particles, then the HUD,
// the toolbar with Pip perched on it, and any banner on top.

import { STAGE_W, STAGE_H, SEA_Y, GRID, goalProgress, currentStress } from './world.js';
import { PARTS } from './parts.js';

const FONT = (px, weight = 700) => `${weight} ${px}px "Trebuchet MS", "Segoe UI", Verdana, sans-serif`;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtTime(t) {
  const s = Math.floor(t);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawWorld(ctx, state) {
  ctx.save();
  if (state.shake > 0.2) {
    // Deterministic shake: a sine wobble, never Math.random, so staged
    // screenshots reproduce exactly.
    ctx.translate(Math.sin(state.time * 47) * state.shake * 0.5, Math.cos(state.time * 39) * state.shake * 0.5);
  }
  drawSky(ctx, state);
  drawIslands(ctx, state);
  drawDockAndBeacon(ctx, state);
  drawFlag(ctx, state);
  drawParts(ctx, state);
  drawMelony(ctx, state);
  drawCrate(ctx, state);
  drawParticles(ctx, state);
  ctx.restore();
  drawHud(ctx, state);
  drawToolbar(ctx, state);
  drawGhost(ctx, state);
  drawBanners(ctx, state);
}

/* ---------------- sky, sea, islands ---------------- */

function drawSky(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, STAGE_H);
  g.addColorStop(0, '#ffe9a8');
  g.addColorStop(0.45, '#ffb36b');
  g.addColorStop(0.72, '#ff8f7a');
  g.addColorStop(1, '#2fa8a0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  // Sun, low and warm, top right — never over the hero.
  ctx.save();
  ctx.translate(1090, 96);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255, 243, 196, 0.55)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 56, Math.sin(a) * 56);
    ctx.lineTo(Math.cos(a) * 74, Math.sin(a) * 74);
    ctx.stroke();
  }
  ctx.restore();

  // Clouds, drifting high up.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  for (const c of state.clouds) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.s, c.s);
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.arc(28, -8, 30, 0, Math.PI * 2);
    ctx.arc(58, 0, 24, 0, Math.PI * 2);
    ctx.arc(28, 8, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // The teal sea far below (mostly behind the toolbar, a thin accent at the edge).
  ctx.fillStyle = '#1d8a84';
  ctx.fillRect(0, SEA_Y, STAGE_W, STAGE_H - SEA_Y);
  // The cloud sea the islands float in: a band of puffs across the gap,
  // drawn here so the islands overlap it.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let x = -20; x < STAGE_W + 40; x += 64) {
    const wob = Math.sin((x + state.time * 24) * 0.02) * 5;
    ctx.beginPath();
    ctx.arc(x, 578 + wob, 34, 0, Math.PI * 2);
    ctx.arc(x + 32, 584 + wob, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = FONT(12);
  ctx.textAlign = 'center';
  ctx.fillText('~ the cloud sea eats mistakes ~', 640, 592);
}

function drawIslands(ctx, state) {
  for (const body of state.statics) {
    const kind = body.plugin?.kind;
    if (kind === 'wall') continue;
    const { min, max } = body.bounds;
    const w = max.x - min.x;
    const h = max.y - min.y;
    const cx = (min.x + max.x) / 2;
    const top = min.y;
    if (kind === 'island' || kind === 'islet') {
      // Rock belly.
      ctx.fillStyle = '#8a5a33';
      ctx.beginPath();
      ctx.moveTo(min.x + 8, top + 26);
      ctx.lineTo(max.x - 8, top + 26);
      ctx.lineTo(max.x - 34, top + h);
      ctx.lineTo(min.x + 34, top + h);
      ctx.closePath();
      ctx.fill();
      // Dirt band.
      ctx.fillStyle = '#b07a45';
      ctx.fillRect(min.x, top + 14, w, 26);
      // Grass cap.
      ctx.fillStyle = '#58b368';
      roundRect(ctx, min.x - 4, top - 6, w + 8, 24, 10);
      ctx.fill();
      ctx.fillStyle = '#7ed491';
      roundRect(ctx, min.x - 4, top - 6, w + 8, 10, 8);
      ctx.fill();
      void cx;
    } else if (kind === 'rock') {
      ctx.fillStyle = '#7a4a28';
      ctx.beginPath();
      ctx.moveTo(min.x + 10, top);
      ctx.lineTo(max.x - 10, top);
      ctx.lineTo(max.x - 40, top + h);
      ctx.lineTo(min.x + 40, top + h);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'dock') {
      // Cloud puffs under the wooden deck.
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.arc(min.x + 14 + i * 44, top + h + 4, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#a9743f';
      roundRect(ctx, min.x, top, w, h, 8);
      ctx.fill();
      ctx.fillStyle = '#c98f4e';
      ctx.fillRect(min.x, top, w, 8);
      ctx.fillStyle = '#5b3a1e';
      for (let x = min.x + 18; x < max.x; x += 34) ctx.fillRect(x, top + 8, 3, h - 10);
    }
  }
  // Flowers and tufts on the grass.
  for (const d of state.decor) {
    ctx.save();
    ctx.translate(d.x, d.y - 4);
    ctx.scale(d.s, d.s);
    if (d.kind === 'flower') {
      ctx.strokeStyle = '#3f9e4d';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -10); ctx.stroke();
      ctx.fillStyle = d.hue;
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 4, -12 + Math.sin(a) * 4, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(0, -12, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'tuft') {
      ctx.strokeStyle = '#3f9e4d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, 0); ctx.lineTo(-5, -8);
      ctx.moveTo(0, 0); ctx.lineTo(0, -10);
      ctx.moveTo(4, 0); ctx.lineTo(5, -8);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#9c9c9c';
      ctx.beginPath(); ctx.ellipse(0, -2, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

function drawDockAndBeacon(ctx, state) {
  // Sky beacon: a glowing ring the tower must touch.
  const b = state.beacon;
  const pulse = 1 + Math.sin(state.time * 3) * 0.08;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3bf';
  ctx.font = FONT(13);
  ctx.textAlign = 'center';
  ctx.fillText('★', 0, 5);
  ctx.restore();
  ctx.fillStyle = '#7a4a12';
  ctx.font = FONT(13);
  ctx.textAlign = 'center';
  ctx.fillText('SKY BEACON', b.x, b.y + 56);

  // Cloud dock label.
  ctx.fillStyle = '#7a4a12';
  ctx.font = FONT(13);
  ctx.fillText('CLOUD DOCK', state.dock.x + 100, state.dock.y - 14);
}

function drawFlag(ctx, state) {
  const f = state.flag;
  const wave = Math.sin(state.time * 4) * 4;
  ctx.save();
  ctx.translate(f.x, f.y);
  // Pole.
  ctx.strokeStyle = '#5b3a1e';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, 42); ctx.lineTo(0, -42); ctx.stroke();
  // Waving flag.
  ctx.fillStyle = '#ff5964';
  ctx.beginPath();
  ctx.moveTo(0, -42);
  ctx.quadraticCurveTo(22, -42 + wave, 44, -34 + wave);
  ctx.lineTo(44, -14 + wave);
  ctx.quadraticCurveTo(22, -22 + wave, 0, -16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(13);
  ctx.textAlign = 'left';
  ctx.fillText('★', 10, -26 + wave * 0.5);
  ctx.restore();
  ctx.fillStyle = '#7a4a12';
  ctx.font = FONT(12);
  ctx.textAlign = 'center';
  ctx.fillText('FLAG', f.x, f.y + 58);
}

/* ---------------- parts ---------------- */

function beamFace(ctx, x, y, strain) {
  // Every beam wears its strain as a face: happy, worried, screaming.
  ctx.save();
  ctx.translate(x, y);
  const s = strain;
  ctx.fillStyle = '#3b2f1e';
  if (s < 0.3) {
    // Happy: dot eyes, smile.
    ctx.beginPath(); ctx.arc(-8, -2, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8, -2, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3b2f1e';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 0, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  } else if (s < 0.65) {
    // Worried: wide eyes, flat mouth, a sweat drop.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-8, -2, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8, -2, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3b2f1e';
    ctx.beginPath(); ctx.arc(-8, -2, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8, -2, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3b2f1e';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(5, 4); ctx.stroke();
    ctx.fillStyle = '#7ec8e3';
    ctx.beginPath(); ctx.arc(14, -6, 2.4, 0, Math.PI * 2); ctx.fill();
  } else {
    // Screaming: X eyes, open wail.
    ctx.strokeStyle = '#3b2f1e';
    ctx.lineWidth = 1.8;
    for (const ex of [-8, 8]) {
      ctx.beginPath();
      ctx.moveTo(ex - 3, -5); ctx.lineTo(ex + 3, 1);
      ctx.moveTo(ex + 3, -5); ctx.lineTo(ex - 3, 1);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a1f1f';
    ctx.beginPath(); ctx.ellipse(0, 4, 4.5, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawParts(ctx, state) {
  for (const part of state.parts) {
    const def = part.def;
    for (const body of part.bodies) {
      const { x, y } = body.position;
      const a = body.angle;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      if (def.shape === 'beam') {
        const w = def.w;
        const h = def.h;
        const wood = def.material === 'steel';
        ctx.fillStyle = wood ? '#9aa7b5' : '#c98f4e';
        roundRect(ctx, -w / 2, -h / 2, w, h, 4);
        ctx.fill();
        ctx.fillStyle = wood ? '#7d8b9b' : '#a9743f';
        ctx.fillRect(-w / 2, -h / 2, w, 4);
        // Grain or rivets.
        ctx.strokeStyle = wood ? 'rgba(255,255,255,0.5)' : 'rgba(90,58,30,0.6)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 8, 0); ctx.lineTo(w / 2 - 8, 0);
        ctx.stroke();
        ctx.fillStyle = wood ? '#e9edf2' : '#5b3a1e';
        for (const rx of [-w / 2 + 10, w / 2 - 10]) {
          ctx.beginPath(); ctx.arc(rx, 0, 2.2, 0, Math.PI * 2); ctx.fill();
        }
        // Strain tint + face.
        if (part.strain > 0.3) {
          ctx.fillStyle = part.strain > 0.65 ? 'rgba(255, 60, 60, 0.45)' : 'rgba(255, 180, 40, 0.4)';
          roundRect(ctx, -w / 2, -h / 2, w, h, 4);
          ctx.fill();
        }
        beamFace(ctx, 0, 0, part.strain);
      } else if (def.shape === 'wheel') {
        ctx.fillStyle = '#343a40';
        ctx.beginPath(); ctx.arc(0, 0, def.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#868e96';
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i += 1) {
          const sa = (i / 4) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(sa) * 9, Math.sin(sa) * 9);
          ctx.lineTo(Math.cos(sa) * (def.r - 3), Math.sin(sa) * (def.r - 3));
          ctx.stroke();
        }
      } else if (def.shape === 'balloon') {
        ctx.strokeStyle = '#8a5a33';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(0, def.r); ctx.lineTo(0, def.r + 26); ctx.stroke();
        ctx.fillStyle = '#ff6b9d';
        ctx.beginPath(); ctx.ellipse(0, 0, def.r, def.r * 1.15, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath(); ctx.ellipse(-8, -10, 7, 10, -0.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3b2f1e';
        ctx.beginPath(); ctx.arc(-7, -2, 2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(7, -2, 2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#3b2f1e';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 2, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      } else if (def.shape === 'bomb') {
        ctx.fillStyle = '#212529';
        ctx.beginPath(); ctx.arc(0, 0, def.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#495057';
        ctx.beginPath(); ctx.arc(-6, -6, 5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#868e96';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(0, -def.r); ctx.quadraticCurveTo(8, -def.r - 8, 12, -def.r - 6); ctx.stroke();
        const fuse = part.fuse ?? 0;
        if (fuse < 90) {
          ctx.fillStyle = '#ffd43b';
          ctx.beginPath(); ctx.arc(13, -def.r - 6, 3 + Math.sin(state.time * 20) * 1.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#ffffff';
        ctx.font = FONT(11);
        ctx.textAlign = 'center';
        ctx.fillText('!', 0, 4);
      } else if (def.shape === 'ball') {
        ctx.fillStyle = '#ff922b';
        ctx.beginPath(); ctx.arc(0, 0, def.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, def.r - 4, 0.4, 2.2); ctx.stroke();
        ctx.fillStyle = '#3b2f1e';
        ctx.beginPath(); ctx.arc(-5, -3, 2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(5, -3, 2, 0, Math.PI * 2); ctx.fill();
      } else if (def.shape === 'block') {
        ctx.fillStyle = '#9775fa';
        roundRect(ctx, -22, -22, 44, 44, 6);
        ctx.fill();
        ctx.fillStyle = '#7950f2';
        ctx.fillRect(-22, -22, 44, 8);
        // Sleepy face: closed eyes, "Zzz".
        ctx.strokeStyle = '#3b2f5e';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(-9, -4, 4, Math.PI, 0); ctx.stroke();
        ctx.beginPath(); ctx.arc(9, -4, 4, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#e9e4ff';
        ctx.font = FONT(11);
        ctx.textAlign = 'center';
        ctx.fillText('Z z', 0, 16);
      } else if (def.shape === 'thruster') {
        ctx.fillStyle = '#e03131';
        roundRect(ctx, -23, -15, 46, 30, 7);
        ctx.fill();
        ctx.fillStyle = '#868e96';
        ctx.fillRect(-23, 8, 46, 7);
        ctx.fillStyle = '#ffffff';
        ctx.font = FONT(11);
        ctx.textAlign = 'center';
        ctx.fillText('YEET', 0, 4);
        if (part.firing) {
          ctx.fillStyle = '#ffa94d';
          ctx.beginPath();
          ctx.moveTo(-12, 15); ctx.lineTo(0, 15 + 22 + Math.sin(state.time * 30) * 6); ctx.lineTo(12, 15);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#ffd43b';
          ctx.beginPath();
          ctx.moveTo(-6, 15); ctx.lineTo(0, 15 + 12); ctx.lineTo(6, 15);
          ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
    }
    // Ropes and glue joints are drawn as lines between bodies.
    if (def.shape === 'rope') {
      ctx.strokeStyle = '#8a5a33';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < part.bodies.length; i += 1) {
        const p = part.bodies[i].position;
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    if (def.shape === 'glue' && part.gluePoint) {
      ctx.strokeStyle = '#69db7c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(part.gluePoint.x, part.gluePoint.y, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#2f9e44';
      ctx.font = FONT(11);
      ctx.textAlign = 'center';
      ctx.fillText('GLUE', part.gluePoint.x, part.gluePoint.y - 14);
    }
  }
  // Weld dots at joint anchors.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const part of state.parts) {
    for (const j of part.joints) {
      if (!j.bodyA || !j.bodyB || j.length !== 0) continue;
      const mx = (j.bodyA.position.x + (j.pointA?.x ?? 0) + j.bodyB.position.x + (j.pointB?.x ?? 0)) / 2;
      const my = (j.bodyA.position.y + (j.pointA?.y ?? 0) + j.bodyB.position.y + (j.pointB?.y ?? 0)) / 2;
      ctx.beginPath(); ctx.arc(mx, my, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}

/* ---------------- Melony, crate, particles ---------------- */

function drawMelony(ctx, state) {
  const m = state.melony;
  if (!m) return;
  if (state.splatted) {
    // A splat: green and pink smear where Melony was.
    ctx.save();
    ctx.translate(m.position.x, Math.min(m.position.y, SEA_Y - 4));
    ctx.fillStyle = '#ff5d73';
    ctx.beginPath(); ctx.ellipse(0, 0, 34, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2f9e44';
    ctx.beginPath(); ctx.ellipse(-16, -4, 14, 6, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(16, -3, 12, 5, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#212529';
    for (const [sx, sy] of [[-8, 2], [4, -2], [12, 4]]) {
      ctx.beginPath(); ctx.ellipse(sx, sy, 3, 4, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(m.position.x, m.position.y);
  ctx.rotate(m.angle);
  ctx.fillStyle = '#2f9e44';
  ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1e6b30';
  ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.arc(i * 11, 0, 20, -0.5, 0.5);
    ctx.stroke();
  }
  // Cute face.
  ctx.fillStyle = '#212529';
  ctx.beginPath(); ctx.arc(-9, -5, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(9, -5, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 150, 180, 0.7)';
  ctx.beginPath(); ctx.arc(-14, 2, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(14, 2, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#212529';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 1, 7, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // Stem + leaf.
  ctx.strokeStyle = '#2f9e44';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.quadraticCurveTo(2, -32, 6, -32); ctx.stroke();
  ctx.fillStyle = '#69db7c';
  ctx.beginPath(); ctx.ellipse(10, -30, 7, 3.5, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Name tag.
  ctx.fillStyle = '#7a4a12';
  ctx.font = FONT(12);
  ctx.textAlign = 'center';
  ctx.fillText('MELONY', m.position.x, m.position.y - 40);
}

function drawCrate(ctx, state) {
  const c = state.crate;
  if (!c) return;
  ctx.save();
  ctx.translate(c.position.x, c.position.y);
  ctx.rotate(c.angle);
  ctx.fillStyle = '#a9743f';
  roundRect(ctx, -26, -26, 52, 52, 6);
  ctx.fill();
  ctx.strokeStyle = '#5b3a1e';
  ctx.lineWidth = 3;
  ctx.strokeRect(-26, -26, 52, 52);
  ctx.beginPath();
  ctx.moveTo(-26, -26); ctx.lineTo(26, 26);
  ctx.moveTo(26, -26); ctx.lineTo(-26, 26);
  ctx.stroke();
  ctx.fillStyle = '#3b2f1e';
  ctx.beginPath(); ctx.arc(-9, -6, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(9, -6, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3b2f1e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 2, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#7a4a12';
  ctx.font = FONT(12);
  ctx.textAlign = 'center';
  ctx.fillText('CRATE', c.position.x, c.position.y - 34);
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const alpha = Math.max(0, 1 - p.age / p.life);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.age * 6);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - p.age / p.life * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/* ---------------- HUD ---------------- */

function pill(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
}

function drawHud(ctx, state) {
  // Top bar: title left, live stats right.
  ctx.fillStyle = 'rgba(43, 32, 18, 0.82)';
  roundRect(ctx, 10, 8, STAGE_W - 20, 52, 14);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = FONT(24);
  ctx.textAlign = 'left';
  ctx.fillText('SKYBRIDGE WORKS', 24, 42);
  // Live stats, right side: score, parts, budget, stress, timer.
  const stats = [
    [`SCORE ${state.score}`, '#ffd166'],
    [`PARTS ${state.parts.length}`, '#ffffff'],
    [`BUDGET $${state.challenge.budget - state.spent}`, state.spent > state.challenge.budget - 40 ? '#ff8787' : '#ffffff'],
    [`STRESS ${Math.round(currentStress(state) * 100)}%`, currentStress(state) > 0.65 ? '#ff8787' : '#ffffff'],
    [`TIME ${fmtTime(state.time)}`, '#ffffff'],
  ];
  ctx.textAlign = 'right';
  let sx = STAGE_W - 24;
  ctx.font = FONT(15);
  for (const [text, color] of stats) {
    ctx.fillStyle = color;
    ctx.fillText(text, sx, 40);
    sx -= ctx.measureText(text).width + 18;
  }

  // Second row: challenge pills left, goal progress bar right.
  const pills = ['melony', 'tower', 'yeet', 'free'];
  const labels = { melony: 'MELONY', tower: 'TOWER', yeet: 'YEET', free: 'FREE' };
  let px = 10;
  for (const id of pills) {
    const active = state.challenge.id === id;
    pill(ctx, px, 66, 74, 26, active ? '#ffd166' : 'rgba(43, 32, 18, 0.55)');
    ctx.fillStyle = active ? '#2b2012' : '#ffffff';
    ctx.font = FONT(13);
    ctx.textAlign = 'center';
    ctx.fillText(labels[id], px + 37, 84);
    px += 82;
  }
  const prog = goalProgress(state);
  const barX = 350;
  const barW = STAGE_W - 20 - barX;
  ctx.fillStyle = 'rgba(43, 32, 18, 0.55)';
  roundRect(ctx, barX, 66, barW, 26, 13);
  ctx.fill();
  ctx.fillStyle = prog >= 1 ? '#69db7c' : '#ffd166';
  if (prog > 0) {
    roundRect(ctx, barX + 2, 68, (barW - 4) * prog, 22, 11);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(12);
  ctx.textAlign = 'left';
  ctx.fillText(`GOAL ${Math.round(prog * 100)}%  •  ${state.challenge.goal}`, barX + 12, 83);

  // Chaos meter + oops counter, right edge below the bar.
  ctx.fillStyle = 'rgba(43, 32, 18, 0.82)';
  roundRect(ctx, STAGE_W - 148, 100, 138, 58, 12);
  ctx.fill();
  ctx.fillStyle = '#ff8787';
  ctx.font = FONT(13);
  ctx.textAlign = 'left';
  ctx.fillText(`CHAOS ${Math.round(state.chaos)}%`, STAGE_W - 136, 122);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`OOPS ×${state.oops}`, STAGE_W - 136, 144);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(STAGE_W - 136, 130, 114, 5);
  ctx.fillStyle = '#ff8787';
  ctx.fillRect(STAGE_W - 136, 130, 114 * (state.chaos / 100), 5);

  // Toast under the progress bar.
  if (state.toast) {
    ctx.fillStyle = 'rgba(224, 49, 49, 0.92)';
    const w = ctx.measureText(state.toast.text).width + 36;
    roundRect(ctx, (STAGE_W - w) / 2, 100, w, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT(14);
    ctx.textAlign = 'center';
    ctx.fillText(state.toast.text, STAGE_W / 2, 120);
  }
}

/* ---------------- toolbar + Pip ---------------- */

function drawToolbar(ctx, state) {
  const barY = 596;
  const barH = 116;
  ctx.fillStyle = 'rgba(43, 32, 18, 0.88)';
  roundRect(ctx, 10, barY, STAGE_W - 20, barH, 16);
  ctx.fill();
  const slotW = 96;
  const gap = 8;
  let x = 22;
  PARTS.forEach((def, i) => {
    const selected = state.selected === def.id;
    const afford = state.spent + def.cost <= state.challenge.budget;
    ctx.fillStyle = selected ? '#ffd166' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x, barY + 10, slotW, 96, 12);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      roundRect(ctx, x, barY + 10, slotW, 96, 12);
      ctx.stroke();
    }
    drawPartIcon(ctx, def, x + slotW / 2, barY + 42, 0.8);
    ctx.fillStyle = selected ? '#2b2012' : '#ffffff';
    ctx.font = FONT(11);
    ctx.textAlign = 'center';
    ctx.fillText(def.name.toUpperCase(), x + slotW / 2, barY + 78);
    ctx.fillStyle = afford ? (selected ? '#2b2012' : '#ffd166') : '#ff8787';
    ctx.font = FONT(12);
    ctx.fillText(`$${def.cost}  [${def.key}]`, x + slotW / 2, barY + 96);
    void i;
    x += slotW + gap;
  });
  // Pip perches at the right end of the toolbar.
  drawPip(ctx, state, 1212, barY + 58);
  // Pip's speech bubble above the toolbar, right-aligned so it never
  // runs off the right edge; the tail points down at Pip.
  const line = state.pipLine;
  ctx.font = FONT(13);
  const w = Math.min(420, ctx.measureText(line).width + 30);
  const bx = 1240 - w;
  const by = barY - 44;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, bx, by, w, 34, 12);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1200, by + 34); ctx.lineTo(1216, by + 34); ctx.lineTo(1208, by + 46);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2b2012';
  ctx.textAlign = 'center';
  ctx.fillText(line, bx + w / 2, by + 22);
}

/** A tiny icon of a part, drawn at (x, y) scaled by s. */
function drawPartIcon(ctx, def, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (def.shape === 'beam') {
    ctx.fillStyle = def.material === 'steel' ? '#9aa7b5' : '#c98f4e';
    roundRect(ctx, -26, -6, 52, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#3b2f1e';
    ctx.beginPath(); ctx.arc(-8, 0, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8, 0, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (def.shape === 'wheel') {
    ctx.fillStyle = '#343a40';
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  } else if (def.shape === 'rope') {
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(0, 18); ctx.stroke();
    ctx.fillStyle = '#c98f4e';
    ctx.beginPath(); ctx.arc(0, 22, 6, 0, Math.PI * 2); ctx.fill();
  } else if (def.shape === 'thruster') {
    ctx.fillStyle = '#e03131';
    roundRect(ctx, -14, -12, 28, 24, 5);
    ctx.fill();
    ctx.fillStyle = '#ffa94d';
    ctx.beginPath(); ctx.moveTo(-7, 12); ctx.lineTo(0, 24); ctx.lineTo(7, 12); ctx.closePath(); ctx.fill();
  } else if (def.shape === 'balloon') {
    ctx.fillStyle = '#ff6b9d';
    ctx.beginPath(); ctx.ellipse(0, -4, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, 24); ctx.stroke();
  } else if (def.shape === 'bomb') {
    ctx.fillStyle = '#212529';
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT(12);
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, 4);
  } else if (def.shape === 'ball') {
    ctx.fillStyle = '#ff922b';
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 9, 0.4, 2.2); ctx.stroke();
  } else if (def.shape === 'block') {
    ctx.fillStyle = '#9775fa';
    roundRect(ctx, -14, -14, 28, 28, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT(10);
    ctx.textAlign = 'center';
    ctx.fillText('Z z', 0, 4);
  } else if (def.shape === 'glue') {
    ctx.strokeStyle = '#69db7c';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#2f9e44';
    ctx.font = FONT(9);
    ctx.textAlign = 'center';
    ctx.fillText('GLUE', 0, 3);
  }
  ctx.restore();
}

/** Pip the Pigeon, site foreman, in a tiny yellow hard hat. */
function drawPip(ctx, state, x, y) {
  const mood = state.pipMood;
  ctx.save();
  ctx.translate(x, y);
  if (mood === 'faint') ctx.rotate(0.5);
  // Body: a round grey-blue pigeon.
  ctx.fillStyle = '#74808e';
  ctx.beginPath(); ctx.ellipse(0, 6, 26, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#aeb9c4';
  ctx.beginPath(); ctx.ellipse(0, 14, 16, 12, 0, 0, Math.PI * 2); ctx.fill();
  // Wing.
  ctx.fillStyle = '#5b6b7a';
  ctx.beginPath(); ctx.ellipse(-14, 4, 12, 16, 0.4, 0, Math.PI * 2); ctx.fill();
  if (mood === 'cheer' || mood === 'win') {
    // Wings up!
    ctx.beginPath(); ctx.ellipse(-20, -14, 8, 14, -0.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(20, -14, 8, 14, 0.7, 0, Math.PI * 2); ctx.fill();
  }
  // Head.
  ctx.fillStyle = '#74808e';
  ctx.beginPath(); ctx.arc(2, -18, 17, 0, Math.PI * 2); ctx.fill();
  // Beak.
  ctx.fillStyle = '#ffa94d';
  ctx.beginPath();
  ctx.moveTo(16, -20); ctx.lineTo(28, -15); ctx.lineTo(16, -11);
  ctx.closePath(); ctx.fill();
  // Eyes by mood.
  if (mood === 'faint') {
    ctx.strokeStyle = '#212529';
    ctx.lineWidth = 2;
    for (const ex of [-2, 10]) {
      ctx.beginPath();
      ctx.moveTo(ex - 3, -24); ctx.lineTo(ex + 3, -18);
      ctx.moveTo(ex + 3, -24); ctx.lineTo(ex - 3, -18);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-2, -21, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, -21, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#212529';
    ctx.beginPath(); ctx.arc(-1, -21, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(11, -21, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  if (mood === 'sweat') {
    ctx.fillStyle = '#7ec8e3';
    ctx.beginPath(); ctx.arc(-16, -30, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, -32, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  // Tiny yellow hard hat.
  ctx.fillStyle = '#ffd43b';
  ctx.beginPath(); ctx.arc(2, -24, 15, Math.PI, 0); ctx.fill();
  ctx.fillRect(-13, -26, 30, 4);
  ctx.fillRect(-2, -38, 8, 12);
  // Feet.
  ctx.strokeStyle = '#ffa94d';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-8, 30); ctx.lineTo(-8, 36); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, 30); ctx.lineTo(8, 36); ctx.stroke();
  ctx.restore();
}

/* ---------------- ghost preview + banners ---------------- */

function drawGhost(ctx, state) {
  const g = state.ghost;
  if (!g) return;
  const def = g.def;
  const ok = g.ok;
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.globalAlpha = 0.65;
  // Snap guides.
  ctx.strokeStyle = ok ? '#69db7c' : '#ff6b6b';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 2;
  ctx.strokeRect(-GRID * 3, -GRID * 3, GRID * 6, GRID * 6);
  ctx.setLineDash([]);
  if (def.shape === 'beam') {
    ctx.fillStyle = ok ? '#c98f4e' : '#ff6b6b';
    roundRect(ctx, -def.w / 2, -def.h / 2, def.w, def.h, 4);
    ctx.fill();
  } else if (def.shape === 'wheel' || def.shape === 'ball' || def.shape === 'bomb' || def.shape === 'balloon') {
    ctx.fillStyle = ok ? '#ffd166' : '#ff6b6b';
    ctx.beginPath(); ctx.arc(0, 0, def.r ?? 16, 0, Math.PI * 2); ctx.fill();
  } else if (def.shape === 'block' || def.shape === 'thruster') {
    ctx.fillStyle = ok ? '#9775fa' : '#ff6b6b';
    roundRect(ctx, -22, -15, 44, 30, 5);
    ctx.fill();
  } else if (def.shape === 'rope') {
    ctx.strokeStyle = ok ? '#8a5a33' : '#ff6b6b';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 100); ctx.stroke();
  } else if (def.shape === 'glue') {
    ctx.strokeStyle = ok ? '#69db7c' : '#ff6b6b';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = ok ? '#ffffff' : '#ff8787';
  ctx.font = FONT(12);
  ctx.textAlign = 'center';
  // Coordinates are relative here: the context is already translated to
  // the ghost position.
  ctx.fillText(ok ? `PLACE ${def.name.toUpperCase()} — $${def.cost}` : 'NO ROOM / NO COINS', 0, 52);
  ctx.restore();
}

function drawBanners(ctx, state) {
  if (state.won && state.banner) {
    // Confetti already bursts in-world; the banner sits on top, unobscured.
    ctx.save();
    ctx.translate(STAGE_W / 2, 250);
    ctx.fillStyle = 'rgba(43, 32, 18, 0.55)';
    roundRect(ctx, -330, -84, 660, 190, 24);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    roundRect(ctx, -330, -84, 660, 190, 24);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.font = FONT(44);
    ctx.textAlign = 'center';
    ctx.fillText(state.banner.title, 0, -8);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT(16);
    ctx.fillText(state.banner.sub, 0, 26);
    // Stars.
    for (let i = 0; i < 3; i += 1) {
      const sx = (i - 1) * 56;
      ctx.fillStyle = i < state.stars ? '#ffd166' : 'rgba(255,255,255,0.25)';
      ctx.font = FONT(40);
      ctx.fillText('★', sx, 78);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT(15);
    ctx.fillText(
      `PARTS ${state.parts.length}   TIME ${fmtTime(state.winAt)}   SCORE ${state.score}   DELIVERED 1`,
      0, 106 - 14,
    );
    ctx.restore();
    return;
  }
  // Challenge intro card, first seconds of a fresh run (not in staged shots).
  if (state.time < 5 && !state.won && !state.hideIntro) {
    const alpha = state.time > 4 ? Math.max(0, 5 - state.time) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(STAGE_W / 2, 240);
    ctx.fillStyle = 'rgba(43, 32, 18, 0.85)';
    roundRect(ctx, -300, -70, 600, 140, 20);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.font = FONT(30);
    ctx.textAlign = 'center';
    ctx.fillText(state.challenge.name.toUpperCase(), 0, -16);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT(15);
    ctx.fillText(state.challenge.goal, 0, 14);
    ctx.fillStyle = '#ffd166';
    ctx.font = FONT(13);
    ctx.fillText(state.challenge.hint, 0, 42);
    ctx.restore();
  }
}
