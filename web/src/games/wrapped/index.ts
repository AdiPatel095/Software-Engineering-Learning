import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { Ask } from './logic.ts';

export type Setup =
  /** The error passed up two layers; the handler asks one question of it. */
  | { mode: 'pass'; ask: Ask }
  | { mode: 'joined' }
  | { mode: 'typednil' }
  | { mode: 'equals' };

const PASS_HINT = 'One verb keeps the original attached and adds your words. The other keeps only the words.';

const level = (id: string, name: string, setup: Setup, fair: number, goal: string, how: string, hint: string, insight: string, aim?: string): Level<Setup> => ({ id, name, par: 0, fair, goal, how, ...(aim ? { aim } : {}), hint, insight, setup });

const game: GameDef<Setup> = {
  id: 'wrapped',
  title: 'Wrapped',
  pitch: 'Pass an error up three layers and keep what the top needs.',
  track: 'fundamentals',
  unit: 'fn-go',
  concepts: ['fn-go-errors'],
  minutes: 6,
  counts: ['thing lost', 'things lost'],
  aim: 'Each wrong choice adds what it loses of the error, 1 to 3. None is perfect.',
  levels: [
    level(
      'plain',
      'A plain not-found',
      { mode: 'pass', ask: 'is' },
      1,
      'Wrapping Go errors: the store did not find store 42. Choose how store and service return it so the handler sees ErrNotFound and the log says where.',
      'Tap a way for the store and for the service: return err, %w, %v or return nil. Then press Send it up, which ends the level.',
      PASS_HINT,
      'With %w at both layers the handler still finds ErrNotFound on the chain and answers 404, and the log reads service: load store: store 42: not found.',
      'Losing the original costs 3, each layer\'s words lost 1, a nil return 5. None is perfect.',
    ),
    level(
      'typed',
      'An error that carries data',
      { mode: 'pass', ask: 'as' },
      1,
      'Wrapping Go errors: the store returns a *NotFoundError that carries the id. Choose how the store and the service return it so the handler gets the id back out.',
      'Tap a way for the store and for the service: return err, %w, %v or return nil. Then press Send it up, which ends the level.',
      PASS_HINT,
      'With %w all the way up, errors.As walks the chain and finds the *NotFoundError with its id. One %v anywhere below leaves only text.',
      'Losing the original costs 3, each layer\'s words lost 1, a nil return 5. None is perfect.',
    ),
    level(
      'joined',
      'Two errors',
      { mode: 'joined' },
      1,
      'Two Go errors at once: errA, the store was not found, and errB, a second call timed out. Choose what the service returns so the handler can test for both.',
      'Tap one of the three return statements. A wrong one costs what it loses; the right one ends the level.',
      'The handler will ask about each of them.',
      'errors.Join kept both, so errors.Is found the not-found and the timeout alike. Returning only the first left the timeout out of the log.',
    ),
    level(
      'typednil',
      'The nil that is not nil',
      { mode: 'typednil' },
      1,
      'The Go typed nil: check() declares var p *MyErr, finds nothing wrong and ends with return p. Build the error the caller gets, return it, then fix check().',
      'Tap the type box to put *MyErr in it or take it out, and press Return it. Then tap the return check() should end with.',
      'An error value is a pair: a type and a value. It is nil only when both are empty.',
      'The pointer was nil, but it went up inside an error that still named its type, so err != nil was true and the caller handled a failure that never happened. Return a literal nil.',
    ),
    level(
      'equals',
      'Compared after wrapping',
      { mode: 'equals' },
      0,
      'Testing a wrapped Go error: the store wrapped ErrNotFound with %w on its way up. Choose how the handler tests for it, so it answers 404 and not 500.',
      'Tap one of the two tests. A wrong one costs what it loses; the right one ends the level.',
      'One of these looks only at the outside of the chain.',
      'After wrapping, err is a new value that holds ErrNotFound inside, so == was false and the handler answered 500. errors.Is walks the chain.',
    ),
  ],
  lesson: {
    name: 'Wrap with %w, test with errors.Is and errors.As',
    principle:
      'Passing an error up, each layer can add a few words and keep the original attached: fmt.Errorf with %w. Formatting with %v keeps the words and throws the original away, so the top can no longer ask what it was. errors.Is walks the chain for a value and errors.As for a type; comparing with == stops at the outside. And an error is a pair, a type and a value: a nil pointer of a real type is not a nil error.',
    interview:
      'Say what each layer adds and what the edge does: wrap with context at every layer, turn the error into a status once, in the handler. Sentinel errors with errors.Is for simple conditions, a custom type with errors.As when the error carries data. Then the typed-nil trap, and its fix: return a literal nil.',
    code: `var ErrNotFound = errors.New("not found")

func (r *Repo) Store(id int) (Store, error) {
  err := r.db.QueryRow(q, id).Scan(&s.ID)
  if errors.Is(err, sql.ErrNoRows) {
    return Store{}, fmt.Errorf(
      "store %d: %w", id, ErrNotFound)
  }
  return s, err
}

// the handler turns it into a status, once
switch {
case errors.Is(err, ErrNotFound):
  c.JSON(404, gin.H{"error": "not found"})
case err != nil:
  c.JSON(500, gin.H{"error": "internal"})
}

// a nil *MyErr returned as error is not nil
func check() error { return nil } // literal`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
