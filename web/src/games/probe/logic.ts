// Trace it: each level's method is run by a small step function that mirrors its Java lines one for one.
// A state is the line about to run and the value of every variable in scope. The trace is the list of states.

export type Method = 'sum' | 'find' | 'total' | 'same';
export type Vars = Record<string, number | undefined>;
export type State = { line: number; vars: Vars };
export type Trace = { states: State[]; returned?: number | boolean };

export const CAP = 60;

/** Two's-complement wrap to 32 bits, as Java's int addition does. */
export const wrapInt = (n: number) => Number(BigInt.asIntN(32, BigInt(n)));

/** Boxed Integers from the cache are one object only from -128 to 127. */
export const sameObject = (a: number, b: number) => a === b && a >= -128 && a <= 127;

type Machine<M> = { start: M; at: (m: M) => State; step: (m: M) => M | { returned: number | boolean } };

function runMachine<M>(m: Machine<M>): Trace {
  const states: State[] = [];
  let cur: M = m.start;
  while (states.length < CAP) {
    states.push(m.at(cur));
    const next = m.step(cur);
    if (next && typeof next === 'object' && 'returned' in next) return { states, returned: next.returned };
    cur = next as M;
  }
  return { states };
}

// int sum(int[] a) {                         1
//   int s = 0;                               2
//   for (int i = 0; i < a.length - 1; i++)   3
//     s += a[i];                             4
//   return s;                                5
// }                                          6
export function traceSum(a: number[]): Trace {
  type M = { pc: number; s?: number; i?: number; looped: boolean };
  return runMachine<M>({
    start: { pc: 2, looped: false },
    at: (m) => ({ line: m.pc, vars: { i: m.i, s: m.s } }),
    step: (m) => {
      switch (m.pc) {
        case 2:
          return { ...m, pc: 3, s: 0 };
        case 3: {
          const i = m.looped ? m.i! + 1 : 0;
          return i < a.length - 1 ? { ...m, pc: 4, i, looped: true } : { ...m, pc: 5, i: undefined };
        }
        case 4:
          return { ...m, pc: 3, s: wrapInt(m.s! + a[m.i!]) };
        default:
          return { returned: m.s! };
      }
    },
  });
}

// int find(int[] a, int t) {                 1
//   int lo = 0, hi = a.length - 1;           2
//   while (lo < hi) {                        3
//     int mid = lo + (hi - lo) / 2;          4
//     if (a[mid] < t) lo = mid;              5
//     else hi = mid;                         6
//   }                                        7
//   return lo;                               8
// }                                          9
export function traceFind(a: number[], t: number): Trace {
  type M = { pc: number; lo?: number; hi?: number; mid?: number };
  return runMachine<M>({
    start: { pc: 2 },
    at: (m) => ({ line: m.pc, vars: { lo: m.lo, hi: m.hi, mid: m.mid } }),
    step: (m) => {
      switch (m.pc) {
        case 2:
          return { pc: 3, lo: 0, hi: a.length - 1 };
        case 3:
          // A new pass of the loop body: mid from the last pass is out of scope.
          return m.lo! < m.hi! ? { ...m, pc: 4, mid: undefined } : { ...m, pc: 8, mid: undefined };
        case 4:
          return { ...m, pc: 5, mid: m.lo! + Math.trunc((m.hi! - m.lo!) / 2) };
        case 5:
          return a[m.mid!] < t ? { ...m, pc: 3, lo: m.mid } : { ...m, pc: 6 };
        case 6:
          return { ...m, pc: 3, hi: m.mid };
        default:
          return { returned: m.lo! };
      }
    },
  });
}

