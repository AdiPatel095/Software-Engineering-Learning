// Find the fault: a question and one answer to it, to judge sound or flawed. A flawed answer judged flawed
// asks what is wrong with it, said in the learner's words. A typed reason is graded by the SEL server's grader;
// one said aloud, one the grader could not check, or one the learner would rather mark is marked by the learner.
// Spec: docs/specs/grade-answers.md.

import { createElement, Fragment, useEffect, useRef, useState } from '../../ui/view.ts';

import { useWide } from '../../app/Frame.tsx';
import { faultResult, type Grade } from '../../core/grading.ts';
import { faultItems, faultScore, type FaultResult } from '../../core/sessions.ts';
import { grade as gradeAnswer } from '../../data/grade.ts';
import { useLearner } from '../../data/store.ts';
import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import type { ScreenProps } from './Learn.tsx';
import { Answer, Block, feelGrade, Graded, gradedOf, Prompt, Shell, YouSaid, type BeadState, type Grading } from './Shell.tsx';

type Judged = 'sound' | 'flawed' | null;
/** Where the reason for a flawed answer stands: being said, being checked, graded, or marked by the learner. */
type Phase = 'answering' | 'checking' | 'graded' | 'own';

/** The two judgments are the same size: neither looks like the expected one. */
const EVEN = { minInlineSize: '8rem' };

export function Fault({ concept, unit, way, result, finish, onLeave, onAgain }: ScreenProps) {
  const wide = useWide();
  // The items are dealt once, when the session starts.
  const [items] = useState(() => faultItems(useLearner.getState().state, concept));
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<FaultResult[]>([]);
  const [judged, setJudged] = useState<Judged>(null);
  const [text, setText] = useState('');
  const [phase, setPhase] = useState<Phase>('answering');
  const [grading, setGrading] = useState<Grading | null>(null);
  const [grade, setGrade] = useState<Grade | null>(null);
  const item = items[Math.min(index, items.length - 1)];
  const last = index + 1 >= items.length;

  // A grade that arrives after its item was left is dropped.
  const live = useRef(true);
  const at = useRef(index);
  const recorded = useRef(-1);
  const checked = useRef(-1);
  at.current = index;
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  function record(r: FaultResult, sound = true) {
    recorded.current = index;
    if (sound) {
      if (r === 'right' || r === 'caught') feel.bead(index, items.length);
      else if (r === 'spotted') feel.clack();
      else feel.thud();
    }
    const next = [...results, r];
    setResults(next);
    return next;
  }

  function advance(all: FaultResult[]) {
    if (last) return finish(faultScore(all));
    setIndex(index + 1);
    setJudged(null);
    setText('');
    setPhase('answering');
    setGrading(null);
    setGrade(null);
  }

  /** Records the reason's result once, whichever key is used, and goes on. */
  function settle(r: 'caught' | 'spotted', sound: boolean) {
    if (recorded.current === index) return;
    advance(record(r, sound));
  }

  function judge(j: 'sound' | 'flawed') {
    setJudged(j);
    // A flawed answer judged flawed is settled once the reason has been said.
    if (!item.sound && j === 'flawed') return;
    record(item.sound && j === 'sound' ? 'right' : 'wrong');
  }

  async function check(typed: boolean) {
    if (checked.current === index) return;
    checked.current = index;
    if (!typed) {
      setPhase('own');
      return;
    }
    const mine = index;
    setPhase('checking');
    setGrading({ state: 'checking' });
    const option = item.question.options.indexOf(item.shown);
    const g = await gradeAnswer({ kind: 'fault', questionId: item.question.id, option, answer: text }, () => live.current && at.current === mine);
    if (!live.current || at.current !== mine) return;
    if (g) {
      feelGrade(g, mine, items.length);
      setGrade(g);
      setGrading(gradedOf(g));
      setPhase('graded');
    } else {
      setGrading({ state: 'failed' });
      setPhase('own');
    }
  }

  const beads: BeadState[] = items.map((_, i) => {
    const r = results[i];
    if (r === undefined) return i === index ? 'here' : undefined;
    return r === 'right' || r === 'caught' ? 'right' : r === 'spotted' ? 'part' : 'wrong';
  });

  const sound = (
    <Block title="A sound answer">
      <p className="learn__line selectable">{item.right.text}</p>
    </Block>
  );

  let after = null;
  if (judged && (item.sound || judged === 'sound')) {
    const right = item.sound && judged === 'sound';
    after = (
      <>
        <p className="learn__verdict" data-state={right ? 'right' : 'wrong'}>
          {right ? 'Sound.' : item.sound ? 'It was sound.' : 'It was flawed.'}
        </p>
        <p className="t-quiet selectable">{item.shown.why}</p>
        {!item.sound && sound}
        <div className="checks__keys">
          <Press kind="hue" data-act="next" onClick={() => advance(results)}>{last ? 'See how it went' : 'Next'}</Press>
        </div>
      </>
    );
  } else if (judged === 'flawed' && phase === 'answering') {
    after = <Answer key={index} caption="What is wrong with it" placeholder="Say the flaw in your own words" text={text} onText={setText} onCompare={(typed) => void check(typed)} autoFocus={wide} />;
  } else if (judged === 'flawed') {
    after = (
      <>
        <p className="learn__verdict" data-state="right">Flawed.</p>
        <YouSaid text={text} />
        <Block title="What is wrong">
          <p className="t-quiet selectable">{item.shown.why}</p>
        </Block>
        {sound}
        {grading && <Graded grading={grading} waiting="Checking your reason" />}
        {phase === 'graded' && grade && (
          <div className="checks__keys">
            <Press kind="hue" data-act="next" onClick={() => settle(faultResult(grade), false)}>{last ? 'See how it went' : 'Next'}</Press>
            <Press kind="quiet" data-act="own" onClick={() => setPhase('own')}>Mark it myself</Press>
          </div>
        )}
        {phase === 'own' && (
          <div className="checks__keys">
            <Press kind="hue" data-act="caught" onClick={() => settle('caught', true)}>Caught it</Press>
            <Press kind="quiet" data-act="reason" onClick={() => settle('spotted', true)}>Missed the reason</Press>
          </div>
        )}
      </>
    );
  }

  return (
    <Shell concept={concept} unit={unit} way={way} beads={beads} result={result} onLeave={onLeave} onAgain={onAgain}>
      <Prompt key={`p${index}`} prompt={item.question.prompt} context={item.question.context} />
      <Block title="An answer">
        <p className="learn__line selectable">{item.shown.text}</p>
      </Block>
      {after ?? (
        <div className="checks__keys">
          <Press kind="quiet" data-act="sound" style={EVEN} onClick={() => judge('sound')}>Sound</Press>
          <Press kind="quiet" data-act="flawed" style={EVEN} onClick={() => judge('flawed')}>Flawed</Press>
        </div>
      )}
    </Shell>
  );
}
