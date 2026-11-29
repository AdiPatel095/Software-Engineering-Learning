// Roll back: the rules of an in-memory database with nested transactions, played by hand. The player keeps
// the undo rows; the game keeps a correct database alongside to know what the store should hold.

export type Value = number | null;
export type Store = Record<string, Value>;
export type Command = { kind: 'BEGIN' } | { kind: 'SET'; key: string; value: number } | { kind: 'END'; end: 'commit' | 'rollback' };

/** An open transaction: what the player saved, and the keys it changed. */
export type Txn = { row: Record<string, Value>; changed: string[] };

export type State = {
  store: Store;
  /** What a correct database would hold. */
  truth: Store;
  /** The correct database's own undo rows, innermost last. */
  truthLog: Record<string, Value>[];
  open: Txn[];
  /** The next command to run. */
  pc: number;
  /** How each END that has run turned out. */
  ended: Record<number, 'commit' | 'rollback'>;
  failed: boolean;
};

export type Action = { kind: 'save'; key: string } | { kind: 'copy' } | { kind: 'run' };

export type Step = {
  state: State;
  /** What it spent. */
  cost: number;
  /** Refused: not allowed now (free). */
  refused: boolean;
  /** Paid for but changed nothing. */
  wasted: boolean;
  /** Keys put back by a rollback, with the values they got. */
  restored?: { key: string; value: Value }[];
  /** The innermost transaction's index before an END ran. */
  depth?: number;
};

export const start = (store: Store): State => ({ store: { ...store }, truth: { ...store }, truthLog: [], open: [], pc: 0, ended: {}, failed: false });

/** Parse "SET a 5", "BEGIN", "END(commit)". */
export function parse(text: string): Command {
  if (text === 'BEGIN') return { kind: 'BEGIN' };
  const end = /^END\((commit|rollback)\)$/.exec(text);
  if (end) return { kind: 'END', end: end[1] as 'commit' | 'rollback' };
  const set = /^SET (\w+) (\d+)$/.exec(text);
  if (set) return { kind: 'SET', key: set[1], value: Number(set[2]) };
  throw new Error(`not a command: ${text}`);
}

const copy = (s: State): State => ({
  store: { ...s.store },
  truth: { ...s.truth },
  truthLog: s.truthLog.map((r) => ({ ...r })),
  open: s.open.map((t) => ({ row: { ...t.row }, changed: [...t.changed] })),
  pc: s.pc,
  ended: { ...s.ended },
  failed: s.failed,
});

/** Copying the whole store is allowed only on the first command after a BEGIN. */
export const canCopy = (script: Command[], s: State) => s.pc > 0 && s.pc < script.length && script[s.pc - 1].kind === 'BEGIN';

/** Pairs (open transaction, key) changed with no saved value in that transaction's row. */
export function unsaved(s: State): number {
  return s.open.reduce((n, t) => n + t.changed.filter((k) => !(k in t.row)).length, 0);
}

/** Whether an END would be a rollback whatever the level says: a changed key has no saved value. */
export const forced = (t: Txn) => t.changed.some((k) => !(k in t.row));

export function step(script: Command[], s0: State, a: Action): Step {
  if (s0.failed || s0.pc >= script.length) return { state: s0, cost: 0, refused: true, wasted: false };
  const s = copy(s0);
  const inner = s.open[s.open.length - 1];
  if (a.kind === 'save') {
    if (!inner) return { state: s0, cost: 0, refused: true, wasted: false };
    if (a.key in inner.row) return { state: s0, cost: 1, refused: false, wasted: true };
    inner.row[a.key] = s.store[a.key] ?? null;
    return { state: s, cost: 1, refused: false, wasted: false };
  }
  if (a.kind === 'copy') {
    if (!inner || !canCopy(script, s)) return { state: s0, cost: 0, refused: true, wasted: false };
    const keys = Object.keys(s.store);
    let added = 0;
    for (const k of keys)
      if (!(k in inner.row)) {
        inner.row[k] = s.store[k];
        added++;
      }
    return { state: added ? s : s0, cost: keys.length, refused: false, wasted: added === 0 };
  }
  const c = script[s.pc];
  s.pc += 1;
  if (c.kind === 'BEGIN') {
    s.open.push({ row: {}, changed: [] });
    s.truthLog.push({});
    return { state: s, cost: 0, refused: false, wasted: false };
  }
  if (c.kind === 'SET') {
    if (inner && !inner.changed.includes(c.key)) inner.changed.push(c.key);
    const log = s.truthLog[s.truthLog.length - 1];
    if (log && !(c.key in log)) log[c.key] = s.truth[c.key] ?? null;
    s.store[c.key] = c.value;
    s.truth[c.key] = c.value;
    return { state: s, cost: 0, refused: false, wasted: false };
  }
  // END: the correct database ends as the level says.
  const depth = s.open.length - 1;
  const log = s.truthLog.pop()!;
  if (c.end === 'rollback') for (const [k, v] of Object.entries(log)) s.truth[k] = v;
  else {
    const outer = s.truthLog[s.truthLog.length - 1];
    if (outer) for (const [k, v] of Object.entries(log)) if (!(k in outer)) outer[k] = v;
  }
  const t = s.open.pop()!;
  const how = forced(t) ? 'rollback' : c.end;
  s.ended[s.pc - 1] = how;
  if (how === 'rollback') {
    const restored = Object.entries(t.row).map(([key, value]) => ({ key, value }));
    for (const r of restored) s.store[r.key] = r.value;
    const same = Object.keys({ ...s.store, ...s.truth }).every((k) => (s.store[k] ?? null) === (s.truth[k] ?? null));
    if (!same) s.failed = true;
    return { state: s, cost: 0, refused: false, wasted: false, restored, depth };
  }
  const outer = s.open[s.open.length - 1];
  if (outer) {
    for (const [k, v] of Object.entries(t.row)) if (!(k in outer.row)) outer.row[k] = v;
    for (const k of t.changed) if (!outer.changed.includes(k)) outer.changed.push(k);
  }
  return { state: s, cost: 0, refused: false, wasted: false, depth };
}

