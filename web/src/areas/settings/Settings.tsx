// Settings: who you are aiming at and by when, how many minutes a day, sound, and the line to the server.

import { createElement, Fragment, useEffect, useState } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { Page } from '../../app/Frame.tsx';
import { useRoute } from '../../app/router.ts';
import { COMPANIES, companyOf, STAGES, type CompanyId, type Level, type Stage, type Target } from '../../core/engine.ts';
import { api, DRY, INSTALLED } from '../../data/api.ts';
import { applyUpdate, useBuild } from '../../app/offline.ts';
import { logFacts, rereadFromServer, setStudyArea, useLearner } from '../../data/store.ts';
import { feel } from '../../ui/feel.ts';
import { dayAndTime, minutes } from '../../ui/format.ts';
import { Icon, Pick, Press, Tally } from '../../ui/kit.tsx';

css('areas/settings/settings.css');

const LEVELS: { id: Level; label: string }[] = [
  { id: 'entry', label: 'Entry' },
  { id: 'mid', label: 'Mid' },
  { id: 'senior', label: 'Senior' },
];

export default function Settings() {
  setStudyArea('other');
  const { back } = useRoute();
  const state = useLearner((s) => s.state);
  const dispatch = useLearner((s) => s.dispatch);
  const sync = useLearner((s) => s.sync);
  const syncNow = useLearner((s) => s.syncNow);
  const device = useLearner((s) => s.device);
  const [name, setName] = useState(state.profile.name);
  const [muted, setMuted] = useState(feel.muted);
  const [adding, setAdding] = useState<CompanyId>('amazon');
  const [pairing, setPairing] = useState<{ token: string; urls: string[] } | null>(null);
  const [t3, setT3] = useState<{ running: boolean; connected: boolean } | null>(null);
  const [rereading, setRereading] = useState(false);
  // Installed on a home screen or in the Dock: which build this is, and whether a newer one is ready.
  const build = useBuild((b) => (INSTALLED ? b : null));
  const facts = logFacts();

  useEffect(() => {
    // Only the server's own machine is told how other devices pair; everywhere else this is refused, and that is fine.
    api<{ token: string; urls: string[] }>('/api/pairing').then(setPairing, () => setPairing(null));
    api<{ running: boolean; connected: boolean }>('/api/tutor/status').then(setT3, () => setT3(null));
  }, []);

  const targets = Object.values(state.targets).sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));
  const goal = state.profile.dailyMinutes;
  const save = (t: Target) => dispatch({ type: 'target', target: t });

  return (
    <Page className="settings">
      <header className="settings__head">
        <button type="button" className="key settings__back" onClick={() => back('/')} aria-label="Back">
          <Icon name="back" />
        </button>
        <h1 className="t-display">Settings</h1>
      </header>

      <section className="settings__part">
        <h2 className="t-head">Aiming at</h2>
        <ul className="aims">
          {targets.map((t) => (
            <li key={t.id} className="aim">
              <p className="aim__name">
                <span className="t-title">{companyOf(t.company).name}</span>
                <button type="button" className="key" onClick={() => dispatch({ type: 'targetRemove', id: t.id })} aria-label={`Remove ${companyOf(t.company).name}`}>
                  <Icon name="trash" />
                </button>
              </p>
              <label className="field">
                <span>Role</span>
                <input className="input" defaultValue={t.role} onBlur={(e) => e.target.value !== t.role && save({ ...t, role: e.target.value })} />
              </label>
              <label className="field">
                <span>Interview day</span>
                <input className="input" type="date" value={t.date ?? ''} onChange={(e) => save({ ...t, date: e.target.value || null })} />
              </label>
              <label className="field">
                <span>Stage</span>
                <select className="input" value={t.stage} onChange={(e) => save({ ...t, stage: e.target.value as Stage })}>
                  {STAGES.map((s) => (
                    <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>
                  ))}
                </select>
              </label>
            </li>
          ))}
        </ul>
        <div className="settings__row">
          <select className="input" value={adding} onChange={(e) => setAdding(e.target.value as CompanyId)} aria-label="Company to add">
            {COMPANIES.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <Press
            kind="quiet"
            icon="plus"
            onClick={() => save({ id: state.targets[`t-${adding}`] ? `t-${adding}-${Date.now().toString(36)}` : `t-${adding}`, company: adding, role: 'Software Engineer', date: null, stage: 'researching', notes: '' })}
          >
            Add
          </Press>
        </div>
      </section>

      <section className="settings__part">
        <h2 className="t-head">Minutes a day</h2>
        <p className="settings__goal">
          <span className="t-figure">{goal}</span>
          <span className="t-label">{minutes(goal)} of study counts the day</span>
        </p>
        <Tally total={24} count={Math.round(goal / 5)} d={1.125} label={`${goal} minutes`} />
        <div className="settings__row">
          <Press kind="quiet" onClick={() => dispatch({ type: 'settings', dailyMinutes: Math.max(10, goal - 5) })} disabled={goal <= 10}>Five fewer</Press>
          <Press kind="quiet" onClick={() => dispatch({ type: 'settings', dailyMinutes: Math.min(120, goal + 5) })} disabled={goal >= 120}>Five more</Press>
        </div>
      </section>

      <section className="settings__part">
        <h2 className="t-head">You</h2>
        <label className="field">
          <span>Name</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== state.profile.name && dispatch({ type: 'settings', name: name.trim() })} />
        </label>
        <div className="field">
          <span>The bar you are preparing for</span>
          <Pick options={LEVELS} value={state.profile.level} onChange={(level) => dispatch({ type: 'settings', level })} label="Level" />
        </div>
      </section>

      <section className="settings__part">
        <h2 className="t-head">Sound</h2>
        <Press
          kind="quiet"
          icon={muted ? 'mute' : 'sound'}
          onClick={() => {
            feel.mute(!muted);
            setMuted(!muted);
            if (muted) feel.bead(4, 8);
          }}
        >
          {muted ? 'Sound is off' : 'Sound is on'}
        </Press>
      </section>

      <section className="settings__part">
        <h2 className="t-head">The server</h2>
        <p className={sync.state === 'error' ? 'settings__bad' : 't-quiet'}>
          {DRY
            ? 'Dry run: nothing is sent or kept.'
            : sync.state === 'error'
              ? `Not reaching it: ${sync.message ?? 'no answer'}.`
              : sync.lastOk
                ? `In step as of ${dayAndTime(sync.lastOk)}.`
                : 'Syncing.'}
        </p>
        <p className="t-label selectable">
          {facts.events.toLocaleString('en-US')} events here, {facts.unsent} still to send. This device is {device}
          {INSTALLED ? ', the app' : ', a browser'}.
        </p>
        <div className="settings__row">
          <Press kind="quiet" onClick={() => void syncNow()}>Sync now</Press>
          <Press
            kind="quiet"
            disabled={rereading || facts.unsent > 0}
            onClick={async () => {
              setRereading(true);
              await rereadFromServer();
              setRereading(false);
            }}
          >
            {rereading ? 'Reading' : 'Read everything again'}
          </Press>
        </div>
        {t3 && <p className="t-quiet">{!t3.running ? 'T3 Code is not running, so the tutor is off.' : t3.connected ? 'The tutor is connected through T3 Code.' : 'T3 Code is running but SEL is not connected to it.'}</p>}
        {build?.build && (
          <p className="t-label selectable">
            SEL build {build.build}.
          </p>
        )}
        {build?.waiting && (
          <Press kind="hue" onClick={applyUpdate}>
            Install build {build.waiting}
          </Press>
        )}
        {pairing && (
          <div className="settings__pair">
            <h3 className="t-label">To open SEL in a browser on another device, visit one of these once</h3>
            {pairing.urls.map((u) => (
              <p key={u} className="t-code selectable">{`${u}/pair?token=${pairing.token}`}</p>
            ))}
          </div>
        )}
      </section>
    </Page>
  );
}
