// The frame around every place: on a phone a rod of five places along the bottom, with one bead that slides
// to where you are; on a wide window the same rod stands down the left side.

import { createElement, Fragment, useEffect, useRef, useState, type ReactNode } from '../ui/view.ts';

import { useLearner } from '../data/store.ts';
import { Icon, Pick } from '../ui/kit.tsx';
import { PLACES, useRoute, type Section } from './router.ts';

export function useWide() {
  const query = '(min-width: 900px)';
  const [wide, setWide] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}

const pathOf = (id: Section) => (id === 'today' ? '/' : `/${id}`);

export function Frame({ children }: { children: ReactNode }) {
  const { section, rest, go } = useRoute();
  const wide = useWide();
  const sync = useLearner((s) => s.sync);
  const scroller = useRef<HTMLElement>(null);
  const place = PLACES.some((p) => p.id === section) ? section : 'today';
  const where = `${section}/${rest.join('/')}`;

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [where]);

  const pick = <Pick options={PLACES} value={place} onChange={(id) => go(pathOf(id))} vertical={wide} label="Places" />;

  return (
    <div className="frame" data-wide={wide ? '' : undefined}>
      {wide && (
        <nav className="spine">
          <p className="spine__mark">SEL</p>
          {pick}
          <div className="spine__foot">
            <button type="button" className="spine__key" data-on={section === 'settings' ? '' : undefined} onClick={() => go('/settings')}>
              <Icon name="gear" />
              Settings
            </button>
            <p className="t-label spine__sync" data-state={sync.state}>
              {sync.state === 'error' ? 'Not reaching the server' : sync.state === 'syncing' ? 'Syncing' : 'In step with the server'}
            </p>
          </div>
        </nav>
      )}
      <main className="frame__area" ref={scroller}>
        {children}
      </main>
      {!wide && <nav className="bar">{pick}</nav>}
    </div>
  );
}

/** A place's page: a column with the gutters every place shares. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`page ${className ?? ''}`}>{children}</div>;
}