// int total(int[] a) {                       1
//   int s = 0;                               2
//   for (int x : a) s += x;                  3
//   return s;                                4
// }                                          5
export function traceTotal(a: number[]): Trace {
  type M = { pc: number; s?: number; x?: number; k: number };
  return runMachine<M>({
    start: { pc: 2, k: 0 },
    at: (m) => ({ line: m.pc, vars: { x: m.x, s: m.s } }),
    step: (m) => {
      switch (m.pc) {
        case 2:
          return { ...m, pc: 3, s: 0 };
        case 3:
          // Each pass of line 3 takes the next element and adds it; with none left, the loop is done.
          return m.k < a.length ? { ...m, x: a[m.k], s: wrapInt(m.s! + a[m.k]), k: m.k + 1 } : { ...m, pc: 4, x: undefined };
        default:
          return { returned: m.s! };
      }
    },
  });
}

// boolean same(List<Integer> a,              1
//              List<Integer> b) {            2
//   for (int i = 0; i < a.size(); i++)       3
//     if (a.get(i) != b.get(i))              4
//       return false;                        5
//   return true;                             6
// }                                          7
export function traceSame(a: number[], b: number[]): Trace {
  type M = { pc: number; i?: number; looped: boolean };
  const vars = (i?: number): Vars => ({ i, 'a.get(i)': i === undefined ? undefined : a[i], 'b.get(i)': i === undefined ? undefined : b[i] });
  return runMachine<M>({
    start: { pc: 3, looped: false },
    at: (m) => ({ line: m.pc, vars: vars(m.i) }),
    step: (m) => {
      switch (m.pc) {
        case 3: {
          const i = m.looped ? m.i! + 1 : 0;
          return i < a.length ? { pc: 4, i, looped: true } : { pc: 6, i: undefined, looped: true };
        }
        case 4:
          // != on two Integers compares the objects.
          return !sameObject(a[m.i!], b[m.i!]) ? { ...m, pc: 5 } : { ...m, pc: 3 };
        case 5:
          return { returned: false };
        default:
          return { returned: true };
      }
    },
  });
}

export function traceOf(method: Method): Trace {
  switch (method) {
    case 'sum':
      return traceSum([2, 4, 6]);
    case 'find':
      return traceFind([1, 3, 5, 7], 7);
    case 'total':
      return traceTotal([2000000000, 2000000000]);
    case 'same':
      return traceSame([5, 200], [5, 200]);
  }
}

/** Whether the level's failure condition holds at state k. */
export function failing(method: Method, states: State[], k: number): boolean {
  const st = states[k];
  switch (method) {
    case 'sum':
      return st.line === 5;
    case 'find':
      return st.line === 3 && states.slice(0, k).some((p) => p.line === 3 && p.vars.lo === st.vars.lo && p.vars.hi === st.vars.hi);
    case 'total':
      return st.vars.s !== undefined && st.vars.s < 0;
    case 'same':
      return st.line === 5;
  }
}

/** The first state at which the failure shows. */
export function failAt(method: Method, states: State[]): number {
  return states.findIndex((_, k) => failing(method, states, k));
}

/** Step: the next state; at the end of the trace, refused. */
export function stepTo(states: State[], at: number): number | null {
  return at + 1 < states.length ? at + 1 : null;
}

/** Run to here: the next state on the selected line; else where the failure first shows; else the end. */
export function runTo(states: State[], at: number, line: number, fail: number): number {
  for (let k = at + 1; k < states.length; k++) if (states[k].line === line) return k;
  return at < fail ? fail : states.length - 1;
}

/** Par: the fewest Step and Run-to-here actions that bring the failure on screen, by breadth-first search. */
export function parOf(method: Method, lines: number): number {
  const { states } = traceOf(method);
  const fail = failAt(method, states);
  const dist = new Map<number, number>([[0, 0]]);
  const queue = [0];
  while (queue.length) {
    const at = queue.shift()!;
    if (at >= fail) return dist.get(at)!;
    const next = [stepTo(states, at), ...Array.from({ length: lines }, (_, l) => runTo(states, at, l + 1, fail))];
    for (const n of next) {
      if (n === null || dist.has(n)) continue;
      dist.set(n, dist.get(at)! + 1);
      queue.push(n);
    }
  }
  return Infinity;
}
