// One idea, opened: where it showed in the learner's own work, the ways in the chooser recommends, the games
// that teach it, its notes in the ways it can be explained (the one that has worked best for this learner
// first), its questions and the other ways it supports, and the scripts to say aloud.

import { createElement, Fragment, useEffect, useMemo, useState } from '../../ui/view.ts';

import { useRoute } from '../../app/router.ts';
import { evidence, KIND_WORD } from '../../core/because.ts';
import { content, startingPoint } from '../../core/content.ts';
import { LENS_INFO, lensesOf, rankLenses, WAY_INFO, type Concept, type Lens, type Unit, type Way } from '../../core/engine.ts';
import { available, writes } from '../../core/forms.ts';
import { standing } from '../../core/need.ts';
import { inOrder } from '../../core/next.ts';
import { gameProgress } from '../../core/play.ts';
import { wayPath, waysFor } from '../../core/ways.ts';
import { warm } from '../../data/problems.ts';
import { useLearner } from '../../data/store.ts';
import { GAMES } from '../../games/registry.ts';
import type { GameDef } from '../../games/types.ts';
import { minutes, percent, plural } from '../../ui/format.ts';
import { Bead, Code, Icon, Marks, Pick, Press } from '../../ui/kit.tsx';

/** The other ways an idea can be worked, as keys beside its questions. */
const KEY_WAYS: Way[] = ['recall', 'fault', 'rebuild', 'call'];

/** "what was missing" as a sentence: a capital first, a full stop last. */
const sentence = (x: string) => {
  const t = x.trim();
  const up = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.?"]$/.test(up) ? up : `${up}.`;
};

