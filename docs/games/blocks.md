# Games: system design building blocks (track `system-design`)

Build these five. Rules for building are in `web/GAMES.md`. These are small simulations played in turns
(nothing runs on a clock: a turn advances when the player acts or presses a "Next" press).

## `shelf` — "Shelf" (concepts `sd-caching`, `sd-lld-cache`, `cd-stateful-design`; unit `sd-blocks`)
You are the cache. A shelf of k seats beside a far warehouse. Requests for items (lettered beads) arrive one
at a time. On the shelf: free. Not on the shelf: fetching costs 1, and when the shelf is full the player must
tap the bead to throw out. The player cannot see what comes next, except in the last level.
Readout: "fetches". Under the shelf, each bead shows how long ago it was last asked for, and how often.
Par is what "throw out the least recently used" pays on that sequence; fair is what "throw out the oldest
arrival" pays (make sure the levels separate them). After a run the result line says what least-recently-used,
least-often-used and an oracle would each have paid.
Levels: a loop over a few items (k = 3); a hot set with one-off strangers passing through (k = 3: recency gets
polluted, frequency wins: here par is the least-often-used figure); a shifting hot set (k = 4: frequency
clings to the past, recency wins). Last level shows the next 8 requests: par is the oracle's count (throw out
the one needed farthest in the future, Belady), proving how good a policy could ever be.
Lesson: a cache is a bet about the future made from the past. LRU bets on recency, LFU on frequency; each
loses to a workload shaped against it; the oracle is the ceiling. Say how LRU is built (hash map plus a
doubly linked list, both O(1)). Code: LinkedHashMap-based LRU, or the get/put of map + list.

## `lanes` — "Lanes" (concepts `sd-load-balancing`, `fn-net-lb`; unit `sd-blocks`)
You are the load balancer. Requests (beads whose size is their work) arrive one per turn; tap a server lane
to send it there. Each server does a fixed amount of work per turn; a lane shows the work still queued.
Cost is the total turns requests spent waiting; readout: "longest wait so far".
Par is what "send it to the lane with the least work left" pays, by simulation; fair is what round robin
pays. Levels: equal requests, equal servers (round robin is fine: par equals fair, so set fair = par + 2);
mixed sizes (least work wins); one server half as fast (weights); then "sticky": each request has a color and
must go where its color went before: the player assigns colors to servers, and one server dies mid-level:
count how many colors had to move, first with "color number mod servers", then with a ring.
Lesson: round robin is only fair when requests and servers are equal; least-connections follows the real
load; sticky sessions tie your hands, and consistent hashing limits the damage when a server leaves.

## `bucket` — "Bucket" (concepts `sd-rate-limiting`, `sd-design-rate-limiter`; unit `sd-blocks`)
You are the rate limiter, then its attacker. Time moves in turns. A bucket holds tokens (beads) up to a
capacity; a fixed number drip in each turn; a request passes if it can take a token.
Levels 1-3, set it up: two dials (capacity, drip per turn) set by sliding beads, then "Run" plays a scripted
day: a good client with honest bursts and an abuser flooding. Cost is good requests refused plus abusive
requests let through beyond the allowance, summed over the run that the player commits to with "Keep these
settings" (they may run as often as they like; only the kept run is scored). Par 0, found by search over the
dial range in the test; fair 2.
Level 4, break it: a fixed-window counter allowing 10 per minute. The player places 20 requests on a
two-minute time line to get as many through as possible; cost is 20 minus those let through; par 0 (all 20
pass by straddling the boundary). Level 5: the same attack against a sliding window or a token bucket gets
at most 10 in any minute: cost is (requests let through - the best possible), par 0, and the insight is that
the limit now holds.
Readout: "tokens in the bucket" while running; "let through in the worst minute" in the attack levels.
Lesson: a token bucket allows bursts up to its capacity and a steady rate after; fixed windows leak twice the
limit at the boundary; sliding windows and buckets do not. Say where the limiter lives and what it keys on.

## `ring` — "Ring" (concept `sd-sharding`; unit `sd-storage`)
Keys (small beads) and servers (large beads) on a ring. A key belongs to the first server clockwise from it.
Level 1, the old way: no ring, a table of "key number mod servers" with 3 servers and 12 keys; the player
presses "Add a server" and watches: readout "keys that had to move" (most of them). Solved by pressing it.
Par equals the count (it is a demonstration level; make par = fair = that count).
Levels 2-4, the ring: a server must be added; the player drags it round the ring and drops it. Cost is keys
moved plus 2 x the difference between the busiest and the idlest server afterwards. Par by trying every
position in the test. Level 5: a server dies and its keys land on its neighbor; the player then places three
small markers per server (virtual nodes) to even the load: cost is the busiest minus the idlest server.
Readout: "keys that had to move".
Lesson: consistent hashing moves only the keys of one arc when a server comes or goes, about 1/n of them,
where mod-n moves nearly all. Virtual nodes smooth the load. Say what still hurts: hot keys, and rebalancing.

## `quorum` — "Quorum" (concepts `sd-replication`, `sd-consensus-quorums`, `sd-consistency`; unit `sd-storage`)
N replicas (beads). A write was acknowledged by W of them; which ones is not known. Reading a replica costs
1 (tap it). Goal: be certain you have seen the latest write, with the fewest reads. The game is an adversary:
every replica you read is stale for as long as that is still possible, so the latest value turns up only on
read number N - W + 1. Readout: "replicas that could all still be stale".
Levels: N = 3, W = 2 (par 2); N = 5, W = 3 (par 3); N = 5, W = 1 (par 5); N = 5, W = 5 (par 1).
Then two design levels: slide W and R (beads on two rods) for a workload given as counts of reads and writes,
with the rules "never a stale read" (R + W > N) and "keep working with one replica down" (R and W at most
N - 1). Cost is reads x R + writes x W above the cheapest legal setting (par 0); an illegal setting is shown
failing: the adversary plays the stale read, or the down replica blocks a write.
Lesson: R + W > N means every read overlaps the latest write in at least one replica. Tuning R and W trades
read cost against write cost; W = N or R = N stops working when a single replica is down. Mention
leader-follower lag and read-your-writes as the everyday form of the same thing.
