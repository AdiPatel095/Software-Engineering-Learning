import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { parFor, play, type Job, type Kind, type Op } from './logic.ts';

export type Setup = { jobs: Job[] };

const end = (v: number): Op => ({ op: 'addLast', v });
const front = (v: number): Op => ({ op: 'addFirst', v });
const add = (v: number): Op => ({ op: 'add', v });
const put = (v: number): Op => ({ op: 'put', v });
const has = (v: number): Op => ({ op: 'has', v });
const floor = (v: number): Op => ({ op: 'floor', v });
const use = (v: number): Op => ({ op: 'use', v });
const get = (i: number): Op => ({ op: 'getAt', i });
const first: Op = { op: 'takeFirst' };
const smallest: Op = { op: 'takeMin' };
const inOrder: Op = { op: 'inOrder' };

const QUEUE: Job = {
  name: 'A queue',
  init: [4, 9, 2, 7, 5],
  script: [first, first, end(1), end(8), first, end(3), end(6), first, first, first, first],
  offers: ['ArrayList', 'ArrayDeque', 'LinkedList'],
  seats: 7,
};

const SEEN: Job = {
  name: 'Seen before',
  init: [12, 5, 9, 14],
  script: [has(9), has(7), add(7), has(6), add(6), has(11), has(14), has(2), has(7), has(3)],
  offers: ['ArrayList', 'HashSet', 'TreeSet'],
  seats: 7,
};

const SMALLEST: Job = {
  name: 'Smallest first',
  init: [8, 3, 12, 6, 10, 1, 9, 5, 14, 7],
  script: [smallest, smallest, smallest, add(2), add(11), smallest, smallest],
  offers: ['ArrayList', 'LinkedList', 'PriorityQueue'],
  seats: 10,
};

const ORDER: Job = {
  name: 'Keys in order',
  init: [],
  script: [put(13), put(9), put(6), put(11), put(4), put(2), floor(10), floor(5), inOrder, floor(12), floor(1)],
  offers: ['HashMap', 'TreeMap', 'SortedList'],
  seats: 6,
};

const RECENT: Job = {
  name: 'Recently used',
  init: [3, 8, 1, 6, 4],
  holds: 5,
  script: [use(4), use(6), use(9), use(6), use(9), use(2), use(9), use(2), use(7)],
  offers: ['ArrayList', 'LinkedList', 'LinkedHashMap'],
  seats: 5,
};

const POSITIONS: Job = {
  name: 'By position',
  init: [6, 2, 9, 4, 11, 7, 3, 8],
  script: [get(5), get(3), end(5), get(4), get(6)],
  offers: ['ArrayList', 'LinkedList'],
  seats: 9,
};

const ENDS: Job = {
  name: 'Both ends',
  init: [6, 2, 9, 4],
  script: [front(7), first, end(3), front(8), first],
  offers: ['ArrayList', 'ArrayDeque', 'LinkedList'],
  seats: 6,
};

const SMALLEST_AGAIN: Job = {
  name: 'Smallest first',
  init: [8, 3, 12, 6, 10, 1, 9, 5],
  script: [smallest, smallest, smallest],
  offers: ['ArrayList', 'LinkedList', 'PriorityQueue'],
  seats: 8,
};

const SEEN_AGAIN: Job = {
  name: 'Seen before',
  init: [12, 5, 9, 14, 3, 6],
  script: [has(6), has(7), has(3), has(11), has(1)],
  offers: ['ArrayList', 'HashSet', 'TreeSet'],
  seats: 6,
};

const cost = (job: Job, kind: Kind) => play(kind, job).cost;

const level = (id: string, jobs: Job[], goal: string, how: string, hint: string, insight: string, name = jobs[0].name): Level<Setup> => ({ id, name, ...parFor(jobs), goal, how, hint, insight, setup: { jobs } });

