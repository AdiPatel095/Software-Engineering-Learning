import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { blobs, classifierScores, linePoints, noisySine, shapeData, twoClass } from '../../engine/ml/data.ts';
import { SURFACES, reachedMin, runGD } from '../../engine/ml/descent.ts';
import { assign, inertia, initCentroids, moveCentroids } from '../../engine/ml/kmeans.ts';
import { bestLine, lineLoss } from '../../engine/ml/linear.ts';
import { evaluateClassifier } from '../../engine/ml/logistic.ts';
import { confusion, precision, recall, thresholdGoalMet } from '../../engine/ml/metrics.ts';
import { MLP } from '../../engine/ml/mlp.ts';
import { degreeSweep } from '../../engine/ml/poly.ts';
import { mulberry32 } from '../../engine/ml/random.ts';
import { sample, softmax } from '../../engine/ml/softmax.ts';

const range = (lo: number, hi: number, step: number) => {
  const out: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) out.push(Number(v.toFixed(6)));
  return out;
};

describe('random', () => {
  it('is deterministic per seed', () => {
    const a = mulberry32(5);
    const b = mulberry32(5);
    assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  });
});

describe('line fit', () => {
  for (const outlier of [false, true])
    for (const kind of ['mse', 'mae'] as const) {
      it(`best ${kind} line beats perturbed lines (outlier=${outlier})`, () => {
        const pts = linePoints(outlier);
        const best = bestLine(pts, kind);
        for (const [dw, db] of [[0.05, 0], [-0.05, 0], [0, 0.2], [0, -0.2], [0.1, -0.3]])
          assert.ok(lineLoss(pts, best.w + dw, best.b + db, kind) >= best.loss - 1e-9);
      });
      it(`goal is reachable on the slider grid and not met at the start (${kind}, outlier=${outlier})`, () => {
        const pts = linePoints(outlier);
        const target = bestLine(pts, kind).loss * 1.15;
        assert.ok(lineLoss(pts, -0.3, 6, kind) > target);
        const ok = range(-1, 3, 0.01).some((w) => range(-4, 8, 0.05).some((b) => lineLoss(pts, w, b, kind) <= target));
        assert.ok(ok);
      });
    }
  it('the outlier pulls the MSE line much more than the MAE line', () => {
    const clean = bestLine(linePoints(false), 'mse');
    const mse = bestLine(linePoints(true), 'mse');
    const mae = bestLine(linePoints(true), 'mae');
    assert.ok(Math.abs(mse.w - clean.w) > Math.abs(mae.w - clean.w));
  });
});

describe('gradient descent', () => {
  it('converges on the bowl at a sensible rate and diverges at a large one', () => {
    const good = runGD('bowl', -3, 0.3, 25);
    assert.ok(reachedMin('bowl', good[good.length - 1]));
    const bad = runGD('bowl', -3, 1.1, 25);
    assert.ok(Math.abs(bad[bad.length - 1]) > 8);
  });
  it('a tiny rate runs out of steps (default start is not solved)', () => {
    const slow = runGD('bowl', -3, 0.02, 25);
    assert.ok(!reachedMin('bowl', slow[slow.length - 1]));
  });
  it('bumpy surface traps the default start in a local minimum, but the goal is reachable', () => {
    const trapped = runGD('bumpy', 3, 0.05, 200);
    assert.ok(trapped[trapped.length - 1] > 1.5);
    const ok = range(-3.5, 3.5, 0.1).some((start) =>
      Math.abs(start - SURFACES.bumpy.min) >= 1 && range(0.01, 1, 0.01).some((lr) => {
        const p = runGD('bumpy', start, lr, 25);
        return reachedMin('bumpy', p[p.length - 1]);
      }),
    );
    assert.ok(ok);
  });
});

describe('decision boundary', () => {
  for (const [kind, target] of [['separable', 0.95], ['overlap', 0.85]] as const)
    it(`${kind}: target ${target} reachable on the slider grid, not at the start`, () => {
      const pts = twoClass(kind);
      assert.ok(evaluateClassifier({ angleDeg: 135, offset: 0.5, sharpness: 1.5 }, pts).accuracy < target);
      const ok = range(0, 359, 1).some((a) => range(-3, 3, 0.05).some((o) => evaluateClassifier({ angleDeg: a, offset: o, sharpness: 1.5 }, pts).accuracy >= target));
      assert.ok(ok);
    });
});

describe('overfitting', () => {
  it('validation error is U-shaped: best degree in 2..6 and high degrees overfit', () => {
    const { train, val } = noisySine(0.25);
    const sweep = degreeSweep(train, val, 10);
    const best = sweep.reduce((a, b) => (b.val < a.val ? b : a));
    assert.ok(best.degree >= 2 && best.degree <= 6, `best degree ${best.degree}`);
    assert.ok(sweep[9].val > best.val * 2);
    assert.ok(sweep[0].val > best.val * 1.5);
    assert.ok(sweep[9].train < sweep[0].train);
  });
});

