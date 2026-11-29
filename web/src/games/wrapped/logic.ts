// Wrapped: what survives of a Go error as it is passed up, and the nil that is not nil.
//
// Passing up: the error is born in the store; the store's return and then the service's return each pass it
// on one way. The top (the handler) can see three things: the cause (the original still on the chain), the
// store's words and the service's words. The other levels are one choice each, with a cost per wrong way.

/** How a layer passes the error up. */
export type PassWay = 'asis' | 'wrap' | 'remake' | 'drop';

export const PASS_WAYS: PassWay[] = ['asis', 'wrap', 'remake', 'drop'];

/** The way as the board names it. */
export const PASS_LABEL: Record<PassWay, string> = {
  asis: 'return err',
  wrap: '%w',
  remake: '%v',
  drop: 'return nil',
};

export type Seen = {
  /** Nothing went up: a layer returned nil. */
  dropped: boolean;
  /** The original is still on the chain. */
  cause: boolean;
  storeWords: boolean;
  serviceWords: boolean;
};

const adds = (w: PassWay) => w === 'wrap' || w === 'remake';

export function seen(store: PassWay, service: PassWay): Seen {
  if (store === 'drop' || service === 'drop') return { dropped: true, cause: false, storeWords: false, serviceWords: false };
  return {
    dropped: false,
    // A %v anywhere cuts the chain under it, and the cause sits at the bottom.
    cause: store !== 'remake' && service !== 'remake',
    // Words already added stay in the message as text, whatever a layer above does.
    storeWords: adds(store),
    serviceWords: adds(service),
  };
}

/** How many of the three things the top can see. */
export const count = (s: Seen) => +s.cause + +s.storeWords + +s.serviceWords;

/** 5 when a layer drops it; else 3 when the cause is lost, plus 1 per layer's words not seen. */
export function passCost(store: PassWay, service: PassWay): number {
  const s = seen(store, service);
  if (s.dropped) return 5;
  return (s.cause ? 0 : 3) + (s.storeWords ? 0 : 1) + (s.serviceWords ? 0 : 1);
}

export const STORE_WORDS = 'store 42';
export const SERVICE_WORDS = 'service: load store';
export const CAUSE_TEXT = 'not found';

/** The message the top logs, or null when nothing came up. */
export function logged(store: PassWay, service: PassWay): string | null {
  if (store === 'drop' || service === 'drop') return null;
  let m = CAUSE_TEXT;
  if (adds(store)) m = `${STORE_WORDS}: ${m}`;
  if (adds(service)) m = `${SERVICE_WORDS}: ${m}`;
  return m;
}

/** The question the handler asks of the error. */
export type Ask = 'is' | 'as';

export const ASKED: Record<Ask, string> = {
  is: 'errors.Is(err, ErrNotFound)',
  as: 'errors.As(err, &nf)',
};

/** The handler's answer: it finds the cause only while it is on the chain. */
export const answer = (store: PassWay, service: PassWay) => seen(store, service).cause;

/** How far the error rose before it left (a drop), for the board: 0 store, 1 service, 2 handler. */
export const reach = (store: PassWay, service: PassWay) => (store === 'drop' ? 0 : service === 'drop' ? 1 : 2);

// ---------- the choices ----------

/** One way of a choice: `cost` 0 is the right one. */
export type Choice = { label: string; cost: number; status: string };

export const JOINED: Choice[] = [
  { label: 'return errA', cost: 1, status: 'the timeout is not in the log' },
  { label: 'fmt.Errorf("%v; %v", errA, errB)', cost: 3, status: 'the handler cannot recognise either' },
  { label: 'errors.Join(errA, errB)', cost: 0, status: '' },
];

export const FIX_CHECK: Choice[] = [
  { label: 'return (*MyErr)(nil)', cost: 1, status: 'still a pair with a type' },
  { label: 'return nil', cost: 0, status: '' },
];

export const EQUALS: Choice[] = [
  { label: 'err == ErrNotFound', cost: 3, status: 'false: the handler answers 500' },
  { label: 'errors.Is(err, ErrNotFound)', cost: 0, status: 'true: the handler answers 404' },
];

/** Level 4, step 1: what returning the pair costs, by what the type box holds. */
export function returnPair(typed: boolean): { cost: number; status: string } {
  return typed ? { cost: 0, status: 'err != nil is true: the pair has a type' } : { cost: 1, status: 'Go fills in the type: the caller sees *MyErr' };
}

/** The least a choice level can cost: the right way first. */
export const least = (ways: Choice[]) => Math.min(...ways.map((w) => w.cost));
