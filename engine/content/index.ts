import { TRACKS } from './tracks.ts';
import { BEHAVIORAL_UNITS } from './tracks/behavioral/index.ts';
import { CODING_UNITS } from './tracks/coding/index.ts';
import { COMPANIES_UNITS } from './tracks/companies/index.ts';
import { FUNDAMENTALS_UNITS } from './tracks/fundamentals/index.ts';
import { ML_UNITS } from './tracks/ml-ai/index.ts';
import { PROJECTS_UNITS } from './tracks/projects/index.ts';
import { SYSTEM_DESIGN_UNITS } from './tracks/system-design/index.ts';
import type { Concept, Question, Rehearsal, TrackId, Unit } from './types.ts';

export { TRACKS, trackOf } from './tracks.ts';

const BY_TRACK: Record<TrackId, Unit[]> = {
  coding: CODING_UNITS,
  'system-design': SYSTEM_DESIGN_UNITS,
  behavioral: BEHAVIORAL_UNITS,
  companies: COMPANIES_UNITS,
  projects: PROJECTS_UNITS,
  fundamentals: FUNDAMENTALS_UNITS,
  'ml-ai': ML_UNITS,
};

/** Every unit, in track display order. Units inside a track are ordered. */
export const UNITS: Unit[] = TRACKS.flatMap((t) => BY_TRACK[t.id]);

export const unitsOf = (track: TrackId) => BY_TRACK[track];

export const ALL_CONCEPTS: Concept[] = UNITS.flatMap((u) => u.concepts);

const questionIndex = new Map<string, { question: Question; conceptId: string | null; unitId: string }>();
const rehearsalIndex = new Map<string, { rehearsal: Rehearsal; conceptId: string; unitId: string }>();
for (const unit of UNITS) {
  for (const c of unit.concepts) {
    for (const q of c.checks) questionIndex.set(q.id, { question: q, conceptId: c.id, unitId: unit.id });
    for (const r of c.rehearse ?? []) rehearsalIndex.set(r.id, { rehearsal: r, conceptId: c.id, unitId: unit.id });
  }
  for (const q of unit.boss) questionIndex.set(q.id, { question: q, conceptId: null, unitId: unit.id });
}

export const ALL_REHEARSALS = [...rehearsalIndex.values()];
export const findQuestion = (id: string) => questionIndex.get(id);
export const findRehearsal = (id: string) => rehearsalIndex.get(id);
export const findConcept = (id: string) => ALL_CONCEPTS.find((c) => c.id === id);
export const findUnit = (id: string) => UNITS.find((u) => u.id === id);
export const unitOf = (conceptId: string) => UNITS.find((u) => u.concepts.some((c) => c.id === conceptId));
