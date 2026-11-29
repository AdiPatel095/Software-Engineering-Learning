// Today: how far the interview is, the day's minutes as beads, the one thing to play next, and the abacus:
// a rod per track, a bead per unit, slid across once the unit is known.

import { createElement, Fragment, useEffect, useMemo } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { Page } from '../../app/Frame.tsx';
import { useRoute } from '../../app/router.ts';
import { evidence } from '../../core/because.ts';
import { content, startingPoint } from '../../core/content.ts';
import { activeTargets, companyOf, currentStreak, daysUntil, projection, readiness, todayMinutes, trackMastery, trackOf, TRACKS, unitMastery, WAY_INFO, type Concept, type Unit, type Way } from '../../core/engine.ts';
import { writes } from '../../core/forms.ts';
import { nextUp, type Next, type Reason } from '../../core/next.ts';
import { warm } from '../../data/problems.ts';
import { setStudyArea, useLearner } from '../../data/store.ts';
import { GAMES, gameOf } from '../../games/registry.ts';
import { longDay, minutes, percent, plural } from '../../ui/format.ts';
import type { WayPlan } from '../../core/ways.ts';
import { Bead, Icon, Press, Roll, Tally } from '../../ui/kit.tsx';

css('areas/today/today.css');

/** A unit counts as known, and its bead slides across, from here. */
export const KNOWN = 0.7;

type Shown = {
  track: string;
  title: string;
  line: string;
  facts: string[];
  path: string;
  why?: string;
  /** The chooser's reason for the way it picked, and the other ways, one press away. */
  stage?: string;
  ways?: { way: Way; label: string; path: string }[];
  /** As a row: the label at its end, when it is not the first fact. */
  label?: string;
};

/** Why this, for this learner: what the evidence says about the idea, and what its track weighs in the loops. */
function because(r: Reason, gaps: string[]): string {
  const share = r.track.track === 'companies' ? '' : `${trackOf(r.track.track).title} is ${percent(r.track.weight)} of the loops you are aiming at.`;
  return [evidence(r.standing, gaps), share].filter(Boolean).join(' ');
}

/** An idea in the way the chooser picked first: its title, line, facts and address, with the other ways. */
function inWay(plan: WayPlan, concept: Concept, unit: Unit, track: string) {
  const o = plan.options[0];
  const g = o.way === 'play' || o.way === 'call' ? gameOf(o.path.split('/')[2]) : undefined;
  const trackTitle = trackOf(unit.track).title;
  const face =
    g && o.way === 'play'
      ? { title: g.title, line: g.pitch, facts: [minutes(g.minutes), trackTitle] }
      : g && o.way === 'call'
        ? { title: `Call it first: ${g.title}`, line: WAY_INFO.call.does, facts: [minutes(g.minutes), trackTitle] }
        : { title: concept.title, line: WAY_INFO[o.way].does, facts: [WAY_INFO[o.way].label, trackTitle] };
  return {
    track,
    ...face,
    // A step down opens the idea's sheet: the notes come first.
    path: plan.stage === 'down' ? `/play/${unit.track}/${unit.id}/${concept.id}` : o.path,
    stage: plan.why,
    ways: plan.options.slice(1).map((x) => ({ way: x.way, label: WAY_INFO[x.way].label, path: x.path })),
  };
}

function show(n: Next, gaps: string[]): Shown {
  switch (n.kind) {
    case 'game': {
      const shown = inWay(n.plan, n.concept, n.unit, n.game.track);
      // Playing the game itself goes on at its next level, as it always has.
      const path = n.plan.stage !== 'down' && n.plan.options[0].way === 'play' ? `/game/${n.game.id}/${n.level + 1}` : shown.path;
      return { ...shown, path, why: because(n.reason, gaps) };
    }
    case 'return':
      return { ...inWay(n.plan, n.concept, n.unit, n.unit.track), why: `${plural(n.count, 'idea is', 'ideas are')} due to come back.`, label: 'due' };
    case 'replay':
      return { track: n.game.track, title: `Replay ${n.game.title}`, line: `${plural(n.count, 'level is', 'levels are')} due to come back.`, facts: [trackOf(n.game.track).title], path: `/game/${n.game.id}/${n.level + 1}` };
    case 'lesson':
      return { ...inWay(n.plan, n.concept, n.unit, n.unit.track), why: because(n.reason, gaps) };
    case 'challenge':
      return { track: n.unit.track, title: `${n.unit.title}: unit challenge`, line: 'Harder, mixed questions on the whole unit.', facts: [trackOf(n.unit.track).title], path: `/play/${n.unit.track}/${n.unit.id}/challenge` };
    case 'review':
      return { track: '', title: `Answer ${plural(n.count, 'question')} again`, line: 'They are due to come back before they fade.', facts: [], path: '/play/review' };
    case 'speak':
      return { track: 'behavioral', title: `Say ${plural(n.ids.length, 'script')} aloud`, line: 'They are due to be said again.', facts: [], path: '/speak' };
  }
}

