import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fillBrief } from '../../engine/content/briefText.ts';
import { COMPANIES } from '../../engine/content/companies.ts';
import { ALL_CONCEPTS, ALL_REHEARSALS, TRACKS, UNITS } from '../../engine/content/index.ts';
import { EVIDENCE, EVIDENCE_META, WAY_BASIS, WAY_PRIOR } from '../../engine/content/evidence.ts';
import { checkTask, rebuildSource, taskOf, writes } from '../../engine/content/rebuild.ts';
import { LENSES, WAYS, WAY_INFO } from '../../engine/content/types.ts';

const LAB_OPTIONS: Record<string, string[]> = {
  'line-fit': ['loss', 'outlier', 'residuals'],
  'gradient-descent': ['surface', 'maxSteps'],
  'decision-boundary': ['data'],
  overfitting: ['noise'],
  threshold: ['scenario'],
  'neural-net': ['data'],
  kmeans: ['blobs'],
  temperature: [],
  attention: ['sentence'],
};

test('ids are unique across the whole curriculum', () => {
  const ids = [...UNITS.map((u) => u.id), ...ALL_CONCEPTS.map((c) => c.id)];
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  assert.deepEqual(dup, [], `duplicate unit/concept ids: ${dup.join(', ')}`);
  const qs = UNITS.flatMap((u) => [...u.concepts.flatMap((c) => c.checks), ...u.boss]).map((q) => q.id);
  const dupQ = qs.filter((x, i) => qs.indexOf(x) !== i);
  assert.deepEqual(dupQ, [], `duplicate question ids: ${dupQ.join(', ')}`);
  const rs = ALL_REHEARSALS.map((r) => r.rehearsal.id);
  assert.equal(new Set(rs).size, UNITS.flatMap((u) => u.concepts.flatMap((c) => c.rehearse ?? [])).length, 'duplicate rehearsal ids');
});

test('every unit belongs to a known track', () => {
  const tracks = new Set(TRACKS.map((t) => t.id));
  for (const u of UNITS) assert.ok(tracks.has(u.track), `${u.id}: unknown track ${u.track}`);
});

test('company weights sum to 1 and playbooks exist when the companies track has them', () => {
  const unitIds = new Set(UNITS.map((u) => u.id));
  const hasPlaybooks = UNITS.some((u) => u.track === 'companies');
  for (const c of COMPANIES) {
    const sum = Object.values(c.weights).reduce((a, b) => a + (b ?? 0), 0);
    assert.ok(Math.abs(sum - 1) < 0.011, `${c.id} weights sum to ${sum}`);
    if (hasPlaybooks && c.playbook) assert.ok(unitIds.has(c.playbook), `${c.id}: playbook unit ${c.playbook} missing`);
  }
});

for (const unit of UNITS) {
  test(`unit ${unit.id} is well formed`, () => {
    assert.ok(unit.concepts.length >= 2, `${unit.id} needs 2+ concepts`);
    assert.ok(unit.boss.length >= 2, `${unit.id} needs 2+ challenge questions`);
    assert.ok(/^[A-Z0-9&+]{1,3}$/.test(unit.icon), `${unit.id}: icon must be 1-3 capital letters/digits, got ${unit.icon}`);
    for (const c of unit.concepts) {
      const lenses = LENSES.filter((l) => c.explain[l]);
      assert.ok(c.explain.story, `${c.id} needs a story lens`);
      assert.ok(lenses.length >= 3, `${c.id} needs 3+ lenses`);
      assert.ok(c.checks.length >= 3, `${c.id} needs 3+ checks`);
      for (const l of lenses) assert.ok(c.explain[l]!.body.length >= 1, `${c.id}/${l} has no body`);
      if (c.lab) for (const k of Object.keys(c.lab.options ?? {})) assert.ok(LAB_OPTIONS[c.lab.lab].includes(k), `${c.id}: unknown lab option ${k}`);
      if (c.brief) {
        const ids = c.brief.decisions.map((d) => d.id);
        const filled = fillBrief(c.brief.template, Object.fromEntries(ids.map((id) => [id, 'X'])));
        assert.ok(!/\{\w[\w-]*\}/.test(filled), `${c.id}: brief has an unknown placeholder`);
        for (const d of c.brief.decisions) assert.ok(d.options.some((o) => o.good), `${c.id}/${d.id} needs a good option`);
      }
      for (const r of c.rehearse ?? []) {
        assert.ok(r.outline.length >= 3 && r.outline.length <= 8, `${r.id}: outline needs 3-8 beats`);
        assert.ok(r.seconds >= 20 && r.seconds <= 600, `${r.id}: seconds out of range`);
        assert.ok(r.model.length > 80, `${r.id}: model answer too short`);
      }
    }
    for (const q of [...unit.concepts.flatMap((c) => c.checks), ...unit.boss]) {
      const right = q.options.filter((o) => o.correct).length;
      assert.ok(q.kind === 'choice' ? right === 1 : right >= 1, `${q.id}: wrong number of correct options`);
      assert.ok(q.options.length >= 2, `${q.id}: needs 2+ options`);
      assert.ok(q.options.every((o) => o.why.length > 10), `${q.id}: every option needs a why`);
    }
  });
}

