// Rings, and Tolls which is played on the same floor: square rooms, walls between some of them, one door.
// Every room is to be labeled with the cheapest total of the steps from the door into it (in Rings every
// step costs 1, so that is the fewest steps). A label is written from what is known at that moment: the
// best labeled room to step in from, plus the price of the room itself. Written too early it is too high:
// it goes stale as soon as a cheaper way in gets a label, and has to be written again.

export type Kind = 'door' | 'plain' | 'mud' | 'water' | 'slide';

/** What stepping into a room costs. A slide pays instead. */
export const PRICE: Record<Kind, number> = { door: 0, plain: 1, mud: 3, water: 6, slide: -5 };

/** North, east, south, west, as [rows, columns]. */
const SIDES = [[-1, 0], [0, 1], [1, 0], [0, -1]] as const;
const KINDS: Record<string, Kind> = { D: 'door', '.': 'plain', m: 'mud', w: 'water', '^': 'slide', '>': 'slide', v: 'slide', '<': 'slide' };
/** A slide is drawn as the way it runs: it lets out on that side and is stepped onto from the other. */
const RUNS = '^>v<';

export type Floor = {
  cols: number;
  rows: number;
  /** Cell by cell, row by row. `null` is solid: no room there. */
  kind: (Kind | null)[];
  /** The cells that are rooms, the door among them. */
  rooms: number[];
  door: number;
  price: number[];
  /** The rooms a room can be stepped into from. The same both ways, except through a slide. */
  into: number[][];
  /** The rooms that can be stepped into from a room. */
  onto: number[][];
  /** Walls to draw, in cells: [x1, y1, x2, y2]. The doorway is the one gap in the outer wall. */
  walls: [number, number, number, number][];
  /** Each slide and the side it lets out on (0 north, 1 east, 2 south, 3 west). */
  slides: { at: number; side: number }[];
  /** The side of the door's cell that opens to the outside, or -1 when the drawing leaves none. */
  entry: number;
};

/**
 * Reads a floor from a drawing. A cell is four characters wide and two lines tall:
 *   +---+---+     `---` and `|` are walls, spaces in their place are open
 *   | D   . |     D the door, `.` a plain room, m mud, w water, ^ > v < a slide, # solid
 *   +   +---+
 */
export function floor(drawing: string[]): Floor {
  const rows = (drawing.length - 1) / 2;
  const cols = (Math.max(...drawing.map((line) => line.length)) - 1) / 4;
  const mark = (i: number) => drawing[2 * Math.floor(i / cols) + 1]?.[4 * (i % cols) + 2] ?? '#';
  const cells = Array.from({ length: rows * cols }, (_, i) => i);
  const kind = cells.map((i) => KINDS[mark(i)] ?? null);
  const runs = cells.map((i) => RUNS.indexOf(mark(i)));

  /** Whether the drawing leaves that side of a cell open. */
  const gap = (i: number, side: number) => {
    const y = 2 * Math.floor(i / cols) + 1;
    const x = 4 * (i % cols) + 2;
    const at = side === 0 ? drawing[y - 1][x] : side === 2 ? drawing[y + 1][x] : side === 1 ? drawing[y][x + 2] : drawing[y][x - 2];
    return (at ?? ' ') === ' ';
  };
  /** The cell on that side, or -1 past the edge. */
  const beside = (i: number, side: number) => {
    const r = Math.floor(i / cols) + SIDES[side][0];
    const c = (i % cols) + SIDES[side][1];
    return r < 0 || c < 0 || r >= rows || c >= cols ? -1 : r * cols + c;
  };
  /** The room a step out of that side lands in, or -1. A slide is entered and left only the way it runs. */
  const step = (a: number, side: number) => {
    const b = beside(a, side);
    if (b < 0 || kind[a] === null || kind[b] === null || !gap(a, side)) return -1;
    if (runs[a] >= 0 && runs[a] !== side) return -1;
    if (runs[b] >= 0 && runs[b] !== side) return -1;
    return b;
  };

  const onto = cells.map((a) => [0, 1, 2, 3].map((side) => step(a, side)).filter((b) => b >= 0));
  const into = cells.map((b) => cells.filter((a) => onto[a].includes(b)));

  const walls = new Map<string, [number, number, number, number]>();
  for (const a of cells) {
    if (kind[a] === null) continue;
    const r = Math.floor(a / cols);
    const c = a % cols;
    for (const side of [0, 1, 2, 3]) {
      const b = beside(a, side);
      const open = b < 0 ? gap(a, side) : kind[b] !== null && (step(a, side) >= 0 || step(b, (side + 2) % 4) >= 0);
      if (open) continue;
      const line: [number, number, number, number] = side === 0 ? [c, r, c + 1, r] : side === 1 ? [c + 1, r, c + 1, r + 1] : side === 2 ? [c, r + 1, c + 1, r + 1] : [c, r, c, r + 1];
      walls.set(line.join(), line);
    }
  }

  return {
    cols,
    rows,
    kind,
    rooms: cells.filter((i) => kind[i] !== null),
    door: kind.indexOf('door'),
    price: kind.map((k) => (k ? PRICE[k] : 0)),
    into,
    onto,
    walls: joined([...walls.values()]),
    slides: cells.filter((i) => runs[i] >= 0).map((at) => ({ at, side: runs[at] })),
    entry: [0, 1, 2, 3].find((side) => beside(kind.indexOf('door'), side) < 0 && gap(kind.indexOf('door'), side)) ?? -1,
  };
}

