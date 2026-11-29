// The fixtures the Rust server is tested against (tests/fixtures/*.json) still say what this engine says.
// After a change to the curriculum, the events or the rebuild rules: `node tools/fixtures.ts`, then `cargo test`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { curriculumFixture, eventsFixture, rebuildFixture } from '../fixtures/make.ts';

const read = (name: string) => JSON.parse(readFileSync(join(import.meta.dirname, '..', 'fixtures', name), 'utf8'));

test('fixtures: the curriculum the server reads', () => assert.deepEqual(read('curriculum.json'), curriculumFixture()));
test('fixtures: which events the server stores', () => assert.deepEqual(read('events.json'), eventsFixture()));
test('fixtures: the rules of rebuilding', () => assert.deepEqual(read('rebuild.json'), rebuildFixture()));
