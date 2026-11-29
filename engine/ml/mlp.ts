import type { LabeledPt } from './data.ts';
import { gaussian, mulberry32 } from './random.ts';
import { sigmoid } from './logistic.ts';

export type Activation = 'linear' | 'relu' | 'tanh';

/**
 * Tiny network 2 → H → 1 with a sigmoid output and cross-entropy loss, trained with full-batch
 * gradient descent plus momentum. H = 0 is plain logistic regression. Inputs are scaled by 1/3.
 */
export class MLP {
  readonly hidden: number;
  readonly act: Activation;
  W1: number[][];
  b1: number[];
  W2: number[];
  b2 = 0;
  steps = 0;
  private v: number[];

  constructor(hidden: number, act: Activation, seed = 1) {
    this.hidden = hidden;
    this.act = act;
    const rng = mulberry32(seed);
    this.W1 = Array.from({ length: hidden }, () => [gaussian(rng) * 1.2, gaussian(rng) * 1.2]);
    this.b1 = Array.from({ length: hidden }, () => gaussian(rng) * 0.5);
    this.W2 = Array.from({ length: hidden || 2 }, () => gaussian(rng) * (hidden ? 0.8 : 0.1));
    this.v = new Array(this.paramCount()).fill(0);
  }

  private paramCount() {
    return this.hidden ? this.hidden * 4 + 1 : 3;
  }

  private f(z: number) {
    return this.act === 'tanh' ? Math.tanh(z) : this.act === 'relu' ? Math.max(0, z) : z;
  }

  private df(z: number, a: number) {
    return this.act === 'tanh' ? 1 - a * a : this.act === 'relu' ? (z > 0 ? 1 : 0) : 1;
  }

  predict(x: number, y: number): number {
    const u = x / 3;
    const v = y / 3;
    if (!this.hidden) return sigmoid(this.W2[0] * u + this.W2[1] * v + this.b2);
    let s = this.b2;
    for (let h = 0; h < this.hidden; h++) s += this.W2[h] * this.f(this.W1[h][0] * u + this.W1[h][1] * v + this.b1[h]);
    return sigmoid(s);
  }

  /** One full-batch update. Returns the mean cross-entropy before the update. */
  step(data: LabeledPt[], lr = 0.5, momentum = 0.9): number {
    const H = this.hidden;
    const g = new Array<number>(this.paramCount()).fill(0);
    let loss = 0;
    for (const p of data) {
      const u = p.x / 3;
      const v = p.y / 3;
      if (!H) {
        const out = sigmoid(this.W2[0] * u + this.W2[1] * v + this.b2);
        const d = out - p.label;
        g[0] += d * u;
        g[1] += d * v;
        g[2] += d;
        loss += -Math.log(Math.max(1e-9, p.label ? out : 1 - out));
        continue;
      }
      const z = new Array<number>(H);
      const a = new Array<number>(H);
      let s = this.b2;
      for (let h = 0; h < H; h++) {
        z[h] = this.W1[h][0] * u + this.W1[h][1] * v + this.b1[h];
        a[h] = this.f(z[h]);
        s += this.W2[h] * a[h];
      }
      const out = sigmoid(s);
      const d = out - p.label;
      loss += -Math.log(Math.max(1e-9, p.label ? out : 1 - out));
      for (let h = 0; h < H; h++) {
        const dh = d * this.W2[h] * this.df(z[h], a[h]);
        g[h * 4] += dh * u;
        g[h * 4 + 1] += dh * v;
        g[h * 4 + 2] += dh;
        g[h * 4 + 3] += d * a[h];
      }
      g[H * 4] += d;
    }
    const n = data.length;
    for (let i = 0; i < g.length; i++) this.v[i] = momentum * this.v[i] - (lr * g[i]) / n;
    if (!H) {
      this.W2[0] += this.v[0];
      this.W2[1] += this.v[1];
      this.b2 += this.v[2];
    } else {
      for (let h = 0; h < H; h++) {
        this.W1[h][0] += this.v[h * 4];
        this.W1[h][1] += this.v[h * 4 + 1];
        this.b1[h] += this.v[h * 4 + 2];
        this.W2[h] += this.v[h * 4 + 3];
      }
      this.b2 += this.v[H * 4];
    }
    this.steps++;
    return loss / n;
  }

  accuracy(data: LabeledPt[]): number {
    return data.filter((p) => (this.predict(p.x, p.y) > 0.5 ? 1 : 0) === p.label).length / data.length;
  }
}
