// Play: the whole curriculum as a map. Seven tracks on a rod at the top; under the one picked, its units;
// inside a unit, its ideas, each with the games that teach it. An idea opens as a sheet with its notes,
// its questions and its scripts. The map is drawn from what the learner lacks: each idea says how it stands
// (lacking, shaky, already had) and why, and what is already had is folded away. Addresses:
//   /play/<track>                         the track
//   /play/<track>/<unit>                  with that unit open
//   /play/<track>/<unit>/<concept>        with that idea's sheet open
//   /play/<track>/<unit>/<concept>/check  answering its questions
//   /play/<track>/<unit>/challenge        the unit challenge
//   /play/review                          questions that are due to come back

import { createElement, Fragment, useMemo, useState } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { Page } from '../../app/Frame.tsx';
import { useRoute } from '../../app/router.ts';
import { evidence, KIND_WORD } from '../../core/because.ts';
import { content, startingPoint } from '../../core/content.ts';
import { dueQuestions, focusOf, focusStatement, pickChecks, trackMastery, trackOf, TRACKS, unitMastery, type Concept, type TrackId, type Unit } from '../../core/engine.ts';
import { needByTrack, standing, type Standing } from '../../core/need.ts';
import { inOrder } from '../../core/next.ts';
import { gameProgress } from '../../core/play.ts';
import { setStudyArea, useLearner } from '../../data/store.ts';
import { GAMES, waiting } from '../../games/registry.ts';
import type { GameDef, PlannedGame } from '../../games/types.ts';
import { minutes, percent, plural } from '../../ui/format.ts';
import { Bead, Icon, Pick, Sheet } from '../../ui/kit.tsx';
import { Checks } from './Checks.tsx';
import { ConceptSheet } from './Concept.tsx';

css('areas/play/play.css');

const TRACK_KEY = 'sel.play.track';
const isTrack = (id: string | undefined): id is TrackId => TRACKS.some((t) => t.id === id);

function remembered(): TrackId | null {
  try {
    const id = localStorage.getItem(TRACK_KEY) ?? undefined;
    return isTrack(id) ? id : null;
  } catch {
    return null;
  }
}

export default function Play() {
  const { rest, go, back } = useRoute();
  const state = useLearner((s) => s.state);
  const now = useLearner((s) => s.now);
  const { UNITS, unitsOf, findQuestion } = content();

  const games = useMemo(() => inOrder(GAMES, UNITS), [UNITS]);
  const needs = useMemo(() => needByTrack(state, UNITS), [state, UNITS]);

  if (rest[0] === 'review') {
    const questions = dueQuestions(state, now, 8).map((id) => findQuestion(id)?.question).filter((q) => q !== undefined);
    return <Checks key="review" title="Coming back" area="review" mode="review" questions={questions} onDone={() => back('/')} />;
  }

  // With no track in the address: the one last looked at, else the one where the most is lacked.
  const track: TrackId = isTrack(rest[0]) ? rest[0] : (remembered() ?? needs[0]?.track ?? 'coding');
  const units = unitsOf(track);
  const unit = units.find((u) => u.id === rest[1]);
  const concept = unit?.concepts.find((c) => c.id === rest[2]);
  setStudyArea(track);
  try {
    localStorage.setItem(TRACK_KEY, track);
  } catch {
    // Private browsing: the track is not remembered.
  }

  if (unit && rest[2] === 'challenge') {
    return <Checks key={`${unit.id}-boss`} title={`${unit.title}: unit challenge`} area={track} mode="boss" unit={unit} questions={unit.boss} onDone={() => back(`/play/${track}/${unit.id}`)} />;
  }
  if (unit && concept && rest[3] === 'check') {
    return <Checks key={`${concept.id}-check`} title={concept.title} area={track} mode="lesson" concept={concept} questions={pickChecks(state, concept)} onDone={() => back(`/play/${track}/${unit.id}/${concept.id}`)} />;
  }

  const info = trackOf(track);
  const need = needs.find((n) => n.track === track);
  const gaps = startingPoint().gaps;
  const stated = [...new Set(units.flatMap((u) => u.concepts.map((c) => focusOf(c.id, u.id))).filter((f) => f !== undefined).map((f) => focusStatement(f, gaps)))];
  // The unit that stands open: the one in the address, else the first with something still lacked.
  const open = unit ?? units.find((u) => u.concepts.some((c) => !state.concepts[c.id]?.completed && standing(state, c, u).kind !== 'have')) ?? units[0];

  return (
    <Page className="play">
      <div data-track={track} className="trackpick">
        <Pick options={TRACKS.map((t) => ({ id: t.id, label: t.short, track: t.id }))} value={track} onChange={(id) => go(`/play/${id}`, { replace: true })} label="Tracks" />
      </div>

      <header className="play__head" data-track={track}>
        <h1 className="t-display">{info.title}</h1>
        <p className="play__standing">
          <span className="t-figure">{percent(trackMastery(state, UNITS, track))}</span>
          <span className="t-label">ready</span>
        </p>
        {need && (
          <p className="t-quiet">
            {plural(need.lacking, 'idea')} lacking, {need.shaky} shaky, {need.have} already yours.
            {track !== 'companies' && need.weight > 0 ? ` ${percent(need.weight)} of the loops you are aiming at.` : ''}
          </p>
        )}
        {/* What the starting assessment says is lacked here, in its own words. */}
        {stated.map((line) => (
          <p key={line} className="t-label play__stated selectable">{line}</p>
        ))}
      </header>

      <div className="units" data-track={track}>
        {units.map((u) => (
          <UnitBlock key={u.id} unit={u} open={u.id === open?.id} games={games} onOpen={() => go(`/play/${track}/${u.id}`, { replace: true })} />
        ))}
      </div>

      <Sheet open={!!concept} onClose={() => go(`/play/${track}/${unit?.id ?? ''}`, { replace: true })} title={concept?.title ?? ''}>
        {unit && concept && <ConceptSheet unit={unit} concept={concept} games={games.filter((g) => g.concepts.includes(concept.id))} />}
      </Sheet>
    </Page>
  );
}

