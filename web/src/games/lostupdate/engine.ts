// The scheduler the concurrency games are played on. A program is a few threads, each a column of steps; a
// schedule is an order of running them, one step at a time. The player picks that order by tapping a thread;
// `explore` walks every order there is, which is what proves that a fix works and what the boards count.
//
// A thread can run when its next step can happen now. A step that cannot (a lock somebody holds, a channel
// with nobody at the other end) leaves the thread asleep until another thread changes that.

/** One arm of a select. `exit` ends the goroutine once the arm is taken (`case <-done: return`). */
export type Case = { op: 'send' | 'recv'; ch: number; exit?: boolean };

export type Step = { label?: string } & (
  | { op: 'work' }
  /** The shared counter x: copy it, add one to the copy, write the copy back. */
  | { op: 'read' }
  | { op: 'add' }
  | { op: 'write' }
  /** Write the copy back only if x is still what was read; otherwise go back to the read. */
  | { op: 'cas' }
  | { op: 'lock'; lock: number }
  | { op: 'unlock'; locks: number[] }
  /** Start other threads (`go f()`). */
  | { op: 'go'; threads: number[] }
  | { op: 'send'; ch: number }
  | { op: 'recv'; ch: number }
  /** Receive until the channel is closed and empty (`for v := range ch`). */
  | { op: 'range'; ch: number }
  | { op: 'close'; ch: number }
  | { op: 'select'; cases: Case[] }
  /** Wait until these threads have ended (`wg.Wait()`). */
  | { op: 'join'; threads: number[] }
);

export type Thread = { name: string; steps: Step[]; /** Not running until a `go` step starts it. */ idle?: boolean };

export type Program = {
  threads: Thread[];
  /** How many locks there are. */
  locks?: number;
  /** One entry per channel: how many values it can hold with nobody receiving (0 = unbuffered). */
  seats?: number[];
};

export type State = {
  /** The next step of each thread. Past its last step, the thread has ended. */
  pc: number[];
  live: boolean[];
  x: number;
  /** Each thread's own copy of x, and the value it last read. */
  reg: (number | null)[];
  seen: (number | null)[];
  /** How many times each thread's compare-and-swap was refused. */
  retries: number[];
  /** How many values each thread has received. */
  got: number[];
  /** Who holds each lock, or -1. */
  held: number[];
  /** How many values sit in each channel's seats. */
  buf: number[];
  closed: boolean[];
  /** Goroutines that returned before their last step (`case <-done: return`). */
  gone: boolean[];
  panic: string | null;
  /** The thread whose step panicked, or -1. */
  crashed: number;
};

/** Running thread `t`'s next step. `with` is the receiver when the step is a handoff on an unbuffered channel. */
export type Move = { t: number; pick?: number; with?: number; rpick?: number };

export function start(p: Program): State {
  const n = p.threads.length;
  const chans = p.seats?.length ?? 0;
  return {
    pc: Array.from({ length: n }, () => 0),
    live: p.threads.map((t) => !t.idle),
    x: 0,
    reg: Array.from({ length: n }, () => null),
    seen: Array.from({ length: n }, () => null),
    retries: Array.from({ length: n }, () => 0),
    got: Array.from({ length: n }, () => 0),
    held: Array.from({ length: p.locks ?? 0 }, () => -1),
    buf: Array.from({ length: chans }, () => 0),
    closed: Array.from({ length: chans }, () => false),
    gone: Array.from({ length: n }, () => false),
    panic: null,
    crashed: -1,
  };
}

export const ended = (p: Program, s: State, t: number) => s.live[t] && (s.gone[t] || s.pc[t] >= p.threads[t].steps.length);

/** The step thread `t` would run next, if it is running and has one left. */
export const nextStep = (p: Program, s: State, t: number): Step | undefined => (s.live[t] && !s.gone[t] ? p.threads[t].steps[s.pc[t]] : undefined);

/** The threads standing at channel `ch` ready to receive, with the select arm that would take the value. */
function takers(p: Program, s: State, t: number, ch: number): { r: number; rpick?: number }[] {
  const out: { r: number; rpick?: number }[] = [];
  for (let r = 0; r < p.threads.length; r++) {
    if (r === t) continue;
    const st = nextStep(p, s, r);
    if (!st) continue;
    if ((st.op === 'recv' || st.op === 'range') && st.ch === ch) out.push({ r });
    else if (st.op === 'select') {
      const i = st.cases.findIndex((c) => c.op === 'recv' && c.ch === ch);
      if (i >= 0) out.push({ r, rpick: i });
    }
  }
  return out;
}

