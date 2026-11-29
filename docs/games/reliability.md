# Games: reliability, storage and estimation (track `system-design`)

Build these six. Rules for building are in `web/GAMES.md`. Turn-based: nothing runs on a clock.

## `fence` — "Fencing" (concepts `sd-distributed-locks`; unit `sd-reliability`)
Two workers, a lock service that hands out a lease, and a store they both write to. Each worker's steps are a
column of beads: ask for the lock, get the lease, pause, wake, write, release. The player is the scheduler and
the clock: tap a worker to run its next step, or tap the clock to let time pass (leases expire).
Level 1, break it: reach a state where both workers have written believing they hold the lock. Cost is the
steps taken; par is the shortest such schedule (breadth-first search in the test). Readout: "workers that
believe they hold the lock".
Level 2: the lock service now numbers each lease (1, 2, 3...). The player chooses where the number is
checked by dragging a "check" bead onto the lock service, the worker, or the store; then the game plays its
own worst schedule against that choice and shows whether the old write still lands. Cost is wrong
placements; par 0. Only the store rejecting a number lower than the last it saw is safe.
Level 3: try to break the fenced system as in level 1: the stale write is refused; solved by pressing "It
holds" after the game has shown its search ("0 of N schedules corrupt the store"); pressing it before trying
a schedule costs nothing. Par 0.
Lesson: a lease can expire while its holder is paused, so "I hold the lock" is never something a worker can
know. A fencing token that only grows, checked by the resource itself, makes the late write harmless. This
is how a controller is fenced when it wakes up after it was replaced (epoch + advisory lock).

## `storm` — "Retry storm" (concepts `sd-resilience-patterns`, `sd-reliable-writes`; unit `sd-reliability`)
A service that can take c requests a turn and falls over for a few turns. Thirty clients each want one
request done. The player picks the clients' retry rule by sliding beads: wait before retrying (none, fixed,
doubling), spread (none, random jitter with a fixed seed), and a cap on tries. "Run" plays the turns:
requests are beads flying at the service; those over capacity bounce.
Cost is total attempts beyond 30, plus 5 for each client that gave up, plus 3 for each turn the service was
over capacity after it had recovered. Par by search over the settings; fair is par + 6.
Readout: "attempts so far".
Levels: a 2-turn outage (immediate retry floods the recovery); a 5-turn outage (fixed delay makes everyone
return at once: jitter fixes it); a service that is only slow, where retries make it slower (a retry budget
or circuit breaker: add a third control "stop trying when most calls fail").
Last level, a different trap: "pay once". A client sends a payment, the reply is lost, the client retries.
The player drags an idempotency key onto the request, or onto the server's handler, or uses none; the game
replays the lost reply. Cost is double charges. Par 0.
Lesson: retries turn a short outage into a long one when everyone retries at once. Back off exponentially,
add jitter, cap it, and stop when the service is clearly down (circuit breaker). A retry is only safe when
the operation is idempotent: send a key the server remembers.

## `majority` — "Majority" (concept `sd-consensus-quorums`; unit `sd-reliability`)
Five nodes (beads). The player sets a rule: "a group may elect a leader when it has at least Q nodes" (slide
Q on a rod, 1 to 5). Then the game, as the network, cuts the nodes into groups to break the rule: if two
groups each reach Q, there are two leaders (shown: split brain). If no cut can break it, the game then kills
nodes one at a time to see how many failures the rule survives while still electing a leader.
Cost: 3 for a rule that allows two leaders, plus the number of failures a better rule would have survived.
Par 0 at Q = 3. Levels: 3 nodes, 5 nodes, 7 nodes, then 4 nodes (an even count: Q = 3 and it survives only one
failure, no better than 3 nodes), then 6.
Readout: "leaders at once in the worst cut".
Lesson: any two majorities share a node, so two leaders cannot both be elected; a cluster of 2f + 1 nodes
survives f failures; an even node adds cost and no tolerance. This is the heart of Raft and of every quorum.

## `nines` — "Nines" (concept `sd-availability-failover`; unit `sd-reliability`)
Build a request path out of parts. Each part is a bead with an availability (99%, 99.9%...) and a price in
beads. Parts in a row all have to work (multiply); a part can be doubled side by side (it fails only when
both fail). The player adds a second copy of a part by tapping it; taps again to remove.
Readout: the path's availability, and under it the downtime a year in hours and minutes.
Goal: reach the target availability for the fewest beads. Cost is beads spent beyond the cheapest design that
reaches it (par 0, by search over which parts to double); missing the target cannot be submitted.
Levels: 2 parts at 99% each, target 99.9%; 4 parts, target 99.9% (find the weakest link); 5 parts with one
very cheap weak part and one expensive strong one, target 99.95%; a path where the failover itself is a part
with its own availability.
Lesson: availability multiplies along a chain, so the chain is worse than its weakest part; redundancy helps
only where it is applied, and the cheapest nine is always at the weakest link. Give the table: 99.9% is
about 8.8 hours a year, 99.99% about 53 minutes.

## `leftmost` — "Left to right" (concepts `sd-indexing`, `fn-db-indexes`; unit `sd-storage`)
A table of rows as beads carrying three small values (a, b, c). An index is the rows sorted by its columns in
order. Queries arrive ("a = 3", "a = 3 and b > 1", "b = 2", "a > 1 and c = 5", "order by b"). For each the
player picks how to answer it: "Seek" (jump by halving to where the matching rows start, then read along: a
few beads) or "Scan" (read every row). Seek is accepted only when the index order really groups the matching
rows together; otherwise it returns wrong rows and costs a full scan plus 3. Cost is rows read.
Levels 1-2: the index is (a, b, c), fixed, 16 rows: learn which queries can seek.
Levels 3-5: the player first drags the three columns into an order for the index, then a list of queries
runs with the best plan for each. Cost is rows read above the best order (par 0, by trying all six orders).
Level 5 has an equality and a range in the same query (equality columns go first).
Readout: "rows read".
Lesson: a composite index is one sort order: it helps a query only through its leftmost columns; equality
columns first, then one range, and the columns after a range do not narrow the search. Mention covering
indexes and what an index costs on writes.

## `napkin` — "Napkin" (concept `sd-estimation`; unit `sd-framework`)
Estimation as an abacus. A question such as "storage for a year of photo uploads" is a chain of factors, each
a rod on which the player sets a leading digit (1, 2, 5) and a power of ten by sliding beads: users a day,
photos per user, bytes per photo, days. The product is shown live in its unit (bytes, KB, MB, GB, TB, PB;
requests a second).
Cost is how many doublings the answer is off from the reference: 0 inside a factor of 2, 1 inside 4, and so
on; par 0, fair 1. The reference and each factor's sensible range come from the curriculum's estimation
lesson (`mobile/src/content/tracks/system-design/01-framework.ts`, concept `sd-estimation`): read it and use
its numbers and its questions.
Levels: requests a second from daily users; storage for a year; bandwidth; cache memory for the hot 20%;
how many servers. Give the facts a candidate is expected to know on the board as a small table (a day is
about 100,000 seconds; a million a day is about 12 a second).
Readout: the product, in its unit.
Lesson: estimation is multiplying a few rounded factors and keeping the units straight; being within a
factor of two is the goal, and the number exists to drive a design decision (one machine or a fleet, one
database or shards).
