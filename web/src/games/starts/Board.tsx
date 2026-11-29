// Shared starts, the board: a prefix tree drawn top down, the root a small ring at the top. Level 1 grows it
// a letter at a time; level 2 answers prefix questions by walking it (or by testing a list of words); level 3
// sets the end marks and lets the tree answer from them; level 4 searches it for a pattern with a wildcard.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Bead, Icon, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { beads, build, compare, endsBelow, growStart, growStep, layout, matches, path, visitable, type GrowState, type Tree } from './logic.ts';

css('games/starts/starts.css');

function useLater() {
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  return (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
}

type TreeProps = {
  tree: Tree;
  cursor: number | null;
  /** Level 1: the seat "new" under this node. */
  seat?: number;
  visited?: number[];
  onTap: (id: number) => void;
  onSeat?: () => void;
  locked: boolean;
};

function TreeView({ tree, cursor, seat, visited, onTap, onSeat, locked }: TreeProps) {
  const { places, leaves, depth } = useMemo(() => layout(tree, seat), [tree, seat]);
  const rows = depth + 1;
  const at = (id: number) => places.get(id)!;
  const pos = (id: number) => ({ '--x': at(id).x, '--y': at(id).depth + 0.5 }) as CSSProperties;
  const links: [number, number][] = tree.slice(1).map((n) => [n.parent, n.id]);
  if (seat !== undefined) links.push([seat, -1]);
  return (
    <div className="starts__tree" style={{ '--leaves': leaves, '--rows': rows } as CSSProperties}>
      <svg className="starts__links" viewBox={`0 0 ${leaves} ${rows}`} preserveAspectRatio="none" aria-hidden>
        {links.map(([p, c]) => (
          <line key={`${p}-${c}`} x1={at(p).x} y1={at(p).depth + 0.5} x2={at(c).x} y2={at(c).depth + 0.5} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <span className="starts__root" data-held={cursor === 0 ? '' : undefined} style={pos(0)} role="img" aria-label="The top of the tree" />
      {tree.slice(1).map((n) => (
        <button key={n.id} type="button" className="starts__hit" data-end={n.end ? "" : undefined} data-visited={visited?.includes(n.id) ? "" : undefined} style={pos(n.id)} disabled={locked} onClick={() => onTap(n.id)} aria-label={`Letter ${n.letter}${n.end ? ', a word ends here' : ''}`}>
          <Bead state="unknown" held={cursor === n.id} className="starts__bead" style={{ '--d': 'var(--bead)' } as CSSProperties}>
            {n.letter}
          </Bead>
        </button>
      ))}
      {seat !== undefined && (
        <button type="button" className="starts__hit" style={pos(-1)} disabled={locked} onClick={onSeat} aria-label="Grow a new bead">
          <Bead state="seat" className="starts__bead starts__seat" style={{ '--d': 'var(--bead)' } as CSSProperties}>
            <Icon name="plus" size={1} />
          </Bead>
        </button>
      )}
    </div>
  );
}

export default function Board({ level }: BoardProps<Setup>) {
  const s = level.setup;
  switch (s.mode) {
    case 'grow':
      return <Grow words={s.words} />;
    case 'prefix':
      return <Prefix words={s.words} questions={s.questions} />;
    case 'ends':
      return <Ends words={s.words} questions={s.questions} />;
    case 'wild':
      return <Wild words={s.words} pattern={s.pattern} />;
  }
}

function Frame({ value, label, status, stage, actions }: { value: number; label: string; status: ReactNode; stage: ReactNode; actions?: ReactNode }) {
  return (
    <div className="starts">
      <div className="starts__top">
        <Readout value={value} label={label} />
        <p className="t-label starts__status" aria-live="polite">{status}</p>
      </div>
      <div className="starts__stage">{stage}</div>
      <div className="starts__actions">{actions}</div>
    </div>
  );
}

// ---------- level 1: grow it ----------

function Grow({ words }: { words: string[] }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();
  const [s, setS] = useState<GrowState>(growStart);
  const [done, setDone] = useState(false);
  const locked = run.over || done;

  function act(m: Parameters<typeof growStep>[2]) {
    if (locked) return;
    const r = growStep(words, s, m);
    if (r.cost) run.spend(r.cost);
    if (r.refused) {
      feel.thud();
      return;
    }
    if (m.kind === 'grow') feel.clack();
    else feel.bead(s.letter, words[s.word].length);
    setS(r.state);
    if (r.done) {
      setDone(true);
      later(() => runNow.current.solve(), 600);
    }
  }

  function tap(id: number) {
    if (locked) return;
    // Only a child of the bead you are on can be followed; anything else in the tree is out of reach.
    if (!s.tree[s.cursor].children.includes(id)) {
      feel.thud();
      return;
    }
    act({ kind: 'follow', to: id });
  }

  const word = words[Math.min(s.word, words.length - 1)];
  const placed = done ? word.length : s.letter;
  return (
    <Frame
      value={beads(s.tree)}
      label="beads in the tree"
      status={
        <>
          Adding <span className="starts__placed">{word.slice(0, placed)}</span>
          {word.slice(placed)}
        </>
      }
      stage={<TreeView tree={s.tree} cursor={done ? null : s.cursor} seat={done ? undefined : s.cursor} onTap={tap} onSeat={() => act({ kind: 'grow' })} locked={locked} />}
    />
  );
}

// ---------- level 2: starts with ----------

function Prefix({ words, questions }: { words: string[]; questions: { text: string; prefix: string }[] }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();
  const tree = useMemo(() => build(words), [words]);
  const [q, setQ] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [tested, setTested] = useState<Record<string, boolean>>({});
  const [answer, setAnswer] = useState<number | null>(null);
  const [compared, setCompared] = useState(0);
  const locked = run.over || answer !== null;
  const prefix = questions[q].prefix;
  const reached = path(tree, cursor) === prefix;

  function answered(n: number) {
    setAnswer(n);
    feel.clack();
    later(() => {
      if (q + 1 >= questions.length) {
        runNow.current.solve();
        return;
      }
      setQ(q + 1);
      setCursor(0);
      setTested({});
      setAnswer(null);
    }, 1200);
  }

  function tap(id: number) {
    if (locked) return;
    if (!tree[cursor].children.includes(id)) {
      feel.thud();
      return;
    }
    run.spend(1);
    setCompared((c) => c + 1);
    setCursor(id);
    feel.bead(path(tree, id).length - 1, 4);
  }

  function test(w: string) {
    if (locked) return;
    if (w in tested) {
      feel.thud();
      return;
    }
    const r = compare(w, prefix);
    run.spend(r.compared);
    setCompared((c) => c + r.compared);
    const next = { ...tested, [w]: r.fits };
    setTested(next);
    if (Object.keys(next).length >= words.length) answered(Object.values(next).filter(Boolean).length);
    else feel.bead(words.indexOf(w), words.length);
  }

  return (
    <Frame
      value={compared}
      label="letters compared"
      status={
        <>
          {questions[q].text}
          {answer !== null && <span className="t-figure starts__answer"> {answer}</span>}
        </>
      }
      stage={
        <>
          <TreeView tree={tree} cursor={cursor} onTap={tap} locked={locked} />
          <div className="starts__list">
            {words.map((w) => (
              <button key={w} type="button" className="starts__row t-code" data-dim={tested[w] === false ? '' : undefined} disabled={locked} onClick={() => test(w)}>
                {w}
                {tested[w] === true && <Icon name="check" size={1} />}
              </button>
            ))}
          </div>
        </>
      }
      actions={
        <Press kind="hue" disabled={!reached || locked} onClick={() => answered(endsBelow(tree, cursor))}>
          Count below
        </Press>
      }
    />
  );
}

// ---------- level 3: where words end ----------

function Ends({ words, questions }: { words: string[]; questions: { text: string; word: string }[] }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();
  const [tree, setTree] = useState(() => build(words, false));
  const [phase, setPhase] = useState<'mark' | 'ask'>('mark');
  const [q, setQ] = useState(0);
  const [cursor, setCursor] = useState<number | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = run.over || busy;

  function tap(id: number) {
    if (locked) return;
    if (phase === 'mark') {
      setTree(tree.map((n) => (n.id === id ? { ...n, end: !n.end } : n)));
      feel.bead(path(tree, id).length - 1, 4);
      return;
    }
    const at = cursor ?? 0;
    if (!tree[at].children.includes(id)) {
      feel.thud();
      return;
    }
    run.spend(1);
    setCursor(id);
    const question = questions[q];
    if (path(tree, id) !== question.word) {
      feel.bead(path(tree, id).length - 1, 4);
      return;
    }
    // The path spells the question: the tree answers from the player's own marks.
    const says = tree[id].end;
    const truth = words.includes(question.word);
    setBusy(true);
    let wait = 600;
    if (says !== truth) {
      run.spend(2);
      feel.thud();
      setSaid(`The tree says ${says ? 'yes' : 'no'}. It is wrong.`);
      wait = 1500;
    } else feel.clack();
    later(() => {
      if (q + 1 >= questions.length) {
        runNow.current.solve();
        return;
      }
      setQ(q + 1);
      setCursor(0);
      setSaid(null);
      setBusy(false);
    }, wait);
  }

  function marksSet() {
    if (locked || phase !== 'mark') return;
    feel.clack();
    setPhase('ask');
    setCursor(0);
  }

  return (
    <Frame
      value={tree.filter((n) => n.end).length}
      label="end marks"
      status={phase === 'ask' ? (said ?? questions[q].text) : ''}
      stage={
        <>
          <p className="t-label starts__words">{words.join(', ')}</p>
          <TreeView tree={tree} cursor={cursor} onTap={tap} locked={locked} />
        </>
      }
      actions={
        phase === 'mark' && (
          <Press kind="hue" disabled={locked} onClick={marksSet}>
            Marks are set
          </Press>
        )
      }
    />
  );
}

// ---------- level 4: any letter ----------

function Wild({ words, pattern }: { words: string[]; pattern: string }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();
  const tree = useMemo(() => build(words), [words]);
  const [visited, setVisited] = useState<number[]>([]);
  const [said, setSaid] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const locked = run.over || done;

  // The end beads of both matches: the T of CAT and the T of COT.
  const want = useMemo(() => matches(tree, pattern), [tree, pattern]);

  function tap(id: number) {
    if (locked) return;
    if (!visitable(tree, visited).includes(id)) {
      feel.thud();
      return;
    }
    run.spend(1);
    setVisited([...visited, id]);
    feel.bead(path(tree, id).length - 1, 3);
  }

  function every() {
    if (locked) return;
    if (want.every((w) => visited.includes(w))) {
      setDone(true);
      feel.run(visited.length);
      later(() => runNow.current.solve(), 600);
      return;
    }
    run.spend(2);
    feel.thud();
    setSaid('There is another match.');
    later(() => setSaid(null), 1500);
  }

  return (
    <Frame
      value={visited.length}
      label="beads visited"
      status={said ?? pattern}
      stage={<TreeView tree={tree} cursor={null} visited={visited} onTap={tap} locked={locked} />}
      actions={
        <Press kind="hue" disabled={locked} onClick={every}>
          That is every match
        </Press>
      }
    />
  );
}
