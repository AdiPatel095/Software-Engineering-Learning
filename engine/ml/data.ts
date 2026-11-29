import { clamp, gaussian, mulberry32 } from './random.ts';

export type Pt = { x: number; y: number };
export type LabeledPt = { x: number; y: number; label: 0 | 1 };

/** Points around y = 0.8x + 2 on x in [0, 10]; optional outlier far below the trend. */
export function linePoints(outlier = false): Pt[] {
  const rng = mulberry32(7);
  const pts: Pt[] = [];
  for (let i = 0; i < 12; i++) {
    const x = 0.5 + (i * 9) / 11 + (rng() - 0.5) * 0.4;
    pts.push({ x, y: 0.8 * x + 2 + gaussian(rng) * 0.8 });
  }
  if (outlier) pts.push({ x: 9, y: -1 });
  return pts;
}

/** Two gaussian classes in [-3, 3]². 'separable' barely overlaps, 'overlap' needs a compromise. */
export function twoClass(kind: 'separable' | 'overlap' = 'separable'): LabeledPt[] {
  const rng = mulberry32(kind === 'separable' ? 11 : 12);
  const sd = kind === 'separable' ? 0.55 : 1.0;
  const pts: LabeledPt[] = [];
  for (let i = 0; i < 30; i++) {
    pts.push({ x: clamp(-1.2 + gaussian(rng) * sd, -2.9, 2.9), y: clamp(-0.8 + gaussian(rng) * sd, -2.9, 2.9), label: 0 });
    pts.push({ x: clamp(1.2 + gaussian(rng) * sd, -2.9, 2.9), y: clamp(0.8 + gaussian(rng) * sd, -2.9, 2.9), label: 1 });
  }
  return pts;
}

/** Datasets for the neural-net lab, in [-3, 3]². */
export function shapeData(kind: 'circle' | 'xor' | 'linear' = 'circle'): LabeledPt[] {
  const rng = mulberry32(kind === 'circle' ? 21 : kind === 'xor' ? 22 : 23);
  const pts: LabeledPt[] = [];
  while (pts.length < 140) {
    const x = (rng() * 2 - 1) * 2.8;
    const y = (rng() * 2 - 1) * 2.8;
    if (kind === 'circle') {
      const r = Math.hypot(x, y);
      if (Math.abs(r - 1.9) < 0.2) continue;
      pts.push({ x, y, label: r < 1.9 ? 1 : 0 });
    } else if (kind === 'xor') {
      if (Math.abs(x) < 0.3 || Math.abs(y) < 0.3) continue;
      pts.push({ x, y, label: x * y > 0 ? 1 : 0 });
    } else {
      const s = x + 0.6 * y - 0.3;
      if (Math.abs(s) < 0.3) continue;
      pts.push({ x, y, label: s > 0 ? 1 : 0 });
    }
  }
  return pts;
}

/** k gaussian blobs on a circle of radius 2. */
export function blobs(k = 3): Pt[] {
  const rng = mulberry32(31 + k);
  const pts: Pt[] = [];
  for (let c = 0; c < k; c++) {
    const a = (2 * Math.PI * c) / k + 0.4;
    const cx = 2 * Math.cos(a);
    const cy = 2 * Math.sin(a);
    for (let i = 0; i < 25; i++) pts.push({ x: cx + gaussian(rng) * 0.45, y: cy + gaussian(rng) * 0.45 });
  }
  return pts;
}

/** y = sin(2πx) + noise on x in [0, 1]: a small training set and a larger validation set. */
export function noisySine(noise = 0.25): { train: Pt[]; val: Pt[] } {
  const rng = mulberry32(41);
  const make = (n: number): Pt[] =>
    Array.from({ length: n }, () => rng())
      .sort((a, b) => a - b)
      .map((x) => ({ x, y: Math.sin(2 * Math.PI * x) + gaussian(rng) * noise }));
  return { train: make(14), val: make(40) };
}

export type Scored = { score: number; label: 0 | 1 };

/** Model scores in (0, 1) with true labels. 'screening': label 1 = has the disease. 'spam': label 1 = spam. */
export function classifierScores(scenario: 'screening' | 'spam' = 'screening'): Scored[] {
  const rng = mulberry32(scenario === 'screening' ? 51 : 52);
  const out: Scored[] = [];
  const add = (n: number, mean: number, sd: number, label: 0 | 1) => {
    for (let i = 0; i < n; i++) out.push({ score: clamp(mean + gaussian(rng) * sd, 0.01, 0.99), label });
  };
  if (scenario === 'screening') {
    add(30, 0.65, 0.15, 1);
    add(90, 0.3, 0.13, 0);
  } else {
    add(60, 0.72, 0.13, 1);
    add(60, 0.3, 0.1, 0);
  }
  return out;
}
