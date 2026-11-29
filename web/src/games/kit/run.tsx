// The runner: everything around a game's board. It counts the beads a run spends against the level's par,
// says the goal, records the run when it ends and says what the level showed. A Board only calls
// `useRun()`: `spend()` for every action that costs, `solve()` when the level is done. A run can begin with a
// call: the learner says the fewest the level can take before the board is shown, and the run is drawn against it.

import { createElement, Fragment, createContext, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { useWide } from '../../app/Frame.tsx';
import { gameProgress, levelRecord, marksFor, playEvent } from '../../core/play.ts';
import { useLearner } from '../../data/store.ts';
import { feel } from '../../ui/feel.ts';
import { Code, Icon, Marks, Press, Roll, Sheet, Tally } from '../../ui/kit.tsx';
import type { GameDef, Level } from '../types.ts';
import { Growth } from './Growth.tsx';

css('games/kit/run.css');

type Run = {
  /** Beads spent so far in this run. */
  cost: number;
  /** Spend beads. Call it for every action that costs. */
  spend: (n?: number) => void;
  /** The level is solved. Pass a cost to score the run by something other than the beads spent. */
  solve: (cost?: number) => void;
  /** The run is lost and cannot go on (the tail of the list drifted away). `why` is said in a few words. */
  fail: (why: string) => void;
  /** True once the run has ended: the board stops taking input. */
  over: boolean;
};

const RunContext = createContext<Run | null>(null);

export function useRun(): Run {
  const run = useContext(RunContext);
  if (!run) throw new Error('useRun() is called outside a game');
  return run;
}

/** The one figure a board keeps in view: the thing its lesson is about, counted live. */
export function Readout({ value, label, format }: { value: number; label: string; format?: (n: number) => string }) {
  return (
    <p className="readout">
      <Roll value={value} className="t-figure" format={format ?? ((v) => v.toLocaleString('en-US'))} />
      <span className="t-label">{label}</span>
    </p>
  );
}

/** The par as beads on rods: twenty to a rod at most, and past sixty each bead stands for several. */
function Rail({ cost, par }: { cost: number; par: number }) {
  const each = par <= 60 ? 1 : ([2, 5, 10, 20, 50, 100, 200, 500].find((k) => par / k <= 60) ?? 1000);
  const total = Math.ceil(par / each);
  const spent = Math.min(total, Math.floor(cost / each));
  const over = cost > par ? Math.min(10, Math.ceil((cost - par) / each)) : 0;
  // A level whose par is nothing (it counts how far short a result falls) still has a rod: beads over par land on it.
  const rods = Math.max(1, Math.ceil(total / 20));
  const per = Math.ceil(total / rods);
  return (
    <div className="rail">
      {Array.from({ length: rods }, (_, r) => {
        const here = Math.max(0, Math.min(per, total - r * per));
        return <Tally key={r} total={here} count={Math.max(0, Math.min(here, spent - r * per))} over={r === rods - 1 ? over : 0} d={rods > 1 ? 0.875 : 1.125} />;
      })}
      {each > 1 && <p className="t-label rail__each">Each bead is {each}</p>}
    </div>
  );
}

/** `called`: the run began with this call. */
type Ending = { solved: boolean; cost: number; marks: number; first: boolean; finishedNow: boolean; why?: string; called?: number };

/** What the call said against the par, after a solved run. */
function callLine(n: number, par: number) {
  if (n === par) return 'You called it.';
  return n > par ? `You called ${n}, and ${par} is enough.` : `You called ${n}. It cannot be done in under ${par}.`;
}

/** Before a call run: the fewest the level can take, said before the board is shown. */
function CallStep({ word, onCall }: { word: string; onCall: (n: number) => void }) {
  const [text, setText] = useState('');
  const wide = useWide();
  return (
    <form
      className="call"
      onSubmit={(e) => {
        e.preventDefault();
        if (text) onCall(Number(text));
      }}
    >
      <p className="t-label">Call it first</p>
      <p className="call__ask">What is the fewest {word} this can take?</p>
      <input
        className="input call__n"
        inputMode="numeric"
        autoComplete="off"
        value={text}
        onChange={(e) => setText(e.target.value.replace(/\D/g, '').slice(0, 4))}
        aria-label={`Fewest ${word}`}
        autoFocus={wide}
      />
      <Press kind="hue" type="submit" data-act="call" disabled={!text}>Call it</Press>
    </form>
  );
}

/**
 * `prove`: the last level played first, to show the idea is already known. Solved for two marks or more with
 * no hint, it stands for the whole game. `call`: the run begins with the learner calling the fewest the level
 * can take; that run has no hint and its event carries the call. `Again` after it is an ordinary run.
 */
export function Runner({ game, index, prove = false, call = false, onExit, onLevel }: { game: GameDef; index: number; prove?: boolean; call?: boolean; onExit: () => void; onLevel: (i: number) => void }) {
  if (prove) index = game.levels.length - 1;
  const level: Level = game.levels[Math.max(0, Math.min(game.levels.length - 1, index))];
  const dispatch = useLearner((s) => s.dispatch);
  const state = useLearner((s) => s.state);

  const [attempt, setAttempt] = useState(0);
  const [cost, setCost] = useState(0);
  const [ending, setEnding] = useState<Ending | null>(null);
  const [hinted, setHinted] = useState(false);
  const [idea, setIdea] = useState(false);
  const [muted, setMuted] = useState(feel.muted);
  // A call run: the number called (null until it is), and whether the call is over for this level.
  const [called, setCalled] = useState<number | null>(null);
  const [dropped, setDropped] = useState(false);
  const calling = call && !dropped;
  const callRef = useRef<number | undefined>(undefined);
  callRef.current = calling && called !== null ? called : undefined;
  const spent = useRef(0);
  const started = useRef(Date.now());
  const done = useRef(false);

  // A new level or a fresh attempt starts the count again.
  useEffect(() => {
    spent.current = 0;
    done.current = false;
    started.current = Date.now();
    setCost(0);
    setEnding(null);
    setHinted(false);
  }, [level.id, attempt]);

  // Another level, or the address changing between a call run and an ordinary one, starts without a call.
  useEffect(() => {
    setCalled(null);
    setDropped(false);
  }, [level.id, call]);

  const spend = useCallback((n = 1) => {
    if (done.current) return;
    spent.current += n;
    setCost(spent.current);
    feel.spend();
  }, []);

  const end = useCallback(
    (solved: boolean, override?: number, why?: string) => {
      if (done.current) return;
      done.current = true;
      const final = override ?? spent.current;
      const before = useLearner.getState().state;
      const was = gameProgress(before, game);
      const seconds = Math.min(1800, (Date.now() - started.current) / 1000);
      const cap = hinted ? 2 : 3;
      const n = callRef.current;
      const after = dispatch(playEvent(before, game, level, final, seconds, solved, cap, prove, n));
      const marks = Math.min(cap, marksFor(final, level, solved));
      setCost(final);
      setEnding({ solved, cost: final, marks, why, called: n, first: !levelRecord(before, game.id, level.id)?.stars, finishedNow: !was.finished && gameProgress(after, game).finished });
      if (solved) setTimeout(() => feel.win(), 350);
    },
    [dispatch, game, level, hinted, prove],
  );

  // A board that was restarted or left may still have a timer running: what it calls must not touch the run
  // that replaced it. Each run object answers only for the level and the attempt it was made in.
  const live = useRef('');
  const mine = `${level.id}:${attempt}`;
  live.current = mine;
  const run = useMemo<Run>(
    () => ({
      cost,
      spend: (n) => live.current === mine && spend(n),
      solve: (c) => live.current === mine && end(true, c),
      fail: (why) => live.current === mine && end(false, undefined, why),
      over: !!ending,
    }),
    [cost, spend, end, ending, mine],
  );

  const progress = gameProgress(state, game);
  const last = index >= game.levels.length - 1;
  const word = cost === 1 ? game.counts[0] : game.counts[1];
  const Board = game.Board;
  // Before the call nothing is drawn against; during the run the rail is the call; after it, the par.
  const waiting = calling && called === null;
  const shownCall = ending ? ending.called : callRef.current;
  const parText = waiting ? '' : shownCall === undefined ? `par ${level.par}` : ending ? `called ${shownCall}, par ${level.par}` : `called ${shownCall}`;
  const railPar = shownCall !== undefined && !ending ? shownCall : level.par;

  // When the last level falls for the first time, the idea behind the game is said in full.
  useEffect(() => {
    if (!ending?.finishedNow) return;
    const t = setTimeout(() => setIdea(true), 1400);
    return () => clearTimeout(t);
  }, [ending]);

  return (
    <div className="run" data-track={game.track}>
      <header className="run__head" data-many={game.levels.length > 6 ? '' : undefined}>
        <button type="button" className="run__key" onClick={onExit} aria-label="Leave the game">
          <Icon name="back" />
        </button>
        <div className="run__name">
          <h1 className="t-head">{game.title}</h1>
          <p className="t-label">{prove ? `${level.name}, to prove it` : level.name}</p>
        </div>
        <ol className="run__levels" aria-label="Levels">
          {game.levels.map((l, i) => (
            <li key={l.id}>
              <button type="button" className="run__level" data-here={i === index ? '' : undefined} data-marks={progress.marks[i]} onClick={() => onLevel(i)} aria-label={`${l.name}, ${progress.marks[i]} of 3`} />
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="run__key"
          onClick={() => {
            feel.mute(!muted);
            setMuted(!muted);
          }}
          aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
        >
          <Icon name={muted ? 'mute' : 'sound'} />
        </button>
      </header>

      <div className="run__count">
        <p className="run__figure">
          <Roll value={cost} className="t-figure" /> <span className="t-label">{word}</span>
          <span className="t-label run__par">{parText}</span>
        </p>
        {!waiting && <Rail cost={cost} par={railPar} />}
      </div>

      <div className="run__say">
        <p className="run__goal">{level.goal}</p>
        {hinted && level.hint ? (
          <p className="run__how" data-hint="">{level.hint}</p>
        ) : (
          <p className="run__how">{level.how} {level.aim ?? game.aim}</p>
        )}
      </div>

      <div className="run__board">
        {waiting ? (
          <CallStep
            word={game.counts[1]}
            onCall={(n) => {
              started.current = Date.now();
              setCalled(n);
            }}
          />
        ) : (
          <RunContext.Provider value={run}>
            <Suspense fallback={null}>
              <Board key={`${level.id}:${attempt}`} level={level} />
            </Suspense>
          </RunContext.Provider>
        )}
      </div>

      {ending ? (
        <section className="result" aria-live="polite">
          <div className="result__marks" style={{ '--marks': ending.marks } as CSSProperties}>
            {[1, 2, 3].map((i) => (
              <i key={i} className="bead result__mark" data-on={i <= ending.marks ? '' : undefined} style={{ '--i': i } as CSSProperties} />
            ))}
          </div>
          <p className="result__line">
            {prove
              ? ending.marks >= 2
                ? 'Proved. The whole game counts.'
                : ending.solved
                  ? 'Solved, but not at the mark that proves it.'
                  : (ending.why ?? 'Not proved.')
              : ending.solved
                ? ending.marks === 3
                  ? 'At par.'
                  : ending.marks === 2
                    ? `${ending.cost - level.par} over par.`
                    : `Solved, ${ending.cost - level.par} over par.`
                : (ending.why ?? 'Left unsolved.')}
            {ending.solved && ending.called !== undefined && ` ${callLine(ending.called, level.par)}`}
          </p>
          {ending.solved && level.insight && <p className="result__insight selectable">{level.insight}</p>}
          <div className="result__keys">
            <Press
              kind="quiet"
              icon="again"
              onClick={() => {
                if (ending.called !== undefined) setDropped(true);
                setAttempt((a) => a + 1);
              }}
            >
              Again
            </Press>
            {prove && ending.marks < 2 ? (
              <Press kind="hue" onClick={() => onLevel(0)}>Play it through</Press>
            ) : last ? (
              <Press kind="hue" onClick={() => setIdea(true)}>The idea</Press>
            ) : (
              <Press kind="hue" onClick={() => onLevel(index + 1)}>Next level</Press>
            )}
            <Press kind="bare" onClick={onExit}>Done</Press>
          </div>
        </section>
      ) : (
        <footer className="run__foot">
          {!waiting && <Press kind="bare" icon="again" onClick={() => setAttempt((a) => a + 1)}>Start over</Press>}
          {level.hint && !hinted && !prove && !calling && <Press kind="bare" icon="hint" onClick={() => setHinted(true)}>Hint</Press>}
          {progress.solved > 0 && <Press kind="bare" icon="notes" onClick={() => setIdea(true)}>The idea</Press>}
          {!waiting && <Press kind="bare" onClick={() => end(false)}>Give up</Press>}
        </footer>
      )}

      <Sheet open={idea} onClose={() => setIdea(false)} title={game.lesson.name}>
        <div className="idea" data-track={game.track}>
          <p className="idea__principle selectable">{game.lesson.principle}</p>
          <Growth game={game} />
          {game.lesson.code && <Code>{game.lesson.code}</Code>}
          {game.lesson.interview && (
            <p className="idea__room selectable">
              <span className="t-label">In the room</span>
              {game.lesson.interview}
            </p>
          )}
          <div className="idea__marks">
            {game.levels.map((l, i) => (
              <span key={l.id} className="idea__level">
                <span className="t-label">{l.name}</span>
                <Marks n={progress.marks[i]} />
              </span>
            ))}
          </div>
        </div>
      </Sheet>
    </div>
  );
}
