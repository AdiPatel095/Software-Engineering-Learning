// A fresh start. There is no questionnaire: the starting point (engine/content/baseline.ts) was worked out from
// the learner's resume and their own messages, and is shown here to be accepted; the public checkout's is a blank
// one. A device that can reach the server never sees this: it reads the record that already exists.

import { createElement, Fragment } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';
import { startingPoint } from '../../core/content.ts';
import { companyOf } from '../../core/engine.ts';
import { useLearner } from '../../data/store.ts';
import { Press } from '../../ui/kit.tsx';

css('areas/onboarding/onboarding.css');

export default function Onboarding() {
  const dispatch = useLearner((s) => s.dispatch);
  const sync = useLearner((s) => s.sync);
  const syncNow = useLearner((s) => s.syncNow);
  const b = startingPoint();

  function start() {
    for (const t of b.targets) dispatch({ type: 'target', target: { id: `t-${t.company}`, company: t.company, role: 'Software Engineer', date: t.date, stage: 'researching', notes: '' } });
    dispatch({ type: 'onboard', name: b.name, level: b.level, mathComfort: b.mathComfort, dailyMinutes: b.dailyMinutes, self: b.self, clicked: ['example'] });
    if (b.assessments.length) dispatch({ type: 'baseline', version: b.version, summary: `Baseline from ${b.sources}`, assessments: b.assessments });
  }

  return (
    <div className="onboard">
      <h1 className="t-display">{b.name ? `Hello, ${b.name}` : 'Hello'}</h1>
      <p className="t-quiet">This starting point comes from {b.sources}.</p>
      {sync.state === 'error' && (
        <p className="onboard__offline">
          This device has not reached the SEL server, where your record is kept. <button type="button" onClick={() => void syncNow()}>Try again</button> before starting fresh.
        </p>
      )}
      {b.targets.length > 0 && (
        <section>
          <h2 className="t-head">Aiming at</h2>
          <p>{b.targets.map((t) => companyOf(t.company).name).join(', ')}</p>
        </section>
      )}
      {b.strengths.length > 0 && (
        <section>
          <h2 className="t-head">Already strong</h2>
          <ul>
            {b.strengths.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      )}
      {b.gaps.length > 0 && (
        <section>
          <h2 className="t-head">To build</h2>
          <ul>
            {b.gaps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      )}
      <p className="t-quiet onboard__read">{b.leveling}</p>
      <Press onClick={start}>Start from here</Press>
    </div>
  );
}
