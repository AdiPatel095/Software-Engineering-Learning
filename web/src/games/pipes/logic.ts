// Channels: goroutines as columns of steps and channels as pipes between them. An unbuffered pipe passes a
// value only when a sender and a receiver both stand at it; a seat in the pipe lets one value wait there.
// Running steps is the scheduler in ../lostupdate/engine.ts; this file builds each level's program from what
// the player has changed, and says how a schedule went wrong.

import { asleep, explore, outcome, start, witness, type Found, type Move, type Program, type State, type Step } from '../lostupdate/engine.ts';

export type Kind = 'handoff' | 'early' | 'leak' | 'fanin';

/** Where the close of the results channel can be put. */
export type Place = 'before' | 'after' | 'worker' | 'waiter';

/** What a tap changes: the order of main's steps, the worker's sends, the caller's close, or where the close is. */
export type Tool = 'swap' | 'watch' | 'signal' | Place;

/** Everything the player can have changed in a level's program. */
export type Choice = {
  /** The first channel has one seat. */
  seat: boolean;
  /** early: main starts the receiver before it sends. */
  first: boolean;
  /** leak: each send of the worker also watches the done channel. */
  watch: boolean;
  /** leak: the caller closes done as it leaves. */
  signal: boolean;
  /** fanin: where the close of results is. */
  close: Place | null;
};

export const NOTHING: Choice = { seat: false, first: false, watch: false, signal: false, close: null };

export const changed = (c: Choice) => c.seat || c.first || c.watch || c.signal || c.close !== null;

/** One place in a column: a step, or an empty seat a step could be put in. */
export type Slot = { id: string; label: string; step: Step | null; tool?: Tool; on?: boolean };

export type Pipe = { name: string; seats: number; /** A tap on the pipe gives it a seat or takes it away. */ tool?: boolean; on?: boolean; /** Not part of the program yet. */ hidden?: boolean };

export type Plan = { program: Program; cols: Slot[][]; pipes: Pipe[] };

const slot = (id: string, step: Step, extra: Partial<Slot> = {}): Slot => ({ id, label: step.label ?? '', step, ...extra });
const seat = (id: string, label: string, tool: Tool): Slot => ({ id, label, step: null, tool });

