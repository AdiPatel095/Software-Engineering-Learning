// SEL as an installed app: the service worker (/sw.js, from web/src/sw.ts) keeps every file of one build on the
// device, so the app opens with no network and syncs when the server is back. A newer build is fetched in the
// background and waits until every SEL window is closed, or until Settings installs it (`applyUpdate`); a page
// never mixes files from two builds. The event log is in IndexedDB, which the app asks the browser to keep.
// Nothing here runs in a dry run, which keeps nothing.

import { DRY } from '../data/api.ts';
import { create } from '../ui/store.ts';

/** This page's build and the build waiting to replace it, when there is one. */
export const useBuild = create<{ build: string | null; waiting: string | null }>(() => ({ build: null, waiting: null }));

let registration: ServiceWorkerRegistration | null = null;

async function buildOf(worker: ServiceWorker | null): Promise<string | null> {
  if (!worker) return null;
  return new Promise((resolve) => {
    const ch = new MessageChannel();
    const timer = setTimeout(() => resolve(null), 3000);
    ch.port1.onmessage = (e) => {
      clearTimeout(timer);
      resolve(typeof e.data === 'string' ? e.data : null);
    };
    worker.postMessage({ type: 'build' }, [ch.port2]);
  });
}

async function refresh() {
  const reg = registration;
  if (!reg) return;
  const [build, waiting] = await Promise.all([buildOf(navigator.serviceWorker.controller), buildOf(reg.waiting)]);
  useBuild.setState({ build, waiting: waiting && waiting !== build ? waiting : null });
}

export function register() {
  if (DRY || !('serviceWorker' in navigator)) return;
  void navigator.storage?.persist?.().catch(() => false);
  navigator.serviceWorker.register('/sw.js', { scope: '/' }).then(
    (reg) => {
      registration = reg;
      void refresh();
      reg.addEventListener('updatefound', () => {
        const next = reg.installing;
        next?.addEventListener('statechange', () => {
          if (next.state === 'installed') void refresh();
        });
      });
      // Look for a newer build when the app comes back to the front, and once an hour while it is open.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void reg.update().catch(() => {});
      });
      setInterval(() => void reg.update().catch(() => {}), 3_600_000);
    },
    () => {
      // Plain http on another device: no service worker is allowed there, and the app works online only.
    },
  );
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updating) location.reload();
    else void refresh();
  });
}

let updating = false;

/** Switches to the waiting build and loads the page again from it. */
export function applyUpdate() {
  const waiting = registration?.waiting;
  if (!waiting) return;
  updating = true;
  waiting.postMessage({ type: 'skip' });
}
