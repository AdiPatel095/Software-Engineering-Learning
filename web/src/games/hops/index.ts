import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { route, type Setup, type Visit } from './logic.ts';

export type { Setup };

/** A walk is at par with no wrong tap: one turn for every place on the way. Two wrong taps are fair. */
const walk = (id: string, name: string, visit: Visit, goal: string, how: string, hint: string, insight: string): Level<Setup> => ({
  id,
  name,
  par: route(visit).length,
  fair: route(visit).length + 2,
  goal,
  how,
  hint,
  insight,
  setup: { kind: 'walk', visit },
});

const game: GameDef<Setup> = {
  id: 'hops',
  title: 'Type a URL',
  pitch: 'Be the request: go where a request goes, in order.',
  track: 'fundamentals',
  unit: 'fn-net',
  concepts: ['fn-net-url', 'sd-networking', 'fn-net-http'],
  minutes: 8,
  counts: ['turn', 'turns'],
  aim: 'A turn is one tap on a place, right or wrong. Fewest wins.',
  levels: [
    walk(
      'first',
      'First visit',
      'first',
      'What happens when you type a URL: a browser new to this HTTPS site asks it for a page. Go everywhere the request goes, in order, until the page is back.',
      'Tap the place the request goes next; a wrong place says why not and still costs a turn. The level ends when the page is back.',
      'Find the address first, starting close to home. Then open a connection, then secure it, and only then ask for the page.',
      'Seven round trips before the first byte of the page: four lookups to find the address, one to open the connection, one to secure it and one for the request itself.',
    ),
    walk(
      'again',
      'A minute later',
      'again',
      'What happens when you type a URL: a minute after a first visit, the browser asks the same HTTPS site for another page. Go where the request goes, in order.',
      'Tap the place the request goes next; a wrong place says why not and still costs a turn. The level ends when the page is back.',
      'The browser kept the address it found a minute ago, and it kept the connection open.',
      'One round trip where the first visit took seven. The address was still cached and the connection was kept alive, so the lookups and both handshakes were skipped.',
    ),
    {
      id: 'six-h1',
      name: 'Six images, HTTP/1.1',
      // Found by search in the test: three more connections at once, and the open one kept busy meanwhile.
      par: 3,
      // One or two more connections.
      fair: 4,
      goal: 'HTTP/1.1: a page needs six images. One connection is open; each carries one request at a time, and a new one takes 2 round trips to open. Get all six back.',
      how: 'Tap a connection to put the next image on it, or press Open a connection, then Wait one round trip. It ends when all six are back.',
      aim: 'A turn is one round trip waited. Fewest wins.',
      hint: 'Start the new connections at once, and keep the open one busy while they shake hands.',
      insight: 'Three round trips: the open connection fetched an image at a time while the new ones did their TCP and TLS handshakes, and then the rest ran side by side. That is why browsers open about six connections to a site on HTTP/1.1.',
      setup: { kind: 'fetch', streams: 1 },
    },
    {
      id: 'six-h2',
      name: 'Six images, HTTP/2',
      par: 1,
      // What the HTTP/1.1 habit of spreading over new connections costs here.
      fair: 3,
      goal: 'HTTP/2: a page needs six images. One connection is open and carries many requests at once; a new one takes 2 round trips to open. Get all six back.',
      how: 'Tap a connection to put the next image on it, or press Open a connection, then Wait one round trip. It ends when all six are back.',
      aim: 'A turn is one round trip waited. Fewest wins.',
      hint: 'Nothing has to wait for a handshake.',
      insight: 'One connection, six requests interleaved, one round trip: multiplexing replaces the six-connection workaround. It is still one TCP connection, so a single lost packet stalls all six.',
      setup: { kind: 'fetch', streams: 6 },
    },
    walk(
      'badname',
      'No page',
      'badname',
      'What happens when you type a URL, when it fails: this HTTPS request never brings a page back. Go everywhere it goes, in order, until it stops for good.',
      'Tap the place the request goes next; a wrong place says why not and still costs a turn. The level ends where the request stops.',
      'Everything up to the connection works. What does a browser check before it will send anything over HTTPS?',
      'It stopped at the TLS handshake. The certificate named another host, so the browser refused before it sent any request: the web server, the app and the database never saw one.',
    ),
  ],
  lesson: {
    name: 'What happens when you type a URL',
    principle:
      'Before the first byte of a page arrives the request has made a chain of round trips: DNS to find the address, a TCP handshake to open a connection, a TLS handshake to secure it, and only then the HTTP request. Most of what makes a second visit fast is skipping them: cached answers, connections kept alive, and HTTP/2 carrying many requests on one connection.',
    interview:
      'Walk it in that order and count the round trips aloud: cold HTTPS on TCP with TLS 1.3 is DNS plus three, a warm connection is one. Say that the address usually belongs to a load balancer or a CDN edge, which terminates TLS, and that every step has a cache. Expect the follow-ups: what HTTP/3 changes (QUIC over UDP, one combined handshake, no TCP head-of-line blocking) and what a stale DNS answer does until its TTL runs out.',
    code: `// One client for the whole process. It keeps
// connections open, so only the first call to
// a host pays for DNS, TCP and TLS.
static final HttpClient CLIENT =
    HttpClient.newBuilder()
        .version(HttpClient.Version.HTTP_2)
        .connectTimeout(Duration.ofSeconds(2))
        .build();

String get(String url) throws Exception {
  HttpRequest req = HttpRequest
      .newBuilder(URI.create(url))
      .GET()
      .build();
  // First call: DNS, TCP, TLS, the request.
  // Later calls: the request's round trip.
  return CLIENT
      .send(req, BodyHandlers.ofString())
      .body();
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
