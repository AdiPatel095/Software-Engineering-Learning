// What a touch sounds and feels like. Every bead has a note: beads in order play a rising scale, so a sorted
// rod can be heard. Sounds are synthesized (no files). Haptics use the browser's vibration where it has one
// (Android); Safari on the iPhone has none, so there the touch is felt only through the sound.

type Haptic = 'tick' | 'clack' | 'win' | 'fail';

/** How long each kind buzzes, in milliseconds: the pattern the iPhone app's taps were closest to. */
const BUZZ: Record<Haptic, number | number[]> = { tick: 8, clack: 14, win: [18, 60, 28], fail: [30, 40, 30] };

const KEY = 'sel.sound';
let muted = false;
try {
  muted = localStorage.getItem(KEY) === 'off';
} catch {
  // Private browsing: the choice lasts for this page only.
}

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (muted) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function haptic(kind: Haptic) {
  try {
    navigator.vibrate?.(BUZZ[kind]);
  } catch {
    // No vibration here.
  }
}

/** A struck bar: a sine with a fast attack that dies away, and a little of its fourth harmonic for the knock. */
function strike(freq: number, gain = 0.16, length = 0.32, at = 0) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const out = a.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(gain, t + 0.004);
  out.gain.exponentialRampToValueAtTime(0.0001, t + length);
  out.connect(a.destination);
  for (const [mult, level] of [[1, 1], [4, 0.22]] as const) {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * mult, t);
    g.gain.value = level;
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + length + 0.02);
  }
}

/** Two beads meeting: a short dry knock. */
function knock(gain = 0.12, at = 0) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(880, t);
  o.frequency.exponentialRampToValueAtTime(220, t + 0.05);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + 0.09);
}

// A major pentatonic scale from A3: any run of beads sounds agreeable, in order or not.
const STEPS = [0, 2, 4, 7, 9];
const pitch = (i: number) => 220 * 2 ** ((STEPS[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12);

export const feel = {
  /** A bead spent on the rail. */
  spend() {
    knock(0.1);
    haptic('tick');
  },
  /** A bead picked up or set down. `i` is its rank among `n`, when it has a value to sing. */
  bead(i?: number, n = 8) {
    if (i === undefined) knock(0.08);
    else strike(pitch(Math.round((i / Math.max(1, n - 1)) * 9)), 0.13, 0.26);
    haptic('tick');
  },
  /** Two things meeting: a swap, a weighing landing. */
  clack() {
    knock(0.14);
    haptic('clack');
  },
  /** A wrong or wasted move. */
  thud() {
    strike(110, 0.14, 0.18);
    haptic('fail');
  },
  /** The rod in order: every bead plays, low to high. */
  run(n: number) {
    for (let i = 0; i < n; i++) strike(pitch(Math.round((i / Math.max(1, n - 1)) * 9)), 0.12, 0.3, i * 0.07);
    haptic('win');
  },
  /** A level solved. */
  win() {
    for (const [i, s] of [0, 2, 4, 7].entries()) strike(pitch(5 + s), 0.13, 0.45, i * 0.09);
    haptic('win');
  },
  get muted() {
    return muted;
  },
  mute(off: boolean) {
    muted = off;
    try {
      localStorage.setItem(KEY, off ? 'off' : 'on');
    } catch {
      // Private browsing.
    }
  },
};

/** True when the person asked the system for less motion: beads are placed rather than rolled. */
export const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