/** The level's program with the player's changes applied, and how the board lays it out. */
export function plan(kind: Kind, c: Choice = NOTHING): Plan {
  let names: string[];
  let cols: Slot[][];
  let pipes: Pipe[];
  let idle: number[];

  if (kind === 'handoff') {
    names = ['main', 'worker'];
    idle = [1];
    pipes = [{ name: 'job', seats: 0 }, { name: 'result', seats: 0 }];
    cols = [
      [slot('go', { op: 'go', threads: [1], label: 'go worker' }), slot('send', { op: 'send', ch: 0, label: 'send job' }), slot('recv', { op: 'recv', ch: 1, label: 'receive result' })],
      [slot('warm', { op: 'work', label: 'warm up' }), slot('recv', { op: 'recv', ch: 0, label: 'receive job' }), slot('work', { op: 'work', label: 'work' }), slot('send', { op: 'send', ch: 1, label: 'send result' })],
    ];
  } else if (kind === 'early') {
    names = ['main', 'printer'];
    idle = [1];
    pipes = [{ name: 'msg', seats: c.seat ? 1 : 0, tool: true, on: c.seat }];
    const send = slot('send', { op: 'send', ch: 0, label: 'send msg' }, { tool: 'swap', on: c.first });
    const go = slot('go', { op: 'go', threads: [1], label: 'go printer' }, { tool: 'swap', on: c.first });
    cols = [c.first ? [go, send] : [send, go], [slot('recv', { op: 'recv', ch: 0, label: 'receive msg' }), slot('print', { op: 'work', label: 'print' })]];
  } else if (kind === 'leak') {
    names = ['caller', 'worker'];
    idle = [1];
    pipes = [{ name: 'row', seats: c.seat ? 1 : 0, tool: true, on: c.seat }, { name: 'done', seats: 0, hidden: !c.watch && !c.signal }];
    const send = (i: number): Slot =>
      c.watch
        ? slot(`send${i}`, { op: 'select', cases: [{ op: 'send', ch: 0 }, { op: 'recv', ch: 1, exit: true }], label: 'send row or done' }, { tool: 'watch', on: true })
        : slot(`send${i}`, { op: 'send', ch: 0, label: 'send row' }, { tool: 'watch' });
    cols = [
      [slot('go', { op: 'go', threads: [1], label: 'go worker' }), slot('recv', { op: 'recv', ch: 0, label: 'receive row' }), c.signal ? slot('signal', { op: 'close', ch: 1, label: 'close done' }, { tool: 'signal', on: true }) : seat('signal', 'close done', 'signal')],
      [send(0), send(1), send(2)],
    ];
  } else {
    names = ['main', 'w1', 'w2', 'w3', 'wg'];
    idle = [1, 2, 3, 4];
    pipes = [{ name: 'results', seats: 0 }];
    const close = (place: Place): Slot => (c.close === place ? slot(`close-${place}`, { op: 'close', ch: 0, label: 'close' }, { tool: place, on: true }) : seat(`close-${place}`, 'close', place));
    const worker = (): Slot[] => [slot('work', { op: 'work', label: 'work' }), slot('send', { op: 'send', ch: 0, label: 'send' }), close('worker')];
    cols = [
      [slot('go', { op: 'go', threads: [1, 2, 3, 4], label: 'start all' }), close('before'), slot('range', { op: 'range', ch: 0, label: 'range' }), close('after'), slot('print', { op: 'work', label: 'print' })],
      worker(),
      worker(),
      worker(),
      [slot('wait', { op: 'join', threads: [1, 2, 3], label: 'wait' }), close('waiter')],
    ];
  }

  return {
    program: {
      threads: cols.map((col, t) => ({ name: names[t], idle: idle.includes(t), steps: col.flatMap((sl) => (sl.step ? [sl.step] : [])) })),
      seats: pipes.map((pp) => pp.seats),
    },
    cols,
    pipes,
  };
}

/** The choice after a tap on a slot that carries a tool. One close exists: putting it somewhere moves it. */
export function use(c: Choice, tool: Tool): Choice {
  if (tool === 'swap') return { ...c, first: !c.first };
  if (tool === 'watch') return { ...c, watch: !c.watch };
  if (tool === 'signal') return { ...c, signal: !c.signal };
  return { ...c, close: c.close === tool ? null : tool };
}

/** True of an ending that is not the program finishing: a goroutine left asleep for good, or a panic. */
export const wrong = (p: Program) => (s: State) => outcome(p, s) !== 'done';

/** How many schedules go wrong, out of how many. */
export const verdict = (p: Program, from: State = start(p)): Found => explore(p, from, wrong(p));

/** The shortest schedule that goes wrong, or null when none does. */
export const failing = (p: Program): Move[] | null => witness(p, start(p), wrong(p));

/** How many goroutines cannot take their next step right now. */
export const blocked = (p: Program, s: State) => p.threads.filter((_, t) => asleep(p, s, t)).length;

/** The fewest steps that finish a program in which no schedule goes wrong: each schedule runs every step once. */
export function stepsToFinish(p: Program): number | null {
  const path = witness(p, start(p), (s) => outcome(p, s) === 'done');
  return path ? path.length : null;
}

/** In a few words, how a schedule ended. Thread 0 is the one the program lives and dies with. */
export function ending(p: Program, s: State): string {
  const how = outcome(p, s);
  if (how === 'panic') return `panic: ${s.panic}`;
  if (how !== 'stuck') return '';
  const stuck = p.threads.filter((_, t) => asleep(p, s, t)).map((t) => t.name);
  if (asleep(p, s, 0)) return 'all goroutines are asleep';
  return `${stuck.join(' and ')} can never end: leaked`;
}
