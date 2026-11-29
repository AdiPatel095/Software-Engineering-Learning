import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { Op, Setup } from './logic.ts';

export type { Setup };

const commit: Op = { do: 'commit', say: 'commit' };
const addOne: Op[] = [{ do: 'read', row: 'likes', say: 'read likes' }, { do: 'write', row: 'likes', to: (seen) => seen.likes + 1, say: 'write what it read + 1' }, commit];
const offCall = (doctor: string): Op[] => [
  { do: 'count', say: 'count who is on call' },
  { do: 'write', row: doctor, to: () => 0, unless: (seen) => seen.count < 2, otherwise: `${doctor} stays on call`, say: `take ${doctor} off call` },
  commit,
];

const DIRTY: Setup = {
  iso: 'ru',
  anomaly: 'dirty',
  rows: { balance: 100 },
  watch: 'balance',
  top: 100,
  programs: [
    [{ do: 'read', row: 'balance', say: 'read balance' }, { do: 'write', row: 'balance', to: (_, now) => now - 50, say: 'take 50 off' }, { do: 'rollback', say: 'roll back' }],
    [{ do: 'read', row: 'balance', say: 'read balance' }, commit],
  ],
  broke: 'dirty read: 50 was never committed',
};

const AGAIN: Setup = {
  iso: 'rc',
  anomaly: 'nonrepeatable',
  rows: { price: 10 },
  watch: 'price',
  top: 12,
  programs: [
    [{ do: 'write', row: 'price', to: () => 12, say: 'set price to 12' }, commit],
    [{ do: 'read', row: 'price', say: 'read price' }, { do: 'read', row: 'price', say: 'read price again' }, commit],
  ],
  broke: 'non-repeatable read: 10, then 12',
};

const PHANTOM: Setup = {
  iso: 'rr',
  anomaly: 'phantom',
  rows: { 'order 1': 20, 'order 2': 35 },
  watch: 'count',
  top: 35,
  programs: [
    [{ do: 'insert', row: 'order 3', value: 15, say: 'add order 3' }, commit],
    [{ do: 'count', say: 'count the orders' }, { do: 'count', say: 'count them again' }, commit],
  ],
  broke: 'phantom: 2 rows, then 3',
};

const LOST: Setup = {
  iso: 'rc',
  anomaly: 'lost',
  rows: { likes: 10 },
  watch: 'likes',
  top: 12,
  programs: [addOne, addOne],
  broke: 'lost update: two added 1 to 10, and it says 11',
};

const SKEW: Setup = {
  iso: 'si',
  anomaly: 'skew',
  rows: { Alice: 1, Bob: 1 },
  watch: 'count',
  top: 1,
  show: { 0: 'off', 1: 'on' },
  programs: [offCall('Alice'), offCall('Bob')],
  broke: 'write skew: nobody is on call',
};

const REPORT: Setup = {
  iso: 'ru',
  anomaly: 'report',
  rows: { savings: 100, checking: 100 },
  watch: 'report',
  top: 150,
  programs: [
    [{ do: 'write', row: 'savings', to: (_, now) => now - 50, say: 'take 50 from savings' }, { do: 'write', row: 'checking', to: (_, now) => now + 50, say: 'add 50 to checking' }, commit],
    [{ do: 'read', row: 'savings', say: 'read savings' }, { do: 'read', row: 'checking', say: 'read checking' }, { do: 'commit', say: 'report the total' }],
  ],
  broke: 'the report says 250, and 200 is right',
  given: [1, 0, 0, 0, 1, 1],
};

/** A level to schedule. Par is the shortest schedule that produces the anomaly, found by search in the test. */
const level = (id: string, name: string, setup: Setup, par: number, goal: string, how: string, hint: string, insight: string): Level<Setup> => ({
  id,
  name,
  par,
  // A first run that goes cleanly, one transaction after the other, and then the schedule that breaks.
  fair: par + setup.programs[0].length + setup.programs[1].length,
  goal,
  how,
  hint,
  insight,
  setup,
});