export function ConceptSheet({ unit, concept, games }: { unit: Unit; concept: Concept; games: GameDef[] }) {
  const { go } = useRoute();
  const state = useLearner((s) => s.state);
  const dispatch = useLearner((s) => s.dispatch);
  // The order is fixed when the sheet opens, so the tabs do not shuffle while reading.
  const lenses = useMemo(() => rankLenses(useLearner.getState().state, lensesOf(concept)), [concept]);
  const [lens, setLens] = useState<Lens>(lenses[0]);
  const [clicked, setClicked] = useState<Lens[]>([]);
  const [seen, setSeen] = useState<Lens[]>([]);

  // Showing a way of explaining counts as evidence about it, once per visit.
  useEffect(() => {
    if (!lens || seen.includes(lens)) return;
    setSeen((s) => [...s, lens]);
    dispatch({ type: 'lensShown', lens });
  }, [lens, seen, dispatch]);

  const note = lens ? concept.explain[lens] : undefined;
  const st = state.concepts[concept.id];
  const stands = standing(state, concept, unit);
  const now = useLearner((s) => s.now);
  const { UNITS } = content();
  const ordered = useMemo(() => inOrder(GAMES, UNITS), [UNITS]);
  const plan = useMemo(() => waysFor(state, concept, unit, ordered, now), [state, concept, unit, ordered, now]);
  const can = available(concept, GAMES);
  const best = state.ideas?.[concept.id]?.by ?? {};

  // Keeps a new problem ready on the server for the rebuild key, once per visit.
  const keepsReady = can.includes('rebuild') && writes(concept, unit.track);
  useEffect(() => {
    if (keepsReady) warm(concept.id);
  }, [concept.id]);

  return (
    <div className="sheetcol" data-track={unit.track}>
      <p className="t-quiet selectable">{concept.hook}</p>

      {/* Why this idea is, or is not, in the learner's plan. */}
      <p className="stands selectable" data-kind={stands.kind}>
        <span className="stands__kind">{KIND_WORD[stands.kind]}.</span>{' '}
        {stands.basis === 'chats' ? 'From your own messages.' : evidence(stands, startingPoint().gaps, true)}
      </p>

      {stands.anchor !== null && (
        <section className="ownwork selectable">
          <h3 className="t-label">From your own work</h3>
          <p>{stands.anchor}</p>
          {stands.gap !== null && (
            <>
              <h3 className="t-label ownwork__then">What was missing then</h3>
              <p>{sentence(stands.gap)}</p>
            </>
          )}
          {stands.said !== null && <p className="t-quiet ownwork__said">“{stands.said}”</p>}
        </section>
      )}

      <section className="waysin">
        <h3 className="t-head">Ways in</h3>
        <p className="t-quiet">{plan.why}</p>
        <ul>
          {plan.options.map((o, i) => (
            <li key={o.way}>
              <button type="button" className="wayrow" data-way={o.way} onClick={() => go(o.path)}>
                {i === 0 ? (
                  <Bead d={2.25}>
                    <Icon name="play" size={1} />
                  </Bead>
                ) : (
                  <Bead d={2.25} state="seat" />
                )}
                <span className="wayrow__text">
                  <span className="wayrow__label">{WAY_INFO[o.way].label}</span>
                  <span className="t-label">{o.because}</span>
                </span>
                {best[o.way] !== undefined && <span className="t-label wayrow__best">best {percent(best[o.way]!)}</span>}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {games.length > 0 && (
        <div className="sheetcol__games">
          {games.map((g) => {
            const p = gameProgress(state, g);
            return (
              <button key={g.id} type="button" className="piece piece--small" onClick={() => go(`/game/${g.id}`)}>
                <Bead className="piece__bead">
                  <Icon name="play" size={1.25} />
                </Bead>
                <span className="piece__text">
                  <span className="t-head">{g.title}</span>
                  <span className="t-quiet">{g.pitch}</span>
                  <span className="piece__facts">
                    <span className="t-label">{minutes(g.minutes)}</span>
                    <span className="t-label">
                      {p.solved} of {p.total} levels
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
          {games.some((g) => gameProgress(state, g).solved === 0) && (
            <div className="sheetcol__prove">
              {games
                .filter((g) => gameProgress(state, g).solved === 0)
                .map((g) => (
                  <Press key={g.id} kind="quiet" size="small" onClick={() => go(`/game/${g.id}/prove`)}>
                    Already have this? Prove it on the last level of {g.title}
                  </Press>
                ))}
            </div>
          )}
        </div>
      )}

      {note && (
        <section className="notes">
          {lenses.length > 1 && <Pick options={lenses.map((l) => ({ id: l, label: LENS_INFO[l].label }))} value={lens} onChange={setLens} label="Ways to explain it" />}
          <div className="notes__body selectable">
            {note.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            {note.formula && <Code>{note.formula}</Code>}
            {note.code && <Code>{note.code}</Code>}
            {note.takeaway && <p className="notes__takeaway">{note.takeaway}</p>}
          </div>
          <Press
            kind="quiet"
            size="small"
            icon={clicked.includes(lens) ? 'check' : undefined}
            disabled={clicked.includes(lens)}
            onClick={() => {
              setClicked((c) => [...c, lens]);
              dispatch({ type: 'lensClicked', lens });
            }}
          >
            {clicked.includes(lens) ? 'Noted' : 'This way made it click'}
          </Press>
        </section>
      )}

      <section className="sheetcol__keys">
        {concept.checks.length > 0 && (
          <Press kind="hue" onClick={() => go(`/play/${unit.track}/${unit.id}/${concept.id}/check`)}>
            {st?.completed ? 'Answer its questions again' : `Answer ${plural(Math.min(3, concept.checks.length), 'question')}`}
          </Press>
        )}
        {st?.completed && <Marks n={st.stars} />}
        {KEY_WAYS.filter((w) => can.includes(w)).map((w) => (
          <Press key={w} kind="quiet" data-way={w} onClick={() => go(wayPath(state, w, concept, unit, ordered, now))}>
            {WAY_INFO[w].label}
          </Press>
        ))}
      </section>

      {(concept.rehearse?.length ?? 0) > 0 && (
        <section className="sheetcol__say">
          <h3 className="t-head">Say it aloud</h3>
          <ul>
            {concept.rehearse!.map((r) => (
              <li key={r.id}>
                <button type="button" className="sayrow" onClick={() => go(`/speak/${r.id}`)}>
                  <Icon name="mic" />
                  <span>{r.prompt}</span>
                  <span className="t-label">{minutes(r.seconds / 60)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
