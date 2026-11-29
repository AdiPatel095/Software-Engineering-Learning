import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { floyd, stillOld, start, wanted, wantedOrder, type Setup } from './logic.ts';

export type { Setup } from './logic.ts';

const WALK = 'Before you re-point a bead, rest a hand on the bead it is coupled to. Then walk the hands along in step: one on the bead behind, one on the bead being turned, one on the bead ahead.';

/** Par is the number of couplings that have to change: each re-pointing changes one. Two wasted is still fair. */
function turn(id: string, name: string, n: number, from: number, to: number, goal: string, how: string, hint: string, insight: string): Level<Setup> {
  const setup = { mode: 'reverse' as const, n, from, to };
  const par = stillOld(start(n), wanted(setup));
  return { id, name, par, fair: par + 2, goal, how, hint, insight, setup };
}

const LOOP = { mode: 'loop' as const, n: 10, back: 2 };

const game: GameDef<Setup> = {
  id: 'recouple',
  title: 'Recouple',
  pitch: 'Turn a train of beads around without letting the rest drift away.',
  track: 'coding',
  unit: 'cd-linear',
  concepts: ['cd-linked-list'],
  minutes: 10,
  counts: ['turn', 'turns'],
  aim: 'A turn is one coupling re-pointed; moving a hand is free. Fewest wins.',
  levels: [
    turn(
      'three',
      '3 beads',
      3,
      0,
      2,
      'Reverse a singly linked list of 3 beads in place, with 3 hands as pointers, so it runs 3, 2, 1. A bead no coupling or hand reaches is lost, and so is the run.',
      'Tap hand a, b or c, then a bead, to rest it there. Tap a bead under a hand, then a held bead or nothing, to re-point it.',
      'Before you re-point a bead, rest a hand on the bead it is coupled to. That bead has nothing else holding it.',
      'Three beads, three re-pointings. Each time, a hand was already resting on the bead ahead before the coupling to it was cut.',
    ),
    turn('five', '5 beads', 5, 0, 4, 'Reverse a singly linked list of 5 beads in place, with 3 hands as pointers, so it runs 5 to 1. A bead no coupling or hand reaches is lost, and so is the run.', 'Tap hand a, b or c, then a bead, to rest it there. Tap a bead under a hand, then a held bead or nothing, to re-point it.', WALK, 'The hands walked the train in step: one on the bead behind, one on the bead being turned, one on the bead ahead. Five beads, five re-pointings, one pass.'),
    turn('seven', '7 beads', 7, 0, 6, 'Reverse a singly linked list of 7 beads in place, with 3 hands as pointers, so it runs 7 to 1. A bead no coupling or hand reaches is lost, and so is the run.', 'Tap hand a, b or c, then a bead, to rest it there. Tap a bead under a hand, then a held bead or nothing, to re-point it.', WALK, 'Seven beads cost seven re-pointings and no more hands than three did. The work grows with the train and the hands do not: O(n) time, O(1) space.'),
    turn(
      'middle',
      'Only the middle',
      7,
      1,
      4,
      `Reverse part of a linked list of 7 beads in place, with 3 hands as pointers: only beads 2 to 5, so it runs ${wantedOrder({ n: 7, from: 1, to: 4 }).map((b) => b + 1).join(', ')}. Lose no bead.`,
      'Tap hand a, b or c, then a bead, to rest it there. Tap a bead under a hand, then a held bead or nothing, to re-point it.',
      'Each bead here can be given its final coupling straight away, as long as a hand is waiting on the bead it is about to let go of.',
      'Only five couplings had to change: the four inside and the one leading in. Bead 2 could point straight at 6 because a hand was already waiting there.',
    ),
    {
      id: 'loop',
      name: 'Bites its tail',
      par: floyd(LOOP).ticks,
      fair: floyd(LOOP).ticks + 2,
      goal: 'Cycle detection: a linked list of 10 beads may loop back on itself; beads cannot be marked. Runner 1 takes a step a turn, runner 2 two. Say if it loops.',
      how: 'Press Next turn to move both runners. When you know, press It loops or It ends; a wrong call is refused. A right call ends it.',
      aim: 'A turn is one press of Next turn. A wrong It loops or It ends adds 1. Fewest wins.',
      hint: 'In a loop the fast runner gains one bead on the slow one each turn, so it has to land on it. Say so when it does, and not before.',
      insight: 'Inside the loop the fast runner gained one bead on the slow one every turn, so it had to land on it. Two runners, no marks, no memory.',
      setup: LOOP,
    },
  ],
  lesson: {
    name: 'Reversing a linked list, and fast and slow pointers',
    principle:
      'With a linked list you only have what you are holding: cut a coupling before you hold the node beyond it and the rest of the list is gone. So hold the next node, then re-point, then step. Three pointers reverse a list in one pass with no extra memory. A fast and a slow runner answer whether a list loops, also with no memory: in a loop the fast one gains a step every tick and has to land on the slow one.',
    interview:
      'Say the three names as you write them: prev, cur, next. The classic bugs are stepping before next is saved, and returning head when the new front is prev. Reversing part of a list is the same loop with two reconnections at its ends. Fast and slow pointers also find the middle of a list and, with one more pass, the node where a cycle begins.',
    code: `// Reverse a list in one pass with three pointers.
ListNode reverse(ListNode head) {
  ListNode prev = null, cur = head;
  while (cur != null) {
    ListNode next = cur.next;  // hold it first
    cur.next = prev;           // then re-point
    prev = cur;                // then step
    cur = next;
  }
  return prev;                 // the new front
}

// Does it loop? Fast gains a step every turn.
boolean hasCycle(ListNode head) {
  ListNode slow = head, fast = head;
  while (fast != null && fast.next != null) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow == fast) return true;
  }
  return false;
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