export default function Today() {
  setStudyArea('other');
  const { go } = useRoute();
  const state = useLearner((s) => s.state);
  const now = useLearner((s) => s.now);
  const { UNITS, unitsOf } = content();

  const gaps = startingPoint().gaps;
  const nexts = useMemo(() => nextUp(state, UNITS, GAMES, now), [state, now, UNITS]);
  const items = useMemo(() => nexts.map((n) => show(n, gaps)), [nexts, gaps]);
  const [first, ...others] = items;

  // Keeps a new problem ready on the server when rebuilding the next idea's code is among its ways.
  const lead = nexts[0];
  const keepReady = lead && 'plan' in lead && lead.plan.options.some((o) => o.way === 'rebuild') && writes(lead.concept, lead.unit.track) ? lead.concept.id : null;
  useEffect(() => {
    if (keepReady) warm(keepReady);
  }, [keepReady]);

  const done = todayMinutes(state, now);
  const goal = state.profile.dailyMinutes;
  const run = currentStreak(state, now);
  const target = activeTargets(state)[0];
  const ready = target ? readiness(state, UNITS, target.company).score : null;
  const ahead = projection(state, UNITS, now);
  const days = target?.date ? daysUntil(target.date, now) : null;
  const company = target ? companyOf(target.company).name : '';

  const headline =
    target && days !== null && days >= 0 ? (days === 0 ? `${company} is today` : days === 1 ? `${company} is tomorrow` : `${days} days to ${company}`) : target ? `Getting ready for ${company}` : `Hello, ${state.profile.name || 'there'}`;
  const standing =
    ready === null
      ? 'No target yet. Add one in Settings and the plan aims at its loop.'
      : `${percent(ready)} ready for the loop.${ahead.target && ahead.daysLeft ? ` ${minutes(ahead.neededPerDay)} a day covers what is left.` : ''}`;

  return (
    <Page className="today">
      <header className="today__head">
        <div className="today__top">
          <p className="t-label">{longDay(now)}</p>
          <button type="button" className="today__gear" onClick={() => go('/settings')} aria-label="Settings">
            <Icon name="gear" />
          </button>
        </div>
        <h1 className="t-display">{headline}</h1>
        <p className="t-quiet">{standing}</p>
      </header>

      <section className="today__day" data-track={first?.track || undefined}>
        <p className="today__dayline">
          <Roll value={done} className="t-figure" />
          <span className="t-label">of {goal} minutes today</span>
          {run.count > 0 && <span className="t-label today__run">{plural(run.count, 'day')} running{run.atRisk ? ', not yet today' : ''}</span>}
        </p>
        <Tally total={Math.max(1, Math.ceil(goal / 5))} count={Math.min(Math.ceil(goal / 5), Math.floor(done / 5))} over={Math.min(6, Math.max(0, Math.floor((done - goal) / 5)))} d={1.25} arrive label={`${done} of ${goal} minutes`} />
      </section>

      {first && (
        <section className="today__next" data-track={first.track || undefined}>
          <button type="button" className="piece" onClick={() => go(first.path)}>
            <Bead className="piece__bead">
              <Icon name="play" size={1.75} />
            </Bead>
            <span className="piece__text">
              <span className="t-title">{first.title}</span>
              <span className="t-quiet">{first.line}</span>
              <span className="piece__facts">
                {first.facts.map((f) => (
                  <span key={f} className="t-label">{f}</span>
                ))}
              </span>
            </span>
          </button>
          {first.why && <p className="t-label today__why">{first.why}</p>}
          {first.stage && <p className="t-label today__stage">{first.stage}</p>}
          {first.ways && first.ways.length > 0 && (
            <div className="today__ways">
              <span className="t-label">Or</span>
              {first.ways.map((w) => (
                <Press key={w.way} kind="bare" data-way={w.way} onClick={() => go(w.path)}>
                  {w.label}
                </Press>
              ))}
            </div>
          )}
          {others.length > 0 && (
            <ul className="today__more">
              {others.map((o) => (
                <li key={o.path + o.title} data-track={o.track || undefined}>
                  <button type="button" className="today__row" onClick={() => go(o.path)}>
                    <Bead d={1.5} />
                    <span className="today__rowtitle">{o.title}</span>
                    <span className="t-label">{o.label ?? o.facts[0] ?? ''}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="abacus" aria-label="Every track">
        {TRACKS.map((t, i) => {
          const units = unitsOf(t.id);
          const levels = units.map((u) => unitMastery(state, u));
          const known = levels.filter((m) => m >= KNOWN).length;
          // The beads still waiting, the one closest to known nearest the gap.
          const fills = levels.filter((m) => m < KNOWN).sort((a, b) => b - a).map((m) => m / KNOWN);
          return (
            <button key={t.id} type="button" className="abacus__rod" data-track={t.id} onClick={() => go(`/play/${t.id}`)}>
              <span className="abacus__name">{t.title}</span>
              <span className="t-figure abacus__pct">{percent(trackMastery(state, UNITS, t.id))}</span>
              <Tally total={units.length} count={known} fills={fills} d={1.375} arrive delay={180 + i * 90} label={`${known} of ${units.length} units known`} />
            </button>
          );
        })}
      </section>
    </Page>
  );
}
