// Progress: how ready each target's loop is, the last fourteen days as stacks of beads, what has been done,
// how each way of learning has held up, where the time went, and the timeline.

import { createElement, Fragment, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { Page } from '../../app/Frame.tsx';
import { content, startingPoint } from '../../core/content.ts';
import { activeTargets, companyOf, currentStreak, dailyMinutes, dayStart, daysUntil, LENS_INFO, lensInsights, minutesByArea, readiness, trackOf, TRACKS, type Area } from '../../core/engine.ts';
import { EVIDENCE_META, FOCUS, focusOf, focusStatement, WAY_INFO, WAY_PRIOR, WAYS } from '../../core/engine.ts';
import { needByTrack, standing } from '../../core/need.ts';
import { wayRecord } from '../../core/ways.ts';
import { setStudyArea, useLearner } from '../../data/store.ts';
import { briefDay, dayKeyLabel, minutes, percent, plural, weekdayOf } from '../../ui/format.ts';
import { Tally } from '../../ui/kit.tsx';

css('areas/progress/progress.css');

const AREA_NAMES: Partial<Record<Area, string>> = { tutor: 'Tutor', review: 'Questions coming back', practice: 'Speaking', other: 'Looking around' };
const areaName = (a: Area) => AREA_NAMES[a] ?? TRACKS.find((t) => t.id === a)?.title ?? a;

export default function Progress() {
  setStudyArea('other');
  const state = useLearner((s) => s.state);
  const now = useLearner((s) => s.now);
  const { UNITS } = content();

  const targets = activeTargets(state);
  const days = dailyMinutes(state, now, 14);
  const goal = state.profile.dailyMinutes;
  const run = currentStreak(state, now);
  const week = days.slice(-7).reduce((a, d) => a + d.minutes, 0);
  const areas = (Object.entries(minutesByArea(state)) as [Area, number][]).filter(([, m]) => m >= 1).sort((a, b) => b[1] - a[1]);
  const most = Math.max(1, ...areas.map(([, m]) => m));
  const plays = Object.values(state.plays ?? {});
  const lens = lensInsights(state);
  const timeline = [...state.milestones].reverse().slice(0, 40);
  // The gaps the starting assessment names, each with how many of its ideas are now had.
  const baseline = startingPoint();
  const gaps = FOCUS.map((f) => {
    const ideas = UNITS.flatMap((u) => u.concepts.filter((c) => focusOf(c.id, u.id)?.id === f.id).map((c) => standing(state, c, u)));
    return { f, total: ideas.length, had: ideas.filter((st) => st.kind === 'have').length, track: UNITS.find((u) => u.concepts.some((c) => focusOf(c.id, u.id)?.id === f.id))?.track };
  });
  const loops = needByTrack(state, UNITS).find((n) => n.track === 'companies');
  const resume = baseline.gaps.find((g) => /resume accuracy/i.test(g));
  // A bead is ten minutes; the column is as tall as the busiest day or the goal, whichever is more.
  const tallest = Math.max(goal, ...days.map((d) => d.minutes));
  const rows = Math.max(1, Math.ceil(tallest / 10));
  // Each way by how ideas stood when they came back, shrunk toward the first guess; ties in the usual order.
  const ways = WAYS.map((way) => ({ way, ...wayRecord(state, way) })).sort((a, b) => b.shrunk - a.shrunk || WAYS.indexOf(a.way) - WAYS.indexOf(b.way));

  return (
    <Page className="progress">
      <header className="progress__head">
        <h1 className="t-display">Progress</h1>
        <p className="t-quiet">
          {run.count > 0 ? `${plural(run.count, 'day')} running, best ${state.streak.best}.` : 'No days running yet.'} {minutes(week)} in the last seven days.
        </p>
      </header>

      <section className="lacks">
        <h2 className="t-head">{FOCUS.length ? 'What you lack, from your resume and your own messages' : 'What you lack'}</h2>
        {gaps.map(({ f, total, had, track }) => (
          <article key={f.id} className="lack" data-track={track}>
            <p className="lack__line">
              <span className="lack__title">{f.title}</span>
              <span className="t-label">
                {had} of {total} ideas now yours
              </span>
            </p>
            <Tally total={total} count={had} d={0.75} arrive label={`${had} of ${total}`} />
            <p className="t-quiet lack__said selectable">{focusStatement(f, baseline.gaps)}</p>
          </article>
        ))}
        {loops && (
          <article className="lack" data-track="companies">
            <p className="lack__line">
              <span className="lack__title">How each company's loop runs</span>
              <span className="t-label">
                {loops.have} of {loops.lacking + loops.shaky + loops.have} ideas now yours
              </span>
            </p>
            <Tally total={loops.lacking + loops.shaky + loops.have} count={loops.have} d={0.75} arrive />
            <p className="t-quiet lack__said">Nothing in your history shows knowledge of the loops themselves.</p>
          </article>
        )}
        {resume && (
          <article className="lack">
            <p className="lack__line">
              <span className="lack__title">Numbers to confirm</span>
            </p>
            <p className="t-quiet lack__said selectable">{resume}</p>
          </article>
        )}
      </section>

      <section className="fortnight" aria-label="Minutes a day, the last fourteen days">
        <div className="fortnight__days" style={{ '--rows': rows, '--goal': Math.ceil(goal / 10) } as CSSProperties}>
          {days.map((d, i) => {
            const ms = dayStart(d.day) + 12 * 3600 * 1000;
            return (
              <div key={d.day} className="fortnight__day" data-today={i === days.length - 1 ? '' : undefined} title={`${briefDay(ms)}: ${minutes(d.minutes)}`}>
                <span className="fortnight__stack">
                  {Array.from({ length: Math.round(d.minutes / 10) }, (_, k) => (
                    <i key={k} data-met={d.minutes >= goal ? '' : undefined} />
                  ))}
                </span>
                <span className="t-label">{weekdayOf(ms).slice(0, 1)}</span>
              </div>
            );
          })}
        </div>
        <p className="t-label">A bead is ten minutes. The line is your {goal} minutes a day.</p>
      </section>

      <section className="counts">
        {[
          [state.stats.plays ?? 0, 'game runs'],
          [plays.filter((p) => p.stars === 3).length, 'levels at par'],
          [state.stats.lessons, 'ideas done'],
          [state.stats.answered, `questions, ${state.stats.answered ? percent(state.stats.correct / state.stats.answered) : '0%'} right`],
          [state.stats.rehearsals, 'scripts said aloud'],
          [Object.keys(state.crowns).length, 'units mastered'],
        ].map(([n, label]) => (
          <p key={label as string} className="count">
            <span className="t-figure">{n}</span>
            <span className="t-label">{label}</span>
          </p>
        ))}
      </section>

      {targets.length > 0 && (
        <section className="targets">
          {targets.map((t) => {
            const r = readiness(state, UNITS, t.company);
            const d = t.date ? daysUntil(t.date, now) : null;
            return (
              <article key={t.id} className="target" data-track={r.gaps[0]?.track}>
                <p className="target__line">
                  <span className="t-title">{companyOf(t.company).name}</span>
                  <span className="t-label">{d === null ? 'no date' : d < 0 ? 'date passed' : d === 0 ? 'today' : `in ${plural(d, 'day')}`}</span>
                  <span className="t-figure target__ready">{percent(r.score)}</span>
                </p>
                <Tally total={20} count={Math.round(r.score * 20)} d={1.125} arrive label={`${percent(r.score)} ready`} />
                <ul className="target__gaps">
                  {r.gaps.slice(0, 3).map((g) => (
                    <li key={g.track} data-track={g.track}>
                      <span className="target__dot" />
                      <span>{trackOf(g.track).title}</span>
                      <span className="t-label">
                        {percent(g.weight)} of the loop, you are at {percent(g.mastery)}
                      </span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </section>
      )}

      <section className="howlearn">
        <h2 className="t-head">How you learn</h2>
        <p className="t-quiet">Each way is judged by how an idea stood the next time it came back.</p>
        {ways.map((w) => (
          <div key={w.way} className="spent__row" data-way={w.way}>
            <span className="spent__name">{WAY_INFO[w.way].label}</span>
            <span className="t-label">
              {plural(w.n, 'session')}, {w.mean !== null ? `came back at ${percent(w.mean)} over ${plural(w.laterN, 'return')}` : `first guess ${percent(WAY_PRIOR[w.way])}`}
            </span>
            <Tally total={20} count={Math.round(w.shrunk * 20)} d={0.875} label={percent(w.shrunk)} />
          </div>
        ))}
        <p className="t-label">
          {EVIDENCE_META.messages > 0
            ? `The first guesses come from ${EVIDENCE_META.messages.toLocaleString('en-US')} of your messages, ${dayKeyLabel(EVIDENCE_META.from)} to ${dayKeyLabel(EVIDENCE_META.to)}. Your own results replace them.`
            : 'The first guesses are the same for everyone. Your own results replace them.'}
        </p>
      </section>

      {areas.length > 0 && (
        <section className="spent">
          <h2 className="t-head">Where the time went</h2>
          {areas.map(([a, m]) => (
            <div key={a} className="spent__row" data-track={TRACKS.some((t) => t.id === a) ? a : undefined}>
              <span className="spent__name">{areaName(a)}</span>
              <span className="t-label">{minutes(m)}</span>
              <Tally total={24} count={Math.max(1, Math.round((m / most) * 24))} d={0.875} />
            </div>
          ))}
        </section>
      )}

      {lens.confident && (
        <section className="spent">
          <h2 className="t-head">What makes things click for you</h2>
          <p className="t-quiet">{lens.ranked.map((l) => LENS_INFO[l].label).join(', then ')}.</p>
        </section>
      )}

      <section className="timeline">
        <h2 className="t-head">So far</h2>
        <ol>
          {timeline.map((m, i) => (
            <li key={`${m.at}-${i}`} data-kind={m.kind}>
              <span className="timeline__dot" />
              <span>{m.label}</span>
              <span className="t-label">{briefDay(m.at)}</span>
            </li>
          ))}
        </ol>
      </section>
    </Page>
  );
}
