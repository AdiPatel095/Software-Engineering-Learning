// Where the app is. Addresses are plain paths on the History API: `/`, `/play/coding/cd-arrays`,
// `/game/weigh/2`, `/learn/<concept>/<way>`, `/tutor/<thread>`. The query (`?dry`) is carried along every move.

import { create } from '../ui/store.ts';

export type Section = 'today' | 'play' | 'game' | 'learn' | 'speak' | 'tutor' | 'progress' | 'settings';

const SECTIONS: Section[] = ['today', 'play', 'game', 'learn', 'speak', 'tutor', 'progress', 'settings'];

/** The five places the bar offers, in its order. Settings is reached from Today; a game takes the whole screen. */
export const PLACES: { id: Section; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'play', label: 'Play' },
  { id: 'speak', label: 'Speak' },
  { id: 'tutor', label: 'Tutor' },
  { id: 'progress', label: 'Progress' },
];

function parse(pathname: string): { section: Section; rest: string[] } {
  const parts = pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const first = parts[0] as Section | undefined;
  if (!first) return { section: 'today', rest: [] };
  return SECTIONS.includes(first) ? { section: first, rest: parts.slice(1) } : { section: 'today', rest: [] };
}

type Route = {
  section: Section;
  rest: string[];
  /** How many moves this visit has made: `back` leaves the app's own history alone when there is none. */
  depth: number;
  go: (path: string, opts?: { replace?: boolean }) => void;
  /** One step back, or to `fallback` when the app was opened on this address. */
  back: (fallback?: string) => void;
};

export const useRoute = create<Route>((set, get) => ({
  ...parse(location.pathname),
  depth: 0,
  go(path, opts) {
    const url = path + location.search;
    if (opts?.replace) history.replaceState(null, '', url);
    else history.pushState(null, '', url);
    set({ ...parse(path.split('?')[0]), depth: get().depth + (opts?.replace ? 0 : 1) });
  },
  back(fallback = '/') {
    if (get().depth > 0) history.back();
    else get().go(fallback, { replace: true });
  },
}));

window.addEventListener('popstate', () => {
  useRoute.setState((s) => ({ ...parse(location.pathname), depth: Math.max(0, s.depth - 1) }));
});
