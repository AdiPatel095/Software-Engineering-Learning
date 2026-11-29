// Boot: read the log kept on this device and load the curriculum, then show the place the address names.
// A game or a session of a way takes the whole screen; every other place sits inside the frame.

import { createElement, Boundary, lazy, Suspense, useEffect, useState, type ReactNode } from '../ui/view.ts';

import { loadContent } from '../core/content.ts';
import { loadLearner, useLearner } from '../data/store.ts';
import { loadGames } from '../games/registry.ts';
import { Press } from '../ui/kit.tsx';
import { Frame } from './Frame.tsx';
import { useRoute, type Section } from './router.ts';

const AREAS: Record<Exclude<Section, 'game' | 'learn'>, ReturnType<typeof lazy<object>>> = {
  today: lazy(() => import('../areas/today/Today.tsx')),
  play: lazy(() => import('../areas/play/Play.tsx')),
  speak: lazy(() => import('../areas/speak/Speak.tsx')),
  tutor: lazy(() => import('../areas/tutor/Tutor.tsx')),
  progress: lazy(() => import('../areas/progress/Progress.tsx')),
  settings: lazy(() => import('../areas/settings/Settings.tsx')),
};
const GamePage = lazy(() => import('../areas/game/GamePage.tsx'));
const Learn = lazy(() => import('../areas/learn/Learn.tsx'));
const Onboarding = lazy(() => import('../areas/onboarding/Onboarding.tsx'));

/** A screen that throws shows this instead, and the rest of the app keeps working. Another address tries again. */
function Guard({ children, name }: { children: ReactNode; name: string }) {
  return (
    <Boundary
      name={name}
      fallback={(error) => (
        <div className="failed">
          <h1 className="t-title">This screen stopped working</h1>
          <p className="t-quiet selectable">{error instanceof Error ? error.message : String(error)}</p>
          <Press onClick={() => location.reload()}>Load it again</Press>
        </div>
      )}
    >
      {children}
    </Boundary>
  );
}

export function Root() {
  const [loaded, setLoaded] = useState(false);
  const { section, rest } = useRoute();
  const onboarded = useLearner((s) => s.state.profile.onboarded);
  const settled = useLearner((s) => s.sync.settled);

  useEffect(() => {
    void Promise.all([loadContent(), loadGames(), loadLearner()]).then(() => setLoaded(true));
  }, []);

  // A new device waits for the server's copy before deciding it is a fresh start.
  if (!loaded || (!onboarded && !settled)) return null;
  if (!onboarded) {
    return (
      <Suspense fallback={null}>
        <Onboarding />
      </Suspense>
    );
  }
  if (section === 'game') {
    return (
      <Guard name={`game/${rest.join('/')}`}>
        <Suspense fallback={null}>
          <GamePage />
        </Suspense>
      </Guard>
    );
  }
  if (section === 'learn') {
    return (
      <Guard name={`learn/${rest.join('/')}`}>
        <Suspense fallback={null}>
          <Learn />
        </Suspense>
      </Guard>
    );
  }
  const Area = AREAS[section];
  return (
    <Frame>
      <Guard name={section}>
        <Suspense fallback={null}>
          <Area />
        </Suspense>
      </Guard>
    </Frame>
  );
}
