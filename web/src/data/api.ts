// Calls to the SEL server. Every address is the page's own: the server serves the app, on a phone's home screen,
// in a Dock app or in a browser tab.

/** `?dry` on any address: reads as usual, refuses every write, keeps nothing on the device. For checking screens. */
export const DRY = new URLSearchParams(location.search).has('dry');
/** True when SEL runs as an installed app (home screen or Dock) rather than in a browser tab. */
export const INSTALLED =
  typeof matchMedia === 'function' && (matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

export class ServerError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** `safe`: the call changes nothing on the server (grading an answer), so it is sent in a dry run too. */
export async function api<T>(path: string, init: { method?: string; body?: unknown; timeoutMs?: number; safe?: boolean } = {}): Promise<T> {
  const method = init.method ?? (init.body === undefined ? 'GET' : 'POST');
  if (DRY && method !== 'GET' && !init.safe) throw new ServerError('Dry run: nothing is sent', 0);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), init.timeoutMs ?? 15_000);
  try {
    const res = await fetch(path, {
      method,
      headers: { 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: 'include',
      signal: ctrl.signal,
    });
    const text = await res.text();
    let data: { error?: string } = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new ServerError('Unexpected answer from the SEL server', res.status);
    }
    if (!res.ok) throw new ServerError(data.error ?? `HTTP ${res.status}`, res.status);
    return data as T;
  } catch (e) {
    if (e instanceof ServerError) throw e;
    throw new ServerError(ctrl.signal.aborted ? 'The SEL server did not answer in time' : 'Cannot reach the SEL server', 0);
  } finally {
    clearTimeout(timer);
  }
}
