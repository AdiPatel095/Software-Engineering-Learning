// The curriculum (about 2 MB of lessons, questions and scripts) loads as its own part, after the first paint.
// `loadContent()` runs once before the app renders; after that `content()` is synchronous.
import type * as Curriculum from '../../../engine/content/index.ts';
import type { Baseline } from '../../../engine/content/baseline.ts';

let loaded: typeof Curriculum | null = null;
let baseline: Baseline | null = null;

export async function loadContent() {
  const [c, b] = await Promise.all([import('../../../engine/content/index.ts'), import('../../../engine/content/baseline.ts')]);
  loaded = c;
  baseline = b.BASELINE;
}

export function content(): typeof Curriculum {
  if (!loaded) throw new Error('The curriculum is read before it has loaded');
  return loaded;
}

export function startingPoint(): Baseline {
  if (!baseline) throw new Error('The baseline is read before it has loaded');
  return baseline;
}
