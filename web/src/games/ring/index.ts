import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { evened, evenly, join, middle, reshuffled, type Even, type Ring } from './logic.ts';

export type Setup =
  | { kind: 'table'; keys: number; from: number; to: number }
  /** A server joins: `start` is the gap it waits in before it is dragged. */
  | { kind: 'add'; ring: Ring; start: number }
  | { kind: 'even'; even: Even };

type Words = { id: string; name: string; goal: string; how: string; aim?: string; hint?: string; insight: string };

const AIM = 'Counts the keys moved plus twice the busiest server\'s keys minus the idlest\'s. Fewest wins.';

/** The cheapest gap for the new server: every free gap is tried. */
const cheapest = (ring: Ring) => Math.min(...Array.from({ length: ring.slots }, (_, gap) => join(ring, gap)?.cost ?? Infinity));

// The old way is a demonstration: there is one thing to press, so its par and its fair count are the same.
function table(words: Words, keys: number, from: number, to: number): Level<Setup> {
  const moved = reshuffled(keys, from, to).length;
  return { ...words, par: moved, fair: moved, setup: { kind: 'table', keys, from, to } };
}

// The fair count is what the middle of the widest stretch between two servers costs: sound, and blind to the keys.
const add = (words: Words, ring: Ring, start: number): Level<Setup> => ({ ...words, par: cheapest(ring), fair: join(ring, middle(ring))!.cost, setup: { kind: 'add', ring, start } });

// Every server can be brought level here, so the par is 0. The fair count is what evenly spaced markers leave.
const even = (words: Words, e: Even): Level<Setup> => ({ ...words, par: 0, fair: evened(e, evenly(e)).spread, setup: { kind: 'even', even: e } });

