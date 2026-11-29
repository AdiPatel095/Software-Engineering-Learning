import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { beads, pays, type Policy } from './logic.ts';

export type Setup = {
  /** Seats on the shelf. */
  k: number;
  /** The day of requests, as bead numbers (0 is A). */
  requests: number[];
  /** How many requests to come are in view: none, except on the level that sees ahead. */
  sees: number;
};

type Words = { id: string; name: string; goal: string; how: string; hint: string; insight: (paid: Record<Policy, number>) => string };

// The par is what the named rule pays, and the levels are chosen so that this is also the fewest fetches any
// way of playing can reach (the test searches every way). The fair count is what first in, first out pays.
function level(words: Words, letters: string, k: number, rule: Policy, sees = 0): Level<Setup> {
  const requests = beads(letters);
  const paid = { recent: pays(requests, k, 'recent'), often: pays(requests, k, 'often'), oldest: pays(requests, k, 'oldest'), oracle: pays(requests, k, 'oracle') };
  return { id: words.id, name: words.name, par: paid[rule], fair: paid.oldest, goal: words.goal, how: words.how, hint: words.hint, insight: words.insight(paid), setup: { k, requests, sees } };
}

const game: GameDef<Setup> = {
  id: 'shelf',
  title: 'Shelf',
  pitch: 'Be the cache: decide what to throw out.',
  track: 'system-design',
  unit: 'sd-blocks',
  concepts: ['sd-caching', 'sd-lld-cache', 'cd-stateful-design'],
  minutes: 8,
  counts: ['fetch', 'fetches'],
  aim: 'A fetch is one cache miss: a bead brought onto the shelf from storage. Fewest fetches wins.',
  levels: [
    level(
      {
        id: 'loop',
        name: 'A small loop',
        goal: 'Cache eviction: a cache of 3 seats serves 15 requests. When it is full, a miss must evict one bead to make room. Serve every request in the fewest fetches.',
        how: 'For each request press Serve or Fetch; when the shelf is full, tap the bead to throw out. The level ends after the last request.',
        hint: 'Under each bead is how long ago it was last asked for. Throw out the one that has waited longest.',
        insight: (p) => `Throwing out the bead that had waited longest kept A and B on the shelf: ${p.recent} fetches. Throwing out the oldest arrival drops them in the middle of the loop that keeps asking for them, and pays ${p.oldest}.`,
      },
      'ABC ABD ABC ABD ABC',
      3,
      'recent',
    ),
    level(
      {
        id: 'strangers',
        name: 'Strangers',
        goal: 'Cache eviction: a cache of 3 seats serves 22 requests, from three regulars and strangers passing through. Choose what to evict, for the fewest fetches.',
        how: 'For each request press Serve or Fetch; when the shelf is full, tap the bead to throw out. The level ends after the last request.',
        hint: 'A stranger is asked for once. Before you throw a bead out, look at how many times each has been asked for.',
        insight: (p) => `A stranger has only just been asked for, so by recency it looks precious and a regular goes instead: ${p.recent} fetches. Counting how often each bead is asked for keeps the regulars and pays ${p.often}.`,
      },
      'ABCABC D ABC E ABC F ABC G ABC',
      3,
      'often',
    ),
    level(
      {
        id: 'shift',
        name: 'The crowd moves on',
        goal: 'Cache eviction: a cache of 4 seats serves 26 requests, and what is popular keeps changing. Choose what to evict, for the fewest fetches.',
        how: 'For each request press Serve or Fetch; when the shelf is full, tap the bead to throw out. The level ends after the last request.',
        hint: 'A high count says a bead was popular, not that it still is. Look at how long ago each was last asked for.',
        insight: (p) => `The old favorites had the highest counts, so counting keeps them long after anyone asks for them and throws out each newcomer instead: ${p.often} fetches. Recency lets them go as soon as they fall quiet: ${p.recent}.`,
      },
      'ABCDABCD CAEAC FCEFC GFCG HGFH',
      4,
      'recent',
    ),
    level(
      {
        id: 'ahead',
        name: 'Seeing ahead',
        goal: 'Cache eviction that sees ahead: a cache of 3 seats serves 24 requests, with the next 8 in view. Evict for as few fetches as any cache could make.',
        how: 'The line shows the next 8 requests. Press Serve or Fetch for each; when full, tap the bead to throw out. It ends after the last.',
        hint: 'Find each bead of the shelf among the requests to come. Throw out the one that comes up last, or not at all.',
        insight: (p) => `Seeing ahead, you threw out the bead needed farthest in the future: ${p.oracle} fetches where recency pays ${p.recent} and counting pays ${p.often}. Nothing can pay less on these requests, and no real cache can see ahead: this is the mark every rule is measured against.`,
      },
      'ABCDABEDABEDECBEAECABCAD',
      3,
      'oracle',
      8,
    ),
  ],
  lesson: {
    name: 'Cache eviction: LRU, LFU and the oracle',
    principle:
      'A cache is a bet about the future made from the past. Least recently used bets that what was asked for a moment ago will be asked for again; least frequently used bets on what has been asked for most. Each loses to a workload shaped against it, and the oracle that throws out whatever is needed farthest in the future (Belady) is the ceiling: no real policy can beat it, because no real cache sees ahead.',
    interview:
      'Pick the policy from the workload and say what breaks it: LRU is polluted by one-off keys such as a scan, LFU clings to keys that used to be popular. Then build LRU: a hash map from key to node, plus a doubly linked list kept in recency order, so get and put are both O(1). The list has to be doubly linked so a node found through the map can be unlinked without a walk.',
    code: `// LRU in a few lines: a LinkedHashMap kept in access order.
// By hand it is a HashMap from key to node plus a doubly
// linked list in recency order: get and put are both O(1).
class LruCache<K, V> {
  private final int capacity;
  private final LinkedHashMap<K, V> map;

  LruCache(int capacity) {
    this.capacity = capacity;
    this.map = new LinkedHashMap<>(16, 0.75f, true) {  // true: access order
      @Override
      protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {
        return size() > LruCache.this.capacity;        // drop the least recent
      }
    };
  }

  V get(K key) { return map.get(key); }                // a hit makes the key most recent
  void put(K key, V value) { map.put(key, value); }    // a full map drops its eldest
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
