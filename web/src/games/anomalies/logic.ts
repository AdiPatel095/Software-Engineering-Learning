// Isolation: two transactions over a tiny table, and a small database that runs them one step at a time at
// a chosen isolation level. The player is the scheduler: it picks which transaction takes its next step.
//
// How each level is enforced here:
//   ru   read uncommitted   a read is handed the newest version of a row, committed or not
//   rc   read committed     a read waits while another transaction holds an open write on the row
//   rr   repeatable read    as the standard defines it, with locks: a read also keeps a lock on the row it
//                           read until the transaction ends, so a write to that row waits. Rows that do
//                           not exist yet have no lock.
//   si   snapshot           every read comes from the snapshot taken at the transaction's first step, and
//                           never waits. A write to a row someone else committed since then aborts.
//   ser  serializable       the snapshot, and at commit a transaction that wrote anything is aborted if
//                           something it read was changed by a transaction that committed after its snapshot
// At every level a write waits for another transaction's open write on the same row, and two transactions
// waiting for each other are a deadlock: the one that just asked is aborted.

export type Iso = 'ru' | 'rc' | 'rr' | 'si' | 'ser';
export const LADDER: Iso[] = ['ru', 'rc', 'rr', 'si', 'ser'];
export const ISO_NAME: Record<Iso, string> = { ru: 'read uncommitted', rc: 'read committed', rr: 'repeatable read', si: 'snapshot', ser: 'serializable' };

/** What a transaction has read so far: a value per row, and `count` for its last count. */
export type Seen = Record<string, number>;

export type Op =
  | { do: 'read'; row: string; say: string }
  /** How many rows hold a value above zero. */
  | { do: 'count'; say: string }
  /** `to` gets what the transaction has read and the row's value as it sees it now. `unless` skips the write. */
  | { do: 'write'; row: string; to: (seen: Seen, now: number) => number; unless?: (seen: Seen) => boolean; otherwise?: string; say: string }
  | { do: 'insert'; row: string; value: number; say: string }
  | { do: 'commit'; say: string }
  | { do: 'rollback'; say: string };

export type Anomaly = 'dirty' | 'nonrepeatable' | 'phantom' | 'lost' | 'skew' | 'report';

export type Setup = {
  /** The level the two run at. */
  iso: Iso;
  rows: Record<string, number>;
  programs: [Op[], Op[]];
  /** The anomaly to produce. */
  anomaly: Anomaly;
  /** What the readout shows of transaction 2's view: a row, the count, or the report it would give now. */
  watch: string;
  /** The largest value in play, for the color of a bead. */
  top: number;
  /** How a value is written on a bead, when it is not a number. */
  show?: Record<number, string>;
  /** Said on the board when the anomaly has happened. */
  broke: string;
  /** Last level: the schedule, as the transaction that moves at each step. The player picks the level. */
  given?: number[];
};

/** A version of a row: `at` is the commit that made it visible, null while its writer is still open. */
export type Version = { value: number; by: number; at: number | null };
export type Mark = { state: 'done' | 'skipped' | 'waiting' | 'aborted'; value?: number };
export type Txn = {
  pc: number;
  state: 'ready' | 'waiting' | 'committed' | 'aborted';
  /** Why it ended early. */
  why: string;
  snapshot: number | null;
  seen: Seen;
  /** Rows it read, and `count` if it counted. */
  reads: string[];
  /** Rows it holds read locks on. */
  shared: string[];
  /** Rows it wrote. */
  own: string[];
  marks: Mark[];
};
export type Flag = { anomaly: 'dirty' | 'nonrepeatable' | 'phantom'; txn: number; step: number; value: number };
export type Db = { iso: Iso; programs: [Op[], Op[]]; rows: Record<string, Version[]>; order: string[]; clock: number; txns: [Txn, Txn]; flags: Flag[]; steps: number };
export type Did = 'ran' | 'waits' | 'aborted' | 'nothing';

const fresh = (): Txn => ({ pc: 0, state: 'ready', why: '', snapshot: null, seen: {}, reads: [], shared: [], own: [], marks: [] });

export function begin(setup: Setup, iso: Iso = setup.iso): Db {
  const rows: Record<string, Version[]> = {};
  for (const [name, value] of Object.entries(setup.rows)) rows[name] = [{ value, by: -1, at: 0 }];
  return { iso, programs: setup.programs, rows, order: Object.keys(setup.rows), clock: 0, txns: [fresh(), fresh()], flags: [], steps: 0 };
}

const over = (t: Txn) => t.state === 'committed' || t.state === 'aborted';
export const finished = (db: Db) => db.txns.every(over);
const snapshots = (iso: Iso) => iso === 'si' || iso === 'ser';
const locks = (iso: Iso) => iso === 'rc' || iso === 'rr';

