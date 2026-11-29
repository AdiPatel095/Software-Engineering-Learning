# Games: networking and databases (track `fundamentals`)

Build these five. Rules for building are in `web/GAMES.md`. Turn-based.

## `lossy` — "Lossy line" (concept `fn-net-tcp-udp`; unit `fn-net`)
You are the sender. Eight numbered beads must reach the far end of a line in order. Each turn the player
sends one bead (1 per send); the line loses some (a fixed script per level, not shown in advance). After each
turn the receiver's acknowledgement comes back: "I have everything up to 3" (cumulative).
Readout: "delivered in order". Par is what a sender does that resends exactly what was lost, by simulation;
fair is par + 3.
Levels: no loss (8 sends: learn the acknowledgement); one loss in the middle (the acknowledgement stalls:
resend that one, not everything after it); a burst of three lost; one where an acknowledgement repeats three
times (fast retransmit: resend without waiting). Last level is the other protocol: a live call, where a bead
that arrives more than 2 turns late is useless; resending costs and gains nothing; par is 8 sends with the
gaps left alone.
Lesson: TCP numbers the bytes, acknowledges cumulatively and resends what is missing, so the receiver gets an
ordered stream at the price of waiting; UDP sends and forgets, which is right when late is worthless. Name
the three-way handshake and head-of-line blocking in a sentence each.

## `hops` — "Type a URL" (concepts `fn-net-url`, `sd-networking`, `fn-net-http`; unit `fn-net`)
You are the request. A map of the places a request can go: browser cache, the resolver, root, .com, the
site's name server, the load balancer, a TCP handshake, a TLS handshake, the web server, the app, the
database. The player taps the next place; the right one moves the bead there and says in three or four words
what happened ("asked who knows .com"); a wrong one costs 1 and says why not ("no address yet").
Readout: "round trips so far" (count the real ones: DNS lookups, handshake legs).
Par is 0 wrong taps. Levels: a first visit over HTTPS, nothing cached; the same site again a minute later
(DNS cached, connection kept alive: far fewer hops); a page with six images on HTTP/1.1 against HTTP/2 (the
player assigns the six requests to connections: on HTTP/1.1 one connection carries one at a time; cost is
the turns until all six are back); a request that fails because the certificate name is wrong (find where).
Use the curriculum's own account (`mobile/src/content/tracks/fundamentals/02-networking.ts`) for the facts.
Lesson: DNS, then TCP, then TLS, then HTTP, each a round trip or more, and most of what makes the second
visit fast is skipping them: caches, keep-alive, HTTP/2 multiplexing.

## `anomalies` — "Isolation" (concepts `fn-db-transactions`, `fn-db-locking`; unit `fn-db`)
Two transactions as columns of steps over a tiny table (a bead per row with its value). The player is the
scheduler. Each level names an anomaly to produce at the given isolation level: a dirty read (read
uncommitted), a non-repeatable read (read committed), a phantom (repeatable read, as the standard defines
it), a lost update, write skew (two doctors both go off call under snapshot isolation).
Cost is the steps of the schedule that produces it; par is the shortest (search).
After each, the level is raised by one and the same schedule is replayed: the step that caused the anomaly
now waits or the transaction aborts, shown on the board.
Last level: a schedule is given; the player slides a bead to the lowest isolation level that makes it safe.
Cost is 2 per wrong try. Readout: "what transaction 2 can see".
Lesson: isolation levels are named by which anomalies they still allow. Read committed stops dirty reads;
repeatable read / snapshot stops non-repeatable reads; only serializable stops write skew. Say how they are
enforced (locks, or MVCC snapshots) and what most databases default to. Be exact about PostgreSQL and MySQL
differences only where the curriculum (`fundamentals/03-databases.ts`) states them.

## `pages` — "Pages" (concepts `fn-db-storage`, `sd-db-choice`; unit `fn-db`)
Two ways to keep sorted keys on disk, shown side by side; the player handles a scripted workload of writes
and lookups on both, a page read or a page write costing 1.
B-tree: pages hold up to 3 keys. A lookup walks from the root (tap the child to descend, 1 per page). An
insert walks down, writes the leaf (1), and when a page overflows it splits (1 per page written).
LSM: a write goes into the memory table for free; when it holds 4 keys it is flushed as a sorted run (1). A
lookup checks the memory table, then each run from newest to oldest (1 per run). "Compact" merges all runs
into one (costs the number of pages written) and makes later lookups cheap.
Levels: lookups only on each; inserts only on each; then the player chooses which structure takes a
write-heavy workload, and which a read-heavy one; cost is the page operations beyond the better choice; last
level: an LSM under mixed load where the player decides when to compact (par by search over when).
Readout: "page reads and writes".
Lesson: a B-tree pays on writes to keep reads to a few pages; an LSM tree makes writes nearly free and pays
on reads and in compaction. That is the first question behind "which database": read-heavy or write-heavy.

## `onetrip` — "One trip" (concept `fn-db-app-side`; unit `fn-db`)
The app must show 8 orders with each order's customer. Every trip to the database costs 5 (the round trip)
plus 1 per row returned. The player builds the plan by tapping: "get the orders" (1 trip), then either "get
the customer for order k" one at a time, or "get these customers in one trip" (select several, then send),
or "get orders with their customers" (a join: 1 trip). Readout: "trips to the database".
Par is the cheapest plan. Levels: 8 orders; 30 orders (the naive plan is 31 trips); orders, customers and
line items (two levels of N + 1).
Then the pool: 3 connections (seats), 8 requests arriving over a few turns; each request takes a connection
for its database work; one kind of request also calls a slow outside service. The player chooses, for that
kind, whether it holds its connection during the outside call or returns it first. Cost is turns requests
waited for a connection. Par by simulation.
Lesson: the N + 1 query is a loop of round trips where one would do: join, or fetch by a list of ids. A pool
is a few shared connections: never hold one while waiting on something else.