function sends(p: Program, s: State, t: number, ch: number, pick?: number): Move[] {
  // A send on a closed channel can always "run": it panics.
  if (s.closed[ch] || s.buf[ch] < (p.seats?.[ch] ?? 0)) return [{ t, pick }];
  if ((p.seats?.[ch] ?? 0) > 0) return [];
  // Unbuffered: the value passes only to a receiver that is already standing there.
  return takers(p, s, t, ch).map(({ r, rpick }) => ({ t, pick, with: r, rpick }));
}

// A handoff is counted once, from the sender's side, so a waiting receiver has no move of its own.
const recvs = (s: State, t: number, ch: number, pick?: number): Move[] => (s.buf[ch] > 0 || s.closed[ch] ? [{ t, pick }] : []);

/** Every step that can run now. */
export function moves(p: Program, s: State): Move[] {
  if (s.panic) return [];
  const out: Move[] = [];
  for (let t = 0; t < p.threads.length; t++) {
    const st = nextStep(p, s, t);
    if (!st) continue;
    switch (st.op) {
      case 'lock':
        if (s.held[st.lock] < 0) out.push({ t });
        break;
      case 'join':
        if (st.threads.every((j) => ended(p, s, j))) out.push({ t });
        break;
      case 'send':
        out.push(...sends(p, s, t, st.ch));
        break;
      case 'recv':
      case 'range':
        out.push(...recvs(s, t, st.ch));
        break;
      case 'select':
        st.cases.forEach((c, i) => out.push(...(c.op === 'send' ? sends(p, s, t, c.ch, i) : recvs(s, t, c.ch, i))));
        break;
      default:
        out.push({ t });
    }
  }
  return out;
}

/** The state after a move. The state given is left as it was. */
export function apply(p: Program, s: State, m: Move): State {
  const n: State = { ...s, pc: [...s.pc], live: [...s.live], reg: [...s.reg], seen: [...s.seen], retries: [...s.retries], got: [...s.got], held: [...s.held], buf: [...s.buf], closed: [...s.closed], gone: [...s.gone] };
  const t = m.t;
  const steps = p.threads[t].steps;
  const st = steps[s.pc[t]];
  const leave = (who: number, c?: Case) => {
    n.pc[who]++;
    if (c?.exit) n.gone[who] = true;
  };
  const crash = (why: string) => {
    n.panic = why;
    n.crashed = t;
  };
  const send = (ch: number, c?: Case) => {
    if (s.closed[ch]) {
      crash('send on closed channel');
      return;
    }
    if (m.with === undefined) n.buf[ch]++;
    else {
      const r = m.with;
      const rs = p.threads[r].steps[s.pc[r]];
      n.got[r]++;
      if (rs.op === 'recv') leave(r);
      else if (rs.op === 'select') leave(r, rs.cases[m.rpick ?? 0]);
      // A range stays where it is, ready for the next value.
    }
    leave(t, c);
  };
  const recv = (ch: number, loop: boolean, c?: Case) => {
    if (s.buf[ch] > 0) {
      n.buf[ch]--;
      n.got[t]++;
      if (!loop) leave(t, c);
    } else leave(t, c); // Closed and empty: the zero value, and a range is over.
  };
  switch (st.op) {
    case 'read':
      n.reg[t] = s.x;
      n.seen[t] = s.x;
      leave(t);
      break;
    case 'add':
      n.reg[t] = (s.reg[t] ?? 0) + 1;
      leave(t);
      break;
    case 'write':
      n.x = s.reg[t] ?? 0;
      leave(t);
      break;
    case 'cas':
      if (s.x === s.seen[t]) {
        n.x = s.reg[t] ?? 0;
        leave(t);
      } else {
        n.retries[t]++;
        let back = s.pc[t];
        while (back > 0 && steps[back].op !== 'read') back--;
        n.pc[t] = back;
      }
      break;
    case 'lock':
      n.held[st.lock] = t;
      leave(t);
      break;
    case 'unlock':
      for (const l of st.locks) n.held[l] = -1;
      leave(t);
      break;
    case 'go':
      for (const g of st.threads) n.live[g] = true;
      leave(t);
      break;
    case 'close':
      if (s.closed[st.ch]) crash('close of closed channel');
      else {
        n.closed[st.ch] = true;
        leave(t);
      }
      break;
    case 'send':
      send(st.ch);
      break;
    case 'recv':
      recv(st.ch, false);
      break;
    case 'range':
      recv(st.ch, true);
      break;
    case 'select': {
      const c = st.cases[m.pick ?? 0];
      if (c.op === 'send') send(c.ch, c);
      else recv(c.ch, false, c);
      break;
    }
    default:
      leave(t);
  }
  return n;
}