const game: GameDef<Setup> = {
  id: 'anomalies',
  title: 'Isolation',
  pitch: 'Schedule two transactions into each anomaly, then raise the level.',
  track: 'fundamentals',
  unit: 'fn-db',
  concepts: ['fn-db-transactions', 'fn-db-locking'],
  minutes: 10,
  counts: ['step', 'steps'],
  aim: 'A step is one step either transaction takes; a step that has to wait is free. Fewest wins.',
  levels: [
    level(
      'dirty',
      'Dirty read',
      DIRTY,
      3,
      'A dirty read: at read uncommitted, make transaction 2 read the balance that transaction 1 wrote and then rolled back, a value never committed.',
      'You are the scheduler: tap transaction 1 or 2 to run its next step. Once the anomaly happens, press Raise it to read committed.',
      'Let transaction 1 write before transaction 2 reads, and do not let it finish first.',
      'Transaction 2 read 50 while that change was still open, and the change was rolled back. At read committed the read waits for the writer and gets 100. Under MVCC it would not even wait: it is handed the last committed version.',
    ),
    level(
      'again',
      'Non-repeatable read',
      AGAIN,
      4,
      'A non-repeatable read: at read committed, make transaction 2 read the price twice and get two different values while transaction 1 changes it.',
      'You are the scheduler: tap transaction 1 or 2 to run its next step. Once the anomaly happens, press Raise it to repeatable read.',
      'A read at this level sees whatever is committed at that moment. Commit a change between the two reads.',
      'A change was committed between the two reads, so the same row said 10 and then 12. At repeatable read the reader keeps a lock on what it read, and the write has to wait until the reader is done.',
    ),
    level(
      'phantom',
      'Phantom',
      PHANTOM,
      4,
      'A phantom: at repeatable read, as the standard defines it, make transaction 2 count the orders twice and get two different counts while transaction 1 adds one.',
      'You are the scheduler: tap transaction 1 or 2 to run its next step. Once the anomaly happens, press Raise it to snapshot.',
      'The reader locks the rows it read. A row that does not exist yet has no lock.',
      'Repeatable read locked the rows that were read, not the gap between them: a new row slipped in and the second count was 3. Under snapshot isolation the second count reads the same snapshot and says 2 again. PostgreSQL\'s repeatable read is that snapshot.',
    ),
    level(
      'lost',
      'Lost update',
      LOST,
      6,
      'A lost update: two transactions each read the likes counter, 10, and write back what they read plus 1. At read committed, make one addition disappear.',
      'You are the scheduler: tap transaction 1 or 2 to run its next step. Once the anomaly happens, press Raise it to repeatable read.',
      'Both must read before either one writes.',
      'Both read 10 and both wrote 11: one addition was lost. At repeatable read each holds a read lock on the row, the two writes deadlock, and the database aborts one transaction to be retried.',
    ),
    level(
      'skew',
      'Write skew',
      SKEW,
      6,
      'Write skew: two doctors are on call and one must always stay. Each transaction counts, then takes its own doctor off. Under snapshot, leave nobody on call.',
      'You are the scheduler: tap transaction 1 or 2 to run its next step. Once the anomaly happens, press Raise it to serializable.',
      'Each works from the snapshot it took at its first step. Let both look before either commits.',
      'Each saw two doctors on call in its own snapshot and took a different one off. They wrote different rows, so snapshot isolation saw no conflict. At serializable the second commit is refused, and that transaction must be retried.',
    ),
    {
      id: 'lowest',
      name: 'The lowest level',
      par: 0,
      // One wrong try.
      fair: 2,
      goal: 'Choose an isolation level: in a fixed schedule a report adds up two accounts while a transfer moves 50 between them. Find the lowest where the report is right.',
      how: 'Tap a level on the ladder at the top, then press Run it at that level. The level ends when the lowest safe one is run.',
      aim: 'Each run at a wrong level costs 2 steps. None is perfect.',
      hint: 'The transfer commits, so nothing dirty is read. What does the report need of the row it has already read?',
      insight: 'The report read savings before the transfer and checking after it: 250 where 200 was right. Read committed allows that, because both values were committed. Repeatable read is the lowest level that holds the first row still until the report is done.',
      setup: REPORT,
    },
  ],
  lesson: {
    name: 'Isolation levels',
    principle:
      'An isolation level is named by the anomalies it still allows. Read committed stops dirty reads. Repeatable read and snapshot isolation stop non-repeatable reads. Only serializable stops write skew. Every step up is paid for in waiting, or in transactions that are aborted and must be retried.',
    interview:
      'Name the anomaly, then the level that prevents it, then how: locks make the other transaction wait, and MVCC hands each reader a committed snapshot and never blocks it. Know the defaults: PostgreSQL and SQL Server read committed, MySQL InnoDB repeatable read. PostgreSQL\'s repeatable read is snapshot isolation, so it also stops phantoms, and its serializable aborts one side with SQLSTATE 40001, so the caller needs a retry. In practice, put the check into the write with a conditional UPDATE, or lock what you read with SELECT ... FOR UPDATE.',
    code: `// Go off call only if another doctor stays.
// SERIALIZABLE makes check and write one
// unit; the loser of a conflict is retried.
void goOffCall(DataSource db, long doctor)
    throws SQLException {
  while (true) {
    try (Connection c = db.getConnection()) {
      c.setAutoCommit(false);
      c.setTransactionIsolation(
        Connection.TRANSACTION_SERIALIZABLE);
      if (onCall(c) < 2)          // the read
        throw new IllegalStateException();
      setOffCall(c, doctor);      // the write
      c.commit();
      return;
    } catch (SQLException e) {
      // 40001: serialization failure: retry
      if (!"40001".equals(e.getSQLState()))
        throw e;
    }
  }
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
