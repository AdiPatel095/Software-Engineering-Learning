// Say it from memory: a question with nothing to choose from. The learner answers in the field or aloud and is
// shown a strong answer. A typed answer is graded by the SEL server's grader; one said aloud, one the grader
// could not check, or one the learner would rather mark is marked by the learner. Each mark also counts for the
// question's own schedule. Spec: docs/specs/grade-answers.md.

import { createElement, Fragment, useEffect, useRef, useState } from '../../ui/view.ts';

import { useWide } from '../../app/Frame.tsx';
import { recallMark, type Grade } from '../../core/grading.ts';
import { recallItems, recallScore } from '../../core/sessions.ts';
import { grade as gradeAnswer } from '../../data/grade.ts';
import { useLearner } from '../../data/store.ts';
import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import type { ScreenProps } from './Learn.tsx';
import { Answer, Block, feelGrade, Graded, gradedOf, Prompt, Shell, YouSaid, type BeadState, type Grading } from './Shell.tsx';

/** Where an item stands: being answered, its answer being checked, graded, or marked by the learner. */
type Phase = 'answering' | 'checking' | 'graded' | 'own';

export function Recall({ concept, unit, way, result, finish, onLeave, onAgain }: ScreenProps) {
  const dispatch = useLearner((s) => s.dispatch);
  const wide = useWide();
  // The items are dealt once, when the session starts.
  const [items] = useState(() => recallItems(useLearner.getState().state, concept));
  const [index, setIndex] = useState(0);
  const [marks, setMarks] = useState<number[]>([]);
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

  function mark(m: 1 | 0.5 | 0, sound: boolean) {
    if (recorded.current === index) return;
    recorded.current = index;
    dispatch({ type: 'answer', questionId: item.question.id, correct: m === 1, firstTry: true, lens: null, mode: 'lesson', combo: 0 });
    if (sound) {
      if (m === 1) feel.bead(index, items.length);
      else if (m === 0.5) feel.clack();
      else feel.thud();
    }
    const next = [...marks, m];
    setMarks(next);
    if (last) return finish(recallScore(next));
    setIndex(index + 1);
    setText('');
    setPhase('answering');
    setGrading(null);
    setGrade(null);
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
    const g = await gradeAnswer({ kind: 'recall', questionId: item.question.id, answer: text }, () => live.current && at.current === mine);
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

  const beads: BeadState[] = items.map((_, i) => (marks[i] === undefined ? (i === index ? 'here' : undefined) : marks[i] === 1 ? 'right' : marks[i] === 0.5 ? 'part' : 'wrong'));

  return (
    <Shell concept={concept} unit={unit} way={way} beads={beads} result={result} onLeave={onLeave} onAgain={onAgain}>
      <Prompt key={`p${index}`} prompt={item.question.prompt} context={item.question.context} />
      {phase === 'answering' ? (
        <Answer key={index} caption="Your answer" placeholder="Say it in your own words" text={text} onText={setText} onCompare={(typed) => void check(typed)} autoFocus={wide} />
      ) : (
        <>
          <YouSaid text={text} />
          <Block title="A strong answer">
            <p className="learn__line selectable">{item.answer}</p>
            <p className="t-quiet selectable">{item.why}</p>
          </Block>
          {grading && <Graded grading={grading} waiting="Checking your answer" />}
          {phase === 'graded' && grade && (
            <div className="checks__keys">
              <Press kind="hue" data-act="next" onClick={() => mark(recallMark(grade), false)}>{last ? 'See how it went' : 'Next'}</Press>
              <Press kind="quiet" data-act="own" onClick={() => setPhase('own')}>Mark it myself</Press>
            </div>
          )}
          {phase === 'own' && (
            <div className="checks__keys">
              <Press kind="hue" data-act="had" onClick={() => mark(1, true)}>Had it</Press>
              <Press kind="quiet" data-act="partly" onClick={() => mark(0.5, true)}>Partly</Press>
              <Press kind="quiet" data-act="missed" onClick={() => mark(0, true)}>Missed it</Press>
            </div>
          )}
        </>
      )}
    </Shell>
  );
}
