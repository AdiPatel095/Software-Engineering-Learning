import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { parse, type Command, type Store } from './logic.ts';

export type Setup = { store: Store; script: Command[] };

const level = (id: string, name: string, store: Store, script: string[], par: number, fair: number, insight: string): Level<Setup> => ({
  id,
  name,
  par,
  fair,
  goal: `An in-memory key-value store with ${script.filter((c) => c === 'BEGIN').length > 1 ? 'nested transactions' : 'a transaction'}: ${script.length} commands. Each end commits or rolls back, unknown in advance; a rollback must undo all it changed.`,
  how: 'Tap a key to save its value in the open transaction. Press the key at the bottom (Run BEGIN, Run SET, Run the end) per command.',
  hint: 'A rollback puts back the value a key had before the transaction first touched it. Save that once, before the first SET, and nothing else.',
  insight,
  setup: { store, script: script.map(parse) },
});

const game: GameDef<Setup> = {
  id: 'rollback',
  title: 'Roll back',
  pitch: 'Be the database: keep only what you need to undo a transaction.',
  track: 'coding',
  unit: 'cd-practical',
  concepts: ['cd-in-memory-db'],
  minutes: 8,
  counts: ['copy', 'copies'],
  aim: 'A copy is one value saved; Copy the whole store costs one per key. Fewest wins.',
  levels: [
    level('one', 'One transaction', { a: 1, b: 2, c: 3, d: 4 }, ['BEGIN', 'SET a 5', 'SET c 7', 'END(rollback)'], 2, 4,
      'Two values saved, a and c, and the rollback was exact. b and d were never touched, so there was nothing to keep for them.'),
    level('same', 'The same key', { a: 1, b: 2 }, ['BEGIN', 'SET a 5', 'SET a 6', 'SET a 7', 'END(rollback)'], 1, 2,
      'a changed three times and one saved value was enough: the one from before the transaction began.'),
    level('inside', 'A transaction inside', { a: 1, b: 2, c: 3 }, ['BEGIN', 'SET a 5', 'BEGIN', 'SET a 6', 'SET b 9', 'END(rollback)', 'SET c 8', 'END(rollback)'], 4, 6,
      'The inner transaction kept its own row. Rolling it back put a at 5, where the outer one had left it, and not at 1.'),
    level('hands', 'The inner one commits', { a: 1, b: 2 }, ['BEGIN', 'SET a 5', 'BEGIN', 'SET b 9', 'END(commit)', 'END(rollback)'], 2, 4,
      'When the inner transaction committed, its saved b moved to the outer row. The outer rollback could then put b back as well as a.'),
    level('absent', 'A key that was not there', { a: 1, b: 2, e: null }, ['BEGIN', 'SET e 4', 'SET a 3', 'END(rollback)'], 2, 3,
      'The old value of e was nothing at all, and that had to be saved too. Rolling back emptied e again.'),
  ],
  lesson: {
    name: 'Transactions with an undo log',
    principle:
      'To roll a transaction back you need only the value each key had before the transaction first touched it. Keep those in an undo log and write new values straight into the store. Commit throws the log away; rollback plays it back. A transaction inside another keeps its own log and hands it to the outer one when it commits.',
    interview:
      'This is the in-memory database round: get, set and delete first, then BEGIN, COMMIT and ROLLBACK, then nesting. Say the design before you code: a map for the store and a stack of undo maps. Name the edge cases yourself: a key that did not exist, the same key set twice, a rollback with no transaction open.',
    code: `Map<String, Integer> store = new HashMap<>();
Deque<Map<String, Integer>> undo =
    new ArrayDeque<>();
void begin() { undo.push(new HashMap<>()); }

void set(String k, int v) {
  Map<String, Integer> log = undo.peek();
  if (log != null && !log.containsKey(k))
    log.put(k, store.get(k)); // null = absent
  store.put(k, v);
}

void rollback() {
  undo.pop().forEach((k, old) -> {
    if (old == null) store.remove(k);
    else store.put(k, old);
  });
}
void commit() {
  Map<String, Integer> log = undo.pop();
  Map<String, Integer> out = undo.peek();
  if (out != null) log.forEach((k, old) -> {
    if (!out.containsKey(k)) out.put(k, old);
  });
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
