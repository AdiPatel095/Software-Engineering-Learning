// Chunks: a file on this device is a row of 8 blocks, each named by the hash of its content. The server holds
// some of them. Until the hashes are compared the player cannot tell which; uploading a block costs one,
// comparing the hash list costs one, and `Done` is refused (and costs one) while any block is still missing.

export const BLOCKS = 8;
export const ALL = Array.from({ length: BLOCKS }, (_, i) => i + 1);

export type Cut = 'fixed' | 'content';
export const CUT_LABEL: Record<Cut, string> = { fixed: 'blocks of a fixed size', content: 'cut where the content says' };

/** A sync level: the blocks the server lacks, or (where the cutting is offered) the blocks it lacks per cutting. */
export type Sync = { lacks: number[]; cuts?: Record<Cut, number[]> };

export type State = {
  cut: Cut;
  compared: boolean;
  /** `has[b - 1]`: the server holds block b. */
  has: boolean[];
  uploaded: boolean[];
  spent: number;
};

export function lacksFor(sync: Sync, cut: Cut): number[] {
  return sync.cuts ? sync.cuts[cut] : sync.lacks;
}

export function start(sync: Sync, cut: Cut = 'fixed'): State {
  const lacks = lacksFor(sync, cut);
  return { cut, compared: false, has: ALL.map((b) => !lacks.includes(b)), uploaded: ALL.map(() => false), spent: 0 };
}

/** The cutting can be changed only where it is offered and before anything has been spent. */
export function canCut(sync: Sync, s: State): boolean {
  return !!sync.cuts && s.spent === 0;
}

export function setCut(sync: Sync, s: State, cut: Cut): State {
  if (!canCut(sync, s)) return s;
  return start(sync, cut);
}

/** Upload block b. A block the server already has is wasted, and still costs one. */
export function upload(s: State, b: number): { state: State; wasted: boolean } {
  const wasted = s.has[b - 1];
  const has = s.has.map((h, i) => h || i === b - 1);
  const uploaded = s.uploaded.map((u, i) => u || i === b - 1);
  return { state: { ...s, has, uploaded, spent: s.spent + 1 }, wasted };
}

/** Compare the hash lists, once. Null when it has already been done. */
export function compare(s: State): State | null {
  if (s.compared) return null;
  return { ...s, compared: true, spent: s.spent + 1 };
}

export const missing = (s: State) => s.has.filter((h) => !h).length;

/** `Done`: solved when the server has every block; otherwise refused, at a cost of one. */
export function done(s: State): { solved: boolean; state: State; missing: number } {
  const n = missing(s);
  if (n === 0) return { solved: true, state: s, missing: 0 };
  return { solved: false, state: { ...s, spent: s.spent + 1 }, missing: n };
}

export const refusedLine = (n: number) => (n === 1 ? '1 block is still missing' : `${n} blocks are still missing`);

/** The live figure: before comparing, every block not yet uploaded may be lacking; after it, what really is. */
export function readout(s: State): { value: number; label: string } {
  if (!s.compared) return { value: BLOCKS - s.uploaded.filter(Boolean).length, label: 'blocks the server may lack' };
  return { value: missing(s), label: 'blocks the server lacks' };
}

/**
 * Par: the least cost of any play that ends solved, over comparing or not, the cutting where it is offered and
 * the set of blocks uploaded. A play is made with what the player can know: without comparing, every block
 * may be one the server lacks, so the set must hold all of them; after comparing it must hold the ones lacked.
 */
export function parFor(sync: Sync, cuts: Cut[] = sync.cuts ? ['fixed', 'content'] : ['fixed']): number {
  let best = Infinity;
  for (const cut of cuts) {
    const lacks = lacksFor(sync, cut);
    for (const compared of [false, true]) {
      const known = compared ? lacks : ALL;
      for (let mask = 0; mask < 1 << BLOCKS; mask++) {
        const set = ALL.filter((b) => mask & (1 << (b - 1)));
        if (!known.every((b) => set.includes(b))) continue;
        best = Math.min(best, (compared ? 1 : 0) + set.length);
      }
    }
  }
  return best;
}

/** The two-edit level: what each press does. */
export type Choice = 'last' | 'both';
export const CHOICES: { id: Choice; label: string; right: boolean; cost: number; status: string }[] = [
  { id: 'last', label: 'Last save wins', right: false, cost: 5, status: 'the other edit is gone' },
  { id: 'both', label: 'Keep both, mark the conflict', right: true, cost: 0, status: '' },
];
