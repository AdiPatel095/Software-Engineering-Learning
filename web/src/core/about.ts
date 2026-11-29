// What the tutor is told about the learner at the start of a thread ("About the learner"), from the same engine
// and log as every screen. The SEL server used to work this out from its own copy of the log; it now receives it
// with each tutor request (`about`) and keeps the newest for the next thread (server: src/tutor.rs).
import { activeTargets, companyOf, daysUntil, readiness, trackMastery, unitMastery, type LearnerState, type TrackId } from './engine.ts';
import { content } from './content.ts';
import { PROFILE } from '../../../engine/content/profile.ts';

export function aboutLearner(s: LearnerState, now: number): string {
  const { TRACKS, UNITS } = content();
  const skills = new Map<string, string>();
  for (const t of TRACKS) skills.set(t.id, t.title);
  for (const u of UNITS) {
    skills.set(u.id, u.title);
    for (const c of u.concepts) skills.set(c.id, c.title);
  }
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const tracks = TRACKS.map((t) => `${t.title} ${pct(trackMastery(s, UNITS, t.id as TrackId))}`).join('; ');
  const weakUnits = UNITS.filter((u) => u.concepts.some((c) => s.concepts[c.id]?.completed))
    .map((u) => ({ u, m: unitMastery(s, u) }))
    .sort((a, b) => a.m - b.m)
    .slice(0, 5)
    .map(({ u, m }) => `${u.title} ${pct(m)}`)
    .join('; ');
  const targets = activeTargets(s)
    .map((t) => `${companyOf(t.company).name} (${t.role || 'SWE'}, ${t.stage}${t.date ? `, interview in ${daysUntil(t.date, now)} days` : ''}, readiness ${pct(readiness(s, UNITS, t.company).score)})`)
    .join('; ');
  const tutorNotes = Object.entries(s.assessments)
    .sort(([, a], [, b]) => b.at - a.at)
    .slice(0, 8)
    .map(([k, a]) => `${skills.get(k) ?? k}: ${pct(a.level)} — ${a.note}`)
    .join('\n');
  return [
    `Name: ${s.profile.name || PROFILE.name || 'not given'}; target level: ${s.profile.level}; math comfort: ${s.profile.mathComfort}.`,
    // The learner's own line, from the profile (engine/content/profile.ts; the server's fallback says the same).
    PROFILE.background ? `Background: ${PROFILE.background}` : '',
    `Targets: ${targets || 'none set yet'}.`,
    `Track mastery (app estimate): ${tracks}.`,
    weakUnits ? `Weakest started units: ${weakUnits}.` : '',
    tutorNotes ? `Recent assessments:\n${tutorNotes}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
