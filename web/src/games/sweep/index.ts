import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { live, type Heap } from './logic.ts';

export type Setup = {
  heap: Heap;
  /** Each object shows how many references point at it. */
  counts?: boolean;
};

const TREE: Heap = {
  roots: [
    { id: 'stack', name: 'stack', x: 34, to: ['a'] },
    { id: 'static', name: 'static', x: 88, to: ['e'] },
  ],
  objects: [
    { id: 'a', x: 34, y: 25 },
    { id: 'b', x: 16, y: 46 },
    { id: 'c', x: 48, y: 47 },
    { id: 'd', x: 34, y: 70 },
    { id: 'e', x: 88, y: 25 },
    { id: 'f', x: 104, y: 47 },
    { id: 'g', x: 72, y: 50 },
    { id: 'h', x: 74, y: 76 },
    { id: 'i', x: 10, y: 74 },
    { id: 'j', x: 102, y: 80 },
  ],
  links: [['a', 'b'], ['a', 'c'], ['c', 'd'], ['e', 'f'], ['g', 'h'], ['i', 'b']],
};

const ISLAND: Heap = {
  roots: [
    { id: 'stack', name: 'stack', x: 30, to: ['a'] },
    { id: 'static', name: 'static', x: 92, to: ['e'] },
  ],
  objects: [
    { id: 'a', x: 30, y: 25 },
    { id: 'b', x: 12, y: 47 },
    { id: 'c', x: 46, y: 46 },
    { id: 'd', x: 28, y: 70 },
    { id: 'e', x: 92, y: 25 },
    { id: 'f', x: 108, y: 48 },
    { id: 'g', x: 50, y: 90 },
    { id: 'p', x: 72, y: 62 },
    { id: 'q', x: 98, y: 72 },
    { id: 'r', x: 78, y: 88 },
    { id: 'z', x: 8, y: 86 },
  ],
  links: [['a', 'b'], ['a', 'c'], ['e', 'c'], ['b', 'd'], ['c', 'd'], ['e', 'f'], ['d', 'g'], ['p', 'q'], ['q', 'r'], ['r', 'p'], ['p', 'c'], ['z', 'd']],
};

const AREAS: Heap = {
  collect: 'young',
  rod: 82,
  roots: [
    { id: 'stack', name: 'stack', x: 24, to: ['y1'] },
    { id: 'static', name: 'static', x: 100, to: ['o1'] },
  ],
  objects: [
    { id: 'y1', x: 24, y: 24 },
    { id: 'y2', x: 10, y: 45 },
    { id: 'y3', x: 58, y: 36 },
    { id: 'y4', x: 42, y: 56 },
    { id: 'y5', x: 62, y: 80 },
    { id: 'g1', x: 44, y: 26 },
    { id: 'g2', x: 26, y: 48 },
    { id: 'g3', x: 12, y: 68 },
    { id: 'g4', x: 30, y: 78 },
    { id: 'g5', x: 46, y: 90 },
    { id: 'g6', x: 64, y: 58 },
    { id: 'o1', x: 100, y: 26, area: 'old' },
    { id: 'o2', x: 112, y: 50, area: 'old' },
    { id: 'o3', x: 102, y: 78, area: 'old' },
  ],
  links: [['y1', 'y2'], ['y3', 'y4'], ['g1', 'y1'], ['g2', 'g3'], ['g3', 'g4'], ['g4', 'g2'], ['g6', 'y4'], ['o1', 'o2'], ['o2', 'o3'], ['o1', 'y3'], ['o3', 'y5']],
};

const level = (id: string, name: string, setup: Setup, goal: string, how: string, hint: string, insight: string): Level<Setup> => {
  const par = live(setup.heap).size;
  return { id, name, par, fair: par + 2, goal, how, hint, insight, setup };
};

const game: GameDef<Setup> = {
  id: 'sweep',
  title: 'Reachable',
  pitch: 'Be the garbage collector: mark what is still in use.',
  track: 'fundamentals',
  unit: 'fn-java',
  concepts: ['fn-java-gc'],
  minutes: 5,
  counts: ['mark', 'marks'],
  aim: 'A mark is one object marked, and each piece of garbage kept adds 1. Fewest wins.',
  levels: [
    level(
      'tree',
      'A small heap',
      { heap: TREE },
      'Mark and sweep garbage collection: mark every object the roots, stack and static, can reach along references, then sweep the rest. Sweeping a live one fails.',
      'Tap an object to mark it; a reference points from its thick end to its tip. Then press Sweep, which ends the level.',
      'Start at a root and walk along the references. Each one points from the thick end to the tip.',
      'You kept 6 objects and freed 4. One of the four pointed at a live object, and it was garbage all the same: what counts is whether a root can reach it, not what it points at.',
    ),
    level(
      'island',
      'The island',
      { heap: ISLAND, counts: true },
      'Mark and sweep against reference counting: each object shows how many references point at it. Mark every object the roots can reach, then sweep the rest.',
      'Tap an object to mark it; a reference points from its thick end to its tip. Then press Sweep, which ends the level.',
      'A count says that something points at an object. It does not say that the something is alive.',
      'Three objects pointed at each other in a ring, each with a count of 1, and no root could reach any of them. Reference counting could never free that island; tracing from the roots never visits it.',
    ),
    level(
      'young',
      'Young and old',
      { heap: AREAS },
      'A young-generation collection: only the young area is swept. The remembered rod holds the old objects\' references into it. Mark the young objects to keep.',
      'Tap an object to mark it; a reference points from its thick end to its tip. Then press Sweep, which ends the level.',
      'Whatever sits on the rod is a root for this collection.',
      'You marked 5 objects and never looked inside the old area: the two references on the rod stood in for it. More than half the young area was garbage, which is why a collector sweeps it often and cheaply.',
    ),
  ],
  lesson: {
    name: 'Tracing garbage collection',
    principle:
      'Garbage is whatever cannot be reached from the roots: the local variables on thread stacks, static fields and the like. A tracing collector marks everything it can reach and sweeps the rest, so it frees cycles that reference counting would keep for ever. Most objects die young, so a generational collector sweeps the young area often and cheaply, and the old one rarely.',
    interview:
      'Use the JVM words: GC roots, mark and sweep, young generation (eden and survivor spaces) and old generation, and the stop-the-world pause while the collector works. The cost of a young collection grows with what survives, not with the garbage. G1 is the default and aims at a pause target; ZGC does nearly all of its work while the program runs. Old-generation occupancy that climbs after every collection is a leak: take a heap dump and look for what still holds the references.',
    code: `// What a tracing collector does.
void collect(Set<Node> roots, Set<Node> heap) {
  Set<Node> marked = new HashSet<>();
  Deque<Node> todo = new ArrayDeque<>(roots);
  while (todo.size() > 0) {          // mark
    Node n = todo.pop();
    // add() is false for a node seen before:
    // that is what ends a cycle.
    if (marked.add(n))
      todo.addAll(n.references());
  }
  heap.retainAll(marked);            // sweep
}

// A young collection never walks the old
// generation. References from old objects
// into the young one are kept in a remembered
// set by a write barrier, and count as roots:
//   roots = stacks + statics + rememberedSet

// Watch it: -Xlog:gc*:file=gc.log:time,uptime
//           jstat -gcutil <pid> 1000`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
