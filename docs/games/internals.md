# Games: Java and Go at the code level (track `fundamentals`)

Build these four. Rules for building are in `web/GAMES.md`; read its "Who it is for" first.

The gap these answer, in the learner's own baseline: "Explaining internals in your own words: concurrency
primitives, database transactions and isolation, Go and Java at the code level." The learner has shipped Go
services and Java controllers, largely through coding agents, and discusses them at the level of design. An
interviewer asks one level down. In each game the player is the runtime and has to make the thing behave.
Facts come from the curriculum: `mobile/src/content/tracks/fundamentals/01-os-concurrency.ts` (concept
`fn-os-atomics`), `04-java.ts`, `05-go.ts`. Real names on screen: `volatile`, `CompletableFuture`,
`@Transactional`, `errors.Is`.

## `staleflag` — "Stale flag" (concept `fn-os-atomics`; unit `fn-os`)
Two threads and one flag. Each thread keeps its own copy of the flag in its cache; main memory holds the real
one. Thread A loops "while (!done)"; thread B sets `done = true`. The player is the machine and decides
when a cache is written back to memory and when a cache is refreshed from it (two taps per thread: "flush"
and "reload"), and which thread runs next.
Level 1, break it: keep thread A spinning for ten of its turns after B has set the flag. Cost is 10 minus
the turns A kept spinning; par 0. Level 2: the flag is declared `volatile`: every write goes straight to
memory and every read comes from it; try again: A stops on its next turn; solved by showing it (par 0).
Level 3: `volatile int count` with `count++` from two threads: visibility is fixed and the update is still
lost (reuse the read, add, write steps): break it. Level 4: fix level 3 by choosing among `volatile`,
`synchronized` and `AtomicInteger` (drag one on): only the last two survive the game's search of every
schedule. Level 5: compare-and-swap by hand: the write goes through only if memory still holds what was
read; make one CAS fail and retry.
Readout: "turns thread A has spun since the flag was set".
Lesson: without a memory barrier a thread may never see another thread's write. `volatile` gives visibility
and not atomicity; `synchronized` and atomics give both; CAS is "write only if nobody else got there first".

## `futures` — "Futures" (concept `fn-java-async`; unit `fn-java`)
Tasks are beads whose length is their time; some need the results of others (links). Threads are rods; time
runs left to right. The player places each task on a thread at a time (drag), obeying the links. A task
that waits on another with `get()` holds its thread for the whole wait (drawn as a hollow stretch).
Readout: "time until the last result". Cost is turns beyond the earliest possible finish; par 0, by search.
Levels: three independent calls on three threads (in parallel the time is the longest, not the sum); a
chain where each needs the one before; two calls combined then a third (`thenCombine`); a pool of two
threads where two tasks each block waiting on a third that has no thread to run on (pool starvation: the
level is solved by composing instead of blocking: a switch on each waiting task between "get()" and
"thenApply"); the same blocking code on virtual threads, where a waiting task holds no carrier thread.
Lesson: asynchronous code is a dependency graph; the wall time is the longest path, and a thread blocked on
`get()` is a thread doing nothing. Compose with thenApply, thenCompose and thenCombine; never block inside a
bounded pool on work that needs the same pool; virtual threads make blocking cheap again. Java code.

## `proxy` — "Through the proxy" (concept `fn-java-transactional`; unit `fn-java`)
A call is a bead travelling from a caller to a method that writes two rows. Between them stands the proxy
Spring puts around the bean: a transaction starts when a call passes through it and commits or rolls back
when the call comes back out. The player sets the scene (who calls the method, how the method is declared,
what it throws) by tapping choices, presses "Call", and watches: does the call pass through the proxy, does
a transaction bead appear, and what is in the table afterwards.
Each level states what must be true at the end ("both rows gone after the failure") and starts broken.
Cost is calls made before the table is right; par 1. Levels: a method that calls another method of its own
class with `this` (the call never meets the proxy: no transaction; fix by moving the method to another bean);
a checked exception (no rollback by default: fix with `rollbackFor`); a private or package method (not
proxied); an audit row that must survive the rollback of the main work (`REQUIRES_NEW` on a method in
another bean); an exception caught and swallowed inside the method (the proxy never sees it: commit).
Readout: "rows in the table".
Lesson: `@Transactional` works only on calls that go through the Spring proxy, rolls back by default only
on unchecked exceptions, and commits whatever the proxy does not see fail. Java code.

## `wrapped` — "Wrapped" (concept `fn-go-errors`; unit `fn-go`)
An error bead is born at the bottom of three layers (store, service, handler) and has to reach the top. At
each layer the player chooses what the code does with it: return it as it is, wrap it with `%w` and a few
words, re-make it with `%v` (the words are kept, the original is gone), or drop it. At the top the handler
asks two things: `errors.Is(err, ErrNotFound)` to choose the status, and the message, for the log.
Cost is 3 if the top can no longer recognise the original, 1 for each layer whose context is missing from
the message, 5 if the error was dropped. Par 0.
Levels: a plain not-found; a typed error the top needs with `errors.As`; two errors joined; then the nil
trap: an interface value is a pair of beads (type, value), and it is nil only when both are empty: the
player builds what `return p` hands back when `p` is a nil `*MyErr`, and sees `err != nil` come out true.
Last level: a sentinel compared with `==` after it has been wrapped (it fails; `errors.Is` walks the chain).
Readout: "what the top can still see".
Lesson: wrap with `%w` to add context and keep the chain; test with `errors.Is` and `errors.As`, never `==`
on a wrapped error; an interface holding a nil pointer is not nil. Go code.
