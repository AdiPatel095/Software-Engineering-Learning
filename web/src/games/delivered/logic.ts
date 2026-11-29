// Delivered: carry one message, place by place, from the sender to a phone that may be offline. A walk level
// has a route; tapping its next place moves the message there for nothing, tapping any other place costs one
// and moves nothing. A choice level offers two presses; the wrong one costs what the level says.

export type Place = 'server' | 'store' | 'registry' | 'inbox' | 'push' | 'phone';

/** The places in the order the board lays them out: two rows of three. */
export const PLACES: Place[] = ['server', 'store', 'registry', 'phone', 'push', 'inbox'];

export const NAME: Record<Place, string> = {
  server: 'chat server',
  store: 'message store',
  registry: 'connection registry',
  inbox: 'inbox',
  push: 'push service',
  phone: 'phone',
};

export const LINE: Record<Place, string> = {
  server: 'The chat server holds the live sockets.',
  store: 'The store keeps every message, in order, by chat.',
  registry: "The registry says which server holds a device's socket.",
  inbox: 'The inbox holds what a device has not acknowledged.',
  push: 'The push service can only wake a phone.',
  phone: 'The phone shows what reaches it.',
};

export type WalkLevel = 'online' | 'offline' | 'back';
export const ROUTES: Record<WalkLevel, Place[]> = {
  online: ['server', 'store', 'registry', 'server', 'phone'],
  offline: ['server', 'store', 'registry', 'inbox', 'push'],
  back: ['server', 'inbox', 'phone', 'server', 'inbox'],
};

export type Walk = {
  /** How many places of the route have been reached. */
  done: number;
  /** Where the message is: the sender, or a place. */
  at: Place | 'sender';
  visited: Place[];
  spent: number;
};

export const startWalk = (level: WalkLevel): Walk => ({ done: 0, at: level === 'back' ? 'phone' : 'sender', visited: [], spent: 0 });

export const nextPlace = (route: Place[], s: Walk): Place | null => route[s.done] ?? null;
export const walked = (route: Place[], s: Walk) => s.done >= route.length;

/** Tap a place. The next place of the route moves the message; any other costs one and moves nothing. */
export function tapPlace(route: Place[], s: Walk, p: Place): { state: Walk; right: boolean } {
  if (walked(route, s)) return { state: s, right: false };
  if (nextPlace(route, s) === p) {
    return { state: { ...s, done: s.done + 1, at: p, visited: s.visited.includes(p) ? s.visited : [...s.visited, p] }, right: true };
  }
  return { state: { ...s, spent: s.spent + 1 }, right: false };
}

/** Messages shown on the other phone: one when it arrives online, 42 and 43 when the phone comes back. */
export function shown(level: WalkLevel, route: Place[], s: Walk): number {
  const reached = route.slice(0, s.done).includes('phone');
  if (!reached) return 0;
  return level === 'back' ? 2 : 1;
}

/** The second line under a place's name, when it has one. */
export function note(level: WalkLevel, route: Place[], s: Walk, p: Place): string {
  if (level === 'offline' && p === 'registry' && s.visited.includes('registry')) return 'no socket';
  if (level === 'back' && p === 'inbox') return walked(route, s) ? 'empty' : '42, 43';
  return '';
}

export type ChoiceLevel = 'lostack' | 'group';
export type ChoiceId = 'show' | 'drop' | 'copy' | 'once';
export type Choice = { id: ChoiceId; label: string; right: boolean; cost: number; status: string };

export const CHOICES: Record<ChoiceLevel, Choice[]> = {
  lostack: [
    { id: 'show', label: 'Show it', right: false, cost: 3, status: 'the user sees 42 twice' },
    { id: 'drop', label: 'Drop it: same id', right: true, cost: 0, status: '' },
  ],
  group: [
    { id: 'copy', label: 'Copy it into every inbox', right: false, cost: 2, status: '200 writes for one message' },
    { id: 'once', label: 'Write it once, members pull', right: true, cost: 0, status: '1 write' },
  ],
};

/** The figure on a choice level after a press: times 42 is shown, or writes made for the message. */
export function choiceFigure(level: ChoiceLevel, pressed: ChoiceId | null): number {
  if (level === 'lostack') return pressed === 'show' ? 2 : 1;
  if (pressed === 'copy') return 200;
  if (pressed === 'once') return 1;
  return 0;
}
