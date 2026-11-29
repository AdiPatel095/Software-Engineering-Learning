import type { Unit } from '../../types.ts';

export const goDeepDive: Unit = {
  id: 'fn-go',
  track: 'fundamentals',
  title: 'Go deep dive',
  icon: 'GO',
  blurb: "Goroutines, channels, context, sync and the concurrency patterns behind Go microservices, the kind many backend teams run.",
  concepts: [
    {
      id: 'fn-go-scheduler',
      title: 'Goroutines and the scheduler',
      hook: "You will explain how the Go runtime runs thousands of goroutines on a few OS threads, and what GOMAXPROCS and preemption actually control.",
      predict: {
        prompt: 'A Gin service handles 5,000 concurrent requests, each in its own goroutine, on a 4-core machine. Roughly how many OS threads are running Go code at any instant?',
        options: ['About 4', 'About 5,000', 'Exactly 1'],
        reveal: "About 4. GOMAXPROCS defaults to the CPU count, and that is how many threads can run Go code at once. Goroutines blocked on network I/O are parked in the runtime and cost almost nothing, which is why goroutine-per-request scales.",
      },
      explain: {
        story: {
          body: [
            "Goroutines are tasks on a to-do board, OS threads are workers, and Ps are desks. Only workers sitting at a desk can do Go work, and there are GOMAXPROCS desks. When a task has to wait for the network, it goes back on the board and the worker picks up the next one.",
            "If a worker gets stuck in a slow system call, the runtime hands that desk to another worker so the remaining tasks keep moving. Idle desks steal tasks from busy ones. You write simple blocking code; the runtime does the juggling.",
          ],
          takeaway: "Goroutines are cheap user-space tasks multiplexed M:N onto OS threads by the runtime.",
        },
        visual: {
          body: [
            "Draw the G-M-P model: G is a goroutine, M an OS thread, P a logical processor holding a local run queue. Each M must hold a P to run Gs. There is also a global run queue and the netpoller, which wakes Gs when their sockets become ready.",
          ],
          code: `GOMAXPROCS = 4

 P0 [G G G]   P1 [G G]   P2 [ ]   P3 [G]      local run queues
  |            |          |  steals |
  M0           M1         M2 <------+          OS threads
                 global run queue: [G G ...]
 netpoller: G12 waiting on socket -> runnable when data arrives
 M3 blocked in syscall -> its P is handed to another M`,
          takeaway: "P count limits parallelism; blocked goroutines do not hold a thread.",
        },
        math: {
          body: [
            "A goroutine starts with a 2 KiB stack that grows and shrinks by copying, versus about 1 MiB reserved for a typical OS thread, so hundreds of thousands of goroutines fit in memory. Creating one costs on the order of a microsecond or less.",
            "GOMAXPROCS defaults to the number of CPUs. Since Go 1.25 the default also respects a container's cgroup CPU limit on Linux; before that, a pod limited to 2 CPUs on a 64-core node got GOMAXPROCS = 64 and suffered throttling, which is why many teams used uber-go/automaxprocs.",
            "Since Go 1.14 the scheduler preempts goroutines asynchronously (via signals), so a tight loop without function calls can no longer starve others or stall the garbage collector. Each P's local run queue holds up to 256 goroutines, with overflow going to the global queue.",
          ],
          formula: "G = goroutine, M = OS thread, P = processor (count = GOMAXPROCS)\ninitial goroutine stack = 2 KiB (grows)\nparallel Go code ≤ GOMAXPROCS threads",
          takeaway: "Concurrency is cheap goroutines; parallelism is capped by GOMAXPROCS.",
        },
        example: {
          body: [
            "In a Gin service, net/http already runs each request in its own goroutine. Handlers can block on Postgres or an HTTP call with plain synchronous code, because a blocked goroutine just parks and the thread runs other requests.",
            "Goroutines are cheap, not free: each holds its stack and anything it references. An unbounded 'go process(item)' for every row of a million-row import can exhaust memory or hammer the database, so bound concurrency with a worker pool or semaphore.",
          ],
          code: `fmt.Println(runtime.NumCPU(), runtime.GOMAXPROCS(0)) // 0 = query, do not change

// Unbounded: one goroutine per row, a million at once
for _, row := range rows {
    go process(row)
}

// Bounded: at most 16 in flight
sem := make(chan struct{}, 16)
var wg sync.WaitGroup
for _, row := range rows {
    wg.Add(1)
    sem <- struct{}{}
    go func() {
        defer wg.Done()
        defer func() { <-sem }()
        process(row)
    }()
}
wg.Wait()`,
          takeaway: "Spawn freely for I/O-bound requests; bound fan-out for bulk work.",
          task: {
            title: "Process a million rows, 16 at a time",
            problem: "Process every row of a large import concurrently, with no more than 16 rows in progress at once, and return only when all of them are done.",
            result: "process runs once per row, never more than 16 at a time, and wg.Wait() returns after the last one.",
          },
        },
      },
      checks: [
        {
          id: 'fn-go-scheduler-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What does GOMAXPROCS control?',
          options: [
            { text: 'The maximum number of OS threads executing Go code simultaneously', correct: true, why: "It sets the number of Ps. Threads blocked in system calls do not count against it." },
            { text: 'The maximum number of goroutines', why: "There is no fixed goroutine cap; memory is the practical limit." },
            { text: 'The number of OS threads the process may ever create', why: "The runtime can create more Ms than GOMAXPROCS, for example when threads block in syscalls." },
          ],
        },
        {
          id: 'fn-go-scheduler-q2',
          kind: 'choice',
          level: 2,
          prompt: "The interviewer asks: 'How are goroutines different from Java platform threads?' Which answer is most complete?",
          options: [
            { text: 'Goroutines are scheduled by the Go runtime onto a few OS threads (M:N), start with tiny growable stacks, and park cheaply on I/O; platform threads are 1:1 with kernel threads and reserve large stacks', correct: true, why: "Scheduling model, memory per unit and blocking cost are the three differences. Java 21 virtual threads use a similar M:N model." },
            { text: 'Goroutines run in parallel and threads do not', why: "Both run in parallel across cores. The difference is how they are scheduled and what they cost." },
            { text: 'Goroutines are processes', why: "All goroutines share one process and address space." },
          ],
        },
        {
          id: 'fn-go-scheduler-q3',
          kind: 'choice',
          level: 3,
          prompt: 'A Go service built with Go 1.21 runs in a Kubernetes pod with a 2-CPU limit on a 48-core node. p99 latency is spiky and the pod shows heavy CPU throttling. Likely cause and fix?',
          options: [
            { text: 'GOMAXPROCS defaulted to 48, so the runtime runs far more threads than the 2-CPU quota allows and gets throttled; set GOMAXPROCS to the limit (automaxprocs) or upgrade to Go 1.25+, which reads the cgroup limit', correct: true, why: "Before 1.25 the runtime saw the node's cores, not the container's quota." },
            { text: 'Too many goroutines; cap them at 48', why: "Goroutine count is not the problem. The number of threads running in parallel exceeds the CPU quota." },
            { text: 'The garbage collector is disabled in containers', why: "GC runs normally in containers. Its worker threads do add to throttling when GOMAXPROCS is too high, but the root cause is the setting." },
          ],
        },
      ],
      rehearse: [
        {
          id: 'fn-go-scheduler-r1',
          prompt: 'How do goroutines work, and how are they different from OS threads?',
          seconds: 90,
          outline: [
            'Goroutines are user-space tasks scheduled by the Go runtime, M:N onto OS threads',
            'G-M-P: Ps (GOMAXPROCS) hold run queues; work stealing; netpoller for I/O',
            'Small growable stacks (2 KiB start) vs ~1 MiB thread stacks',
            'Blocking I/O parks the goroutine, not the thread; preemption since 1.14',
            'Cheap but not free: bound fan-out, watch for leaks',
          ],
          model: "A goroutine is a lightweight task that the Go runtime schedules, not the kernel. The runtime multiplexes many goroutines onto a small number of OS threads. Internally there are Ps, logical processors, one per GOMAXPROCS, each with a run queue, and an OS thread has to hold a P to run Go code. When a goroutine blocks on a network call, the runtime parks it and the thread just picks up another one, and idle Ps steal work from busy ones. Goroutines start with about a 2 KB stack that grows as needed, compared to roughly a megabyte for a typical thread, so you can have hundreds of thousands of them. That's why in a typical Gin service each request gets its own goroutine and handlers can just call Postgres or Mongo with straightforward blocking code. They're cheap but not free, though: for bulk work I'd bound concurrency with a worker pool, and I'd make sure every goroutine has a way to exit so it doesn't leak.",
          pitfalls: ['Calling goroutines green processes or saying they never use OS threads', 'Confusing concurrency with parallelism', 'Claiming goroutines are free'],
          followUps: ['What happens when a goroutine makes a blocking syscall?', 'What is GOMAXPROCS in a container?', 'How would you find a goroutine leak?'],
        },
      ],
      minutes: 14,
    },
    {
      id: 'fn-go-channels',
      title: 'Channels and select',
      hook: "You will predict exactly what channel operations do when buffered, unbuffered, nil or closed, and use select for timeouts and cancellation.",
      predict: {
        prompt: 'What happens when you receive from a channel that has been closed and drained?',
        options: ['It blocks forever', 'It panics', 'It returns the zero value immediately'],
        reveal: "It returns the zero value immediately, and the two-value form v, ok := <-ch reports ok == false. Sending on a closed channel is what panics.",
      },
      explain: {
        story: {
          body: [
            "An unbuffered channel is a hand-off in person: the sender waits until a receiver takes the package from their hand. A buffered channel is a mailbox with N slots: the sender drops the package and leaves, unless the box is full.",
            "Closing a channel is the sender putting up a sign that says 'no more mail'. Receivers can still collect what is left, then they see the sign. If anyone tries to post after the sign is up, that is a panic. That is why only the sender should close.",
          ],
          takeaway: "Unbuffered = synchronise. Buffered = decouple up to N. Close = 'no more values', owned by the sender.",
        },
        visual: {
          body: [
            "Draw the behaviour table every Go interviewer expects you to know. It is worth memorising row by row.",
          ],
          code: `operation     nil channel     open channel             closed channel
send  ch<-v   blocks forever  blocks until receiver    PANIC
                              (or buffer has room)
recv  <-ch    blocks forever  blocks until value       zero value, ok=false
close(ch)     PANIC           ok, receivers wake       PANIC (double close)

select {                       // picks a random ready case
case v := <-in:     ...
case out <- x:      ...
case <-ctx.Done():  return ctx.Err()
default:            ...         // only if nothing is ready: non-blocking
}`,
          takeaway: "Closed: receive is safe, send panics. Nil: blocks forever, useful to disable a select case.",
        },
        math: {
          body: [
            "An unbuffered send completes only when a receiver takes the value, which gives a happens-before edge: everything the sender did before the send is visible to the receiver after it. A buffered channel of capacity N lets N sends complete with no receiver; len(ch) and cap(ch) report occupancy and capacity.",
            "select blocks until at least one case can proceed, and if several can, it picks one uniformly at random, so do not rely on case order for priority. A default case makes it non-blocking. A case on a nil channel is never chosen, which is a standard way to switch a case off.",
            "for v := range ch receives until the channel is closed and drained. If no goroutine ever closes it, the loop blocks forever. If every goroutine is blocked on channels, the runtime aborts with 'fatal error: all goroutines are asleep - deadlock!'.",
          ],
          formula: "send on closed  -> panic\nrecv on closed  -> zero value, ok = false\nnil channel     -> blocks forever\nclose: once, by the sender side only",
          takeaway: "Know the table cold; most channel bugs are a missing close or a send after close.",
        },
        example: {
          body: [
            "A handler calls a slow inventory service but must answer within 300 ms. select races the result against a timer and the request context.",
            "The result channel is buffered with capacity 1 so the worker goroutine can always deliver its result and exit, even after the handler has given up. With an unbuffered channel it would block forever: a goroutine leak per timed-out request.",
          ],
          code: `func stock(ctx context.Context, sku string) (int, error) {
    res := make(chan int, 1)          // buffered: worker never blocks
    go func() { res <- inventory.Get(sku) }()

    select {
    case n := <-res:
        return n, nil
    case <-time.After(300 * time.Millisecond):
        return 0, errors.New("inventory timeout")
    case <-ctx.Done():
        return 0, ctx.Err()            // client went away
    }
}`,
          takeaway: "select + buffered result channel = timeout without a leak.",
          task: {
            title: "Call a slow service with a deadline",
            problem: "Return a product's stock count from a slow inventory service, but give up after 300 ms or when the caller cancels. A call that gives up must not leave a goroutine stuck forever.",
            result: "The count, or \"inventory timeout\" after 300 ms, or ctx.Err(); the worker goroutine can always exit.",
          },
        },
      },
      checks: [
        {
          id: 'fn-go-channels-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What happens when you send on a closed channel?',
          options: [
            { text: 'The program panics', correct: true, why: "'send on closed channel' is a runtime panic. Only the sending side should close, and only when it is done sending." },
            { text: 'The value is silently dropped', why: "Go does not drop values silently; it panics." },
            { text: 'The send blocks forever', why: "That is what happens with a nil channel, not a closed one." },
          ],
        },
        {
          id: 'fn-go-channels-q2',
          kind: 'choice',
          level: 2,
          prompt: 'What does this print?',
          context: `ch := make(chan int, 2)
ch <- 1
ch <- 2
close(ch)
for v := range ch {
    fmt.Println(v)
}
v, ok := <-ch
fmt.Println(v, ok)`,
          options: [
            { text: '1, 2, then 0 false', correct: true, why: "Closing does not discard buffered values. range drains them and stops at close; the next receive returns the zero value and ok = false." },
            { text: 'It panics at close because the buffer is not empty', why: "Closing a channel with buffered values is fine. Receivers still get them." },
            { text: '1, 2, then blocks forever', why: "A receive on a closed channel never blocks." },
          ],
        },
        {
          id: 'fn-go-channels-q3',
          kind: 'choice',
          level: 2,
          prompt: 'What happens when this main function runs?',
          context: `func main() {
    ch := make(chan int)
    ch <- 42
    fmt.Println(<-ch)
}`,
          options: [
            { text: "fatal error: all goroutines are asleep - deadlock!", correct: true, why: "An unbuffered send waits for a receiver, but the only receiver is the same goroutine on the next line. Use a buffer of 1 or receive in another goroutine." },
            { text: 'It prints 42', why: "It would with make(chan int, 1). Unbuffered sends need a receiver ready at the same time." },
            { text: 'It panics with send on closed channel', why: "The channel was never closed." },
          ],
        },
        {
          id: 'fn-go-channels-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Three producer goroutines send to one results channel, and a consumer ranges over it. Who should close the channel, and how?',
          options: [
            { text: 'A separate goroutine that waits on a WaitGroup for all three producers, then closes it once', correct: true, why: "No single producer knows when the others are done, and closing twice panics. The wg.Wait(); close(results) goroutine is the standard pattern." },
            { text: 'Each producer closes it when it finishes', why: "The second close panics, and the remaining producers would then panic on send." },
            { text: 'The consumer, when it has read enough', why: "Closing from the receiver side risks producers panicking on send. Signal producers to stop with a context instead." },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'fn-go-context',
      title: 'Context cancellation and goroutine leaks',
      hook: "You will propagate cancellation and deadlines through a Gin request with context.Context, and find and fix goroutine leaks.",
      explain: {
        story: {
          body: [
            "A context is a recall notice that travels with a piece of work. When the customer hangs up or the deadline passes, the notice goes out, and every helper downstream that is listening drops what they are doing and goes home.",
            "A goroutine leak is a helper who never hears the notice: stuck forever waiting to hand over a result nobody will collect, or waiting on a channel nobody will close. Each one is small, but a leak per request adds up until memory runs out.",
          ],
          takeaway: "Pass ctx down everything that can block; every goroutine needs a guaranteed way to exit.",
        },
        visual: {
          body: [
            "Draw a tree: the request context at the root (cancelled when the client disconnects or the handler returns), a WithTimeout child for the database call, and another child for an outbound HTTP call. Cancelling a parent cancels all its children; a child's timeout does not affect the parent.",
          ],
          code: `c.Request.Context()          cancelled: client disconnects / handler returns
   |
   +-- WithTimeout(500ms) --> db.QueryContext(ctx, ...)
   |
   +-- WithTimeout(1s) -----> http.NewRequestWithContext(ctx, ...)
            |
            +-- goroutine: select { case <-ctx.Done(): return ... }

goroutine leak: blocked on   ch <- v    with no receiver, forever`,
          takeaway: "Cancellation flows down the tree; it never flows up.",
        },
        math: {
          body: [
            "context.WithCancel, WithTimeout and WithDeadline return a child context and a cancel function. Always defer cancel(), even when a timeout is set, to release the timer and child resources promptly; go vet's lostcancel check flags forgotten cancels. ctx.Done() is a channel closed on cancellation, and ctx.Err() then returns context.Canceled or context.DeadlineExceeded.",
            "Conventions: ctx is the first parameter, named ctx; do not store it in structs; use WithValue only for request-scoped data such as a trace id, never for optional parameters. In Gin, use c.Request.Context(); gin.Context implements context.Context too, but its Done() only follows the request when ContextWithFallback is enabled.",
            "Common leak shapes: a send on an unbuffered channel after the receiver has returned; a range over a channel that is never closed; a goroutine looping without checking ctx.Done(); a time.Ticker never stopped. Detect them with runtime.NumGoroutine() trending up, the pprof goroutine profile (/debug/pprof/goroutine?debug=1), or go.uber.org/goleak in tests.",
          ],
          formula: "ctx, cancel := context.WithTimeout(parent, d); defer cancel()\nctx.Err() ∈ { nil, context.Canceled, context.DeadlineExceeded }\nleak signal: goroutine count grows with traffic and never comes back down",
          takeaway: "Every blocking operation should be selectable against ctx.Done() or accept ctx.",
        },
        example: {
          body: [
            "A reporting endpoint runs a heavy Postgres query. Without context, a user who closes the browser tab leaves the query running to completion, holding a connection. With QueryContext and the request context, the driver cancels the query when the client goes away.",
            "A background goroutine per request that polls for status keeps running after the request ends unless it watches ctx.Done().",
          ],
          code: `func (h *Handler) Report(c *gin.Context) {
    ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
    defer cancel()

    rows, err := h.db.QueryContext(ctx, reportSQL, c.Param("storeID"))
    if errors.Is(err, context.DeadlineExceeded) {
        c.JSON(http.StatusGatewayTimeout, gin.H{"error": "report timed out"})
        return
    }
    if err != nil {
        c.JSON(http.StatusInternalServerError, gin.H{"error": "query failed"})
        return
    }
    defer rows.Close()
    // ... scan rows, respond
}`,
          takeaway: "Derive from c.Request.Context(), add a timeout, pass it to every call.",
          task: {
            title: "Cancel a slow report query",
            problem: "A report endpoint runs a heavy query for a store. Stop the query when the client leaves or after 2 seconds, and answer with a fitting error.",
            result: "Past 2 s it answers 504 \"report timed out\", other failures 500; a client leaving cancels the query.",
          },
        },
      },
      checks: [
        {
          id: 'fn-go-context-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why should you always call the cancel function returned by context.WithTimeout, even if the timeout will fire anyway?',
          options: [
            { text: 'It releases the context\'s timer and resources as soon as the work is done, instead of when the timeout eventually fires', correct: true, why: "Deferring cancel avoids holding resources for the full timeout on every call. go vet warns if you drop it." },
            { text: 'Otherwise the timeout never fires', why: "The timeout fires regardless. cancel just ends things earlier and frees resources." },
            { text: 'cancel commits the work done under the context', why: "Contexts carry cancellation and deadlines; they have nothing to commit." },
          ],
        },
        {
          id: 'fn-go-context-q2',
          kind: 'choice',
          level: 2,
          prompt: "What's the bug? Memory grows steadily under traffic with many timeouts.",
          context: `func lookup(ctx context.Context, id string) (User, error) {
    ch := make(chan User)
    go func() { ch <- slowFetch(id) }()
    select {
    case u := <-ch:
        return u, nil
    case <-ctx.Done():
        return User{}, ctx.Err()
    }
}`,
          options: [
            { text: 'On timeout, nobody receives from the unbuffered channel, so the fetch goroutine blocks on its send forever: one leak per timeout', correct: true, why: "Make the channel buffered (make(chan User, 1)) so the send always completes, and ideally pass ctx into slowFetch so it stops early." },
            { text: 'select must have a default case', why: "A default would make it return immediately without waiting. The leak is the blocked sender." },
            { text: 'ctx.Err() returns nil after Done is closed', why: "After Done is closed, Err returns Canceled or DeadlineExceeded." },
          ],
        },
        {
          id: 'fn-go-context-q3',
          kind: 'choice',
          level: 2,
          prompt: 'In a Gin handler, which context should you pass to a database call so it is cancelled when the client disconnects?',
          options: [
            { text: 'c.Request.Context(), optionally wrapped with WithTimeout', correct: true, why: "net/http cancels the request context when the client's connection closes or the handler returns." },
            { text: 'context.Background()', why: "Background is never cancelled, so the query keeps running after the client is gone." },
            { text: 'A context stored in a struct field at startup', why: "That context is not tied to this request, and storing contexts in structs is discouraged." },
          ],
        },
        {
          id: 'fn-go-context-q4',
          kind: 'choice',
          level: 3,
          prompt: 'A Go service\'s runtime.NumGoroutine() climbs from 200 to 180,000 over a day, then the pod is OOM-killed. How do you find the culprit fastest?',
          options: [
            { text: 'Grab the pprof goroutine profile and look for the stack where thousands of goroutines are parked (for example on chan send), then fix that code path', correct: true, why: "/debug/pprof/goroutine groups goroutines by stack, so a leak shows up as one stack with a huge count." },
            { text: 'Increase the pod memory limit', why: "That only delays the OOM; the leak keeps growing." },
            { text: 'Lower GOMAXPROCS', why: "Fewer Ps does not stop goroutines from being created and stuck." },
          ],
        },
      ],
      rehearse: [
        {
          id: 'fn-go-context-r1',
          prompt: 'In Go services you have worked on, how did you handle timeouts and cancellation for downstream calls?',
          seconds: 120,
          outline: [
            'Context: which service and what it called downstream (Postgres, Mongo, other APIs)',
            'Request context from the handler passed down to every call',
            'Per-call timeouts with WithTimeout and defer cancel',
            'How errors mapped to responses (timeout vs failure)',
            'A concrete incident or improvement, with real details',
          ],
          model: "At [your company] I worked on Go microservices, [what they served], backed by [their databases]. The pattern I relied on was taking the request context from the handler, for example c.Request.Context() in Gin, and passing it as the first argument all the way down, so if the client disconnected the database query was cancelled too. For downstream calls I'd wrap it with context.WithTimeout and always defer cancel, [the actual timeout values or the conventions the team used]. When a call failed I checked errors.Is against context.DeadlineExceeded so a timeout returned [the status code the team used, for example 504] instead of a generic 500. [A specific example: an endpoint or report that was slow or hung, what you found, and what you changed.] The result was [the real outcome, for example fewer stuck requests or connections, if you know it]. If I built it again I'd add [what you would add, for example a goleak check in tests or per-dependency timeout metrics].",
          pitfalls: ['Describing context in general terms with no example from the real services', 'Inventing numbers you cannot back up', 'Forgetting defer cancel or using context.Background in handlers'],
          followUps: ['What happens if you forget to call cancel?', 'How do you choose timeout values across a chain of services?', 'How would you detect a goroutine leak in production?'],
          draft: true,
        },
      ],
      minutes: 16,
    },
    {
      id: 'fn-go-sync',
      title: 'sync primitives and data races',
      hook: "You will choose between Mutex, RWMutex, WaitGroup, Once, atomics and channels, and use the race detector to catch what code review misses.",
      explain: {
        story: {
          body: [
            "Go's motto is 'share memory by communicating', but plenty of good Go code just protects a map with a mutex. Channels are for handing work and ownership between goroutines; mutexes are for guarding shared state that stays put.",
            "The race detector is a security camera you switch on during tests. It does not reason about your code; it watches what actually happens and reports any two goroutines touching the same memory without synchronisation.",
          ],
          takeaway: "Channels move data; mutexes guard data; -race catches what you missed, if your tests exercise it.",
        },
        visual: {
          body: [
            "Draw a decision list: protect a struct's fields, use a Mutex; read-heavy shared data, RWMutex; wait for N goroutines, WaitGroup; one-time init, Once; a single counter or flag, sync/atomic; pass work along, channels.",
          ],
          code: `need                                 use
guard fields / a map                  sync.Mutex (embed next to the data)
many readers, rare writers            sync.RWMutex
wait for N goroutines                 sync.WaitGroup  (Add before go)
lazy one-time init                    sync.Once / sync.OnceValue
single counter / flag                 atomic.Int64 / atomic.Bool
hand off work or ownership            channel

go test -race ./...    -> "WARNING: DATA RACE" with both stacks`,
          takeaway: "Pick the smallest tool that expresses the intent.",
        },
        math: {
          body: [
            "Go maps are not safe for concurrent use. Concurrent writes (or a write during a read) can trigger 'fatal error: concurrent map writes', which cannot be recovered and kills the process. sync.Map is optimised for keys written once and read many times, or goroutines working on disjoint keys; otherwise a map plus Mutex is usually simpler and as fast.",
            "sync.Mutex is not reentrant: locking it twice in one goroutine deadlocks. Mutexes must not be copied after first use, so methods on a struct containing one need pointer receivers; go vet's copylocks check catches this. WaitGroup.Add must happen before the goroutine starts (Go 1.25 added wg.Go to do both).",
            "The race detector (go test -race, go run -race, go build -race) instruments memory accesses and reports races that actually occur during the run. Expect roughly 5–10x memory and 2–20x slower execution, so run it in CI tests rather than in production. No report does not prove there is no race; it means none happened on the paths you exercised.",
          ],
          formula: "concurrent map write -> fatal error (not a recoverable panic)\nMutex: not reentrant, never copy after use\n-race: finds races that occur in the run, not all possible races",
          takeaway: "Run go test -race in CI, and make the tests concurrent enough to trigger races.",
        },
        example: {
          body: [
            "A Gin service caches store configs in a package-level map, filled lazily by handlers. It passes unit tests, then crashes in production with 'concurrent map writes' during a traffic spike.",
            "The fix wraps the map in a struct with a Mutex and pointer receivers. A test that hits the handler from 50 goroutines under -race would have caught it before deploy.",
          ],
          code: `type ConfigCache struct {
    mu sync.Mutex
    m  map[int]StoreConfig
}

func (c *ConfigCache) Get(id int, load func(int) StoreConfig) StoreConfig {
    c.mu.Lock()
    defer c.mu.Unlock()
    if cfg, ok := c.m[id]; ok {
        return cfg
    }
    cfg := load(id)   // simple; holds the lock during load
    c.m[id] = cfg
    return cfg
}

var hits atomic.Int64   // Go 1.19+ typed atomics
hits.Add(1)`,
          takeaway: "Pointer receivers, lock next to the data, and a -race test that actually runs concurrently.",
          task: {
            title: "Cache configs shared by many requests",
            problem: "Return a store's config, loading it on the first request for that store and from the cache after that, while many goroutines call at once.",
            given: "c := &ConfigCache{m: map[int]StoreConfig{}}; c.Get(7, load); c.Get(7, load)",
            result: "load(7) runs once; both calls return the config it loaded",
          },
        },
      },
      checks: [
        {
          id: 'fn-go-sync-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What happens when two goroutines write to the same plain Go map at the same time?',
          options: [
            { text: "The runtime may abort the whole program with 'fatal error: concurrent map writes'", correct: true, why: "It is a fatal error, not a panic, so recover() cannot catch it. Guard the map with a Mutex or use sync.Map where it fits." },
            { text: 'The last write wins safely', why: "Maps have internal structure that concurrent writes corrupt. Go detects this and aborts." },
            { text: 'Go maps are thread-safe by design', why: "They are deliberately unsynchronised for speed in the common single-goroutine case." },
          ],
        },
        {
          id: 'fn-go-sync-q2',
          kind: 'choice',
          level: 2,
          prompt: "What's the bug?",
          context: `type Counter struct {
    mu sync.Mutex
    n  int
}
func (c Counter) Inc() {
    c.mu.Lock()
    c.n++
    c.mu.Unlock()
}`,
          options: [
            { text: 'Value receiver: each call locks and increments a copy, so the real counter never changes and the lock protects nothing', correct: true, why: "Use func (c *Counter) Inc(). go vet reports the copied lock." },
            { text: 'Unlock should be deferred', why: "defer is good style, but the code still unlocks. The copy is the real bug." },
            { text: 'sync.Mutex must be initialised with NewMutex()', why: "The zero value of sync.Mutex is an unlocked mutex, ready to use." },
          ],
        },
        {
          id: 'fn-go-sync-q3',
          kind: 'choice',
          level: 2,
          prompt: "What's wrong with this WaitGroup usage?",
          context: `var wg sync.WaitGroup
for _, id := range ids {
    go func() {
        wg.Add(1)
        defer wg.Done()
        process(id)
    }()
}
wg.Wait()`,
          options: [
            { text: 'Add runs inside the goroutine, so Wait can run before any Add and return immediately', correct: true, why: "Call wg.Add(1) (or wg.Add(len(ids))) before the go statement, or use wg.Go on Go 1.25+." },
            { text: 'Done must be called before Add', why: "Done decrements the counter; calling it first would panic with a negative counter." },
            { text: 'WaitGroup cannot be used in loops', why: "It is commonly used in loops; the problem is where Add is called." },
          ],
        },
        {
          id: 'fn-go-sync-q4',
          kind: 'choice',
          level: 3,
          prompt: "A teammate says: 'CI runs go test -race and it is clean, so the service has no data races.' What do you reply?",
          options: [
            { text: 'The detector only reports races that actually happen during the run; code paths the tests do not exercise concurrently can still race', correct: true, why: "It is a dynamic tool with no false positives but possible false negatives. Add concurrent tests for shared state." },
            { text: 'Agreed: -race statically proves race freedom', why: "It does no static proof. It observes the executions that occur." },
            { text: 'The race detector only works on maps', why: "It instruments all memory accesses, not just maps." },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'fn-go-patterns',
      title: 'Worker pools, pipelines, fan-in and the Go 1.22 loop change',
      hook: "You will write a bounded worker pool and a fan-in correctly, and explain what changed about loop variables in Go 1.22.",
      explain: {
        story: {
          body: [
            "A pipeline is an assembly line: each stage is a goroutine reading from one channel and writing to the next. Fan-out puts several workers on a slow stage; fan-in merges their outputs back onto one belt.",
            "Before Go 1.22, a loop had one variable that changed every iteration, like one whiteboard everyone copied from late. Goroutines started in the loop often all read the last value. Since 1.22 each iteration gets its own fresh variable.",
          ],
          takeaway: "Stages connected by channels, bounded workers, one closer per output channel.",
        },
        visual: {
          body: [
            "Draw: producer → jobs channel → N workers → results channel → consumer. Add a goroutine that waits for all workers, then closes results, so the consumer's range ends.",
          ],
          code: `             +--> worker 1 --+
jobs chan ---+--> worker 2 --+--> results chan --> consumer (range)
 (closed by  +--> worker 3 --+        ^
  producer)                           |
                     go func(){ wg.Wait(); close(results) }()

fan-out: many readers on one channel
fan-in : many writers merged into one channel`,
          takeaway: "The producer closes jobs; a WaitGroup goroutine closes results.",
        },
        math: {
          body: [
            "Worker pool rules: a fixed number of workers bounds concurrency (and downstream load such as database connections); the producer closes the jobs channel when done; each worker ranges over jobs; a single goroutine closes results after wg.Wait(). Every send should also select on ctx.Done() so cancellation can unblock the pipeline.",
            "golang.org/x/sync/errgroup packages this: g, ctx := errgroup.WithContext(ctx) cancels siblings on the first error, g.SetLimit(n) bounds concurrency, and g.Wait() returns the first error.",
            "Go 1.22 loop semantics: for loops (both three-clause and range) create a new variable per iteration, but only in modules whose go.mod declares go 1.22 or later. Older code that captured the loop variable in a closure or goroutine saw the shared variable's final value, the cause of many 'every goroutine processed the last item' bugs. Go 1.22 also added range over integers: for i := range 10.",
          ],
          formula: "workers = fixed N   (bound by the slowest downstream)\nclose(jobs): producer    close(results): after wg.Wait()\ngo.mod 'go 1.22'+ => per-iteration loop variables",
          takeaway: "Bound with N workers or errgroup.SetLimit; the loopvar fix depends on go.mod.",
        },
        example: {
          body: [
            "A nightly job recomputes report summaries for every store. Running one goroutine per store would open far more Postgres queries than the pool allows; eight workers keep the load steady and the job still finishes in parallel.",
            "errgroup gives the same shape in fewer lines and stops the remaining work when one store fails.",
          ],
          code: `func rebuildAll(ctx context.Context, storeIDs []int) error {
    g, ctx := errgroup.WithContext(ctx)
    g.SetLimit(8)                         // at most 8 concurrent rebuilds
    for _, id := range storeIDs {         // Go 1.22+: id is per-iteration
        g.Go(func() error {
            if err := rebuildSummary(ctx, id); err != nil {
                return fmt.Errorf("store %d: %w", id, err)
            }
            return nil
        })
    }
    return g.Wait()                       // first error; ctx cancelled for the rest
}`,
          takeaway: "errgroup = WaitGroup + first error + cancellation + concurrency limit.",
          task: {
            title: "Rebuild every store, 8 at a time",
            problem: "Rebuild the summary of every store with at most 8 running at once, and stop the rest as soon as one fails, returning that failure.",
            given: "storeIDs = []int{1, 2, 3}; rebuildSummary fails only for 2, with errors.New(\"boom\")",
            result: "The error \"store 2: boom\"",
          },
        },
      },
      checks: [
        {
          id: 'fn-go-patterns-q1',
          kind: 'choice',
          level: 1,
          prompt: 'In a worker pool, who should close the results channel?',
          options: [
            { text: 'One goroutine that waits for all workers with a WaitGroup, then closes it', correct: true, why: "Only after every worker has finished sending is it safe to close, and exactly one place should do it." },
            { text: 'Each worker, when it finishes', why: "The second close panics, and other workers may still be sending." },
            { text: 'Nobody; channels close automatically when unused', why: "Channels are garbage collected when unreachable, but never closed automatically. A range on results would hang." },
          ],
        },
        {
          id: 'fn-go-patterns-q2',
          kind: 'choice',
          level: 2,
          prompt: 'What does this print in a module with go 1.21 in go.mod, and with go 1.22?',
          context: `var fns []func()
for i := 0; i < 3; i++ {
    fns = append(fns, func() { fmt.Println(i) })
}
for _, f := range fns {
    f()
}`,
          options: [
            { text: 'Go 1.21: 3 3 3. Go 1.22: 0 1 2', correct: true, why: "Before 1.22 all closures share one i, which ends at 3. From 1.22 each iteration has its own i." },
            { text: '0 1 2 in both', why: "Older semantics shared a single variable across iterations, so the closures all see its final value." },
            { text: '2 2 2 in Go 1.21', why: "The loop exits when i becomes 3, and that final value is what the shared variable holds." },
          ],
        },
        {
          id: 'fn-go-patterns-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Why use a fixed pool of 8 workers instead of one goroutine per store for a batch job that queries Postgres?',
          options: [
            { text: 'To bound concurrent load on the database (and the connection pool) while still running in parallel', correct: true, why: "Goroutines are cheap, but each one here issues a query. The database, not the runtime, is the limit." },
            { text: 'Because Go cannot run more than 8 goroutines on 8 cores', why: "Go can run millions of goroutines; only GOMAXPROCS of them execute at the same instant." },
            { text: 'Because channels only support 8 readers', why: "Channels have no reader limit." },
          ],
        },
        {
          id: 'fn-go-patterns-q4',
          kind: 'choice',
          level: 3,
          prompt: 'A pipeline stage blocks forever when the consumer stops early because of an error. What change makes the pipeline shut down cleanly?',
          options: [
            { text: 'Have every stage select on ctx.Done() alongside each send, and cancel the context when the consumer stops', correct: true, why: "Upstream senders then return instead of blocking on a channel no one reads, so no goroutines leak." },
            { text: 'Make every channel unbuffered', why: "Unbuffered channels block senders sooner, which makes the hang more likely." },
            { text: 'Close the input channel from the consumer', why: "Closing from the receiving side makes the producer panic on its next send." },
          ],
        },
      ],
      minutes: 16,
    },
    {
      id: 'fn-go-errors',
      title: 'Interfaces and error wrapping',
      hook: "You will explain implicit interfaces, avoid the typed-nil trap, and wrap and inspect errors with %w, errors.Is and errors.As.",
      explain: {
        story: {
          body: [
            "A Go interface is a job description, not a contract you sign: any type that has the right methods qualifies automatically. That keeps packages decoupled, because the consumer defines the small interface it needs and the producer never has to know.",
            "Error wrapping is adding context to a note as it is passed up the chain ('loading store 42: querying config: connection refused') while keeping the original note attached, so code higher up can still ask 'was this a not-found?'.",
          ],
          takeaway: "Interfaces are satisfied implicitly; errors keep their cause when wrapped with %w.",
        },
        visual: {
          body: [
            "Draw an interface value as two boxes: a type pointer and a data pointer. It is nil only when both are empty. A nil *MyErr stored in an error has a type, so the interface is not nil.",
            "Draw a wrapped error as a chain: handler error → service error → sql.ErrNoRows. errors.Is walks the chain comparing values; errors.As walks it looking for a type.",
          ],
          code: `interface value = (type, data)
  var err error            -> (nil,    nil)   err == nil  true
  var p *MyErr = nil
  err = p                  -> (*MyErr, nil)   err == nil  false

wrapped chain
  "store 42: load config: sql: no rows in result set"
   fmt.Errorf %w -> fmt.Errorf %w -> sql.ErrNoRows
   errors.Is(err, sql.ErrNoRows)        true
   var pg *pgconn.PgError; errors.As(err, &pg)   type match`,
          takeaway: "Typed nil is not nil; Is matches values, As matches types.",
        },
        math: {
          body: [
            "A type satisfies an interface by having all its methods; no implements keyword. Method sets matter: if methods have pointer receivers, only *T satisfies the interface, not T. Idioms: keep interfaces small (io.Reader has one method), define them where they are consumed, accept interfaces and return concrete types.",
            "fmt.Errorf with %w wraps an error so errors.Unwrap, errors.Is and errors.As can see through it; %v only formats the text and breaks the chain. Since Go 1.20 you can wrap several errors with multiple %w verbs or errors.Join. Comparing err == sql.ErrNoRows fails once the error is wrapped; use errors.Is.",
            "Sentinel errors (var ErrNotFound = errors.New(...)) suit simple conditions checked with errors.Is. Custom error types suit errors that carry data (status code, field name), checked with errors.As. Wrap at each layer with context that is not already in the message, and handle each error once: either log it or return it, not both at every level.",
          ],
          formula: "fmt.Errorf(\"ctx: %w\", err)   keeps the chain\nerrors.Is(err, target)        value match anywhere in chain\nerrors.As(err, &typedPtr)     type match anywhere in chain\ninterface == nil ⇔ type == nil ∧ value == nil",
          takeaway: "%w to wrap, Is for sentinels, As for types; return a literal nil for no error.",
        },
        example: {
          body: [
            "A Gin handler maps domain errors to HTTP statuses in one place. The repository wraps sql.ErrNoRows into the service's ErrNotFound with context, and the handler checks with errors.Is, so the 404 survives any amount of wrapping.",
            "The classic typed-nil bug: a function returns a nil *ValidationError as an error, and the caller's err != nil check is true even though nothing failed.",
          ],
          code: `var ErrNotFound = errors.New("not found")

func (r *Repo) Store(ctx context.Context, id int) (Store, error) {
    var s Store
    err := r.db.QueryRowContext(ctx, q, id).Scan(&s.ID, &s.Name)
    if errors.Is(err, sql.ErrNoRows) {
        return Store{}, fmt.Errorf("store %d: %w", id, ErrNotFound)
    }
    if err != nil {
        return Store{}, fmt.Errorf("store %d: query: %w", id, err)
    }
    return s, nil
}

// handler
s, err := repo.Store(ctx, id)
switch {
case errors.Is(err, ErrNotFound):
    c.JSON(http.StatusNotFound, gin.H{"error": "store not found"})
case err != nil:
    c.JSON(http.StatusInternalServerError, gin.H{"error": "internal"})
default:
    c.JSON(http.StatusOK, s)
}`,
          takeaway: "Wrap with context at each layer; translate to HTTP status once, at the edge.",
          task: {
            title: "Map a missing store to 404",
            problem: "Look up a store by id and answer the request: the store when it exists, not found when there is no such store, and an internal error for anything else.",
            given: "id = 42, and no store row has id 42",
            result: "Store returns \"store 42: not found\"; the handler answers 404 {\"error\": \"store not found\"}",
          },
        },
      },
      checks: [
        {
          id: 'fn-go-errors-q1',
          kind: 'choice',
          level: 1,
          prompt: 'How does a Go type declare that it implements an interface?',
          options: [
            { text: 'It does not declare anything; having the required methods is enough', correct: true, why: "Satisfaction is implicit and checked by the compiler where the value is used as the interface." },
            { text: 'With an implements clause on the type', why: "That is Java. Go has no implements keyword." },
            { text: 'By embedding the interface in the struct', why: "Embedding an interface in a struct compiles, but it is a different technique (and calls panic if the field is nil). It is not how satisfaction works." },
          ],
        },
        {
          id: 'fn-go-errors-q2',
          kind: 'choice',
          level: 2,
          prompt: 'What does this print?',
          context: `type ValidationError struct{ Field string }
func (e *ValidationError) Error() string { return "invalid " + e.Field }

func validate(ok bool) error {
    var verr *ValidationError
    if !ok {
        verr = &ValidationError{Field: "amount"}
    }
    return verr
}

func main() {
    fmt.Println(validate(true) == nil)
}`,
          options: [
            { text: 'false', correct: true, why: "The returned interface holds type *ValidationError with a nil pointer, so it is not a nil interface. Return a literal nil when there is no error." },
            { text: 'true', why: "The pointer is nil, but the interface also records its type, and an interface is nil only when both are empty." },
            { text: 'It panics with a nil pointer dereference', why: "Nothing calls a method on the nil pointer here; the comparison just returns false." },
          ],
        },
        {
          id: 'fn-go-errors-q3',
          kind: 'choice',
          level: 2,
          prompt: 'A repository returns fmt.Errorf("load user: %v", sql.ErrNoRows). The handler checks errors.Is(err, sql.ErrNoRows) to return 404, but users get 500. Why?',
          options: [
            { text: '%v formats the text but does not wrap, so the chain to sql.ErrNoRows is lost; use %w', correct: true, why: "Only %w (or errors.Join, or a custom Unwrap method) keeps the original error inspectable." },
            { text: 'errors.Is only works with custom error types', why: "errors.Is is designed for sentinel values like sql.ErrNoRows." },
            { text: 'sql.ErrNoRows cannot be wrapped', why: "It can be wrapped like any error, with %w." },
          ],
        },
        {
          id: 'fn-go-errors-q4',
          kind: 'choice',
          level: 3,
          prompt: 'You need to detect a Postgres unique-violation (SQLSTATE 23505) coming back through several wrapped layers, so you can return 409 Conflict. Best approach?',
          options: [
            { text: 'var pgErr *pgconn.PgError; if errors.As(err, &pgErr) && pgErr.Code == "23505" { ... }', correct: true, why: "errors.As finds the driver's typed error anywhere in the chain and gives you its fields." },
            { text: 'strings.Contains(err.Error(), "duplicate key")', why: "Matching message text is brittle and breaks with driver or locale changes." },
            { text: 'errors.Is(err, pgconn.PgError{})', why: "Is compares values; you need a type match with field access, which is what As is for." },
          ],
        },
      ],
      minutes: 15,
    },
  ],
  boss: [
    {
      id: 'fn-go-q1',
      kind: 'choice',
      level: 3,
      prompt: 'This fan-in sometimes hangs and sometimes panics. What is the fix?',
      context: `func merge(chans ...<-chan int) <-chan int {
    out := make(chan int)
    for _, c := range chans {
        go func() {
            for v := range c { out <- v }
            close(out)
        }()
    }
    return out
}`,
      options: [
        { text: 'Close out once, from a goroutine that waits on a WaitGroup for all forwarders', correct: true, why: "Each forwarder closing out panics on the second close (and later sends panic). One closer after wg.Wait() fixes both." },
        { text: 'Make out buffered', why: "Buffering does not stop the multiple closes." },
        { text: 'Use a select with default inside the forwarders', why: "A default case would drop values when out is busy, and the closes are still wrong." },
      ],
    },
    {
      id: 'fn-go-q2',
      kind: 'multi',
      level: 3,
      prompt: 'Which statements about Go are true?',
      options: [
        { text: 'Receiving from a closed channel returns the zero value immediately', correct: true, why: "With ok == false in the two-value form." },
        { text: 'A send on a nil channel panics', why: "It blocks forever. Closing a nil channel is what panics." },
        { text: 'An interface holding a nil pointer is not equal to nil', correct: true, why: "The interface still carries the pointer's type." },
        { text: 'go test -race finds every possible data race in the code', why: "It finds races that occur during the test run only." },
        { text: 'Since Go 1.22, each loop iteration gets its own loop variable (when go.mod says go 1.22+)', correct: true, why: "The per-iteration semantics are gated on the module's declared Go version." },
      ],
    },
    {
      id: 'fn-go-q3',
      kind: 'choice',
      level: 3,
      prompt: 'Under a downstream outage, a Gin service\'s memory and goroutine count climb until it is OOM-killed. Handlers call the downstream with http.Get inside a goroutine and wait on an unbuffered channel with a 1 s select timeout. What combination of fixes addresses the root cause?',
      options: [
        { text: 'Use a buffered result channel (or no extra goroutine), pass the request context into http.NewRequestWithContext, and set a client timeout', correct: true, why: "The leaked goroutines are stuck sending results nobody reads and waiting on calls with no timeout. Context plus timeouts end the calls; buffering lets senders exit." },
        { text: 'Increase the select timeout to 10 s', why: "Longer timeouts keep more goroutines alive at once and do not stop the leak." },
        { text: 'Set GOMAXPROCS higher', why: "More parallelism does not release goroutines blocked on channels or hung connections." },
      ],
    },
    {
      id: 'fn-go-q4',
      kind: 'choice',
      level: 2,
      prompt: 'Which is the idiomatic way to give a store-config cache safe concurrent access from many handlers?',
      options: [
        { text: 'A struct holding a map plus a sync.Mutex (or RWMutex), with pointer-receiver methods', correct: true, why: "Simple, explicit and race-free. sync.Map is a good alternative only for write-once, read-many keys." },
        { text: 'A package-level map with no locking, since reads are most common', why: "Any concurrent write alongside reads can crash the process with a fatal map error." },
        { text: 'A struct with a sync.Mutex and value-receiver methods', why: "Value receivers copy the mutex, so the lock protects nothing." },
      ],
    },
  ],
};
