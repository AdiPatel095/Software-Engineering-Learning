// Fan out: for each author, a post travels either by push (written into every follower's feed when it is
// posted), by pull (fetched when a follower opens their feed) or, where offered, by push to the active
// followers only. A plan is one way per author; it is scored by how many authors were sent the dear way.

export type Way = 'push' | 'pull' | 'active';
export const WAY_LABEL: Record<Way, string> = { push: 'Push', pull: 'Pull', active: 'Push to active' };

export type Author = {
  name: string;
  followers: number;
  /** Followers who open the app. Equal to `followers` unless the level says otherwise. */
  active: number;
  posts: number;
  /** Feed opens by their followers over the day. */
  opens: number;
};

export type Setup = { start: Way; offerActive: boolean; authors: Author[] };

export const author = (name: string, followers: number, posts: number, opens: number, active = followers): Author => ({ name, followers, active, posts, opens });

export function waysOf(setup: Pick<Setup, 'offerActive'>): Way[] {
  return setup.offerActive ? ['push', 'pull', 'active'] : ['push', 'pull'];
}

export function costOf(a: Author, way: Way): number {
  if (way === 'push') return a.posts * a.followers;
  if (way === 'pull') return a.opens;
  return a.posts * a.active;
}

export function bestCost(a: Author, ways: Way[]): number {
  return Math.min(...ways.map((w) => costOf(a, w)));
}

/** The first way, in the order offered, that costs the best cost. */
export function bestWay(a: Author, ways: Way[]): Way {
  const best = bestCost(a, ways);
  return ways.find((w) => costOf(a, w) === best)!;
}

export const isRight = (a: Author, way: Way, ways: Way[]) => costOf(a, way) === bestCost(a, ways);

/** The plan's score: the number of authors whose way is not right. */
export function wrongCalls(setup: Setup, plan: Way[]): number {
  const ways = waysOf(setup);
  return setup.authors.filter((a, i) => !isRight(a, plan[i], ways)).length;
}

export function totalCost(setup: Setup, plan: Way[]): number {
  return setup.authors.reduce((sum, a, i) => sum + costOf(a, plan[i]), 0);
}

/** Every plan, one way per author. */
export function allPlans(setup: Setup): Way[][] {
  const ways = waysOf(setup);
  let plans: Way[][] = [[]];
  for (let i = 0; i < setup.authors.length; i++) plans = plans.flatMap((p) => ways.map((w) => [...p, w]));
  return plans;
}

/** Par: the fewest wrong calls of any plan, by trying every plan. */
export function parFor(setup: Setup): number {
  return Math.min(...allPlans(setup).map((p) => wrongCalls(setup, p)));
}

/** The status line after the run. */
export function verdict(wrong: number): string {
  if (wrong === 0) return 'Every author went the cheap way';
  return `${wrong === 1 ? '1 author' : `${wrong} authors`} sent the dear way`;
}

export const num = (n: number) => n.toLocaleString('en-US');

/** The line under an author's letter. */
export function describe(a: Author, offerActive: boolean): string {
  const posts = a.posts === 1 ? '1 post' : `${num(a.posts)} posts`;
  const opens = `${num(a.opens)} feed ${a.opens === 1 ? 'open' : 'opens'}`;
  return offerActive ? `${num(a.followers)} followers, ${num(a.active)} active, ${posts}, ${opens}` : `${num(a.followers)} followers, ${posts}, ${opens}`;
}
