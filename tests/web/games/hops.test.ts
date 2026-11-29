import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/hops/index.ts';
import { IMAGES, LIMIT, arrived, canGo, canOpen, canPut, fetched, go, open, put, route, startFetch, startWalk, stopped, tap, whyNot, type Fetch, type Place, type Visit, type Walk } from '../../../web/src/games/hops/logic.ts';

const PLACES: Place[] = ['cache', 'resolver', 'root', 'tld', 'ns', 'tcp', 'tls', 'lb', 'web', 'app', 'db'];
const VISITS: Visit[] = ['first', 'again', 'badname'];

const follow = (visit: Visit) => route(visit).reduce<Walk>((s, hop) => tap(s, hop.place), startWalk(visit));

test('hops: the order of a cold visit, a warm one and one that dies at the certificate', () => {
  assert.deepEqual(route('first').map((h) => h.place), ['cache', 'resolver', 'root', 'tld', 'ns', 'tcp', 'tls', 'lb', 'web', 'app', 'db']);
  assert.deepEqual(route('again').map((h) => h.place), ['cache', 'lb', 'web', 'app', 'db']);
  assert.deepEqual(route('badname').map((h) => h.place), ['cache', 'resolver', 'root', 'tld', 'ns', 'tcp', 'tls']);
});

test('hops: round trips are the lookups, the handshakes and the request, not the hops inside the site', () => {
  // DNS 4 + TCP 1 + TLS 1 + the request 1; a warm connection pays for the request alone.
  assert.equal(follow('first').trips, 7);
  assert.equal(follow('again').trips, 1);
  assert.equal(follow('badname').trips, 6);
  assert.equal(stopped(follow('badname')), true);
  assert.equal(stopped(follow('first')), false);
});

test('hops: from every point of every walk, one place is right and every other costs a turn and says why', () => {
  for (const visit of VISITS) {
    let s = startWalk(visit);
    for (const hop of route(visit)) {
      for (const place of PLACES) {
        if (place === hop.place) continue;
        const wrong = tap(s, place);
        assert.equal(wrong.ok, false);
        assert.equal(wrong.at, s.at, `${visit}: ${place} does not move the request`);
        assert.equal(wrong.turns, s.turns + 1);
        assert.equal(wrong.trips, s.trips);
        assert.ok(wrong.said.length > 5 && wrong.said.length <= 34 && wrong.said === whyNot(s, place), `${visit}/${hop.place}/${place}: "${wrong.said}"`);
      }
      s = tap(s, hop.place);
      assert.equal(s.ok, true);
    }
    assert.equal(arrived(s), true);
    assert.equal(tap(s, 'cache'), s, 'a finished walk takes no more taps');
  }
});

test('hops: the reasons are the true ones', () => {
  const cold = startWalk('first');
  assert.equal(whyNot(cold, 'tcp'), 'no address to connect to yet');
  assert.equal(whyNot(cold, 'lb'), 'no address yet');
  assert.equal(whyNot(cold, 'root'), 'look in your own cache first');
  assert.equal(whyNot(tap(cold, 'cache'), 'root'), 'your resolver does the asking');
  const named = ['cache', 'resolver', 'root', 'tld', 'ns'].reduce((s, p) => tap(s, p as Place), cold);
  assert.equal(whyNot(named, 'tls'), 'no connection to secure yet');
  assert.equal(whyNot(named, 'lb'), 'no connection yet');
  assert.equal(whyNot(tap(named, 'tcp'), 'lb'), 'not encrypted yet');
  const warm = tap(startWalk('again'), 'cache');
  assert.equal(whyNot(warm, 'resolver'), 'the address is cached');
  assert.equal(whyNot(warm, 'tcp'), 'the connection is still open');
  assert.equal(whyNot(warm, 'tls'), 'the connection is already secure');
  assert.equal(whyNot(warm, 'db'), 'only the app talks to it');
});

/** Every way of spending round trips on the six images, searched: the fewest that bring all six back. */
function fewest(streams: number) {
  const key = (s: Fetch) => `${s.waiting.length}|${s.conns.map((k) => k.shaking).sort().join('')}`;
  let layer = [startFetch(streams)];
  const seen = new Set(layer.map(key));
  for (let turns = 0; turns < 20; turns++) {
    if (layer.some(fetched)) return turns;
    const next: Fetch[] = [];
    for (const s of layer) {
      // Open any number of new connections, send any number of images, let the round trip pass.
      for (let opened = 0, a = s; ; opened++, a = open(a)) {
        const room = a.conns.flatMap((k, c) => (k.shaking === 0 ? Array.from({ length: streams }, () => c) : []));
        for (let sent = 0, b = a; sent <= Math.min(room.length, a.waiting.length); sent++) {
          if (sent > 0) b = put(b, room[sent - 1]);
          if (!canGo(b)) continue;
          const t = go(b);
          if (!seen.has(key(t))) {
            seen.add(key(t));
            next.push(t);
          }
        }
        if (!canOpen(a)) break;
      }
    }
    layer = next;
  }
  return Infinity;
}

test('hops: six images take three round trips on HTTP/1.1 and one on HTTP/2, and nothing does better', () => {
  assert.equal(fewest(1), 3);
  assert.equal(fewest(IMAGES), 1);

  // HTTP/1.1, the par line: three new connections at once, the open one kept busy.
  let s = startFetch(1);
  s = put(open(open(open(s))), 0);
  assert.equal(canPut(s, 0), false, 'one request at a time on a connection');
  assert.equal(canPut(s, 1), false, 'a connection shaking hands carries nothing');
  s = go(s);
  s = go(put(s, 0));
  for (const c of [0, 1, 2, 3]) s = put(s, c);
  s = go(s);
  assert.equal(fetched(s), true);
  assert.equal(s.turns, 3);

  // HTTP/1.1 on the one open connection: a round trip an image.
  let one = startFetch(1);
  while (!fetched(one)) one = go(put(one, 0));
  assert.equal(one.turns, 6);

  // HTTP/2: all six on the open connection.
  let h2 = startFetch(IMAGES);
  for (let i = 0; i < IMAGES; i++) h2 = put(h2, 0);
  assert.equal(go(h2).turns, 1);
  assert.equal(fetched(go(h2)), true);
});

test('hops: connections are limited, and a round trip needs something to carry', () => {
  let s = startFetch(1);
  for (let i = 0; i < 10; i++) s = open(s);
  assert.equal(s.conns.length, LIMIT);
  s = put(s, 0);
  assert.deepEqual(s.conns[0].load, [1]);
  assert.deepEqual(s.waiting, [2, 3, 4, 5, 6]);
  assert.equal(canGo(startFetch(1)), false, 'a round trip with nothing sent and nothing opening does nothing');
});

test('hops: level pars are the true fewest', () => {
  assert.deepEqual(game.levels.map((l) => l.par), [11, 5, 3, 1, 7]);
  for (const l of game.levels) {
    if (l.setup.kind === 'fetch') assert.equal(l.par, fewest(l.setup.streams), l.id);
    else {
      // Only the right place moves the request, so the fewest turns are one for each place on the way.
      assert.equal(l.par, route(l.setup.visit).length, l.id);
      assert.equal(follow(l.setup.visit).turns, l.par, l.id);
    }
  }
});