// ---------- the chat evidence and the ways (spec ways-1-engine, D1 and D2) ----------

test('D1: every row of the chat evidence is an idea of the curriculum, with a level, an anchor and their words', () => {
  const ids = new Set(ALL_CONCEPTS.map((c) => c.id));
  const keys = Object.keys(EVIDENCE);
  // The public checkout has no evidence (no messages); a learner's own has rows for what their messages showed.
  assert.equal(keys.length > 0, EVIDENCE_META.messages > 0);
  for (const k of keys) {
    const row = EVIDENCE[k];
    assert.ok(ids.has(k), `${k}: not a concept id`);
    assert.ok(row.level >= 0 && row.level <= 1, `${k}: level ${row.level}`);
    assert.ok(row.anchor.trim().length > 0, `${k}: empty anchor`);
    assert.ok(row.said.trim().length > 0, `${k}: empty said`);
    assert.ok(row.gap === null || row.gap.trim().length > 0, `${k}: empty gap`);
  }
});

test('D2: every way has a prior, a basis and its wording, and the wording keeps the app\'s rules', () => {
  const sorted = [...WAYS].sort();
  assert.equal(WAYS.length, 7);
  assert.deepEqual(Object.keys(WAY_PRIOR).sort(), sorted);
  assert.deepEqual(Object.keys(WAY_BASIS).sort(), sorted);
  assert.deepEqual(Object.keys(WAY_INFO).sort(), sorted);
  for (const w of WAYS) assert.ok(WAY_PRIOR[w] > 0 && WAY_PRIOR[w] < 1, `${w}: prior ${WAY_PRIOR[w]}`);
  const strings = [...Object.values(WAY_BASIS), ...Object.values(WAY_INFO).flatMap((i) => [i.label, i.noun, i.does])];
  for (const s of strings) {
    assert.ok(s.trim().length > 0);
    assert.doesNotMatch(s, /\w!/, `exclamation: ${s}`);
    assert.doesNotMatch(s, /\u00b7/, `middle dot: ${s}`);
    assert.doesNotMatch(s, /[\u2190-\u21ff]|->|=>/, `arrow: ${s}`);
    assert.doesNotMatch(s, /[A-Z]{4}/, `capitals: ${s}`);
  }
});

// ---------- what each piece of code to rebuild is for (spec rebuild-problems, T1) ----------

test('T1: every idea with code to rebuild says what it is for, with a given where new problems are written', () => {
  const faults: string[] = [];
  for (const unit of UNITS) {
    for (const c of unit.concepts) {
      if (rebuildSource(c) === null) continue;
      const task = taskOf(c);
      const wrong = task ? checkTask(task) : 'no task';
      if (wrong) faults.push(`${c.id}: ${wrong}`);
      else if (writes(c, unit.track) && task!.given === undefined) faults.push(`${c.id}: no given`);
      else if (/!\s*$/.test(task!.problem) || /!\s*$/.test(task!.title)) faults.push(`${c.id}: ends with an exclamation mark`);
    }
  }
  assert.deepEqual(faults, [], `${faults.length} ideas:\n${faults.join('\n')}`);
});