/** Wall pieces that run on from one another, made into single lines. */
function joined(pieces: [number, number, number, number][]): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  const along = pieces.filter(([, y1, , y2]) => y1 === y2).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const down = pieces.filter(([x1, , x2]) => x1 === x2).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const piece of [...along, ...down]) {
    const last = out[out.length - 1];
    if (last && last[2] === piece[0] && last[3] === piece[1] && (last[0] === last[2]) === (piece[0] === piece[2])) out[out.length - 1] = [last[0], last[1], piece[2], piece[3]];
    else out.push([...piece]);
  }
  return out;
}

/** What is written on the floor so far, and how many labels have been written a second time. */
export type State = { label: (number | null)[]; redone: number };

export const start = (f: Floor): State => ({ label: f.kind.map((_, i) => (i === f.door ? 0 : null)), redone: 0 });

/** The label a room would be given now: the cheapest way in through the rooms labeled so far. */
export function offer(f: Floor, s: State, room: number): number | null {
  let best: number | null = null;
  for (const from of f.into[room]) {
    const known = s.label[from];
    if (known !== null && (best === null || known + f.price[room] < best)) best = known + f.price[room];
  }
  return best;
}

/** A label is stale when a way in that was labeled after it makes a smaller one possible. */
export function stale(f: Floor, s: State, room: number): boolean {
  const has = s.label[room];
  if (has === null || room === f.door) return false;
  const now = offer(f, s, room);
  return now !== null && now < has;
}

/** Tap a room: label it if it has a labeled way in, write its label again if it is stale. */
export function tap(f: Floor, s: State, room: number): { state: State; did: 'label' | 'redo' | null } {
  const now = offer(f, s, room);
  const fresh = s.label[room] === null;
  if (now === null || room === f.door || !(fresh || stale(f, s, room))) return { state: s, did: null };
  const label = [...s.label];
  label[room] = now;
  return { state: { label, redone: s.redone + (fresh ? 0 : 1) }, did: fresh ? 'label' : 'redo' };
}

export type Waiting = { room: number; offer: number; stale: boolean };

/** Every room that can be written on now, with the label it would get: the cheapest first. */
export function waiting(f: Floor, s: State): Waiting[] {
  const out: Waiting[] = [];
  for (const room of f.rooms) {
    if (room === f.door) continue;
    const now = offer(f, s, room);
    if (now === null) continue;
    if (s.label[room] === null) out.push({ room, offer: now, stale: false });
    else if (now < s.label[room]) out.push({ room, offer: now, stale: true });
  }
  return out.sort((a, b) => a.offer - b.offer || a.room - b.room);
}

export const staleNow = (f: Floor, s: State) => f.rooms.filter((room) => stale(f, s, room)).length;

/** Solved: every room has a label and none of them is stale. The labels are then the true ones. */
export const done = (f: Floor, s: State) => f.rooms.every((room) => s.label[room] !== null && !stale(f, s, room));

