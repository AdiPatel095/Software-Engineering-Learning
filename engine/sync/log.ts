// Event log shared by the phone, the web app and the SEL server. Pure: no React, no storage.
//
// Every device appends envelopes to its own copy of the log and pushes them to the server, which
// stores them once (by id) and hands out a monotonically increasing `seq` as the pull cursor.
// Learner state is always `replay(sortLog(log))`, so devices converge no matter the order events
// arrived in.

import type { Event } from '../learner/model.ts';

export type Envelope = {
  /** Globally unique: `${device}-${counter}-${random}`. */
  id: string;
  device: string;
  /** Client time of the event (ms). Ordering key for replay. */
  at: number;
  e: Event;
  /** Server sequence number, set once the server has stored it. */
  seq?: number;
};

export const compareEnvelopes = (a: Envelope, b: Envelope) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function sortLog(log: Envelope[]) {
  return [...log].sort(compareEnvelopes);
}

/**
 * Merge incoming envelopes into a sorted log. Returns the new log and whether a full replay is
 * needed (something arrived that sorts before the newest event we had already applied).
 */
export function mergeLog(log: Envelope[], incoming: Envelope[]) {
  const byId = new Map(log.map((x) => [x.id, x]));
  const added: Envelope[] = [];
  for (const x of incoming) {
    const have = byId.get(x.id);
    if (have) {
      if (x.seq !== undefined && have.seq === undefined) byId.set(x.id, { ...have, seq: x.seq });
      continue;
    }
    byId.set(x.id, x);
    added.push(x);
  }
  const merged = sortLog([...byId.values()]);
  const last = log.length ? log[log.length - 1] : null;
  const replayNeeded = !!last && added.some((x) => compareEnvelopes(x, last) < 0);
  return { log: merged, added: sortLog(added), replayNeeded };
}

let counter = 0;
export function envelope(device: string, e: Event, at: number): Envelope {
  counter = (counter + 1) % 1_000_000;
  return { id: `${device}-${at.toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 8)}`, device, at, e };
}

export function newDeviceId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}
