// Grading a typed answer: the page starts a grading job on the SEL server and asks after it with short calls,
// since a grade takes several seconds and a phone on a slow line may cut a long call off. Pure: the call, the
// clock and the wait are passed in. Spec: docs/specs/grade-answers.md §4.2.

export type Mark = 'had' | 'partly' | 'missed' | 'caught' | 'spotted';
export type Grade = { mark: Mark; note: string };
export type GradeAsk =
  | { kind: 'recall'; questionId: string; answer: string }
  | { kind: 'fault'; questionId: string; option: number; answer: string };
export type Call = <T>(path: string, init?: { method?: string; body?: unknown; timeoutMs?: number; safe?: boolean }) => Promise<T>;

type JobView = { status: 'pending' } | { status: 'done'; mark: Mark; note: string } | { status: 'failed'; error: string };

const MARKS: Record<GradeAsk['kind'], Mark[]> = {
  recall: ['had', 'partly', 'missed'],
  fault: ['caught', 'spotted'],
};

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** The grade, or null when it could not be had in time. Never throws. */
export async function gradeWith(
  call: Call,
  ask: GradeAsk,
  opts: { everyMs?: number; forMs?: number; sleep?: (ms: number) => Promise<void>; now?: () => number; alive?: () => boolean } = {},
): Promise<Grade | null> {
  const { everyMs = 800, forMs = 25_000, sleep = wait, now = Date.now, alive } = opts;
  const start = now();
  const gone = () => alive !== undefined && !alive();
  try {
    if (gone()) return null;
    const { id } = await call<{ id: string }>('/api/grade', { body: ask, safe: true, timeoutMs: 8000 });
    while (now() - start < forMs) {
      await sleep(everyMs);
      if (now() - start >= forMs) return null;
      if (gone()) return null;
      const job = await call<JobView>('/api/grade/' + id, { timeoutMs: 8000 });
      if (job.status === 'done') return MARKS[ask.kind].includes(job.mark) ? { mark: job.mark, note: job.note } : null;
      if (job.status === 'failed') return null;
    }
    return null;
  } catch {
    return null;
  }
}

/** A recall mark: had 1, partly 0.5, anything else 0. */
export const recallMark = (g: Grade): 1 | 0.5 | 0 => (g.mark === 'had' ? 1 : g.mark === 'partly' ? 0.5 : 0);
/** A find-the-fault result: caught, else spotted. */
export const faultResult = (g: Grade): 'caught' | 'spotted' => (g.mark === 'caught' ? 'caught' : 'spotted');
