// Every game's definition, checked against the curriculum: ids that exist, pars that make sense, words in
// every place the app shows them. A game's own rules are tested in its own file.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { UNITS } from '../../../engine/content/index.ts';
import { PLANNED } from '../../../web/src/games/planned.ts';
import type { GameDef } from '../../../web/src/games/types.ts';

const root = join(import.meta.dirname, '..', '..', '..', 'web', 'src', 'games');
// `GAMES=pinch,window node --test tests/games/registry.test.ts` checks only those games: for use while other
// games in the checkout are still being written.
const only = process.env.GAMES?.split(',').map((s) => s.trim()).filter(Boolean);
const folders = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(root, d.name, 'index.ts')) && (!only || only.includes(d.name)))
  .map((d) => d.name);
const games: GameDef[] = [];
for (const f of folders) games.push((await import(join(root, f, 'index.ts'))).default);

const conceptUnit = new Map(UNITS.flatMap((u) => u.concepts.map((c) => [c.id, u] as const)));

test('games: every folder exports one well-formed game', () => {
  assert.ok(games.length >= 1);
  const ids = new Set<string>();
  for (const [i, g] of games.entries()) {
    assert.ok(g && typeof g.id === 'string', `${folders[i]}: no default export`);
    assert.equal(g.id, folders[i], `${g.id}: the id is the folder name`);
    assert.ok(!ids.has(g.id), `${g.id}: used twice`);
    ids.add(g.id);
    assert.ok(/^[a-z][a-z0-9-]*$/.test(g.id), `${g.id}: lowercase letters, digits and dashes`);
    for (const field of ['title', 'pitch'] as const) assert.ok(g[field]?.trim(), `${g.id}: ${field}`);
    assert.ok(g.counts?.length === 2 && g.counts.every((c) => c.trim()), `${g.id}: counts`);
    assert.ok(g.minutes > 0 && g.minutes <= 30, `${g.id}: minutes`);
    assert.ok(g.lesson?.name?.trim() && g.lesson.principle?.trim(), `${g.id}: lesson`);
    assert.ok(!g.lesson.code || g.lesson.code.split('\n').length <= 26, `${g.id}: code is 25 lines at most`);
    assert.ok(g.Board, `${g.id}: Board`);
  }
});

test('games: each teaches real concepts and sits in their unit', () => {
  for (const g of games) {
    assert.ok(g.concepts.length > 0, `${g.id}: teaches nothing`);
    for (const c of g.concepts) assert.ok(conceptUnit.has(c), `${g.id}: no concept "${c}" in the curriculum`);
    const unit = conceptUnit.get(g.concepts[0])!;
    assert.equal(g.unit, unit.id, `${g.id}: unit should be ${unit.id}`);
    assert.equal(g.track, unit.track, `${g.id}: track should be ${unit.track}`);
  }
});

test('games: levels have a goal, unique ids and a par no larger than the fair count', () => {
  // A sentence that says what is counted: present, short, and ended.
  const aimOk = (a: unknown) => typeof a === 'string' && !!a.trim() && a.length <= 100 && a.endsWith('.');
  for (const g of games) {
    assert.ok(g.levels.length >= 2 && g.levels.length <= 12, `${g.id}: ${g.levels.length} levels`);
    assert.ok(aimOk(g.aim), `${g.id}: aim`);
    const ids = new Set(g.levels.map((l) => l.id));
    assert.equal(ids.size, g.levels.length, `${g.id}: level ids repeat`);
    for (const l of g.levels) {
      assert.ok(l.name?.trim() && l.goal?.trim(), `${g.id}/${l.id}: name and goal`);
      assert.ok(typeof l.how === 'string' && l.how.trim() && l.how.length <= 130, `${g.id}/${l.id}: how`);
      assert.ok(l.goal.length <= 160, `${g.id}/${l.id}: goal is too long`);
      assert.ok(l.aim === undefined || aimOk(l.aim), `${g.id}/${l.id}: aim`);
      assert.ok(Number.isFinite(l.par) && l.par >= 0, `${g.id}/${l.id}: par`);
      assert.ok(Number.isFinite(l.fair) && l.fair >= l.par, `${g.id}/${l.id}: fair is at least par`);
    }
  }
});