/** Another transaction has an open write on these versions. */
const openBy = (vs: Version[], t: number) => vs.some((v) => v.at === null && v.by !== t);

/** The value transaction t is handed for a row, without waiting. Undefined: for it, there is no such row. */
export function sees(db: Db, t: number, row: string): number | undefined {
  const vs = db.rows[row] ?? [];
  const mine = vs.findLast((v) => v.at === null && v.by === t);
  if (mine) return mine.value;
  if (db.iso === 'ru') return vs.at(-1)?.value;
  const snapshot = snapshots(db.iso) ? db.txns[t].snapshot : null;
  return vs.findLast((v) => v.at !== null && (snapshot === null || v.at <= snapshot))?.value;
}

const counted = (db: Db, t: number) => db.order.filter((row) => (sees(db, t, row) ?? 0) > 0).length;

function copy(db: Db): Db {
  const rows: Record<string, Version[]> = {};
  for (const [name, vs] of Object.entries(db.rows)) rows[name] = vs.map((v) => ({ ...v }));
  const txns = db.txns.map((t) => ({ ...t, seen: { ...t.seen }, reads: [...t.reads], shared: [...t.shared], own: [...t.own], marks: t.marks.map((m) => ({ ...m })) })) as [Txn, Txn];
  return { ...db, rows, order: [...db.order], txns, flags: [...db.flags] };
}

/** Throw away what a transaction wrote and let go of its locks. */
function undo(db: Db, t: number) {
  for (const name of [...db.order]) {
    db.rows[name] = db.rows[name].filter((v) => !(v.at === null && v.by === t));
    if (!db.rows[name].length) {
      delete db.rows[name];
      db.order = db.order.filter((r) => r !== name);
    }
  }
  db.txns[t].shared = [];
}

/** Transaction t takes its next step. A step that has to wait is not taken: it is tried again next time. */
export function run(db: Db, t: number): { db: Db; did: Did } {
  if (over(db.txns[t])) return { db, did: 'nothing' };
  const next = copy(db);
  const me = next.txns[t];
  const other = next.txns[1 - t];
  const op = next.programs[t][me.pc];
  const iso = next.iso;
  if (me.snapshot === null) me.snapshot = next.clock;

  const took = (mark: Mark): { db: Db; did: Did } => {
    me.marks[me.pc] = mark;
    me.pc++;
    if (me.state === 'waiting') me.state = 'ready';
    next.steps++;
    return { db: next, did: 'ran' };
  };
  const abort = (why: string): { db: Db; did: Did } => {
    undo(next, t);
    me.marks[me.pc] = { state: 'aborted' };
    me.state = 'aborted';
    me.why = why;
    next.steps++;
    return { db: next, did: 'aborted' };
  };
  const wait = (): { db: Db; did: Did } => {
    // The other is already waiting for this one: a deadlock, and the one that just asked is the victim.
    if (other.state === 'waiting') return abort('deadlock');
    me.state = 'waiting';
    me.marks[me.pc] = { state: 'waiting' };
    return { db: next, did: 'waits' };
  };
  /** Someone else committed a change to this row after this transaction's snapshot. */
  const changedSince = (row: string) => (next.rows[row] ?? []).some((v) => v.at !== null && v.at > me.snapshot! && v.by !== t);

  switch (op.do) {
    case 'read': {
      const vs = next.rows[op.row] ?? [];
      if (locks(iso) && openBy(vs, t)) return wait();
      const value = sees(next, t, op.row) ?? 0;
      const newest = vs.at(-1);
      if (iso === 'ru' && newest && newest.at === null && newest.by !== t) next.flags.push({ anomaly: 'dirty', txn: t, step: me.pc, value });
      if (op.row in me.seen && me.seen[op.row] !== value && !me.own.includes(op.row)) next.flags.push({ anomaly: 'nonrepeatable', txn: t, step: me.pc, value });
      me.seen[op.row] = value;
      if (!me.reads.includes(op.row)) me.reads.push(op.row);
      if (iso === 'rr' && !me.shared.includes(op.row)) me.shared.push(op.row);
      return took({ state: 'done', value });
    }
    case 'count': {
      if (locks(iso) && next.order.some((row) => openBy(next.rows[row], t))) return wait();
      const value = counted(next, t);
      if (iso === 'ru' && next.order.some((row) => openBy(next.rows[row], t))) next.flags.push({ anomaly: 'dirty', txn: t, step: me.pc, value });
      if ('count' in me.seen && me.seen.count !== value && !me.own.length) next.flags.push({ anomaly: 'phantom', txn: t, step: me.pc, value });
      me.seen.count = value;
      if (!me.reads.includes('count')) me.reads.push('count');
      // The locks are on the rows it read. A row that is not there yet has none.
      if (iso === 'rr') for (const row of next.order) if (sees(next, t, row) !== undefined && !me.shared.includes(row)) me.shared.push(row);
      return took({ state: 'done', value });
    }
    case 'write':
    case 'insert': {
      if (op.do === 'write' && op.unless?.(me.seen)) return took({ state: 'skipped' });
      const vs = next.rows[op.row] ?? [];
      if (openBy(vs, t)) return wait();
      if (iso === 'rr' && other.shared.includes(op.row)) return wait();
      if (snapshots(iso) && changedSince(op.row)) return abort('concurrent update');
      const value = op.do === 'insert' ? op.value : op.to(me.seen, sees(next, t, op.row) ?? 0);
      const mine = vs.find((v) => v.at === null && v.by === t);
      if (mine) mine.value = value;
      else {
        next.rows[op.row] = [...vs, { value, by: t, at: null }];
        if (!next.order.includes(op.row)) next.order.push(op.row);
      }
      if (!me.own.includes(op.row)) me.own.push(op.row);
      return took({ state: 'done', value });
    }
    case 'commit': {
      if (iso === 'ser' && me.own.length && me.reads.some((r) => (r === 'count' ? next.order.some(changedSince) : changedSince(r)))) return abort('serialization failure');
      next.clock++;
      for (const name of next.order) for (const v of next.rows[name]) if (v.at === null && v.by === t) v.at = next.clock;
      me.shared = [];
      const done = took({ state: 'done' });
      me.state = 'committed';
      return done;
    }
    case 'rollback': {
      undo(next, t);
      const done = took({ state: 'done' });
      me.state = 'aborted';
      me.why = 'rolled back';
      return done;
    }
  }
}

