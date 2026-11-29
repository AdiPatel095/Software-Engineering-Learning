import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/lossy/index.ts';
import { BEADS, CROSSING, SLACK, canSend, canWait, cost, done, onLine, par, playable, played, send, start, wait, type Setup, type State } from '../../../web/src/games/lossy/logic.ts';

const beads = Array.from({ length: BEADS }, (_, i) => i + 1);
const setupOf = (id: string) => game.levels.find((l) => l.id === id)!.setup;

/** Everything about a position that decides what can still happen. Sends so far are not part of it. */
const key = (s: State) =>
  [
    s.mode === 'call' ? s.turn : 0,
    s.copies.map((c, b) => Math.min(c, (s.plan[b]?.length ?? 0) + 1)).join(''),
    s.line.map((f) => (f ? `${f.bead}${f.fate}` : '-')).join(''),
    s.held.map((h) => `${h.bead}+${h.due - s.turn}`).sort().join(','),
    s.has.map((h) => (h ? 1 : 0)).join(''),
  ].join('|');

/**
 * Every way of playing, searched in order of sends (a wait costs nothing): the lowest cost any finished run
 * has among those of at most `limit` sends. A run's cost is never under its sends, so a result equal to
 * `limit` is the true optimum.
 */
function cheapest(setup: Setup, limit: number) {
  let layer = [start(setup)];
  const seen = new Set(layer.map(key));
  let best = Infinity;
  for (let sends = 0; sends <= limit && layer.length; sends++) {
    for (let i = 0; i < layer.length; i++) {
      const s = layer[i];
      if (done(s)) best = Math.min(best, cost(s));
      else if (canWait(s)) {
        const w = wait(s);
        if (!seen.has(key(w))) {
          seen.add(key(w));
          layer.push(w);
        }
      }
    }
    const next: State[] = [];
    for (const s of layer) {
      for (const b of beads) {
        if (!canSend(s, b)) continue;
        const t = send(s, b);
        if (seen.has(key(t))) continue;
        seen.add(key(t));
        next.push(t);
      }
    }
    layer = next;
  }
  return best;
}

/**
 * A sender that knows only what the board shows: the number the far end says, what is on the line, and
 * what it has sent. It sends each new bead in order, and sends the bead after the acknowledgement again
 * once that bead has been off the line for `patience` turns with the number unmoved.
 */
function sender(setup: Setup, patience: number) {
  let s = start(setup);
  const sentAt: number[] = [];
  for (let guard = 0; !done(s) && guard < 200; guard++) {
    const gap = s.ack + 1;
    const fresh = beads.find((b) => s.copies[b] === 0);
    const lost = s.copies[gap] > 0 && !onLine(s, gap) && s.turn >= sentAt[gap] + CROSSING + patience;
    const pick = lost ? gap : fresh;
    if (pick !== undefined) {
      sentAt[pick] = s.turn + 1;
      s = send(s, pick);
    } else s = wait(s);
  }
  return s;
}

test('lossy: the far end says how far its unbroken run reaches, two turns behind the sender', () => {
  let s = start({ mode: 'stream', plan: {} });
  const said: number[] = [];
  for (const b of beads) {
    assert.equal(canWait(s), false, 'a sender with beads it has never sent keeps sending');
    s = send(s, b);
    said.push(s.ack);
  }
  assert.deepEqual(said, [0, 0, 1, 2, 3, 4, 5, 6]);
  s = wait(wait(s));
  assert.equal(s.ack, 8);
  assert.equal(done(s), true);
  assert.equal(cost(s), 8);
});

test('lossy: a lost bead stalls the number, and the far end keeps what came after it', () => {
  let s = start({ mode: 'stream', plan: { 4: 'x' } });
  for (const b of [1, 2, 3, 4, 5, 6]) s = send(s, b);
  assert.equal(s.ack, 3);
  assert.equal(s.repeats, 1);
  assert.equal(canSend(s, 5), false, 'a bead on the line cannot be sent again');
  assert.equal(canSend(s, 3), false, 'an acknowledged bead is no longer in the tray');
  s = send(s, 4);
  s = send(s, 7);
  assert.equal(s.ack, 3);
  s = send(s, 8);
  assert.equal(s.ack, 6, 'one more copy of 4 and the run jumps past 5 and 6');
  s = wait(wait(s));
  assert.equal(s.ack, 8);
  assert.equal(s.sends, 9);
});

