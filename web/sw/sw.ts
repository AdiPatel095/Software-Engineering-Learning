// The service worker: SEL offline. build.rs writes dist/sw.js as `const BUILD = '<id>';` followed by this file
// compiled, so every build is a new worker. Installing keeps every file of the build (dist/files.json) in a cache
// named for it; the app is then served from that cache, with any address inside the app answered by its
// index.html. /api, /pair and /oauth always go to the network. A new build waits until no window uses the old
// one, or until the page asks it to take over (Settings, "Install build").

declare const BUILD: string;

type Client = { postMessage(m: unknown): void };
type ExtendableEvent = Event & { waitUntil(p: Promise<unknown>): void };
type FetchEvent = ExtendableEvent & { request: Request; respondWith(r: Response | Promise<Response>): void };
type MessageEvt = ExtendableEvent & { data: unknown; ports: MessagePort[] };
type Scope = {
  addEventListener(type: 'install' | 'activate', fn: (e: ExtendableEvent) => void): void;
  addEventListener(type: 'fetch', fn: (e: FetchEvent) => void): void;
  addEventListener(type: 'message', fn: (e: MessageEvt) => void): void;
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void>; matchAll(): Promise<Client[]> };
  location: Location;
};

const sw = self as unknown as Scope;
const NAME = `sel-${BUILD}`;
const NETWORK_ONLY = /^\/(api|pair|oauth)(\/|$)/;

sw.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const res = await fetch(`/files.json?build=${encodeURIComponent(BUILD)}`, { cache: 'no-store' });
      const files = (await res.json()) as string[];
      const cache = await caches.open(NAME);
      // A few at a time: the phone may be on a slow line.
      for (let i = 0; i < files.length; i += 24) await cache.addAll(files.slice(i, i + 24).map((f) => new Request(f, { cache: 'no-store' })));
    })(),
  );
});

sw.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key.startsWith('sel-') && key !== NAME) await caches.delete(key);
      await sw.clients.claim();
    })(),
  );
});

sw.addEventListener('message', (e) => {
  const data = e.data as { type?: string } | null;
  if (data?.type === 'build') e.ports[0]?.postMessage(BUILD);
  if (data?.type === 'skip') void sw.skipWaiting();
});

sw.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== sw.location.origin || NETWORK_ONLY.test(url.pathname)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(NAME);
      // A place inside the app (no extension) is the app's page.
      const key = /\.[a-z0-9]+$/i.test(url.pathname) ? url.pathname : '/index.html';
      const hit = await cache.match(key);
      if (hit) return hit;
      return fetch(req);
    })(),
  );
});