/** The committed value of every row. */
export function committed(db: Db): Record<string, number> {
  const out: Record<string, number> = {};
  for (const name of db.order) {
    const v = db.rows[name].findLast((x) => x.at !== null);
    if (v) out[name] = v.value;
  }
  return out;
}

const same = (a: Record<string, number>, b: Record<string, number>) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]);

/**
 * Could the transactions that committed have run one after the other and left the same table, having read
 * the same things? If no order of them explains what happened, the schedule was not serializable.
 */
export function explained(setup: Setup, db: Db): boolean {
  const done = [0, 1].filter((t) => db.txns[t].state === 'committed');
  const orders = done.length === 2 ? [[0, 1], [1, 0]] : [done];
  return orders.some((order) => {
    let serial = begin(setup);
    for (const t of order) while (!over(serial.txns[t])) serial = run(serial, t).db;
    return same(committed(serial), committed(db)) && order.every((t) => same(serial.txns[t].seen, db.txns[t].seen));
  });
}

/** Has the anomaly the level names happened? */
export function happened(setup: Setup, db: Db): boolean {
  if (setup.anomaly === 'dirty' || setup.anomaly === 'nonrepeatable' || setup.anomaly === 'phantom') return db.flags.some((f) => f.anomaly === setup.anomaly);
  return finished(db) && !explained(setup, db);
}

export type Frame = { db: Db; txn: number; did: Did };

/**
 * Run a schedule at a level, then let whatever is left finish: a transaction that is not waiting goes
 * first. A step that waits is tried again the next time its transaction is scheduled.
 */
export function replay(setup: Setup, iso: Iso, schedule: number[]): Frame[] {
  const frames: Frame[] = [];
  let db = begin(setup, iso);
  const move = (t: number) => {
    const r = run(db, t);
    if (r.did === 'nothing') return;
    db = r.db;
    frames.push({ db, txn: t, did: r.did });
  };
  for (const t of schedule) move(t);
  for (let guard = 0; !finished(db) && guard < 40; guard++) {
    const free = [0, 1].find((t) => db.txns[t].state === 'ready');
    move(free ?? [0, 1].find((t) => !over(db.txns[t]))!);
  }
  return frames;
}

/** Does a schedule end without the anomaly at this level? */
export function safe(setup: Setup, iso: Iso, schedule: number[]): boolean {
  const frames = replay(setup, iso, schedule);
  return !frames.some((f) => happened(setup, f.db));
}

/** The lowest level at which a schedule is safe. */
export const lowest = (setup: Setup, schedule: number[]) => LADDER.find((iso) => safe(setup, iso, schedule)) ?? 'ser';

/** What transaction 2 would be shown right now. */
export function peek(setup: Setup, db: Db): number {
  if (setup.watch === 'count') return counted(db, 1);
  if (setup.watch === 'report') return db.order.reduce((sum, row) => sum + (db.txns[1].seen[row] ?? sees(db, 1, row) ?? 0), 0);
  return sees(db, 1, setup.watch) ?? 0;
}
