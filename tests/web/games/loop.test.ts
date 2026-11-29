import assert from 'node:assert/strict';
import { test } from 'node:test';

import { COMPANIES } from '../../../engine/content/companies.ts';
import { UNITS } from '../../../engine/content/index.ts';
import game, { HOURS, LOOPS } from '../../../web/src/games/loop/index.ts';
import { adrift, distance, follow, misplaced, outOfPlace, placed, surplus, swapped, type Track } from '../../../web/src/games/loop/logic.ts';

const concept = (id: string) => UNITS.flatMap((u) => u.concepts).find((c) => c.id === id);

test('loop: a step out of its own seat is out of place, and a swap of two seats moves two steps', () => {
  assert.equal(outOfPlace([0, 1, 2, 3]), 0);
  assert.deepEqual(misplaced([1, 0, 2, 3]), [true, true, false, false]);
  assert.equal(outOfPlace([3, 2, 1, 0]), 4);
  assert.deepEqual(swapped([1, 0, 2], 0, 1), [0, 1, 2]);
});

test('loop: hours follow the weights by whole beads, largest remainders first', () => {
  const amazon: Track[] = [
    { id: 'coding', name: 'Coding', pct: 30 }, { id: 'system-design', name: 'Design', pct: 22 }, { id: 'behavioral', name: 'Behavioral', pct: 33 },
    { id: 'projects', name: 'Projects', pct: 10 }, { id: 'fundamentals', name: 'Fundamentals', pct: 5 },
  ];
  // 6, 4.4, 6.6, 2, 1: the spare hour goes to the larger remainder.
  assert.deepEqual(follow(amazon, 20), [6, 4, 7, 2, 1]);
  assert.equal(placed(follow(amazon, 20)), 20);
  assert.deepEqual(surplus([8, 4, 5, 2, 1], [6, 4, 7, 2, 1]), [2, 0, 0, 0, 0]);
  // Two hours on coding that belong to behavioral: two beads to move.
  assert.equal(adrift([8, 4, 5, 2, 1], [6, 4, 7, 2, 1]), 2);
  assert.equal(adrift([6, 4, 7, 2, 1], [6, 4, 7, 2, 1]), 0);
});

/** Every order of n steps. */
function* orders(n: number): Generator<number[]> {
  const p = Array.from({ length: n }, (_, i) => i);
  function* walk(k: number): Generator<number[]> {
    if (k === n) {
      yield [...p];
      return;
    }
    for (let i = k; i < n; i++) {
      [p[k], p[i]] = [p[i], p[k]];
      yield* walk(k + 1);
      [p[k], p[i]] = [p[i], p[k]];
    }
  }
  yield* walk(0);
}

/** Every way of spreading `hours` whole beads over `parts` rods. */
function* spreads(parts: number, hours: number): Generator<number[]> {
  if (parts === 1) {
    yield [hours];
    return;
  }
  for (let h = 0; h <= hours; h++) for (const rest of spreads(parts - 1, hours - h)) yield [h, ...rest];
}

test('loop: on every level the par is the least any play can cost, reached by one order and one spread', () => {
  for (const level of game.levels) {
    const { steps, jumble, tracks, hours } = level.setup;
    // The order: among all of them, only the true one has nothing out of place.
    let best = Infinity;
    let ways = 0;
    for (const order of orders(steps.length)) {
      const c = outOfPlace(order);
      if (c < best) [best, ways] = [c, 1];
      else if (c === best) ways++;
    }
    assert.equal(best, 0, level.id);
    assert.equal(ways, 1, `${level.id}: one order is right`);
    // The hours: among all spreads of the budget, only the one that follows the weights has nothing adrift,
    // and that one is the nearest whole-bead spread to the real weights.
    const target = follow(tracks, hours);
    assert.equal(placed(target), hours, level.id);
    let least = Infinity;
    let exact = 0;
    let nearest = Infinity;
    let nearestIs: number[][] = [];
    for (const spread of spreads(tracks.length, hours)) {
      const c = adrift(spread, target);
      if (c < least) [least, exact] = [c, 1];
      else if (c === least) exact++;
      const d = distance(spread, tracks, hours);
      if (d < nearest - 1e-9) [nearest, nearestIs] = [d, [spread]];
      else if (Math.abs(d - nearest) < 1e-9) nearestIs.push(spread);
    }
    assert.equal(least, 0, level.id);
    assert.equal(exact, 1, `${level.id}: one spread has nothing adrift`);
    assert.deepEqual(nearestIs, [target], `${level.id}: the target is the one spread nearest the weights`);
    assert.equal(level.par, best + least, level.id);
    assert.equal(level.fair, 3, level.id);
    // The deal: every step starts out of place, and the true order is a few swaps away.
    assert.equal(outOfPlace(jumble), steps.length, `${level.id}: the deal`);
    let order = jumble;
    for (let seat = 0; seat < order.length; seat++) if (order[seat] !== seat) order = swapped(order, seat, order.indexOf(seat));
    assert.equal(outOfPlace(order), 0, level.id);
    // A flat plan, the same hours everywhere, is a sound but naive spread: it is never free.
    const flat = tracks.map((_, i) => Math.floor(hours / tracks.length) + (i < hours % tracks.length ? 1 : 0));
    assert.ok(adrift(flat, target) >= 2, `${level.id}: a flat plan costs ${adrift(flat, target)}`);
  }
});