function UnitBlock({ unit, open, games, onOpen }: { unit: Unit; open: boolean; games: GameDef[]; onOpen: () => void }) {
  const { go } = useRoute();
  const state = useLearner((s) => s.state);
  const [showHad, setShowHad] = useState(false);
  const ideas = unit.concepts.map((concept) => ({ concept, st: standing(state, concept, unit), done: !!state.concepts[concept.id]?.completed }));
  // What is already had, and not yet shown here, is folded away: the list is what is left to build.
  const had = ideas.filter((i) => i.st.kind === 'have' && !i.done);
  const shown = ideas.filter((i) => showHad || !(i.st.kind === 'have' && !i.done));
  const left = ideas.filter((i) => !i.done && i.st.kind !== 'have').length;
  const crowned = state.crowns[unit.id] !== undefined;
  return (
    <section className="unit" data-open={open ? '' : undefined}>
      <button type="button" className="unit__head" onClick={onOpen} aria-expanded={open}>
        <span className="unit__title t-head">{unit.title}</span>
        <span className="t-label unit__count">{left === 0 ? 'nothing lacking' : `${left} to build`}</span>
        <span className="rod unit__rod">
          {ideas.map((i) => (
            <Bead key={i.concept.id} d={1.125} state={i.done ? undefined : i.st.kind === 'have' ? 'dim' : 'seat'} />
          ))}
          <span className="unit__mastery t-label">{percent(unitMastery(state, unit))}</span>
        </span>
      </button>
      {open && (
        <ul className="unit__ideas">
          {shown.map((i) => (
            <Idea key={i.concept.id} unit={unit} concept={i.concept} st={i.st} games={games.filter((g) => g.concepts.includes(i.concept.id))} waiting={waiting().filter((w) => w.concepts.includes(i.concept.id))} />
          ))}
          {had.length > 0 && (
            <li className="idea">
              <button type="button" className="idea__fold" onClick={() => setShowHad(!showHad)} aria-expanded={showHad}>
                <Bead d={1.75} state="dim">{had.length}</Bead>
                <span className="t-label">{showHad ? 'Fold away what you already have' : `${plural(had.length, 'idea')} here you already have`}</span>
              </button>
            </li>
          )}
          {unit.boss.length > 0 && (
            <li className="idea">
              <button type="button" className="idea__open" onClick={() => go(`/play/${unit.track}/${unit.id}/challenge`)}>
                <Bead d={1.75} state={crowned ? undefined : 'seat'}>{crowned && <Icon name="check" size={1} />}</Bead>
                <span className="idea__text">
                  <span className="idea__title">Unit challenge</span>
                  <span className="t-label">{plural(unit.boss.length, 'harder question')} on the whole unit</span>
                </span>
              </button>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

function Idea({ unit, concept, st, games, waiting }: { unit: Unit; concept: Concept; st: Standing; games: GameDef[]; waiting: PlannedGame[] }) {
  const { go } = useRoute();
  const state = useLearner((s) => s.state);
  const done = state.concepts[concept.id]?.completed;
  const gaps = startingPoint().gaps;
  return (
    <li className="idea" data-kind={st.kind}>
      <button type="button" className="idea__open" onClick={() => go(`/play/${unit.track}/${unit.id}/${concept.id}`)}>
        <Bead d={1.75} state={done ? undefined : st.kind === 'have' ? 'dim' : 'seat'}>{done && <Icon name="check" size={1} />}</Bead>
        <span className="idea__text">
          <span className="idea__title">{concept.title}</span>
          <span className="t-label idea__hook">
            <span className="idea__kind">{KIND_WORD[st.kind]}.</span> {st.basis === 'gap' || st.basis === 'track' ? concept.hook : evidence(st, gaps)}
          </span>
        </span>
        <Icon name="next" size={1} />
      </button>
      {(games.length > 0 || waiting.length > 0) && (
        <div className="idea__games">
          {games.map((g) => {
            const p = gameProgress(state, g);
            return (
              <button key={g.id} type="button" className="gamekey" onClick={() => go(`/game/${g.id}`)}>
                <Icon name="play" size={0.875} />
                <span className="gamekey__name">{g.title}</span>
                <span className="gamekey__marks">
                  {p.marks.map((m, i) => (
                    <i key={i} data-marks={m} />
                  ))}
                </span>
                <span className="t-label">{minutes(g.minutes)}</span>
              </button>
            );
          })}
          {waiting.map((w) => (
            <span key={w.id} className="gamekey gamekey--waiting" title={w.pitch}>
              <span className="gamekey__name">{w.title}</span>
              <span className="t-label">not built yet</span>
            </span>
          ))}
        </div>
      )}
    </li>
  );
}
