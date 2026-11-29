// Writes tests/fixtures/*.json from the TypeScript engine: what the Rust server must agree with (the curriculum it
// reads, which events it stores, the rules of rebuilding). Run after changing content, events or rebuild.ts:
//   node tools/fixtures.ts
// The TypeScript tests check the files still match the engine, and `cargo test` checks the server against them.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { curriculumFixture, eventsFixture, rebuildFixture } from '../tests/fixtures/make.ts';

const dir = join(import.meta.dirname, '..', 'tests', 'fixtures');
writeFileSync(join(dir, 'curriculum.json'), JSON.stringify(curriculumFixture(), null, 1) + '\n');
writeFileSync(join(dir, 'events.json'), JSON.stringify(eventsFixture(), null, 1) + '\n');
writeFileSync(join(dir, 'rebuild.json'), JSON.stringify(rebuildFixture(), null, 1) + '\n');
console.log('wrote tests/fixtures/curriculum.json, events.json, rebuild.json');
