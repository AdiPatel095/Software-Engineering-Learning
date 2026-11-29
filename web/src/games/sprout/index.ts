import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { fewest, grow, lookups, middles, sorted } from './logic.ts';

export type Setup =
  /** Plant the beads 1..n, in an order of the player's choosing. */
  | { mode: 'plant'; n: number }
  /** A tree grown by planting in this order; find each wanted bead by going left or right from the top. */
  | { mode: 'find'; planted: number[]; wanted: number[] }
  /** A tree grown by planting in this order, its numbers hidden: tap the beads from smallest to largest. `at` is where each is drawn: [column, depth]. */
  | { mode: 'order'; planted: number[]; at: Record<number, [number, number]> };

const fair = (par: number) => Math.ceil(par * 1.3);

function plant(id: string, name: string, n: number, goal: string, insight: string): Level<Setup> {
  const par = fewest(n);
  return { id, name, n, par, fair: fair(par), goal, how: 'Tap a bead on the rod to insert it: it walks down from the top, left of larger beads, right of smaller. Ends when all are in.', insight, hint: 'The first bead becomes the top, and everything smaller stays on its left for good. Which bead leaves as many on one side as on the other?', setup: { mode: 'plant', n } };
}

function find(id: string, name: string, planted: number[], wanted: number[], goal: string, insight: string): Level<Setup> {
  const par = lookups(grow(planted), wanted);
  return { id, name, par, fair: fair(par), goal, how: 'From the top, press Go left or Go right to step to a child. A lookup ends on its bead; the next starts at the top.', aim: 'A step is one press of Go left or Go right, refused or not. Fewest wins.', insight, hint: 'Go left if the bead you want is smaller than the one you are on, right if it is larger.', setup: { mode: 'find', planted, wanted } };
}

const WANTED = [7, 5, 6];

// 6 is in the left branch of 7 but is drawn to the right of it, and 5 sits straight under it: reading this
// tree left to right across the page gets it wrong. Left branch, bead, right branch gets it right.
const CROOKED: Extract<Setup, { mode: 'order' }> = {
  mode: 'order',
  planted: [7, 2, 9, 1, 4, 8, 3, 5, 6],
  at: { 7: [3, 0], 2: [1, 1], 9: [5, 1], 1: [0, 2], 4: [2, 2], 8: [4, 2], 3: [1, 3], 5: [3, 3], 6: [4, 4] },
};

const game: GameDef<Setup> = {
  id: 'sprout',
  title: 'Sprout',
  pitch: 'Plant beads into a search tree so that it stays shallow.',
  track: 'coding',
  unit: 'cd-trees-graphs',
  concepts: ['cd-tree-traversal'],
  minutes: 10,
  counts: ['step', 'steps'],
  aim: 'A step is one bead a new bead is compared with on its way down. Fewest in total wins.',
  levels: [
    plant('three', '3 beads', 3, 'Build a binary search tree from the keys 1 to 3, inserting them in any order you choose. Insert all 3 for the fewest comparisons.', 'The middle bead first, and the other two land one step down: 2 steps. Planted in order they make a line, and cost 3.'),
    plant('seven', '7 beads', 7, 'Build a binary search tree from the keys 1 to 7, inserting them in any order you choose. Insert all 7 for the fewest comparisons.', 'The middle bead, then the middles of the two halves: the tree is 2 deep and the seven cost 10 steps. Planted in sorted order it is 6 deep and they cost 21.'),
    plant('fifteen', '15 beads', 15, 'Build a binary search tree from the keys 1 to 15, inserting them in any order you choose. Insert all 15 for the fewest comparisons.', 'Middle first, fifteen beads sit 3 deep and cost 34 steps. In sorted order the same beads make a line 14 deep and cost 105. The order things arrive in decides the shape of the tree.'),
    find('line', 'Look up, in a line', sorted(7), WANTED, 'Lookups in a binary search tree of keys 1 to 7, built by inserting them in sorted order. Find 7, then 5, then 6, each walking down from the root.', 'Sorted planting made a line, so finding 7 means walking past every other bead: three lookups, 15 steps. A search tree shaped like this is a linked list.'),
    find('bushy', 'Look up, bushy', middles(7), WANTED, 'Lookups in a binary search tree of keys 1 to 7, built by inserting the middle first, then the middles of the halves. Find 7, then 5, then 6, from the root.', 'The same three lookups cost 5 steps here, not 15: no bead is more than 2 from the top. Depth is the cost, and a bushy tree of n beads is only about log2(n) deep.'),
    {
      id: 'order',
      name: 'In order',
      par: CROOKED.planted.length,
      fair: fair(CROOKED.planted.length),
      goal: 'Read a binary search tree of 9 keys in sorted order, with every number hidden: only its shape is shown. Name all 9, smallest to largest.',
      how: 'Tap the bead you think is the smallest not yet read; it shows its number. A wrong tap is refused. Ends when all 9 are read.',
      aim: 'A step is one tap on a bead, right or wrong. Fewest wins.',
      hint: "Everything in a bead's left branch is smaller than it, and everything in its right branch is larger. So: the whole left branch, then the bead, then the whole right branch.",
      insight: 'Left branch, the bead, right branch, at every bead: that reads any search tree back in sorted order, wherever the drawing happens to put things.',
      setup: CROOKED,
    },
  ],
  lesson: {
    name: 'Binary search trees',
    principle:
      'In a search tree everything smaller is to the left of a node and everything larger to its right, so finding or adding a key is one walk down from the root. The walk is as long as the tree is deep: about log2(n) when the tree is bushy, n when it is a line, and sorted input is exactly what makes a line. Walked left, self, right, the tree reads back in sorted order.',
    interview:
      "Say that plain BST operations are O(h), not O(log n): h is log n only while the tree stays balanced. Java's TreeMap and TreeSet are red-black trees, which rotate as they insert and delete to keep h near log n. In-order traversal gives the keys sorted, which is how you validate a BST or find its kth smallest.",
    code: `class Node {
  int key;
  Node left, right;
  Node(int key) { this.key = key; }
}

// O(depth): one comparison a level.
Node insert(Node root, int key) {
  if (root == null) return new Node(key);
  if (key < root.key)
    root.left = insert(root.left, key);
  else if (key > root.key)
    root.right = insert(root.right, key);
  return root;
}

// Left, self, right: the keys in sorted order.
void inOrder(Node node, List<Integer> out) {
  if (node == null) return;
  inOrder(node.left, out);
  out.add(node.key);
  inOrder(node.right, out);
}`,
    curves: [
      { label: 'sorted order', f: (n) => (n * (n - 1)) / 2 },
      { label: 'middle first', f: (n) => (n + 1) * Math.log2(n + 1) - 2 * n },
    ],
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
