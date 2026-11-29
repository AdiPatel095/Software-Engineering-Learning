// Type a URL: you are the request. Two kinds of level.
//   walk:  a map of the places a request can go. Tap the next one: the right place takes you there and says
//          what happened, a wrong one says why not. Either way the tap is a turn. Round trips are counted
//          apart: the lookups, the handshakes and the request itself, not the hops inside the site.
//   fetch: the page needs six images. Put the requests on connections and let a round trip pass. A new
//          connection takes two round trips to open (TCP, then TLS); `streams` is how many requests one
//          connection carries at once: 1 on HTTP/1.1, all six on HTTP/2.

export type Place = 'cache' | 'resolver' | 'root' | 'tld' | 'ns' | 'tcp' | 'tls' | 'lb' | 'web' | 'app' | 'db';
/** A first visit, the same site a minute later, and a host whose certificate names another host. */
export type Visit = 'first' | 'again' | 'badname';
export type Setup = { kind: 'walk'; visit: Visit } | { kind: 'fetch'; streams: number };

export type Hop = { place: Place; said: string; trip: boolean };

const LOOKUPS: Hop[] = [
  { place: 'resolver', said: 'asked for the address', trip: true },
  { place: 'root', said: 'asked who knows .com', trip: true },
  { place: 'tld', said: 'asked who knows this site', trip: true },
  { place: 'ns', said: 'got the address', trip: true },
];
const INSIDE: Hop[] = [
  { place: 'web', said: 'passed on to the app', trip: false },
  { place: 'app', said: 'ran the handler', trip: false },
  { place: 'db', said: 'read the rows', trip: false },
];

/** The places a visit goes through, in order. */
export function route(visit: Visit): Hop[] {
  if (visit === 'again') {
    return [{ place: 'cache', said: 'address is still cached', trip: false }, { place: 'lb', said: 'sent on the open connection', trip: true }, ...INSIDE];
  }
  const open: Hop[] = [{ place: 'cache', said: 'no address cached', trip: false }, ...LOOKUPS, { place: 'tcp', said: 'SYN, SYN-ACK, ACK', trip: true }];
  if (visit === 'badname') return [...open, { place: 'tls', said: 'certificate names another host', trip: true }];
  return [...open, { place: 'tls', said: 'certificate checked, keys agreed', trip: true }, { place: 'lb', said: 'request sent, server picked', trip: true }, ...INSIDE];
}

export type Walk = {
  visit: Visit;
  /** How many places of the route have been reached. */
  at: number;
  turns: number;
  /** Round trips so far. */
  trips: number;
  /** What the last tap came to, and whether it was the right place. */
  said: string;
  ok: boolean;
  last: Place | null;
};

export const startWalk = (visit: Visit): Walk => ({ visit, at: 0, turns: 0, trips: 0, said: '', ok: true, last: null });

/** The walk is over: the page is on its way back, or the request has stopped for good. */
export const arrived = (s: Walk) => s.at === route(s.visit).length;
export const stopped = (s: Walk) => s.visit === 'badname' && arrived(s);
export const been = (s: Walk, place: Place) => route(s.visit).slice(0, s.at).some((h) => h.place === place);

/** Why a place is not where the request goes next. */
export function whyNot(s: Walk, place: Place): string {
  if (been(s, place)) return 'been there already';
  const looked = been(s, 'cache');
  // A minute later the browser still holds the address and the connection it made.
  const warm = s.visit === 'again';
  const address = warm ? looked : been(s, 'ns');
  switch (place) {
    case 'resolver':
    case 'root':
    case 'tld':
    case 'ns':
      if (!looked) return 'look in your own cache first';
      if (address) return 'the address is cached';
      if (!been(s, 'resolver')) return 'your resolver does the asking';
      return place === 'tld' ? 'root has not pointed to .com yet' : '.com has not pointed to it yet';
    case 'tcp':
      return warm ? 'the connection is still open' : 'no address to connect to yet';
    case 'tls':
      return warm ? 'the connection is already secure' : 'no connection to secure yet';
    case 'lb':
      return !address ? 'no address yet' : !been(s, 'tcp') ? 'no connection yet' : 'not encrypted yet';
    case 'web':
      return 'the load balancer stands in front';
    case 'app':
      return 'the web server stands in front';
    case 'db':
      return 'only the app talks to it';
    default:
      return 'been there already';
  }
}

/** Tap a place. Right or wrong, it is a turn. */
export function tap(s: Walk, place: Place): Walk {
  if (arrived(s)) return s;
  const hop = route(s.visit)[s.at];
  if (hop.place !== place) return { ...s, turns: s.turns + 1, said: whyNot(s, place), ok: false, last: place };
  return { ...s, at: s.at + 1, turns: s.turns + 1, trips: s.trips + (hop.trip ? 1 : 0), said: hop.said, ok: true, last: place };
}

// ---------- six images ----------

export const IMAGES = 6;
/** Connections a browser opens to one site. */
export const LIMIT = 6;
/** Round trips before a new connection can carry a request: the TCP handshake, then the TLS handshake. */
export const OPENING = 2;

/** A connection: the round trips of handshake it still has to do, and the images it carries this round trip. */
export type Conn = { shaking: number; load: number[] };
export type Fetch = { streams: number; waiting: number[]; conns: Conn[]; back: number[]; turns: number };

/** The page is in: one connection is already open, kept alive from fetching it. */
export const startFetch = (streams: number): Fetch => ({
  streams,
  waiting: Array.from({ length: IMAGES }, (_, i) => i + 1),
  conns: [{ shaking: 0, load: [] }],
  back: [],
  turns: 0,
});

export const fetched = (s: Fetch) => s.back.length === IMAGES;
export const canOpen = (s: Fetch) => !fetched(s) && s.conns.length < LIMIT;
export const open = (s: Fetch): Fetch => (canOpen(s) ? { ...s, conns: [...s.conns, { shaking: OPENING, load: [] }] } : s);

/** Can connection c take the next waiting image? */
export const canPut = (s: Fetch, c: number) => s.waiting.length > 0 && s.conns[c]?.shaking === 0 && s.conns[c].load.length < s.streams;

export function put(s: Fetch, c: number): Fetch {
  if (!canPut(s, c)) return s;
  const [image, ...waiting] = s.waiting;
  return { ...s, waiting, conns: s.conns.map((k, i) => (i === c ? { ...k, load: [...k.load, image] } : k)) };
}

/** A round trip does something when a connection is carrying or shaking hands. */
export const canGo = (s: Fetch) => !fetched(s) && s.conns.some((k) => k.load.length > 0 || k.shaking > 0);

/** One round trip passes: what was sent comes back, and handshakes move on a step. */
export function go(s: Fetch): Fetch {
  if (!canGo(s)) return s;
  return {
    ...s,
    turns: s.turns + 1,
    back: [...s.back, ...s.conns.flatMap((k) => k.load)].sort((a, b) => a - b),
    conns: s.conns.map((k) => ({ shaking: Math.max(0, k.shaking - 1), load: [] })),
  };
}