const game: GameDef<Setup> = {
  id: 'ring',
  title: 'Ring',
  pitch: 'Add and lose servers while moving as few keys as you can.',
  track: 'system-design',
  unit: 'sd-storage',
  concepts: ['sd-sharding'],
  minutes: 8,
  counts: ['key', 'keys'],
  aim: 'Counts every key that has to move to another server. Fewest wins.',
  levels: [
    table(
      {
        id: 'mod',
        name: 'The old way',
        goal: 'Sharding by key mod n: 12 keys sit on 3 servers by key number mod 3. Add a fourth server, so mod 4, and see how many keys must change server.',
        how: 'Press Add a server. The keys move to their new servers and the level ends.',
        insight: 'Nine of the twelve keys changed servers, though three would have filled the new one. With key mod n, changing n gives nearly every key a new answer.',
      },
      12,
      3,
      4,
    ),
    add(
      {
        id: 'halve',
        name: 'One busy server',
        goal: 'Consistent hashing: a key belongs to the first server clockwise. New server D joins a ring of 3 with 12 keys. Place it to move few keys and even the load.',
        how: 'Drag D round the ring; the middle shows keys moved and busiest minus idlest. Press Add D here to finish.',
        aim: AIM,
        hint: 'The new server takes the keys just before it, back as far as the server before. Which server has too many, and how many should it give up?',
        insight: 'Three keys moved, the ones on the arc just before the new server. Nothing else on the ring changed hands, where mod n moved nine of twelve.',
      },
      { slots: 24, servers: [3, 12, 20], keys: [3, 6, 7, 8, 9, 11, 12, 14, 16, 19, 21, 23] },
      13,
    ),
    add(
      {
        id: 'uneven',
        name: 'An uneven ring',
        goal: 'Consistent hashing: a key belongs to the first server clockwise. Server E joins an uneven ring of 4 with 16 keys. Place it to move few keys and even the load.',
        how: 'Drag E round the ring; the middle shows keys moved and busiest minus idlest. Press Add E here to finish.',
        aim: AIM,
        hint: 'A new server relieves one neighbor and nobody else. Count what the busiest and the idlest hold once it is in.',
        insight: 'The new server split the busiest arc and the rest of the ring stayed as uneven as it was. One point on a ring relieves exactly one neighbor: that is its strength when servers come and go, and its limit when the load is lopsided.',
      },
      { slots: 24, servers: [4, 9, 13, 23], keys: [1, 2, 3, 4, 6, 8, 9, 10, 12, 14, 15, 16, 17, 18, 19, 23] },
      5,
    ),
    add(
      {
        id: 'enough',
        name: 'Only what it takes',
        goal: 'Consistent hashing: a key belongs to the first server clockwise. New server F joins a ring of 5 with 20 keys. Place it to move few keys and even the load.',
        how: 'Drag F round the ring; the middle shows keys moved and busiest minus idlest. Press Add F here to finish.',
        aim: AIM,
        hint: 'See who is busiest once the new server has taken its share. Any key moved beyond that buys nothing.',
        insight: 'Two keys were enough. After that another server was the busiest, so every further key moved was cost with nothing gained. Moving data is the expensive part of rebalancing, so move only what the balance needs.',
      },
      { slots: 24, servers: [2, 6, 12, 16, 22], keys: [0, 1, 2, 3, 4, 6, 8, 9, 10, 11, 12, 13, 15, 17, 18, 19, 20, 21, 22, 23] },
      7,
    ),
    even(
      {
        id: 'dies',
        name: 'One goes down',
        goal: 'Consistent hashing with virtual nodes: server C of 4 goes down. Give each survivor 3 markers, ring points that take keys like its seat, to even the load.',
        how: 'Press Take C down. Tap a server below, then tap the ring to place its markers. Press Keep these markers once all are placed.',
        aim: 'Counts the busiest server\'s keys minus the idlest\'s once the markers are kept. None is perfect.',
        hint: 'A marker takes the keys between it and the point before it. Put a marker of an idle server inside the arc of the busy one.',
        insight: 'All of C\'s keys fell on the one server after it. With several markers each, the servers take turns round the ring, so a lost server\'s keys scatter over all the others and no arc is much longer than the rest. Those markers are virtual nodes.',
      },
      { ring: { slots: 24, servers: [5, 11, 17, 23], keys: [1, 3, 5, 7, 8, 10, 12, 14, 16, 19, 20, 22] }, dies: 2, markers: 3 },
    ),
  ],
  lesson: {
    name: 'Consistent hashing',
    principle:
      'Hashing a key by "mod the number of servers" gives nearly every key a new server when that number changes. On a ring a key belongs to the first server clockwise, so a server that comes or goes moves only the keys of one arc, about 1/n of them. Virtual nodes, several points on the ring for each server, even out the arcs and spread a lost server\'s keys over all the survivors.',
    interview:
      'Say the numbers: from 4 servers to 5, mod n moves about 80% of the keys and a ring about 20%. Then say what still hurts. A hot key lands on one server however the ring is cut, so it needs a cache, replicas or a split key. And moving even one arc is real work: copy the data while serving it, then switch ownership, which is why systems cut the key space into many fixed partitions up front and move whole partitions.',
    code: `// A ring of virtual nodes: every server sits at many points.
class Ring {
  private final TreeMap<Integer, String> points = new TreeMap<>();
  private final int perServer;

  Ring(int perServer) { this.perServer = perServer; }

  void add(String server) {
    for (int i = 0; i < perServer; i++) points.put(hash(server + "#" + i), server);
  }

  void remove(String server) {
    for (int i = 0; i < perServer; i++) points.remove(hash(server + "#" + i));
  }

  // The first point clockwise from the key; past the top, wrap around.
  String serverFor(String key) {
    Map.Entry<Integer, String> at = points.ceilingEntry(hash(key));
    return (at != null ? at : points.firstEntry()).getValue();
  }

  private static int hash(String s) {
    return s.hashCode() & 0x7fffffff;   // real rings use a stronger hash, such as murmur
  }
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
