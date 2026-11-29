// How the cost grew with the size of the input: the player's best run at each level, drawn against the
// curves the game's lesson names. This is where "how work grows" stops being a formula.

import { createElement, Fragment } from '../../ui/view.ts';
import { levelRecord } from '../../core/play.ts';
import { useLearner } from '../../data/store.ts';
import type { GameDef } from '../types.ts';

const W = 320;
const H = 150;
const PAD = { l: 8, r: 76, t: 10, b: 22 };

export function Growth({ game }: { game: GameDef }) {
  const state = useLearner((s) => s.state);
  const curves = game.lesson.curves ?? [];
  const points = game.levels
    .filter((l) => l.n !== undefined)
    .map((l) => ({ n: l.n!, best: levelRecord(state, game.id, l.id)?.stars ? levelRecord(state, game.id, l.id)!.best : null }));
  if (!curves.length || points.length < 2) return null;

  const ns = points.map((p) => p.n);
  const n0 = Math.min(...ns);
  const n1 = Math.max(...ns);
  const top = Math.max(...curves.map((c) => c.f(n1)), ...points.map((p) => p.best ?? 0)) * 1.05;
  const x = (n: number) => PAD.l + ((n - n0) / (n1 - n0)) * (W - PAD.l - PAD.r);
  const y = (v: number) => H - PAD.b - (v / top) * (H - PAD.t - PAD.b);
  const samples = Array.from({ length: 25 }, (_, i) => n0 + ((n1 - n0) * i) / 24);
  const played = points.filter((p) => p.best !== null);

  return (
    <figure className="growth">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="How the cost grew with size">
        <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} className="growth__axis" />
        {curves.map((c) => (
          <g key={c.label}>
            <polyline className="growth__curve" points={samples.map((n) => `${x(n)},${y(c.f(n))}`).join(' ')} />
            <text className="growth__name" x={W - PAD.r + 6} y={y(c.f(n1)) + 4}>{c.label}</text>
          </g>
        ))}
        {played.length > 1 && <polyline className="growth__yours" points={played.map((p) => `${x(p.n)},${y(p.best!)}`).join(' ')} />}
        {played.map((p) => (
          <circle key={p.n} className="growth__bead" cx={x(p.n)} cy={y(p.best!)} r="5" />
        ))}
        {points.map((p) => (
          <text key={p.n} className="growth__tick" x={x(p.n)} y={H - 6} textAnchor="middle">{p.n}</text>
        ))}
      </svg>
      <figcaption className="t-label">Your best run at each size</figcaption>
    </figure>
  );
}