/** Plays a line of actions; returns the final state and what it cost. */
export function play(script: Command[], store: Store, actions: Action[]): { state: State; cost: number } {
  let s = start(store);
  let cost = 0;
  for (const a of actions) {
    const r = step(script, s, a);
    cost += r.cost;
    s = r.state;
  }
  return { state: s, cost };
}

/** The par rule: pairs (transaction, key) in which the transaction itself runs at least one SET of the key. */
export function parRule(script: Command[]): number {
  const stack: Set<string>[] = [];
  let pairs = 0;
  for (const c of script) {
    if (c.kind === 'BEGIN') stack.push(new Set());
    else if (c.kind === 'SET') stack[stack.length - 1]?.add(c.key);
    else pairs += stack.pop()!.size;
  }
  return pairs;
}

/** The optimal line: save each key just before its transaction first sets it, run everything else. */
export function optimal(script: Command[]): Action[] {
  const out: Action[] = [];
  const stack: Set<string>[] = [];
  for (const c of script) {
    if (c.kind === 'BEGIN') stack.push(new Set());
    else if (c.kind === 'SET') {
      const mine = stack[stack.length - 1];
      if (mine && !mine.has(c.key)) {
        mine.add(c.key);
        out.push({ kind: 'save', key: c.key });
      }
    } else stack.pop();
    out.push({ kind: 'run' });
  }
  return out;
}

/** The fair line: copy the whole store after every BEGIN. */
export function copyAll(script: Command[]): Action[] {
  return script.flatMap((c) => (c.kind === 'BEGIN' ? [{ kind: 'run' } as Action, { kind: 'copy' } as Action] : [{ kind: 'run' } as Action]));
}

/**
 * The cheapest cost that reaches the end without failing, by a uniform-cost search over every sequence of
 * saves and copies, with at most two saves of each key before each command.
 */
export function search(script: Command[], store: Store): number {
  const keys = Object.keys(store);
  type Node = { s: State; cost: number; saves: Record<string, number> };
  const frontier: Node[] = [{ s: start(store), cost: 0, saves: {} }];
  const best = new Map<string, number>();
  const key = (n: Node) => JSON.stringify([n.s.pc, n.s.open, n.s.store, n.saves]);
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const n = frontier.shift()!;
    if (n.s.pc >= script.length && !n.s.failed) return n.cost;
    const k = key(n);
    if ((best.get(k) ?? Infinity) <= n.cost) continue;
    best.set(k, n.cost);
    const actions: Action[] = [{ kind: 'run' }, { kind: 'copy' }, ...keys.map((key) => ({ kind: 'save' as const, key }))];
    for (const a of actions) {
      if (a.kind === 'save' && (n.saves[a.key] ?? 0) >= 2) continue;
      const r = step(script, n.s, a);
      if (r.refused || r.state.failed) continue;
      const saves = a.kind === 'run' ? {} : a.kind === 'save' ? { ...n.saves, [a.key]: (n.saves[a.key] ?? 0) + 1 } : n.saves;
      frontier.push({ s: r.state, cost: n.cost + r.cost, saves });
    }
  }
  return Infinity;
}

/** How a command is written on the board before it runs. */
export function shown(c: Command): string {
  if (c.kind === 'BEGIN') return 'BEGIN';
  if (c.kind === 'SET') return `SET ${c.key} ${c.value}`;
  return 'the transaction ends';
}

/** The press that runs it. */
export function press(c: Command): string {
  if (c.kind === 'END') return 'Run the end';
  return `Run ${shown(c)}`;
}
