import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/storm/index.ts';
import { baseWait, clientsOf, pay, rulesOf, simulate, waitFor, type Key, type Rule, type Service } from '../../../web/src/games/storm/logic.ts';

const storms = game.levels.flatMap((l) => (l.setup.mode === 'storm' ? [{ level: l, sv: l.setup.service }] : []));
const name = (r: Rule) => `${r.wait}${r.jitter ? '+jitter' : ''}${r.breaker ? '+breaker' : ''} cap ${r.cap}`;

/** Every rule on a service with what it costs, cheapest first. */
function ranked(sv: Service) {
  return rulesOf(sv)
    .map((rule) => ({ rule, cost: simulate(sv, rule).cost }))
    .sort((a, b) => a.cost - b.cost);
}

test('storm: three storms of thirty clients, then the payment', () => {
  assert.equal(storms.length, 3);
  for (const { sv } of storms) assert.equal(clientsOf(sv), 30);
  assert.equal(game.levels.at(-1)!.setup.mode, 'pay');
});

test('storm: the par is the cheapest rule of every rule that can be set, and fair is six more', () => {
  for (const { level, sv } of storms) {
    const all = ranked(sv);
    assert.equal(all.length, 3 * 2 * sv.caps.length * (sv.breaker ? 2 : 1), level.id);
    assert.equal(level.par, all[0].cost, level.id);
    assert.equal(level.fair, level.par + 6, level.id);
    assert.ok(level.par > 0, level.id);
  }
});

test('storm: a run obeys the service and the rule, and its cost is what the turns add up to', () => {
  for (const { level, sv } of storms) {
    for (const rule of rulesOf(sv)) {
      const o = simulate(sv, rule);
      const n = clientsOf(sv);
      const tries = Array.from({ length: n }, () => 0);
      const ended = Array.from({ length: n }, () => 0);
      let cost = 0;
      o.turns.forEach((turn, t) => {
        const down = t >= sv.down[0] && t < sv.down[1];
        assert.equal(turn.up, !down);
        if (down) assert.equal(turn.served.length, 0, 'nothing is done while it is down');
        assert.ok(turn.served.length <= sv.capacity, 'never more than it can take');
        assert.equal(turn.served.length + turn.bounced.length, turn.sent.length);
        assert.equal(turn.over, turn.up && turn.sent.length > sv.capacity);
        if (turn.over && sv.thrash) assert.equal(turn.served.length, Math.max(0, 2 * sv.capacity - turn.sent.length));
        if (turn.over && !sv.thrash) assert.equal(turn.served.length, sv.capacity);
        if (!rule.breaker) assert.equal(turn.held.length, 0);
        for (const c of turn.sent) tries[c]++;
        for (const c of [...turn.served, ...turn.gaveUp]) ended[c]++;
        for (const c of turn.gaveUp) assert.equal(tries[c], rule.cap, 'a client gives up on its last try and not before');
        cost += turn.cost;
      });
      const label = `${level.id}: ${name(rule)}`;
      assert.ok(ended.every((e) => e === 1), `${label}: every client is served once or gives up once`);
      assert.ok(tries.every((k) => k >= 1 && k <= rule.cap), `${label}: no client tries more than the cap`);
      assert.equal(o.attempts, tries.reduce((a, b) => a + b, 0));
      assert.equal(o.cost, o.attempts - n + 5 * o.gaveUp + 3 * o.overTurns, label);
      assert.equal(cost, o.cost, `${label}: the turns add up to the cost`);
      assert.deepEqual(simulate(sv, rule), o, `${label}: the same rule plays the same way every time`);
    }
  }
});

test('storm: waits are what the rule says, and jitter only ever shortens them', () => {
  const sv = storms[0].sv;
  const rule = (wait: Rule['wait'], jitter: boolean): Rule => ({ wait, jitter, cap: 8, breaker: false });
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((k) => baseWait(sv, rule('doubling', false), k)), [1, 2, 4, 8, 8, 8]);
  assert.deepEqual([1, 2, 3].map((k) => baseWait(sv, rule('fixed', false), k)), [3, 3, 3]);
  assert.deepEqual([1, 2, 3].map((k) => baseWait(sv, rule('none', true), k)), [1, 1, 1]);
  const seen = new Set<number>();
  for (let c = 0; c < 30; c++)
    for (let k = 1; k <= 6; k++) {
      const w = waitFor(sv, rule('doubling', true), c, k);
      assert.ok(w >= 1 && w <= baseWait(sv, rule('doubling', true), k));
      if (k === 4) seen.add(w);
    }
  assert.ok(seen.size >= 6, 'thirty clients on an 8-turn wait are spread over most of it');
});

test('storm: each level is won by the rule its lesson names', () => {
  const [blip, outage, slow] = storms.map(({ level, sv }) => ({ level, all: ranked(sv) }));
  const at = (x: typeof blip, keep: (r: Rule) => boolean) => x.all.find((e) => keep(e.rule))!.cost;

  // A short outage: any wait beats none, and retrying at once is not even fair.
  assert.ok(blip.all.filter((e) => e.cost === blip.level.par).every((e) => e.rule.wait !== 'none'));
  assert.ok(at(blip, (r) => r.wait === 'none') > blip.level.fair);

  // Everyone fails together: every par rule spreads its waits, and no rule without jitter is fair.
  assert.ok(outage.all.filter((e) => e.cost === outage.level.par).every((e) => e.rule.jitter && e.rule.wait !== 'none'));
  assert.ok(at(outage, (r) => !r.jitter) > outage.level.fair);
  // The same fixed wait without jitter is the trap: all thirty return at once, more than once.
  const lockstep = simulate(storms[1].sv, { wait: 'fixed', jitter: false, cap: 8, breaker: false });
  assert.ok(lockstep.turns.filter((t) => t.sent.length === 30).length >= 3);
  assert.ok(lockstep.overTurns >= 4);

  // A slow service: every par rule stops when most calls fail, backs off and spreads; nothing else is fair.
  assert.ok(slow.all.filter((e) => e.cost === slow.level.par).every((e) => e.rule.breaker && e.rule.jitter && e.rule.wait === 'doubling'));
  assert.ok(at(slow, (r) => !r.breaker) > slow.level.fair);
  // Without it, retrying at once never gets a single request done: all thirty give up.
  const flood = simulate(storms[2].sv, { wait: 'none', jitter: false, cap: 8, breaker: false });
  assert.equal(flood.gaveUp, 30);
});

test('storm: a payment is charged once only when the client sends the key', () => {
  const level = game.levels.at(-1)!;
  assert.equal(level.par, 0);
  const costs = (['none', 'request', 'handler'] as Key[]).map((k) => pay(k).double);
  assert.deepEqual(costs, [1, 0, 1]);
  assert.equal(Math.min(...costs), level.par);
  const safe = pay('request');
  assert.equal(safe.charges, 1);
  assert.deepEqual(safe.steps.map((s) => s.kind), ['send', 'charge', 'lost', 'send', 'replay', 'reply']);
  assert.deepEqual(pay('handler').steps.map((s) => s.kind), ['send', 'charge', 'lost', 'send', 'charge', 'reply']);
  // However many replies are lost, the key holds it to one charge and nothing else does.
  assert.equal(pay('request', 4).charges, 1);
  assert.equal(pay('handler', 4).charges, 5);
  assert.equal(pay('none', 4).charges, 5);
});