/** Can thread `t` take part in a step right now, as the one who runs it or as the receiver of a handoff? */
export const canRun = (p: Program, s: State, t: number) => moves(p, s).some((m) => m.t === t || m.with === t);

/** The move a tap on thread `t` makes, or null when the thread cannot run. */
export function tap(p: Program, s: State, t: number): Move | null {
  const all = moves(p, s);
  return all.find((m) => m.t === t) ?? all.find((m) => m.with === t) ?? null;
}

/** Running, not finished, and unable to take its next step. */
export const asleep = (p: Program, s: State, t: number) => s.live[t] && !ended(p, s, t) && !s.panic && !canRun(p, s, t);

/** How a schedule ended, or null while a step can still run. `stuck`: threads are left that can never run. */
export function outcome(p: Program, s: State): 'done' | 'stuck' | 'panic' | null {
  if (s.panic) return 'panic';
  if (moves(p, s).length) return null;
  return p.threads.every((_, t) => !s.live[t] || ended(p, s, t)) ? 'done' : 'stuck';
}

/** Everything about a state that decides what can still happen, and the retries so far (`got` is for show). */
export const key = (s: State) => `${s.pc}|${s.live.map(Number)}|${s.x}|${s.reg}|${s.seen}|${s.retries}|${s.held}|${s.buf}|${s.closed.map(Number)}|${s.gone.map(Number)}|${s.panic ?? ''}`;

export type Found = { /** Schedules from here to an end. */ total: number; /** How many of them end badly. */ bad: number };

/** Every schedule from `from`, counted: how many there are, and how many end in a state that is `bad`. */
export function explore(p: Program, from: State, bad: (s: State) => boolean): Found {
  const memo = new Map<string, Found>();
  const walk = (s: State): Found => {
    const k = key(s);
    const hit = memo.get(k);
    if (hit) return hit;
    const all = moves(p, s);
    const out: Found = all.length ? { total: 0, bad: 0 } : { total: 1, bad: bad(s) ? 1 : 0 };
    for (const m of all) {
      const f = walk(apply(p, s, m));
      out.total += f.total;
      out.bad += f.bad;
    }
    memo.set(k, out);
    return out;
  };
  return walk(from);
}

/** Every state a schedule can end in. */
export function endings(p: Program, from: State = start(p)): State[] {
  const seen = new Set<string>();
  const out: State[] = [];
  const walk = (s: State) => {
    const k = key(s);
    if (seen.has(k)) return;
    seen.add(k);
    const all = moves(p, s);
    if (!all.length) out.push(s);
    for (const m of all) walk(apply(p, s, m));
  };
  walk(from);
  return out;
}

/** The shortest schedule from `from` that ends badly, or null when there is none. */
export function witness(p: Program, from: State, bad: (s: State) => boolean): Move[] | null {
  const seen = new Set([key(from)]);
  let frontier: { s: State; path: Move[] }[] = [{ s: from, path: [] }];
  while (frontier.length) {
    const next: { s: State; path: Move[] }[] = [];
    for (const { s, path } of frontier) {
      const all = moves(p, s);
      if (!all.length) {
        if (bad(s)) return path;
        continue;
      }
      for (const m of all) {
        const to = apply(p, s, m);
        const k = key(to);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push({ s: to, path: [...path, m] });
      }
    }
    frontier = next;
  }
  return null;
}

/** Run a list of moves from the start. */
export const replay = (p: Program, path: Move[], from: State = start(p)) => path.reduce((s, m) => apply(p, s, m), from);
