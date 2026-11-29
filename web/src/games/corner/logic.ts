// Corner to corner: two tables filled the same way.
//   grid:  how many routes lead from the top left cell to the bottom right one, moving only right or down,
//          around blocked cells. A route can be walked (one step a move) or the cells can be filled: a cell
//          takes the sum of the cell above it and the cell to its left, once both are known.
//   words: the longest common subsequence of two words. The cell in row i, column j is the answer for the
//          first i letters of one word and the first j of the other: the diagonal neighbor plus 1 when the
//          two letters match, else the larger of the cell above and the cell to the left.

export type Cell = readonly [row: number, col: number];

// ---------- the grid ----------

export type Grid = { rows: number; cols: number; blocked: boolean[][] };

/** A grid from rows of text: '.' is open, '#' is blocked. */
export const grid = (lines: string[]): Grid => ({ rows: lines.length, cols: lines[0].length, blocked: lines.map((line) => [...line].map((ch) => ch === '#')) });

export const open = (g: Grid, r: number, c: number) => r >= 0 && c >= 0 && r < g.rows && c < g.cols && !g.blocked[r][c];
export const openCells = (g: Grid) => g.blocked.flat().filter((b) => !b).length;
/** Moves in one whole route. */
export const routeLength = (g: Grid) => g.rows + g.cols - 2;

/** The routes that reach every cell: the table the player fills in. */
export function routesTo(g: Grid): number[][] {
  const out = g.blocked.map((row) => row.map(() => 0));
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      if (g.blocked[r][c]) continue;
      out[r][c] = r === 0 && c === 0 ? 1 : (r > 0 ? out[r - 1][c] : 0) + (c > 0 ? out[r][c - 1] : 0);
    }
  }
  return out;
}

export const routes = (g: Grid) => routesTo(g)[g.rows - 1][g.cols - 1];

export type Known = (number | null)[][];

export const blank = (g: Grid): Known => g.blocked.map((row) => row.map(() => null));

/** A cell can be filled when the cell above it and the cell to its left are known, blocked or off the grid. */
export function ready(g: Grid, known: Known, r: number, c: number): boolean {
  if (!open(g, r, c) || known[r][c] !== null) return false;
  return (!open(g, r - 1, c) || known[r - 1][c] !== null) && (!open(g, r, c - 1) || known[r][c - 1] !== null);
}

/** Fill a ready cell: the first cell holds 1, every other the sum of what is above and to the left. */
export function fill(g: Grid, known: Known, r: number, c: number): Known {
  if (!ready(g, known, r, c)) return known;
  const out = known.map((row) => [...row]);
  out[r][c] = r === 0 && c === 0 ? 1 : (open(g, r - 1, c) ? known[r - 1][c]! : 0) + (open(g, r, c - 1) ? known[r][c - 1]! : 0);
  return out;
}

/** The largest number written so far. */
export const most = (known: Known) => Math.max(0, ...known.flat().map((v) => v ?? 0));

/** A walk in progress is the moves made from the top left: 'R' and 'D'. */
export function walker(path: string): Cell {
  let r = 0;
  let c = 0;
  for (const move of path) {
    if (move === 'D') r++;
    else c++;
  }
  return [r, c];
}

/** The move that takes the walker to a cell, when that cell is the open one to its right or below it. */
export function moveTo(g: Grid, path: string, r: number, c: number): 'R' | 'D' | null {
  const [wr, wc] = walker(path);
  if (!open(g, r, c)) return null;
  if (r === wr && c === wc + 1) return 'R';
  if (c === wc && r === wr + 1) return 'D';
  return null;
}

export const atCorner = (g: Grid, path: string) => {
  const [r, c] = walker(path);
  return r === g.rows - 1 && c === g.cols - 1;
};

