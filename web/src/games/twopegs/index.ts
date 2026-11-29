import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { beadsIn, lazy as twoStacks, parse, type Mode } from './logic.ts';

export type Setup = { mode: Mode; script: string };

const QUEUE_GOAL = (beads: number) => `A queue built from two stacks: ${beads} beads arrive and must be served oldest first. Each peg is a stack that gives up only its top bead.`;
const QUEUE_HOW = 'Press Take bead 1, Serve bead 1 and so on as the line asks; beads land on in, leave from out. Tap a peg to move its top across.';
const QUEUE_HINT = 'A bead that has crossed is already in the right order to leave. Move beads across only when the out peg is empty.';

/** A queue level: '+' is a bead arriving, '-' a request for the oldest. Four moves a bead is the fair count. */
function queue(id: string, script: string, insight: string): Level<Setup> {
  const line = parse(script, 'queue');
  const beads = beadsIn(line);
  return { id, name: `${beads} beads`, n: beads, par: twoStacks(line), fair: 4 * beads, goal: QUEUE_GOAL(beads), how: QUEUE_HOW, hint: QUEUE_HINT, insight, setup: { mode: 'queue', script } };
}

const BRACKETS = '{([])[(()){}]}';

const game: GameDef<Setup> = {
  id: 'twopegs',
  title: 'Two pegs',
  pitch: 'Serve beads in the order they came, using two pegs that only give up their top.',
  track: 'coding',
  unit: 'cd-linear',
  concepts: ['cd-stack', 'cd-amortized-recursion'],
  minutes: 8,
  counts: ['move', 'moves'],
  aim: 'A move is one bead taken in, moved across or served. A refused serve costs 1 too. Fewest wins.',
  levels: [
    queue('three', '+++---', 'Poured onto the out peg, the pile turned over and the oldest bead came out on top. Each bead moved three times: in, across, out.'),
    queue('five', '+++-++----', 'Beads 4 and 5 waited on the in peg while 2 and 3 left from the out peg. Nothing ever had to go back.'),
    queue('eight', '++++--++-+-+----', 'Eight beads, 24 moves. You poured only when the out peg was empty, so no bead crossed twice.'),
    queue('twelve', '++++++---+++-----+++----', 'The first serve took a pour of six, and the five after it cost one move each. A pour of n pays for n cheap serves, so it stays at 3 moves a bead however long the line gets.'),
    {
      id: 'brackets',
      name: 'Brackets',
      par: BRACKETS.length,
      fair: BRACKETS.length + 2,
      goal: `Matching brackets with stacks: the ${BRACKETS.length} brackets of ${BRACKETS} come one at a time. Put each opener on a peg, and close each closer from a peg top.`,
      how: 'Tap the left or right peg to put an opener on it. When a closer comes, tap the peg whose top is its opener. Ends after the last.',
      aim: 'A move is a bracket put on a peg or taken off. A closer tapped on a wrong top costs 1. Fewest wins.',
      hint: 'A closer always closes the newest bracket still open, and the newest is always on top of a peg.',
      insight: 'Every closer found its opener on top of a peg. The newest bracket still open is always the next to close, so nothing below the top ever had to be looked at or moved.',
      setup: { mode: 'brackets', script: BRACKETS },
    },
  ],
  lesson: {
    name: 'Stacks, and a queue made of two',
    principle:
      'A stack gives back the newest thing first. That is exactly right when the question is "what was the most recent unfinished thing": brackets, undo, call frames. Pour one stack into another and the order turns over, so two stacks make a queue: push onto the in stack, pop from the out stack, and pour only when the out stack is empty. One pour can cost n, but every element crosses once in its life, so n operations cost 3n moves in all: O(1) each, amortized.',
    interview:
      'Asked to build a queue from two stacks, say both numbers: a single remove is O(n) in the worst case and O(1) amortized, because each element is pushed twice and popped twice at most. The usual bug is pouring while the out stack still holds something, which puts new elements ahead of old ones. Valid parentheses is the stack by itself: push openers, pop on a closer, fail on a mismatch or an empty stack, and finish with the stack empty.',
    code: `// add is O(1). remove is O(n) at worst but O(1)
// amortized: each element crosses over once.
class TwoStackQueue<T> {
  final Deque<T> in = new ArrayDeque<>();
  final Deque<T> out = new ArrayDeque<>();

  void add(T x) { in.push(x); }

  T remove() {
    pour();
    return out.pop();    // the oldest is on top
  }

  T peek() {
    pour();
    return out.peek();
  }

  // Only when out is empty. Any earlier and it
  // buries older elements under newer ones.
  void pour() {
    if (!out.isEmpty()) return;
    while (!in.isEmpty()) out.push(in.pop());
  }
}`,
    curves: [
      { label: 'pouring back', f: (n) => n * n + 2 * n },
      { label: '3 a bead', f: (n) => 3 * n },
    ],
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
