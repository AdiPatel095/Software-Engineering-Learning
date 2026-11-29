import type { Pt } from './data.ts';

/** x in [0, 1] mapped to [-1, 1] keeps the normal equations well conditioned. */
const norm = (x: number) => 2 * x - 1;

/** Solves A·x = b in place with partial pivoting. */
export function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    [b[c], b[p]] = [b[p], b[c]];
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c];
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r];
    for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k];
    x[r] = s / A[r][r];
  }
  return x;
}

/** Least-squares polynomial with a tiny ridge term. Returns coefficients in normalised x. */
export function polyfit(pts: Pt[], degree: number, ridge = 1e-6): number[] {
  const d = degree + 1;
  const A = Array.from({ length: d }, () => new Array<number>(d).fill(0));
  const b = new Array<number>(d).fill(0);
  for (const p of pts) {
    const t = norm(p.x);
    const pow = Array.from({ length: d }, (_, i) => t ** i);
    for (let i = 0; i < d; i++) {
      b[i] += pow[i] * p.y;
      for (let j = 0; j < d; j++) A[i][j] += pow[i] * pow[j];
    }
  }
  for (let i = 1; i < d; i++) A[i][i] += ridge;
  return solve(A, b);
}

export function polyEval(coef: number[], x: number): number {
  const t = norm(x);
  let s = 0;
  for (let i = coef.length - 1; i >= 0; i--) s = s * t + coef[i];
  return s;
}

export const polyMSE = (coef: number[], pts: Pt[]) => pts.reduce((s, p) => s + (p.y - polyEval(coef, p.x)) ** 2, 0) / pts.length;

/** Training and validation error for every degree 1..maxDegree. */
export function degreeSweep(train: Pt[], val: Pt[], maxDegree = 10) {
  return Array.from({ length: maxDegree }, (_, i) => {
    const coef = polyfit(train, i + 1);
    return { degree: i + 1, coef, train: polyMSE(coef, train), val: polyMSE(coef, val) };
  });
}
