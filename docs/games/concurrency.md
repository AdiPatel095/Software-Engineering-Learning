# Games: operating systems and concurrency (track `fundamentals`)

Build these five. Rules for building are in `web/GAMES.md`. In all of them the player is the scheduler:
threads are columns of step beads, and tapping a thread runs its next step. Build that engine once (in
`lostupdate/`) and import it from the others. Use exhaustive search over schedules in logic: it is what
proves a fix works, and its result is shown on the board ("3 of 20 schedules go wrong").

## `lostupdate` — "Lost update" (concepts `fn-os-races`, `fn-java-concurrency`, `fn-go-sync`, `cd-concurrency-coding`, `sd-lld-concurrency`; unit `fn-os`)
A shared counter x. Each thread's steps: read x into its own register, add 1, write the register back.
Levels 1-2, break it: schedule 2 (then 3) threads so the counter ends lower than it should; 3 threads can end
at 1. Cost is runs needed to reach the lowest possible final value (the first run that reaches it scores;
par 1, fair 2). Readout: "schedules that lose an update", with the count from the search.
Level 3, fix it: drag a lock around steps (the player chooses which steps of each thread sit inside the
lock); then the game searches every schedule. Cost is 2 for each attempt that still loses an update, plus
steps locked beyond the fewest that work. Par 0 (the lock must hold read, add and write).
Level 4: the lock is only around the write. Break it again. Level 5: compare-and-swap: a thread's write
succeeds only if x is what it read, otherwise it goes round again; the player tries to break it and cannot;
the readout shows "0 of N" and the level is solved by causing one retry and finishing.
Lesson: x++ is three steps, and another thread can run between them. Mutual exclusion has to cover the whole
read-modify-write; an atomic compare-and-swap retries instead of blocking. Code: AtomicInteger loop and a
synchronized block (Java); mention Go's sync.Mutex and atomic.

## `embrace` — "Deadly embrace" (concept `fn-os-deadlock`; unit `fn-os`)
Threads that each need two locks. Steps: take lock A, take lock B, work, release both. A wait-for picture is
drawn as it happens: thread to the lock it waits for, lock to the thread that holds it; a loop goes hot.
Level 1, break it: schedule two threads (one takes A then B, the other B then A) into a deadlock. Par is the
shortest schedule. Level 2, fix it: reorder the lock steps of one thread by dragging; the game then searches
all schedules. Cost is attempts that still deadlock. Par 0.
Level 3: five philosophers and five forks round a table: deadlock them. Level 4: change one philosopher (or
impose one global order) so that no schedule deadlocks, verified by search (keep the state space small:
each philosopher has few steps).
Readout: "schedules that deadlock".
Lesson: deadlock needs a cycle of waiting. Take locks in one global order and no cycle can form. Name the
four conditions briefly and the other outs (try-lock with timeout, one coarse lock).

## `belt` — "Belt" (concepts `fn-os-pools`, `fn-go-patterns`, `sd-queues-streams`; unit `fn-os`)
Producers drop jobs onto a belt; workers take them off; each job takes a few turns. The player sets the belt
length and the number of workers (beads on two rods), then presses "Run" for a scripted load with bursts.
A full belt makes the producer wait (shown), or drop, depending on the level.
Cost is jobs dropped x 3 + turns producers were blocked + 1 per worker hired + the longest wait of any job
beyond the target. Par by search over the settings. Readout: "longest wait".
Levels: steady load (enough workers, tiny belt); bursts (the belt absorbs them); sustained overload (no belt
length helps: an endless belt only hides it as an ever-growing wait: show the wait climbing); a slow worker.
Lesson: a queue smooths bursts but cannot fix a rate that is too high on average; a bounded queue pushes
back on producers (backpressure) and an unbounded one turns overload into latency and then memory. Size the
pool for the steady rate. Code: a fixed thread pool with a bounded queue (Java), or a Go worker pool.

## `pipes` — "Channels" (concepts `fn-go-channels`, `fn-go-context`, `fn-go-scheduler`; unit `fn-go`)
Goroutines as columns of steps; channels as short pipes between them. An unbuffered pipe passes a bead only
when a sender and a receiver are both at it; a buffered pipe has seats. The player runs steps by tapping.
Level 1: two goroutines and an unbuffered channel: finish the program (learn the handoff). Level 2: the main
goroutine sends before anyone receives: every schedule ends in "all goroutines are asleep": the player fixes
it by choosing one change (give the channel one seat, or start the receiver first); cost is attempts.
Level 3: a worker sends results after the caller has gone: it blocks for ever (a leak, shown as a goroutine
that never ends). Fix by adding a "done" pipe and a select; cost is attempts. Level 4: fan-in from three
workers with a range over a channel that nobody closes: fix it (close after the workers finish).
Readout: "goroutines blocked".
Lesson: an unbuffered channel is a meeting, not a mailbox; a goroutine blocked on a channel nobody will use
again is leaked; cancellation (context / a done channel with select) and closing are how they end. Go code.

## `sweep` — "Reachable" (concept `fn-java-gc`; unit `fn-java`)
A heap: objects are beads, references are links, a few roots stand at the top. The player is the collector:
mark what must be kept by tapping (1 per mark), then press "Sweep". An object marked that is not reachable
costs 2 (kept garbage); a reachable one left unmarked ends the run (`run.fail`): the program would crash.
Readout: "objects marked".
Par is the number of reachable objects. Levels: a small tree of objects; a tangle with an island that points
only at itself (reference counting could never free it: say so in the insight); a heap in two areas, young
and old: only the young area is collected, and a few links from old objects into it are listed on a side rod
(the remembered set): the player must treat them as roots; par is the live young objects.
Lesson: garbage is whatever cannot be reached from the roots; tracing finds it even in cycles. Most objects
die young, so a generational collector sweeps the young area often and cheaply. Tie it to the JVM words an
interviewer uses: roots, mark and sweep, young and old generation, stop-the-world pause.
