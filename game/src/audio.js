// Synthesized sound effects for SKYBRIDGE WORKS.
//
// No audio files: every sound is a tiny WebAudio oscillator, built lazily
// on the first real user gesture (browsers block audio before that) and
// silent in headless screenshot runs. M toggles mute.

const NOTES = { boing: [520, 180], pop: [880, 660], snap: [300, 420] };

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.enabled = true;
  }

  /** Call from a user gesture; safe to call any time, does nothing twice. */
  unlock() {
    if (this.ctx || typeof window === 'undefined') return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  _tone(freqA, freqB, dur, type, vol) {
    if (!this.ctx || this.muted || !this.enabled) return;
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqA, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      /* audio is decoration; never break the game */
    }
  }

  boing() { this._tone(NOTES.boing[0], NOTES.boing[1], 0.18, 'sine', 0.12); }
  pop() { this._tone(NOTES.pop[0], NOTES.pop[1], 0.09, 'square', 0.08); }
  snap() { this._tone(NOTES.snap[0], NOTES.snap[1], 0.06, 'triangle', 0.12); }
  thud() { this._tone(140, 60, 0.12, 'sine', 0.16); }
  creak() { this._tone(220, 160, 0.25, 'sawtooth', 0.04); }

  /** A slide-whistle fall: high to low, for collapses. */
  whistleDown() {
    if (!this.ctx || this.muted) return;
    this._tone(1200, 220, 0.7, 'sine', 0.1);
  }

  /** A little win fanfare: three rising notes. */
  fanfare() {
    if (!this.ctx || this.muted) return;
    const seq = [523, 659, 784, 1047];
    seq.forEach((f, i) => {
      setTimeout(() => this._tone(f, f, 0.22, 'triangle', 0.12), i * 110);
    });
  }

  /** A short explosion: noise-ish low thump. */
  boom() {
    if (!this.ctx || this.muted) return;
    this._tone(90, 35, 0.4, 'sawtooth', 0.2);
  }
}