test('lossy: a copy of a bead the far end has is a send wasted', () => {
  let s = start({ mode: 'stream', plan: { 4: 'x' } });
  for (const b of [1, 2, 3, 4, 5, 6, 4, 5]) s = send(s, b);
  s = send(s, 7);
  s = send(s, 8);
  assert.deepEqual(s.again, [5]);
  s = wait(wait(s));
  assert.equal(done(s), true);
  assert.equal(s.sends, 10);
});

test('lossy: every level\'s par is the fewest any way of playing can spend', () => {
  assert.deepEqual(game.levels.map((l) => l.par), [8, 9, 11, 9, 8]);
  for (const l of game.levels) {
    assert.equal(l.par, par(l.setup), l.id);
    assert.equal(l.fair, l.par + 3, l.id);
    assert.equal(cheapest(l.setup, l.par), l.par, `${l.id}: searched`);
    assert.equal(cheapest(l.setup, l.par - 1), Infinity, `${l.id}: nothing finishes for less`);
  }
});

test('lossy: a sender that sees only the acknowledgements reaches par without luck', () => {
  for (const l of game.levels.filter((x) => x.setup.mode === 'stream')) {
    const holds = Object.values(l.setup.plan).some((p) => /[12]/.test(p));
    const s = sender(l.setup, holds ? SLACK : 0);
    assert.equal(done(s), true, l.id);
    assert.equal(s.sends, l.par, l.id);
  }
});

test('lossy: resending everything after the gap, or resending a bead that is only late, costs more', () => {
  // Go back to the gap and send it and everything after it again.
  let s = start(setupOf('one'));
  for (const b of [1, 2, 3, 4, 5, 6, 4, 5, 6, 7, 8]) s = send(s, b);
  while (!done(s)) s = wait(s);
  assert.equal(s.sends, 11);
  // On the line that holds a bead back, the sender that resends at the first repeat wastes one.
  const hasty = sender(setupOf('late'), 0);
  assert.equal(hasty.sends, par(setupOf('late')) + 1);
});

test('lossy: on the line that holds a bead back, three repeats mean lost and fewer do not', () => {
  let s = start(setupOf('late'));
  const said: [number, number][] = [];
  for (const b of beads) {
    s = send(s, b);
    said.push([s.ack, s.repeats]);
  }
  // Bead 2 is two turns late: the number repeats twice and then jumps.
  assert.deepEqual(said.slice(2), [[1, 0], [1, 1], [1, 2], [4, 0], [4, 1], [4, 2]]);
  s = wait(s);
  assert.deepEqual([s.ack, s.repeats], [4, 3], 'bead 5 is lost: a third repeat');
  s = wait(wait(send(s, 5)));
  assert.equal(s.ack, 8);
});

test('lossy: on a call no way of playing gets a lost moment heard, and a second copy always comes too late', () => {
  const setup = setupOf('call');
  assert.equal(playable(setup.plan), 6);
  // Every way of playing, to the turn after which nothing can arrive in time.
  let layer = [start(setup)];
  const seen = new Set(layer.map(key));
  let most = 0;
  while (layer.length) {
    const next: State[] = [];
    for (const s of layer) {
      most = Math.max(most, played(s));
      assert.ok(!s.has[3] && !s.has[6], 'a bead whose first copy was lost is never played');
      if (s.turn > BEADS + CROSSING + SLACK) continue;
      for (const t of [...beads.filter((b) => canSend(s, b)).map((b) => send(s, b)), ...(canWait(s) ? [wait(s)] : [])]) {
        if (seen.has(key(t))) continue;
        seen.add(key(t));
        next.push(t);
      }
    }
    layer = next;
  }
  assert.equal(most, 6);

  // In order, the gaps left alone: eight sends, six moments heard.
  let s = start(setup);
  for (const b of beads) {
    assert.equal(canSend(s, b + 1), false, 'a moment cannot be sent before it is spoken');
    s = send(s, b);
  }
  s = wait(wait(s));
  assert.equal(done(s), true);
  assert.deepEqual([s.sends, played(s), cost(s)], [8, 6, 8]);

  // Sending 3 again the turn its gap shows: it arrives a turn after the far end moved on.
  s = start(setup);
  for (const b of [1, 2, 3, 4, 5]) s = send(s, b);
  assert.equal(s.has[3], false);
  s = send(s, 3);
  s = send(s, 6);
  s = send(s, 7);
  assert.deepEqual(s.late, [3]);
  s = send(s, 8);
  s = wait(wait(s));
  assert.deepEqual([s.sends, played(s), cost(s)], [9, 6, 9]);
});