/** The cells the corner's number is built from, directly or not: what filling has to cover. */
export function needed(g: Grid): number {
  const seen = g.blocked.map((row) => row.map(() => false));
  const visit = (r: number, c: number): number => {
    if (!open(g, r, c) || seen[r][c]) return 0;
    seen[r][c] = true;
    return 1 + visit(r - 1, c) + visit(r, c - 1);
  };
  return visit(g.rows - 1, g.cols - 1);
}

/** The fewest steps that settle the count: fill what the corner needs, or walk every route, whichever is less. */
export const fewestSteps = (g: Grid) => Math.min(needed(g), routes(g) * routeLength(g));

// ---------- the two words ----------

export type Words = { down: string; across: string };
export type Source = 'diagonal' | 'above' | 'left';

/** The finished table, with a row and a column of zeros for the empty beginnings. */
export function lcsTable(w: Words): number[][] {
  const t = Array.from({ length: w.down.length + 1 }, () => Array.from({ length: w.across.length + 1 }, () => 0));
  for (let i = 1; i <= w.down.length; i++) {
    for (let j = 1; j <= w.across.length; j++) {
      t[i][j] = w.down[i - 1] === w.across[j - 1] ? t[i - 1][j - 1] + 1 : Math.max(t[i - 1][j], t[i][j - 1]);
    }
  }
  return t;
}

/** The table at the start: only the zeros of the empty beginnings. */
export const lcsBlank = (w: Words): Known => Array.from({ length: w.down.length + 1 }, (_, i) => Array.from({ length: w.across.length + 1 }, (_, j) => (i === 0 || j === 0 ? 0 : null)));

export const letters = (w: Words, i: number, j: number) => [w.down[i - 1], w.across[j - 1]] as const;

/** A cell can be worked on once its three neighbors (above, left, diagonal) are known. */
export const lcsReady = (known: Known, i: number, j: number) => i >= 1 && j >= 1 && i < known.length && j < known[0].length && known[i][j] === null && known[i - 1][j] !== null && known[i][j - 1] !== null && known[i - 1][j - 1] !== null;

/** Which neighbor a tapped cell is to cell (i, j), if any. */
export function sourceAt(i: number, j: number, r: number, c: number): Source | null {
  if (r === i - 1 && c === j - 1) return 'diagonal';
  if (r === i - 1 && c === j) return 'above';
  if (r === i && c === j - 1) return 'left';
  return null;
}

/** The neighbors a ready cell may take from: the diagonal on a match, else whichever of above and left is larger. */
export function rightSources(w: Words, known: Known, i: number, j: number): Source[] {
  const [a, b] = letters(w, i, j);
  if (a === b) return ['diagonal'];
  const above = known[i - 1][j]!;
  const left = known[i][j - 1]!;
  return above > left ? ['above'] : left > above ? ['left'] : ['above', 'left'];
}

/** Take from a neighbor: the cell is filled when the choice is right, and left empty when it is not. */
export function take(w: Words, known: Known, i: number, j: number, from: Source): { known: Known; right: boolean } {
  if (!lcsReady(known, i, j) || !rightSources(w, known, i, j).includes(from)) return { known, right: false };
  const out = known.map((row) => [...row]);
  out[i][j] = from === 'diagonal' ? known[i - 1][j - 1]! + 1 : from === 'above' ? known[i - 1][j]! : known[i][j - 1]!;
  return { known: out, right: true };
}

/** The next cell that can be worked on, reading the table like a page from the cell after (i, j). */
export function nextReady(known: Known, i = 1, j = 0): Cell | null {
  const cols = known[0].length;
  for (let k = i * cols + j + 1; k < known.length * cols; k++) {
    const r = Math.floor(k / cols);
    const c = k % cols;
    if (lcsReady(known, r, c)) return [r, c];
  }
  for (let k = 0; k <= i * cols + j; k++) {
    const r = Math.floor(k / cols);
    const c = k % cols;
    if (lcsReady(known, r, c)) return [r, c];
  }
  return null;
}

export const lcsDone = (known: Known) => known[known.length - 1][known[0].length - 1] !== null;