describe('threshold metrics', () => {
  it('computes precision and recall on a known matrix', () => {
    const items = [
      { score: 0.9, label: 1 as const },
      { score: 0.8, label: 1 as const },
      { score: 0.7, label: 0 as const },
      { score: 0.3, label: 1 as const },
      { score: 0.2, label: 0 as const },
    ];
    const c = confusion(items, 0.5);
    assert.deepEqual(c, { tp: 2, fp: 1, tn: 1, fn: 1 });
    assert.equal(precision(c), 2 / 3);
    assert.equal(recall(c), 2 / 3);
  });
  for (const [scenario, start] of [['screening', 0.6], ['spam', 0.35]] as const)
    it(`${scenario}: goal reachable on the slider, not at the start`, () => {
      const items = classifierScores(scenario);
      assert.ok(!thresholdGoalMet(scenario, confusion(items, start)));
      assert.ok(range(0, 1, 0.01).some((t) => thresholdGoalMet(scenario, confusion(items, t))));
    });
  it('stacked dots fit in the plot', () => {
    for (const scenario of ['screening', 'spam'] as const) {
      const bins = new Map<string, number>();
      for (const it of classifierScores(scenario)) {
        const key = `${it.label}-${Math.round(it.score * 40)}`;
        bins.set(key, (bins.get(key) ?? 0) + 1);
      }
      assert.ok(Math.max(...bins.values()) <= 10);
    }
  });
});

describe('tiny MLP', () => {
  const trainTo = (m: MLP, data: ReturnType<typeof shapeData>, maxSteps: number) => {
    for (let i = 0; i < maxSteps && m.accuracy(data) < 0.9; i++) m.step(data, 0.2);
    return m.accuracy(data);
  };
  for (const kind of ['circle', 'xor'] as const) {
    it(`8 tanh units reach 90% on ${kind} within 1500 steps`, () => {
      assert.ok(trainTo(new MLP(8, 'tanh', 1), shapeData(kind), 1500) >= 0.9);
    });
    it(`8 relu units reach 90% on ${kind} within 1500 steps`, () => {
      assert.ok(trainTo(new MLP(8, 'relu', 1), shapeData(kind), 1500) >= 0.9);
    });
  }
  it('no hidden layer (logistic regression) stays below 80% on circle', () => {
    const m = new MLP(0, 'linear', 1);
    const d = shapeData('circle');
    for (let i = 0; i < 2000; i++) m.step(d, 0.2);
    assert.ok(m.accuracy(d) < 0.8);
  });
  it('linear activations stay below 80% on circle however many units', () => {
    const m = new MLP(8, 'linear', 1);
    const d = shapeData('circle');
    for (let i = 0; i < 2000; i++) m.step(d, 0.2);
    assert.ok(m.accuracy(d) < 0.8);
  });
  it('loss decreases with training', () => {
    const m = new MLP(4, 'tanh', 2);
    const d = shapeData('xor');
    const first = m.step(d, 0.2);
    let last = first;
    for (let i = 0; i < 300; i++) last = m.step(d, 0.2);
    assert.ok(last < first);
  });
});

describe('k-means', () => {
  it('inertia never increases and the algorithm converges', () => {
    const pts = blobs(3);
    for (const seed of [1, 2, 3, 4, 5]) {
      let c = initCentroids(pts, 3, seed);
      let labels = assign(pts, c);
      let prev = inertia(pts, labels, c);
      let converged = false;
      for (let i = 0; i < 50 && !converged; i++) {
        c = moveCentroids(pts, labels, c);
        const afterMove = inertia(pts, labels, c);
        assert.ok(afterMove <= prev + 1e-9);
        const next = assign(pts, c);
        const afterAssign = inertia(pts, next, c);
        assert.ok(afterAssign <= afterMove + 1e-9);
        converged = next.every((v, j) => v === labels[j]);
        labels = next;
        prev = afterAssign;
      }
      assert.ok(converged);
    }
  });
});

describe('softmax and sampling', () => {
  const logits = [3.2, 2.4, 2.0, 1.6, 0.9, 0.6, -0.5, -1.2];
  it('sums to 1', () => {
    for (const T of [0.1, 1, 2.5]) assert.ok(Math.abs(softmax(logits, T).reduce((a, b) => a + b, 0) - 1) < 1e-9);
  });
  it('low temperature concentrates mass, high temperature spreads it', () => {
    assert.ok(softmax(logits, 0.2)[0] > 0.95);
    assert.ok(softmax(logits, 2.5)[0] < 0.35);
  });
  it('samples follow the probabilities', () => {
    const rng = mulberry32(3);
    const p = softmax(logits, 1);
    const counts = new Array(logits.length).fill(0);
    for (let i = 0; i < 5000; i++) counts[sample(p, rng)]++;
    assert.ok(Math.abs(counts[0] / 5000 - p[0]) < 0.03);
  });
});
