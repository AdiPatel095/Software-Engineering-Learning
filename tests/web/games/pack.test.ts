import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/pack/index.ts';
import { best, bestBag, blank, byRatio, byValue, cells, choose, full, load, most, nextReady, NOTHING, ready, sources, table, toggle, worth, type Got, type Item, type Known } from '../../../web/src/games/pack/logic.ts';

const hands = game.levels.filter((l) => l.setup.kind === 'hand');
const tables = game.levels.filter((l) => l.setup.kind === 'table');

/** Every bag that fits, tried: the most value any of them holds. */
function bruteBest(items: Item[], capacity: number) {
  let top = 0;
  for (let mask = 0; mask < 1 << items.length; mask++) {
    const picked = items.map((_, i) => i).filter((i) => mask & (1 << i));
    if (load(items, picked) <= capacity) top = Math.max(top, worth(items, picked));
  }
  return top;
}

test('pack: the table agrees with trying every bag, at every capacity', () => {
  for (const level of game.levels) {
    const { items, capacity } = level.setup;
    const t = table(items, capacity);
    for (let k = 0; k <= items.length; k++) for (let c = 0; c <= capacity; c++) assert.equal(t[k][c], bruteBest(items.slice(0, k), c), `${level.id} ${k},${c}`);
    const bag = bestBag(items, capacity);
    assert.ok(load(items, bag) <= capacity);
    assert.equal(worth(items, bag), best(items, capacity));
  }
  assert.deepEqual(game.levels.map((l) => best(l.setup.items, l.setup.capacity)), [12, 13, 8, 13, 10]);
});

test('pack: by hand, par is nothing short of the best and no bag beats it', () => {
  for (const level of hands) {
    const { items, capacity } = level.setup;
    assert.equal(level.par, 0);
    // Put the best bag together with taps: it fits, and it costs nothing.
    let bag: number[] = [];
    for (const i of bestBag(items, capacity)) {
      const next = toggle(items, capacity, bag, i);
      assert.equal(next.fits, true);
      bag = next.bag;
    }
    assert.equal(best(items, capacity) - worth(items, bag), 0);
    // Every bag taps can build costs zero or more.
    for (let mask = 0; mask < 1 << items.length; mask++) {
      let any: number[] = [];
      for (let i = 0; i < items.length; i++) if (mask & (1 << i)) any = toggle(items, capacity, any, i).bag;
      assert.ok(load(items, any) <= capacity);
      assert.ok(best(items, capacity) - worth(items, any) >= 0);
    }
  }
});

test('pack: an item that does not fit stays out, and a tap takes an item back out', () => {
  const { items, capacity } = hands[1].setup;
  let bag = toggle(items, capacity, [], 0).bag; // the 4 kg item
  const heavy = toggle(items, capacity, bag, 2); // 6 kg more
  assert.equal(heavy.fits, false);
  assert.deepEqual(heavy.bag, bag);
  bag = toggle(items, capacity, bag, 0).bag;
  assert.deepEqual(bag, []);
});

test('pack: the first shelf rewards the obvious rules, the second traps both', () => {
  const easy = hands[0].setup;
  assert.equal(worth(easy.items, byValue(easy.items, easy.capacity)), 12);
  assert.equal(worth(easy.items, byRatio(easy.items, easy.capacity)), 12);
  assert.equal(hands[0].fair, 0);
  const trap = hands[1].setup;
  assert.equal(worth(trap.items, byValue(trap.items, trap.capacity)), 11);
  assert.equal(worth(trap.items, byRatio(trap.items, trap.capacity)), 10);
  assert.equal(best(trap.items, trap.capacity), 13);
  assert.equal(hands[1].fair, 2);
  // The best bag holds neither rule's first pick.
  const bag = bestBag(trap.items, trap.capacity);
  assert.ok(!bag.includes(byValue(trap.items, trap.capacity)[0]) && !bag.includes(byRatio(trap.items, trap.capacity)[0]));
});

test('pack: a cell needs the cell above and, when the item fits, the cell its weight to the left', () => {
  const items = [{ weight: 2, value: 3 }, { weight: 3, value: 4 }];
  let known = blank(items, 4);
  assert.deepEqual(sources(items, 1, 1), { skip: [0, 1], take: null }); // 2 kg does not fit in 1
  assert.deepEqual(sources(items, 1, 3), { skip: [0, 3], take: [0, 1] });
  assert.equal(ready(items, known, 2, 1), false); // row 1 is not there yet
  // Too heavy: the cell above alone fills it.
  let r = choose(items, known, 1, 1, NOTHING, 0, 1);
  assert.equal(r.result, 'fill');
  assert.equal(r.known[1][1], 0);
  known = r.known;
  // It fits: one source is not enough, a wrong cell is refused, the second fills with the larger.
  r = choose(items, known, 1, 3, NOTHING, 0, 3);
  assert.equal(r.result, 'more');
  assert.equal(choose(items, known, 1, 3, r.got, 0, 3).result, 'again');
  assert.equal(choose(items, known, 1, 3, r.got, 0, 2).result, 'wrong');
  assert.equal(choose(items, known, 1, 3, r.got, 1, 1).result, 'wrong');
  r = choose(items, known, 1, 3, r.got, 0, 1);
  assert.equal(r.result, 'fill');
  assert.equal(r.known[1][3], 3);
  assert.equal(most(r.known), 3);
});

/** Fill the whole table the way the board leads: one step for every cell, nothing refused. */
function fillAll(items: Item[], capacity: number) {
  let known: Known = blank(items, capacity);
  let cost = 0;
  let at = nextReady(items, known);
  while (at) {
    const { skip, take } = sources(items, at[0], at[1]);
    let got: Got = NOTHING;
    for (const cell of take ? [skip, take] : [skip]) {
      const r = choose(items, known, at[0], at[1], got, cell[0], cell[1]);
      assert.notEqual(r.result, 'wrong');
      got = r.got;
      known = r.known;
      if (r.result === 'fill') cost++;
    }
    at = full(known) ? null : nextReady(items, known, at[0], at[1]);
  }
  return { known, cost };
}

test('pack: table pars are the cell count, the fewest steps that fill the table', () => {
  for (const level of tables) {
    const { items, capacity } = level.setup;
    // Each cell is filled by exactly one step and none is given away: the table cannot be full for less.
    assert.equal(blank(items, capacity).flat().filter((v) => v === null).length, cells(items, capacity));
    assert.equal(level.par, cells(items, capacity), level.id);
    const { known, cost } = fillAll(items, capacity);
    assert.equal(cost, level.par, level.id);
    assert.deepEqual(known, table(items, capacity));
    assert.ok(level.fair > level.par);
  }
  assert.deepEqual(tables.map((l) => l.par), [12, 24, 35]);
});
