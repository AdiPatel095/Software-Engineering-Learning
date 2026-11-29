// A session of one way on one idea, on the whole screen: `/learn/<concept>/<way>` for saying it from memory
// (`recall`), finding the fault in an answer (`fault`) and rebuilding its code (`rebuild`). Leaving records
// nothing; reaching the result records one `learn` event, so the engine schedules the idea and credits the way.

import { createElement, Fragment, useRef, useState } from '../../ui/view.ts';

import { useRoute } from '../../app/router.ts';
import { content } from '../../core/content.ts';
import type { Concept, Unit, Way } from '../../core/engine.ts';
import { available } from '../../core/forms.ts';
import { standing } from '../../core/need.ts';
import { setStudyArea, useLearner } from '../../data/store.ts';
import { GAMES } from '../../games/registry.ts';
import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Fault } from './Fault.tsx';
import { Rebuild } from './Rebuild.tsx';
import { Recall } from './Recall.tsx';
import { resultLine, type Result } from './Shell.tsx';

const SCREENS = { recall: Recall, fault: Fault, rebuild: Rebuild } as const;
type SessionWay = keyof typeof SCREENS;
const isSessionWay = (w: string | undefined): w is SessionWay => w === 'recall' || w === 'fault' || w === 'rebuild';

/** What a screen gets: the idea, and `finish` to call once with the session's score. */
export type ScreenProps = { concept: Concept; unit: Unit; way: Way; result: Result | null; finish: (score: number) => void; onLeave: () => void; onAgain: () => void };

export default function Learn() {
  const { rest, go, back } = useRoute();
  const [attempt, setAttempt] = useState(0);
  const { findConcept, unitOf } = content();
  const concept = findConcept(rest[0] ?? '');
  const unit = concept ? unitOf(concept.id) : undefined;
  const way = rest[1];

  if (!concept || !unit || !isSessionWay(way) || !available(concept, GAMES).includes(way)) {
    return (
      <div className="failed">
        <h1 className="t-title">Nothing to do here</h1>
        <Press onClick={() => go('/play', { replace: true })}>See every idea</Press>
      </div>
    );
  }
  setStudyArea(unit.track);
  const sheet = `/play/${unit.track}/${unit.id}/${concept.id}`;
  return <Session key={`${concept.id}:${way}:${attempt}`} concept={concept} unit={unit} way={way} onLeave={() => back(sheet)} onAgain={() => setAttempt((a) => a + 1)} />;
}

function Session({ concept, unit, way, onLeave, onAgain }: { concept: Concept; unit: Unit; way: SessionWay; onLeave: () => void; onAgain: () => void }) {
  const dispatch = useLearner((s) => s.dispatch);
  const started = useRef(Date.now());
  const ended = useRef(false);
  const [result, setResult] = useState<Result | null>(null);

  function finish(score: number) {
    if (ended.current) return;
    ended.current = true;
    // Whether this way proves the idea is read before the session counts.
    const proof = standing(useLearner.getState().state, concept, unit).proof?.way ?? null;
    const seconds = Math.round(Math.min(1800, (Date.now() - started.current) / 1000));
    dispatch({ type: 'learn', concept: concept.id, title: concept.title, way, score, seconds });
    setResult({ score, line: resultLine(score, proof, way) });
    feel.win();
  }

  const Screen = SCREENS[way];
  return <Screen concept={concept} unit={unit} way={way} result={result} finish={finish} onLeave={onLeave} onAgain={onAgain} />;
}
