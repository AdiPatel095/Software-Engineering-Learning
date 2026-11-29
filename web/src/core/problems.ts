// A new problem for the rebuild screen: the page starts a writing job on the SEL server and asks after it with
// short calls, as grading does (core/grading.ts). Pure: the call, the clock and the wait are passed in.
// Spec: docs/specs/rebuild-problems.md §5.2.

import { checkProblem, type Problem } from '../../../engine/content/rebuild.ts';
import type { Call } from './grading.ts';

type JobView = { status: 'pending' } | { status: 'done'; problem: unknown } | { status: 'failed'; error: string };

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** A new problem for the idea, or null when none could be had in time. Never throws. */
export async function problemWith(
  call: Call,
  conceptId: string,
  opts: { everyMs?: number; forMs?: number; sleep?: (ms: number) => Promise<void>; now?: () => number; alive?: () => boolean } = {},
): Promise<Problem | null> {
  const { everyMs = 1500, forMs = 90_000, sleep = wait, now = Date.now, alive } = opts;
  const start = now();
  const gone = () => alive !== undefined && !alive();
  try {
    if (gone()) return null;
    // Not marked safe: a dry run is refused at once and nothing is asked of the server.
    const { id } = await call<{ id: string }>('/api/problems', { body: { concept: conceptId }, timeoutMs: 8000 });
    while (now() - start < forMs) {
      await sleep(everyMs);
      if (now() - start >= forMs) return null;
      if (gone()) return null;
      const job = await call<JobView>('/api/problems/' + id, { timeoutMs: 8000 });
      if (job.status === 'done') return checkProblem(job.problem);
      if (job.status === 'failed') return null;
    }
    return null;
  } catch {
    return null;
  }
}
