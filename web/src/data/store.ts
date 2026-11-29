// The learner's record on this device. State is never edited: every change is an event appended to a log,
// and the state is the fold of that log (`replay`). The log syncs with the SEL server, so the
// phone, the laptop and a browser converge whatever order events arrive in.

import { create } from '../ui/store.ts';

import {
  apply,
  compareEnvelopes,
  dayKey,
  envelope,
  initialState,
  mergeLog,
  newDeviceId,
  replay,
  sortLog,
  type Area,
  type Envelope,
  type Event,
  type LearnerState,
} from '../core/engine.ts';
import { api, DRY, INSTALLED } from './api.ts';
import { kv } from './kv.ts';

const LOG_KEY = 'sel.log.v1';
const META_KEY = 'sel.meta.v1';

/** `settled` turns true once the first sync attempt has finished, whether or not it reached the server. */
export type SyncStatus = { state: 'idle' | 'syncing' | 'error'; message?: string; lastOk?: number; settled: boolean };

type Store = {
  ready: boolean;
  state: LearnerState;
  sync: SyncStatus;
  device: string;
  /** The time, refreshed twice a minute: what is due and how long until an interview read from it. */
  now: number;
  dispatch: (e: Event) => LearnerState;
  syncNow: () => Promise<void>;
};

let log: Envelope[] = [];
let meta = { device: '', cursor: 0 };
let syncing = false;

// Study time counts only while the page is visible and was touched in the last two minutes.
const TICK_MS = 15_000;
const IDLE_MS = 120_000;
const FLUSH_MS = 60_000;
const SYNC_MS = 20_000;
let area: Area = 'other';
let lastPoke = Date.now();
let pending: Partial<Record<Area, number>> = {};

let saveTimer: ReturnType<typeof setTimeout> | undefined;
function save() {
  void kv.set(LOG_KEY, JSON.stringify(log));
  void kv.set(META_KEY, JSON.stringify(meta));
}
function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 400);
}

export const useLearner = create<Store>((set, get) => ({
  ready: false,
  state: initialState(),
  sync: { state: 'idle', settled: false },
  device: '',
  now: Date.now(),

  dispatch(e) {
    const now = Date.now();
    const env = envelope(meta.device || 'local', e, now);
    const last = log[log.length - 1];
    let state: LearnerState;
    if (!last || compareEnvelopes(last, env) <= 0) {
      log = [...log, env];
      state = apply(get().state, e, now);
    } else {
      // An event pulled from a device whose clock runs ahead sorts after this one: insert in order and
      // replay, so every device folds the same sequence.
      log = sortLog([...log, env]);
      state = replay(log);
    }
    set({ state, now });
    saveSoon();
    return state;
  },

  async syncNow() {
    if (syncing) return;
    syncing = true;
    set((s) => ({ sync: { ...s.sync, state: 'syncing' } }));
    try {
      if (!DRY) {
        const unsent = log.filter((x) => x.seq === undefined);
        for (let i = 0; i < unsent.length; i += 500) await api('/api/events', { body: { events: unsent.slice(i, i + 500) } });
      }
      let more = true;
      let cursor = meta.cursor;
      let state = get().state;
      let changed = false;
      let full = false;
      while (more) {
        const res = await api<{ events: Envelope[]; cursor: number; more: boolean }>(`/api/events?after=${cursor}&limit=2000`);
        const merged = mergeLog(log, res.events);
        if (merged.added.length) changed = true;
        full ||= merged.replayNeeded;
        if (!merged.replayNeeded) for (const x of merged.added) state = apply(state, x.e, x.at);
        log = merged.log;
        cursor = res.cursor;
        more = res.more;
      }
      if (full) state = replay(log);
      meta = { ...meta, cursor };
      if (changed) set({ state });
      save();
      set({ sync: { state: 'idle', lastOk: Date.now(), settled: true } });
    } catch (err) {
      set((s) => ({ sync: { ...s.sync, state: 'error', message: (err as Error).message, settled: true } }));
    } finally {
      syncing = false;
    }
  },
}));

function flushTime() {
  if (DRY) return;
  const day = dayKey(Date.now());
  for (const [a, ms] of Object.entries(pending)) {
    const seconds = Math.round((ms ?? 0) / 1000);
    if (seconds >= 1) useLearner.getState().dispatch({ type: 'time', day, area: a as Area, seconds });
  }
  pending = {};
}

/** Which area the screen in view counts study time toward. */
export function setStudyArea(a: Area) {
  if (area === a) return;
  flushTime();
  area = a;
}

/** Reads the log kept on this device, then starts the clocks: study time, sync, and `now`. */
let loading: Promise<void> | null = null;
export function loadLearner() {
  return (loading ??= load());
}

async function load() {
  let saved: Envelope[] = [];
  try {
    const [rawLog, rawMeta] = await Promise.all([kv.get(LOG_KEY), kv.get(META_KEY)]);
    saved = rawLog ? JSON.parse(rawLog) : [];
    const m = rawMeta ? JSON.parse(rawMeta) : {};
    meta = { device: m.device ?? newDeviceId(INSTALLED ? 'app' : 'web'), cursor: m.cursor ?? 0 };
  } catch {
    meta = { device: newDeviceId(INSTALLED ? 'app' : 'web'), cursor: 0 };
  }
  log = sortLog(saved);
  useLearner.setState({ state: replay(log), device: meta.device, ready: true });

  const { syncNow } = useLearner.getState();
  const poke = () => (lastPoke = Date.now());
  for (const type of ['pointerdown', 'keydown', 'wheel', 'pointermove'] as const) window.addEventListener(type, poke, { passive: true });
  setInterval(() => {
    if (document.visibilityState !== 'visible' || Date.now() - lastPoke > IDLE_MS) return;
    pending[area] = (pending[area] ?? 0) + TICK_MS;
  }, TICK_MS);
  setInterval(flushTime, FLUSH_MS);
  setInterval(() => void syncNow(), SYNC_MS);
  setInterval(() => useLearner.setState({ now: Date.now() }), 30_000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') lastPoke = Date.now();
    else {
      flushTime();
      save();
    }
    void syncNow();
  });
  window.addEventListener('pagehide', () => {
    flushTime();
    save();
  });
  // The first screen never waits on the network: what is on the device shows at once, the server's copy follows.
  void syncNow();
}

/** For Settings: how much is kept here and what still waits to reach the server. */
export const logFacts = () => ({ events: log.length, unsent: log.filter((x) => x.seq === undefined).length });

/** Forget what this device holds and read everything again from the server. */
export async function rereadFromServer() {
  log = [];
  meta = { ...meta, cursor: 0 };
  useLearner.setState({ state: initialState() });
  save();
  await useLearner.getState().syncNow();
}
