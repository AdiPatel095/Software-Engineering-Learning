import { lazy } from '../../ui/view.ts';

import type { GameDef } from '../types.ts';

export type Setup =
  | { mode: 'grow'; words: string[] }
  | { mode: 'prefix'; words: string[]; questions: { text: string; prefix: string }[] }
  | { mode: 'ends'; words: string[]; questions: { text: string; word: string }[] }
  | { mode: 'wild'; words: string[]; pattern: string };

const game: GameDef<Setup> = {
  id: 'starts',
  title: 'Shared starts',
  pitch: 'Keep words so that a shared beginning is stored once.',
  track: 'coding',
  unit: 'cd-trees-graphs',
  concepts: ['cd-trie'],
  minutes: 8,
  counts: ['step', 'steps'],
  aim: 'A step is one bead grown or one refused tap. Following a bead already there is free. Fewest wins.',
  levels: [
    {
      id: 'grow',
      name: 'Grow it',
      par: 8,
      fair: 10,
      goal: 'Build a trie (prefix tree): insert CAT, CAR, CARD and DOG a letter at a time, so a shared beginning is stored once. Use the fewest beads.',
      how: 'Tap a bead under the ringed one to follow it, or the empty seat with a plus to grow the next letter. Ends after DOG.',
      hint: 'Look under the bead you are on before you grow. If the letter is already there, following it is free.',
      insight: 'Four words, twelve letters, eight beads. CAT, CAR and CARD share C and A, and CARD is CAR plus one bead.',
      setup: { mode: 'grow', words: ['CAT', 'CAR', 'CARD', 'DOG'] },
    },
    {
      id: 'prefix',
      name: 'Starts with',
      par: 7,
      fair: 10,
      goal: 'Prefix counting: 8 words are kept in a trie and in a list. Answer how many words start with CA, with DO and with CAR, comparing the fewest letters.',
      how: 'Tap beads down from the top to spell the prefix, then press Count below. Or tap each word in the list to test it.',
      aim: 'A step is one letter compared: one step down the tree, or a letter of a word tested. Fewest wins.',
      hint: 'Walk down the letters of the prefix. Every word that starts with it hangs below where you stop.',
      insight: 'Seven steps for three questions. The list would have cost a comparison for every word, every time. In the tree a prefix costs its own length.',
      setup: {
        mode: 'prefix',
        words: ['CAT', 'CAR', 'CARD', 'CARE', 'CART', 'DO', 'DOG', 'DOT'],
        questions: [
          { text: 'How many words start with CA?', prefix: 'CA' },
          { text: 'How many words start with DO?', prefix: 'DO' },
          { text: 'How many words start with CAR?', prefix: 'CAR' },
        ],
      },
    },
    {
      id: 'ends',
      name: 'Where words end',
      par: 7,
      fair: 9,
      goal: 'End-of-word marks in a trie of DO, DOG, DOT, CAR and CARD: mark where words end, then the trie answers whether CAR, CA and DO are words.',
      how: 'Tap beads to mark them, then press Marks are set. For each question tap down from the top to spell the word. Ends after 3.',
      aim: 'A step is one step down the tree in answering. A wrong answer from your marks adds 2. Fewest wins.',
      hint: 'A word can end in the middle of a longer one. DO ends inside DOG.',
      insight: 'Without the marks the tree could not tell CAR from CA. The end-of-word flag is half of the structure.',
      setup: {
        mode: 'ends',
        words: ['DO', 'DOG', 'DOT', 'CAR', 'CARD'],
        questions: [
          { text: 'Is CAR a word?', word: 'CAR' },
          { text: 'Is CA a word?', word: 'CA' },
          { text: 'Is DO a word?', word: 'DO' },
        ],
      },
    },
    {
      id: 'wild',
      name: 'Any letter',
      par: 5,
      fair: 7,
      goal: 'Wildcard search in a trie of 6 words: find every word that fits C.T, where the dot stands for any one letter, visiting the fewest beads.',
      how: 'Tap a bead under the top, or under a visited bead, to visit it. When every match is visited, press That is every match.',
      aim: 'A step is one bead visited. Saying That is every match too soon adds 2. Fewest wins.',
      hint: 'At the dot you cannot choose: every child could fit. After it, only T will do.',
      insight: 'At the dot the search had to open every branch under C, and only then could it drop the ones without a T. A wildcard makes the lookup a depth-first walk.',
      setup: { mode: 'wild', words: ['CAR', 'CAT', 'COT', 'CUR', 'BAR', 'DOT'], pattern: 'C.T' },
    },
  ],
  lesson: {
    name: 'Trie (prefix tree)',
    principle:
      'A trie keeps every shared beginning once. Each bead is a letter, each path from the top is a prefix, and a mark says where a word ends. Finding a word or a prefix costs its length, however many words are stored.',
    interview:
      'Reach for it when the question says prefix, autocomplete, or word search on a board. Say the node first: its children, as an array of 26 or a map, and an end-of-word flag. Insert and search are O(length). A wildcard turns search into a depth-first walk over the children.',
    code: `class Trie {
  private final Node root = new Node();
  private static class Node {
    Node[] next = new Node[26];
    boolean end;
  }
  void insert(String w) {
    Node n = root;
    for (char c : w.toCharArray()) {
      int i = c - 'a';
      if (n.next[i] == null)
        n.next[i] = new Node();
      n = n.next[i];
    }
    n.end = true;
  }
  boolean startsWith(String p) {
    Node n = root;
    for (char c : p.toCharArray()) {
      n = n.next[c - 'a'];
      if (n == null) return false;
    }
    return true;
  }
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
