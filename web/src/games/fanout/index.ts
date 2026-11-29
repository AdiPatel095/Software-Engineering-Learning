import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { author, parFor, type Setup } from './logic.ts';

export type { Setup } from './logic.ts';

const HINT = 'Pushing costs a write for every follower, each time the author posts. Pulling costs a fetch each time one of their followers opens a feed. Compare the two numbers.';

const level = (id: string, name: string, setup: Setup, goal: string, how: string, insight: string): Level<Setup> => ({
  id,
  name,
  par: parFor(setup),
  fair: parFor(setup) + 1,
  goal,
  how,
  hint: HINT,
  insight,
  setup,
});

const game: GameDef<Setup> = {
  id: 'fanout',
  title: 'Fan out',
  pitch: 'Choose, author by author, whether a post is pushed to followers or pulled when they look.',
  track: 'system-design',
  unit: 'sd-classics',
  concepts: ['sd-design-news-feed'],
  minutes: 6,
  counts: ['wrong call', 'wrong calls'],
  aim: 'A wrong call is an author sent a dearer way than their cheapest. None is best.',
  levels: [
    level(
      'ordinary',
      'Ordinary people',
      { start: 'pull', offerActive: false, authors: [author('A', 8, 1, 40), author('B', 12, 2, 60), author('C', 20, 1, 100), author('D', 15, 2, 75), author('E', 30, 1, 150)] },
      'A news feed: for 5 authors, push each post into every follower\'s feed when posted, or pull it when a follower opens a feed. Spend the fewest writes and fetches.',
      'Each row is an author with their followers, posts and feed opens. Tap Push or Pull on every row, then press Run the day.',
      'Everyone here posts once or twice and is read all day. Pushing costs 112 writes; pulling costs 425 fetches.',
    ),
    level(
      'quiet',
      'A quiet network',
      { start: 'push', offerActive: false, authors: [author('A', 40, 3, 20), author('B', 25, 2, 10), author('C', 60, 1, 30), author('D', 10, 4, 12), author('E', 35, 2, 90)] },
      'A news feed: for 5 authors, push each post into every follower\'s feed when posted, or pull it when a follower opens a feed. Spend the fewest writes and fetches.',
      'Each row is an author with their followers, posts and feed opens. Tap Push or Pull on every row, then press Run the day.',
      'Feeds were rarely opened, so most pushed posts were never read: pulling won for four authors. E was read enough to be worth pushing. The choice is made author by author.',
    ),
    level(
      'star',
      'One star',
      { start: 'push', offerActive: false, authors: [author('A', 20, 2, 100), author('B', 15, 1, 60), author('C', 30, 2, 150), author('D', 12, 3, 48), author('S', 5000, 10, 20000)] },
      'A news feed: for 5 authors, one with 5,000 followers, push posts to each follower\'s feed when posted, or pull them at read time. Fewest writes and fetches wins.',
      'Each row is an author with their followers, posts and feed opens. Tap Push or Pull on every row, then press Run the day.',
      'Ten posts to 5,000 followers is 50,000 writes, most of them for people who will not look today. Pull the star at read time and push everyone else: the hybrid.',
    ),
    level(
      'asleep',
      'Followers who are not there',
      {
        start: 'push',
        offerActive: true,
        authors: [author('A', 200, 2, 100, 20), author('B', 500, 1, 300, 50), author('C', 80, 1, 400, 80), author('D', 1000, 8, 500, 100), author('E', 60, 3, 30, 6)],
      },
      'A news feed: for 5 authors, push posts to followers when posted, pull them when a feed opens, or push to active followers only. Fewest writes and fetches wins.',
      'Each row is an author with followers, active ones, posts and feed opens. Tap a way on every row, then press Run the day.',
      "Nine followers in ten had not opened the app in a month. Pushing only to the active ones cut 9,160 writes to 688, and a returning user's feed is rebuilt when they come back.",
    ),
  ],
  lesson: {
    name: 'Fan-out on write, on read, and the hybrid',
    principle:
      "A feed can be built when someone posts or when someone looks. Pushing a post into every follower's list makes reading cheap and posting cost the follower count. Pulling at read time is the opposite. Real feeds do both: they push for ordinary accounts, skip followers who are not active, and pull the few accounts whose following is huge.",
    interview:
      'This is the deep dive the news feed prompt exists for. Say the average first: a few hundred followers makes fan-out on write fine. Then say what breaks it: one post to a hundred million followers. Give the hybrid with a follower threshold, then name what else is asked: cursor pagination, feed lists that hold ids and not bodies, and rebuilding the feed of a user who comes back.',
    code: `void onPost(Post p) {
  postCache.put(p.id, p);
  if (followers(p.author) > CELEBRITY) return;
  for (long f : activeFollowers(p.author))
    feed(f).pushFront(p.id);  // on write
}

List<Post> feed(long user, long cursor) {
  var ids = feed(user).after(cursor, 20);
  for (long star : starsFollowedBy(user))
    ids = merge(ids, recent(star, cursor));
  return postCache.getAll(ids); // hydrate
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
