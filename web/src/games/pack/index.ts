import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { best, byRatio, byValue, cells, worth, type Item } from './logic.ts';

export type Setup = { kind: 'hand' | 'table'; items: Item[]; capacity: number };

const item = (weight: number, value: number): Item => ({ weight, value });

// The shelf of level 1: both obvious rules find the best bag. The shelf of level 2: neither does.
const EASY = [item(3, 6), item(1, 2), item(4, 10), item(2, 3)];
const TRAP = [item(4, 10), item(3, 7), item(6, 11), item(3, 6)];
const SMALL = [item(1, 2), item(2, 3), item(3, 6)];
const LARGE = [item(1, 1), item(3, 4), item(4, 5), item(5, 7), item(2, 3)];

const byHand = (id: string, name: string, items: Item[], capacity: number, goal: string, how: string, insight: string, hint?: string): Level<Setup> => {
  const top = best(items, capacity);
  // Par is nothing short of the best; the fair count is how far short the better of the two obvious rules falls.
  return { id, name, par: 0, fair: Math.min(top - worth(items, byValue(items, capacity)), top - worth(items, byRatio(items, capacity))), goal, how, hint, insight, setup: { kind: 'hand', items, capacity } };
};

const asTable = (id: string, name: string, items: Item[], capacity: number, goal: string, how: string, insight: string): Level<Setup> => {
  const par = cells(items, capacity);
  return {
    id,
    name,
    par,
    fair: par + Math.ceil(par / 5),
    goal,
    how,
    aim: 'A point here is one cell filled, or one wrong tap. Fewest wins.',
    hint: 'Read the row: its item weighs so many kg. Tap the cell straight above (the bag without the item). If the item fits in this column, also tap the cell one row up and that many columns to the left (the room left once it is in).',
    insight,
    setup: { kind: 'table', items, capacity },
  };
};

const game: GameDef<Setup> = {
  id: 'pack',
  title: 'Pack',
  pitch: 'Fit the most value into a bag that holds only so much.',
  track: 'coding',
  unit: 'cd-dp',
  concepts: ['cd-dp-knapsack'],
  minutes: 10,
  counts: ['point', 'points'],
  aim: 'Counts the points of value the bag falls short of the best. None short is perfect.',
  levels: [
    byHand(
      'easy',
      'A 5 kg bag',
      EASY,
      5,
      '0/1 knapsack: pack the most value into a bag that holds 5 kg, from 4 items. A bead is as long as it weighs, and its number is its value.',
      'Tap a bead to put it in the bag, or tap it again to take it out. Press This is the best I can do to finish.',
      'Twelve: the 10 with the 2. Taking the most valuable bead first finds it, and so does taking the most value per kg first.',
    ),
    byHand(
      'trap',
      'A 6 kg bag',
      TRAP,
      6,
      '0/1 knapsack: pack the most value into a bag that holds 6 kg, from 4 items. A bead is as long as it weighs, and its number is its value.',
      'Tap a bead to put it in the bag, or tap it again to take it out. Press This is the best I can do to finish.',
      'The best is 13: the 7 and the 6 together. Most valuable first takes the 11 and the bag is full. Most value per kg first takes the 10, and then nothing else fits. Each choice changed what could still go in.',
      'Neither the most valuable bead nor the one worth the most per kg is in the best bag. Try the bags that fill all 6 kg.',
    ),
    asTable(
      'table3',
      'Table: 3 items, 4 kg',
      SMALL,
      4,
      '0/1 knapsack as a table, 3 items and a 4 kg bag. A cell is the best value from the items down to its row in a bag of its column. Fill every cell.',
      'Tap an empty cell, then the cell above it (skip) and, if the item fits, the cell a row up and its weight to the left (take).',
      'Twelve cells, and the corner holds the best for the whole bag: 8. Every cell tried both skipping and taking its item, and kept the larger.',
    ),
    asTable(
      'table4',
      'Table: the 6 kg bag',
      TRAP,
      6,
      '0/1 knapsack as a table, 4 items and a 6 kg bag. A cell is the best value from the items down to its row in a bag of its column. Fill every cell.',
      'Tap an empty cell, then the cell above it (skip) and, if the item fits, the cell a row up and its weight to the left (take).',
      'The corner says 13, the answer both obvious rules missed. The table never guessed which item looked best: it tried take and skip for every item at every capacity, 24 cells in all.',
    ),
    asTable(
      'table5',
      'Table: 5 items, 7 kg',
      LARGE,
      7,
      '0/1 knapsack as a table, 5 items and a 7 kg bag. A cell is the best value from the items down to its row in a bag of its column. Fill every cell.',
      'Tap an empty cell, then the cell above it (skip) and, if the item fits, the cell a row up and its weight to the left (take).',
      'Thirty-five cells for five items and 7 kg: items times capacity. Trying every possible bag is 32 here and doubles with each new item; the table only gains a row.',
    ),
  ],
  lesson: {
    name: '0/1 knapsack',
    principle:
      'Greedy by value, or by value per weight, fails because a choice now changes what fits later. The table tries both take and skip for every item at every capacity and keeps the larger: items times capacity cells, one step each.',
    interview:
      'Name the family: subset sum, partition equal subset sum, target sum and coin change are all take or skip over a capacity. Say the state out loud (the best value using the first k items in a bag of capacity c), then the two choices. The usual follow-up is the one-row version, where capacity runs downward so no item is taken twice.',
    code: `// 0/1 knapsack in one row. best[c] is the most
// value that fits in capacity c so far.
int knapsack(int[] w, int[] v, int capacity) {
  int[] best = new int[capacity + 1];
  for (int i = 0; i < w.length; i++) {
    // Downward, so best[c - w[i]] still belongs
    // to the row above: no item is taken twice.
    for (int c = capacity; c >= w[i]; c--) {
      int skip = best[c];
      int take = best[c - w[i]] + v[i];
      best[c] = Math.max(skip, take);
    }
  }
  return best[capacity];
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
