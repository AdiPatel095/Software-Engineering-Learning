// New problems for the rebuild screen through the SEL server (core/problems.ts), with the app's own `api()`.

import { problemWith } from '../core/problems.ts';
import { api } from './api.ts';

export const newProblem = (conceptId: string, alive?: () => boolean) => problemWith(api, conceptId, { alive });

/** Asks the server to keep a problem ready for the idea. Never throws; says nothing. */
export function warm(conceptId: string): void {
  api('/api/problems/warm', { body: { concept: conceptId }, timeoutMs: 8000 }).catch(() => {});
}