const game: GameDef<Setup> = {
  id: 'container',
  title: 'The right container',
  pitch: 'Pick the Java collection for a job, then run it call by call and count what it costs.',
  track: 'coding',
  unit: 'cd-foundations',
  concepts: ['cd-java-collections'],
  minutes: 12,
  counts: ['step', 'steps'],
  aim: 'A step is one basic operation inside the collection, such as a read, shift or compare. Fewest wins.',
  levels: [
    level(
      'queue',
      [QUEUE],
      'A queue: new beads join the back and the oldest leaves from the front. Pick the Java collection that runs these 11 calls in the fewest steps.',
      'The top row is held already; the rows below are the calls. Tap a collection, then press the key at the bottom once for each call.',
      'Watch for a call that makes every bead move. A queue only ever touches its two ends.',
      `An ArrayDeque took one step per call: head and tail moved, the beads never did. ArrayList.remove(0) slides every bead left each time, ${cost(QUEUE, 'ArrayList')} steps for the same ${QUEUE.script.length} calls. A LinkedList ties the deque here and pays for it with a node per bead.`,
    ),
    level(
      'seen',
      [SEEN],
      'A membership test: each call asks whether a bead is already held, or adds one. Pick the Java collection that runs these 10 calls in the fewest steps.',
      'The top row is held already; the rows below are the calls. Tap a collection, then press the key at the bottom once for each call.',
      'A scan looks at every bead. A hash goes straight to one bucket.',
      `A HashSet goes straight to one bucket: ${cost(SEEN, 'HashSet')} steps. A TreeSet needs a few comparisons a call (${cost(SEEN, 'TreeSet')}). ArrayList.contains looks at every bead until it finds the one asked for (${cost(SEEN, 'ArrayList')}).`,
    ),
    level(
      'smallest',
      [SMALLEST],
      'Repeatedly take the minimum: the smallest bead leaves each time and new ones join. Pick the Java collection that runs these 7 calls in the fewest steps.',
      'The top row is held already; the rows below are the calls. Tap a collection, then press the key at the bottom once for each call.',
      'Only the smallest is ever asked for. The rest do not have to be in order.',
      `A PriorityQueue keeps the smallest on top and repairs one path after each poll: ${cost(SMALLEST, 'PriorityQueue')} steps. A list has to look at every bead to find the smallest, ${cost(SMALLEST, 'LinkedList')} steps linked and ${cost(SMALLEST, 'ArrayList')} in an array.`,
    ),
    level(
      'order',
      [ORDER],
      'Keys arrive in any order; calls then ask for the nearest key at or below a number, and for all keys in order. Pick the Java collection for these 11 calls.',
      'The rows are the calls, in order. Tap a collection, then press the key at the bottom once for each call.',
      'Sorting again for every question is the cost to avoid. Keep the keys in order as they arrive.',
      `A TreeMap keeps its keys in order as they arrive, so floorKey and the read in order are a few steps each: ${cost(ORDER, 'TreeMap')} in all. A sorted ArrayList answers as fast but shifts beads on most inserts (${cost(ORDER, 'SortedList')}). A HashMap has no order: it compared every key for each question and sorted a copy to read them back (${cost(ORDER, 'HashMap')}).`,
    ),
    level(
      'recent',
      [RECENT],
      'An LRU cache with room for 5: a used bead becomes the newest, and when full the least recently used is dropped. Pick the Java collection for these 9 calls.',
      'Rows: what is held, the room, then the calls in order. Tap a collection, then press the key at the bottom once for each call.',
      'Two things have to be one step each: finding the bead, and moving it to the newest end.',
      `A LinkedHashMap in access order finds the bead with one hash and moves it to the newest end with one write: ${cost(RECENT, 'LinkedHashMap')} steps. A list has to walk to the bead first (${cost(RECENT, 'LinkedList')} linked, ${cost(RECENT, 'ArrayList')} in an array). A map plus a linked list is what an LRU cache is.`,
    ),
    level(
      'jobs',
      [POSITIONS, ENDS, SMALLEST_AGAIN, SEEN_AGAIN],
      'Four jobs: reads by position, adds and takes at both ends, take the minimum, a membership test. Pick a Java collection for each; fewest steps over 18 calls.',
      'For each job tap a collection, then press the key at the bottom once for each call, then Next job. The level ends after job 4.',
      'In each job, find the call that repeats, then the class that does that call in one step.',
      'Four jobs, four answers: get(i) wants an ArrayList, two ends want an ArrayDeque, the smallest wants a PriorityQueue, a lookup wants a HashSet. The call that repeats decides.',
      'Four jobs',
    ),
  ],
  lesson: {
    name: 'Choosing a Java collection',
    principle:
      'Choose the collection by the call that has to be fast. An ArrayList reads any position in one step but shifts every element to add or remove at the front. An ArrayDeque works both ends in one step. A HashMap or HashSet finds a key with one hash, a TreeMap keeps keys sorted for a few comparisons a call, and a PriorityQueue promises only the smallest.',
    interview:
      'Name the operation before the class: "I need the smallest each time, so a PriorityQueue: offer and poll are O(log n), peek is O(1)". Then write the exact methods without stalling. Reach for ArrayDeque over the legacy Stack and over LinkedList, and for TreeMap whenever the question says nearest, floor, ceiling or sorted.',
    code: `// ArrayList      get(i) O(1)
//                add(0, x), remove(0) O(n)
// ArrayDeque     offer poll push pop O(1)
// HashMap        get put O(1) average
// HashSet        add contains O(1) average
// TreeMap        put floorKey O(log n)
// PriorityQueue  poll O(log n), peek O(1)
Deque<Integer> queue = new ArrayDeque<>();
queue.offer(7); int oldest = queue.poll();
Set<Integer> seen = new HashSet<>();
boolean isNew = seen.add(7);
PriorityQueue<Integer> heap =
    new PriorityQueue<>();  // min first
heap.offer(7); int least = heap.poll();
TreeMap<Integer, String> byKey =
    new TreeMap<>();
byKey.put(7, "seven");
Integer below = byKey.floorKey(9);   // 7
// An LRU cache: access order, eldest out.
Map<Integer, String> lru =
    new LinkedHashMap<>(16, 0.75f, true) {
  protected boolean removeEldestEntry(
      Map.Entry<Integer, String> eldest) {
    return size() > 5;
  } };`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