test('loop: one level a company with a loop lesson, in the curriculum\'s order, weighed as companies.ts weighs it', () => {
  const withLesson = COMPANIES.filter((c) => concept(`co-${c.id}-loop`));
  // The curriculum's order of the playbooks.
  const order = UNITS.filter((u) => u.track === 'companies').flatMap((u) => u.concepts).map((c) => /^co-(.+)-loop$/.exec(c.id)?.[1]).filter(Boolean);
  assert.equal(order.length, 11);
  assert.deepEqual(game.levels.map((l) => l.id), order);
  assert.deepEqual(game.concepts, order.map((id) => `co-${id}-loop`));
  assert.equal(withLesson.length, 11);
  assert.equal(HOURS, 20);
  for (const level of game.levels) {
    const company = COMPANIES.find((c) => c.id === level.id)!;
    assert.equal(level.name, company.name);
    assert.deepEqual(level.setup.tracks.map((t) => [t.id, t.pct / 100]), Object.entries(company.weights), `${level.id}: the weights`);
    assert.equal(level.setup.tracks.reduce((sum, t) => sum + t.pct, 0), 100, level.id);
    assert.equal(level.setup.hours, 20);
    // Every weight is a whole number of hundredths, so no hour is ever a tie between two tracks.
    for (const [, w] of Object.entries(company.weights)) assert.ok(Math.abs(w * 100 - Math.round(w * 100)) < 1e-9, level.id);
  }
});

test('loop: every step is named in its company\'s loop lesson', () => {
  // A few words of each step that the lesson itself uses, in the lesson's own order.
  const WORDS: Record<string, string[]> = {
    amazon: ['Online assessment', '5 minutes of introductions', '15 to 25 minutes of LP questions', '25 to 30 minutes for one', 'within 5 business days'],
    google: ['work-style questionnaire', 'recruiter call', 'phone screen', 'onsite', 'hiring committee'],
    meta: ['recruiter', 'CodeSignal OA', 'phone screen', 'full loop', 'team selection'],
    openai: ['recruiter', 'hiring-manager screen', 'coding + system design screens', 'finals', 'references'],
    anthropic: ['application', 'recruiter call', 'CodeSignal', 'hiring-manager call', 'onsite', 'references', 'team match'],
    spacex: ['recruiter call', 'hiring-manager call', 'async Codility', 'PROJECT PRESENTATION', 'coding x2'],
    microsoft: ['Recruiter', 'Codility OA', 'Technical screen', 'Loop on Teams', 'AA round', 'Decision'],
    apple: ['Recruiter', 'Hiring-manager screen', 'Technical phone screen', 'Onsite or virtual', 'offer or templated rejection'],
    netflix: ['Recruiter', 'Technical screen', 'Hiring-manager conversation', 'Onsite', 'Decision'],
    stripe: ['Recruiter screen', 'Technical screen', 'Onsite'],
    nvidia: ['Recruiter', 'Technical screen', 'Panel', 'IN-PERSON onsite', 'Decision'],
  };
  for (const loop of LOOPS) {
    const c = concept(`co-${loop.id}-loop`)!;
    const words = WORDS[loop.id];
    assert.equal(words.length, loop.steps.length, loop.id);
    // The pipeline as the lesson draws it, and (for the inside of an Amazon round) its worked example:
    // within each, the steps come in the order the game puts them.
    const drawn = c.explain.visual?.code ?? '';
    const told = c.explain.example?.body.join(' ') ?? '';
    let inDrawn = 0;
    let inTold = 0;
    for (const w of words) {
      const a = drawn.indexOf(w, inDrawn);
      const b = told.indexOf(w, inTold);
      assert.ok(a >= 0 || b >= 0, `${loop.id}: "${w}" does not come next in the lesson`);
      if (a >= 0) inDrawn = a + w.length;
      else inTold = b + w.length;
    }
  }
});

test('loop: the words on the board follow the house rules', () => {
  const bad = /[·→←!]|[\u{1F300}-\u{1FAFF}]/u;
  for (const loop of LOOPS) {
    for (const [name, note] of loop.steps) {
      assert.ok(!bad.test(name) && !bad.test(note ?? ''), `${loop.id}: ${name}`);
      assert.ok(name.length <= 40 && (note ?? '').length <= 72, `${loop.id}: "${name}" fits a phone`);
    }
  }
});
