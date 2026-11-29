// Speak: the scripts that have to come out of your mouth. `/speak` lists them by track, the due ones first;
// `/speak/<id>` runs one: the interviewer's line, a clock made of beads (one every ten seconds), then the
// beats a strong answer hits for you to tick, then the model answer.

import { createElement, Fragment, useEffect, useMemo, useRef, useState } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { Page } from '../../app/Frame.tsx';
import { useRoute } from '../../app/router.ts';
import { content } from '../../core/content.ts';
import { dueRehearsals, trackOf, TRACKS, type Rehearsal, type TrackId } from '../../core/engine.ts';
import { setStudyArea, useLearner } from '../../data/store.ts';
import { feel } from '../../ui/feel.ts';
import { minutes, plural } from '../../ui/format.ts';
import { Bead, Icon, Marks, Pick, Press, Tally } from '../../ui/kit.tsx';

css('areas/speak/speak.css');

const TRACK_KEY = 'sel.speak.track';

/** How well a script has gone at its best: three marks for most beats hit, two for half. */
const marksOf = (best: number, attempts: number) => (attempts === 0 ? 0 : best >= 0.8 ? 3 : best >= 0.5 ? 2 : 1);

export default function Speak() {
  const { rest, go, back } = useRoute();
  const state = useLearner((s) => s.state);
  const now = useLearner((s) => s.now);
  const { ALL_REHEARSALS, findRehearsal, findUnit } = content();
  setStudyArea('practice');

  const due = useMemo(() => dueRehearsals(state, now).filter((id) => findRehearsal(id)), [state, now, findRehearsal]);
  const byTrack = useMemo(() => {
    const out = new Map<TrackId, typeof ALL_REHEARSALS>();
    for (const r of ALL_REHEARSALS) {
      const track = findUnit(r.unitId)!.track;
      out.set(track, [...(out.get(track) ?? []), r]);
    }
    return out;
  }, [ALL_REHEARSALS, findUnit]);
  const tracks = TRACKS.filter((t) => byTrack.has(t.id));

  const [track, setTrack] = useState<TrackId>(() => {
    try {
      const saved = localStorage.getItem(TRACK_KEY) as TrackId | null;
      if (saved && byTrack.has(saved)) return saved;
    } catch {
      // Private browsing.
    }
    return tracks[0]?.id ?? 'behavioral';
  });

  const one = rest[0] ? findRehearsal(rest[0]) : undefined;
  if (one) {
    const track = findUnit(one.unitId)!.track;
    // After a due script, the next due one follows; otherwise back to the list.
    const next = due.find((id) => id !== one.rehearsal.id);
    return <Say key={one.rehearsal.id} script={one.rehearsal} conceptId={one.conceptId} track={track} onLeave={() => back('/speak')} onDone={() => (due.includes(one.rehearsal.id) && next ? go(`/speak/${next}`, { replace: true }) : back('/speak'))} />;
  }

  const rows = byTrack.get(track) ?? [];
  const units = [...new Set(rows.map((r) => r.unitId))];
  const said = ALL_REHEARSALS.filter((r) => state.rehearsals[r.rehearsal.id]?.attempts).length;

  return (
    <Page className="speak">
      <header className="speak__head">
        <h1 className="t-display">Speak</h1>
        <p className="t-quiet">
          {said} of {ALL_REHEARSALS.length} scripts said aloud.{due.length > 0 ? ` ${plural(due.length, 'is', 'are')} due to be said again.` : ''}
        </p>
      </header>

      {due.length > 0 && (
        <button type="button" className="piece" data-track="behavioral" onClick={() => go(`/speak/${due[0]}`)}>
          <Bead className="piece__bead">
            <Icon name="mic" size={1.75} />
          </Bead>
          <span className="piece__text">
            <span className="t-title">Say the {plural(due.length, 'script')} that {due.length === 1 ? 'is' : 'are'} due</span>
            <span className="t-quiet">{findRehearsal(due[0])!.rehearsal.prompt}</span>
          </span>
        </button>
      )}

      <div data-track={track} className="trackpick">
        <Pick
          options={tracks.map((t) => ({ id: t.id, label: t.short, track: t.id }))}
          value={track}
          onChange={(id) => {
            setTrack(id);
            try {
              localStorage.setItem(TRACK_KEY, id);
            } catch {
              // Private browsing.
            }
          }}
          label="Tracks"
        />
      </div>

      <div className="scripts" data-track={track}>
        {units.map((unitId) => (
          <section key={unitId} className="scripts__unit">
            <h2 className="t-head">{findUnit(unitId)!.title}</h2>
            <ul>
              {rows
                .filter((r) => r.unitId === unitId)
                .map(({ rehearsal: r }) => {
                  const st = state.rehearsals[r.id];
                  return (
                    <li key={r.id}>
                      <button type="button" className="script" onClick={() => go(`/speak/${r.id}`)}>
                        <Bead d={1.75} state={st?.attempts ? undefined : 'seat'}>
                          <Icon name="mic" size={0.9375} />
                        </Bead>
                        <span className="script__prompt">{r.prompt}</span>
                        <span className="script__facts">
                          <span className="t-label">{minutes(r.seconds / 60)}</span>
                          {st?.attempts ? <Marks n={marksOf(st.best, st.attempts)} /> : null}
                          {due.includes(r.id) && <span className="t-label script__due">due</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </div>
    </Page>
  );
}

type Phase = 'ready' | 'speaking' | 'beats' | 'model';

function Say({ script, conceptId, track, onLeave, onDone }: { script: Rehearsal; conceptId: string; track: TrackId; onLeave: () => void; onDone: () => void }) {
  const dispatch = useLearner((s) => s.dispatch);
  const [phase, setPhase] = useState<Phase>('ready');
  const [elapsed, setElapsed] = useState(0);
  const [hit, setHit] = useState<number[]>([]);
  const started = useRef(0);

  useEffect(() => {
    if (phase !== 'speaking') return;
    started.current = Date.now() - elapsed * 1000;
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - started.current) / 1000)), 250);
    return () => clearInterval(t);
    // `elapsed` only seeds the clock when speaking starts, so it is left out of what restarts it.
  }, [phase]);

  // Every ten seconds a bead crosses; the knock is quiet enough to speak over.
  const tens = Math.floor(elapsed / 10);
  useEffect(() => {
    if (phase === 'speaking' && tens > 0) feel.spend();
  }, [tens, phase]);

  const target = Math.max(1, Math.ceil(script.seconds / 10));
  const clock = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;

  function finish() {
    dispatch({ type: 'rehearse', id: script.id, prompt: script.prompt, hit: hit.length, total: script.outline.length, seconds: elapsed, concept: conceptId });
    feel.win();
    onDone();
  }

  return (
    <div className="say" data-track={track}>
      <header className="say__head">
        <button type="button" className="key" onClick={onLeave} aria-label="Leave">
          <Icon name="back" />
        </button>
        <p className="t-label">{trackOf(track).title}</p>
      </header>

      <div className="say__body">
        <p className="say__prompt selectable">{script.prompt}</p>

        <div className="say__clock">
          <p className="say__time">
            <span className="t-figure">{clock}</span>
            <span className="t-label">of about {minutes(script.seconds / 60)}</span>
          </p>
          <Tally total={target} count={Math.min(target, tens)} over={Math.min(8, Math.max(0, tens - target))} d={1.25} label={`${elapsed} seconds`} />
        </div>

        {phase === 'ready' && (
          <div className="say__keys">
            <Press kind="hue" icon="mic" onClick={() => setPhase('speaking')}>Start, and say it aloud</Press>
            <Press kind="bare" onClick={() => setPhase('model')}>Read the model answer first</Press>
          </div>
        )}

        {phase === 'speaking' && (
          <div className="say__keys">
            <Press onClick={() => setPhase('beats')}>I have finished</Press>
          </div>
        )}

        {(phase === 'beats' || phase === 'model') && (
          <section className="say__beats">
            <h2 className="t-head">Which of these did you say?</h2>
            <ul>
              {script.outline.map((beat, i) => {
                const on = hit.includes(i);
                return (
                  <li key={i}>
                    <button
                      type="button"
                      className="beat"
                      aria-pressed={on}
                      onClick={() => {
                        setHit((h) => (on ? h.filter((x) => x !== i) : [...h, i]));
                        if (!on) feel.bead(i, script.outline.length);
                      }}
                    >
                      <Bead d={1.75} state={on ? undefined : 'seat'}>{on && <Icon name="check" size={1} />}</Bead>
                      <span>{beat}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {phase === 'beats' && (
              <div className="say__keys">
                <Press kind="hue" onClick={finish}>
                  Keep it: {hit.length} of {script.outline.length}
                </Press>
                <Press kind="quiet" onClick={() => setPhase('model')}>See the model answer</Press>
              </div>
            )}
          </section>
        )}

        {phase === 'model' && (
          <section className="say__model selectable">
            <h2 className="t-head">A model answer</h2>
            {script.draft && <p className="t-label">Built from your resume: check that every detail is right before you use it.</p>}
            {script.model.split(/\n+/).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            {script.pitfalls && script.pitfalls.length > 0 && (
              <>
                <h3 className="t-head">What costs points here</h3>
                <ul className="say__list">
                  {script.pitfalls.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </>
            )}
            {script.followUps && script.followUps.length > 0 && (
              <>
                <h3 className="t-head">What they ask next</h3>
                <ul className="say__list">
                  {script.followUps.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </>
            )}
            <div className="say__keys">
              {elapsed > 0 ? (
                <Press kind="hue" onClick={finish}>
                  Keep it: {hit.length} of {script.outline.length}
                </Press>
              ) : (
                <Press kind="hue" icon="mic" onClick={() => setPhase('speaking')}>Now say it aloud</Press>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