/** The true label of every room, found by lowering labels until none can go lower. */
export function cheapest(f: Floor): number[] {
  const total = f.kind.map(() => Infinity);
  total[f.door] = 0;
  for (let pass = 0; pass <= f.rooms.length; pass++) {
    let lowered = false;
    for (const room of f.rooms) {
      for (const from of f.into[room]) {
        if (total[from] + f.price[room] < total[room]) {
          total[room] = total[from] + f.price[room];
          lowered = true;
        }
      }
    }
    if (!lowered) return total;
  }
  throw new Error('This floor has a loop that pays: its labels would fall for ever');
}

/** How many steps from the door each room is, whatever the steps cost. */
export function steps(f: Floor): number[] {
  const count = f.kind.map(() => Infinity);
  count[f.door] = 0;
  const queue = [f.door];
  for (const from of queue) {
    for (const room of f.onto[from]) {
      if (count[room] !== Infinity) continue;
      count[room] = count[from] + 1;
      queue.push(room);
    }
  }
  return count;
}

// ---------- ways of playing a whole floor, and what each one spends ----------

/** Labels rooms as `pick` names them, mending whatever goes stale (the cheapest correction first) before going on. */
function spend(f: Floor, pick: (s: State) => number | undefined): number {
  let s = start(f);
  let cost = 0;
  for (;;) {
    const sore = waiting(f, s).find((w) => w.stale);
    const room = sore ? sore.room : pick(s);
    if (room === undefined) return cost;
    s = tap(f, s, room).state;
    cost++;
  }
}

/** Along the cheapest routes: a room is labeled only after the room its cheapest route comes through. */
export function byRoute(f: Floor): number {
  const truth = cheapest(f);
  const queue = [f.door];
  let head = 0;
  return spend(f, (s) => {
    for (; head < queue.length; head++) {
      const room = f.onto[queue[head]].find((to) => s.label[to] === null && truth[queue[head]] + f.price[to] === truth[to]);
      if (room !== undefined) {
        queue.push(room);
        return room;
      }
    }
    return undefined;
  });
}

/** Ring by ring: the rooms one step away, then two, whatever the steps cost. */
export function byRings(f: Floor): number {
  const count = steps(f);
  const order = f.rooms.filter((room) => room !== f.door).sort((a, b) => count[a] - count[b] || a - b);
  let next = 0;
  return spend(f, () => order[next++]);
}

/** Depth first: keep going from the room just labeled, and back up only when there is nowhere new to step. */
export function byWalking(f: Floor): number {
  const path = [f.door];
  return spend(f, (s) => {
    while (path.length) {
      const room = f.onto[path[path.length - 1]].find((to) => s.label[to] === null);
      if (room !== undefined) {
        path.push(room);
        return room;
      }
      path.pop();
    }
    return undefined;
  });
}

/** The front of the rod every time: whatever would get the smallest label, stale or new. */
export function byCheapest(f: Floor): number {
  let s = start(f);
  let cost = 0;
  for (let front = waiting(f, s)[0]; front; front = waiting(f, s)[0]) {
    s = tap(f, s, front.room).state;
    cost++;
  }
  return cost;
}

/**
 * The fewest taps that finish a floor, over every way of playing it: a best-first search of the positions.
 * A room with no label needs a tap, and so does a label that is stale (it stays stale until it is tapped),
 * so those two counts are a floor under what is left, and the first finished position reached is the best.
 */
export function fewestTaps(f: Floor, limit = 200_000): number {
  const left = (s: State) => f.rooms.filter((room) => s.label[room] === null).length + staleNow(f, s);
  const open: { s: State; g: number; h: number }[] = [{ s: start(f), g: 0, h: left(start(f)) }];
  const seen = new Set<string>();
  for (let looked = 0; open.length && looked < limit; looked++) {
    // The lowest total first; among equals, the position furthest along.
    let at = 0;
    for (let i = 1; i < open.length; i++) {
      const [a, b] = [open[i], open[at]];
      if (a.g + a.h < b.g + b.h || (a.g + a.h === b.g + b.h && a.g > b.g)) at = i;
    }
    const [here] = open.splice(at, 1);
    if (done(f, here.s)) return here.g;
    const key = here.s.label.join();
    if (seen.has(key)) continue;
    seen.add(key);
    for (const w of waiting(f, here.s)) {
      const next = tap(f, here.s, w.room).state;
      if (!seen.has(next.label.join())) open.push({ s: next, g: here.g + 1, h: left(next) });
    }
  }
  throw new Error('The search did not finish');
}