test('games: the words follow the house rules', () => {
  // An exclamation mark after a word is shouting; after a single letter or a bracket it is a factorial.
  const bad = /[·→←]|[\u{1F300}-\u{1FAFF}]|[A-Za-z]{2,}!/u;
  for (const g of games) {
    const words = [g.title, g.pitch, g.aim ?? '', g.lesson.name, g.lesson.principle, g.lesson.interview ?? '', ...g.levels.flatMap((l) => [l.name, l.goal, l.how ?? '', l.aim ?? '', l.hint ?? '', l.insight ?? ''])];
    for (const w of words) assert.ok(!bad.test(w), `${g.id}: "${w.slice(0, 60)}" has a middle dot, an arrow, an emoji or an exclamation mark`);
  }
});

test('planned: designs name real concepts and never collide with each other', () => {
  const ids = new Set<string>();
  for (const p of PLANNED) {
    assert.ok(!ids.has(p.id), `${p.id}: planned twice`);
    ids.add(p.id);
    for (const c of p.concepts) assert.ok(conceptUnit.has(c), `planned ${p.id}: no concept "${c}"`);
    const unit = conceptUnit.get(p.concepts[0])!;
    assert.equal(p.unit, unit.id, `planned ${p.id}: unit should be ${unit.id}`);
    assert.equal(p.track, unit.track, `planned ${p.id}: track should be ${unit.track}`);
  }
});

// A game's stylesheet stays loaded for the rest of the visit, so a class name defined by two games would
// restyle whichever was opened first. A game may share names only with a game whose folder it imports from.
test('games: no class name is defined by two games', () => {
  const all = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'kit').map((d) => d.name);
  const files = (game: string, ext: RegExp) => readdirSync(join(root, game)).filter((f) => ext.test(f)).map((f) => readFileSync(join(root, game, f), 'utf8'));
  const names = new Map<string, Set<string>>();
  const uses = new Map<string, Set<string>>();
  for (const game of all) {
    names.set(game, new Set(files(game, /\.css$/).flatMap((css) => css.replace(/\/\*[\s\S]*?\*\//g, '').match(/\.[a-z][\w-]*/gi) ?? []).filter((c) => !/^\.(bead|rod|press|tally|readout|run|t-|well|key|piece|pick|marks|md|input|field|code|sheet|roll|stack|row|grow|selectable)/.test(c))));
    uses.set(game, new Set(files(game, /\.(tsx?|css)$/).flatMap((src) => [...src.matchAll(/['"]\.\.\/([a-z0-9-]+)\//g)].map((m) => m[1]))));
  }
  const clashes: string[] = [];
  for (const a of all) {
    for (const b of all) {
      if (a >= b || (only && !only.includes(a) && !only.includes(b))) continue;
      if (uses.get(a)!.has(b) || uses.get(b)!.has(a)) continue;
      // Names that belong to a game both of them build on are that game's, restyled: not a clash.
      const lent = new Set([...uses.get(a)!, ...uses.get(b)!].flatMap((g) => [...(names.get(g) ?? [])]));
      const shared = [...names.get(a)!].filter((c) => names.get(b)!.has(c) && !lent.has(c));
      if (shared.length) clashes.push(`${a} and ${b}: ${shared.slice(0, 4).join(' ')}`);
    }
  }
  assert.deepEqual(clashes, [], 'Give each game its own class prefix (its id is always safe)');
});

test('games: found.ts lists every game folder (build.rs writes it; run `cargo build` after adding a game)', async () => {
  const { FOUND } = await import('../../../web/src/games/found.ts');
  const all = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(root, d.name, 'index.ts'))).map((d) => `./${d.name}/index.ts`);
  assert.deepEqual(Object.keys(FOUND).sort(), all.sort());
});
