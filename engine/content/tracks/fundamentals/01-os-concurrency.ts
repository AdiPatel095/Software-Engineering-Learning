import type { Unit } from '../../types.ts';

export const osConcurrency: Unit = {
  id: 'fn-os',
  track: 'fundamentals',
  title: 'Operating systems & concurrency',
  icon: 'OS',
  blurb: "What the kernel actually does for your Spring and Go services, and how threads share memory without corrupting it.",
  concepts: [
    {
      id: 'fn-os-processes',
      title: 'Processes, threads and the kernel',
      hook: "You will be able to explain what a process owns, what a thread shares, what a context switch costs, and what a system call and a file descriptor really are.",
      predict: {
        prompt: "Your Spring Boot service runs as one JVM with 200 request threads. If one thread writes to a static field, can the other 199 see it?",
        options: ['Yes, they share it', 'No, each thread has its own copy', 'Only if they are in the same class'],
        reveal: "Yes. Threads in one process share the same heap, so a static field is one memory location for all 200. That sharing is what makes threads cheap to talk to each other, and also what makes race conditions possible.",
      },
      explain: {
        story: {
          body: [
            "Think of a process as an apartment: it has its own address, its own furniture (memory), and its own set of keys (open files and sockets). A thread is a person living in the apartment. Several people can live in one apartment and use the same kitchen, but each has their own to-do list and place in it.",
            "The kernel is the building manager. Your code cannot open a door to the street (a socket) or the storage room (a file) itself. It asks the manager through a system call, and the manager hands back a numbered key tag: a file descriptor.",
            "There is only so much floor space at the front desk, the CPU cores. The manager rotates people through them. Each swap, a context switch, means saving one person's place and loading another's, which is real work that is not your work.",
          ],
          takeaway: "Process = isolated container of resources. Thread = a line of execution inside it. Kernel = the only one allowed to touch hardware.",
        },
        visual: {
          body: [
            "On a whiteboard, draw one big box per process. Inside: code, heap, the file descriptor table, and one small stack per thread. Two processes never share boxes unless they deliberately set up shared memory or talk through a pipe or socket.",
            "Below the boxes, draw a line labelled 'kernel'. Every arrow that crosses it (read, write, accept, mmap) is a system call: the CPU switches from user mode to kernel mode, the kernel does the work, and control returns.",
          ],
          code: `+---------------- process (JVM, pid 4242) ----------------+
| code | heap (shared by all threads) | fd table             |
|                                     |  0 stdin  1 stdout   |
| [stack T1] [stack T2] ... [T200]    |  2 stderr 7 socket   |
+---------------------------|-----------------------------+
                            | syscall: read(7, buf, n)
============================v======= kernel ==============
   scheduler | page tables | TCP stack | file system`,
          takeaway: "Threads share heap and fds; each has its own stack, registers and program counter.",
        },
        math: {
          body: [
            "A process has its own virtual address space, page tables, fd table, and at least one thread. A thread has its own stack, registers, program counter and thread-local storage, and shares everything else with its process.",
            "A context switch saves one thread's registers and loads another's. Between threads of the same process it costs on the order of a microsecond or a few; between processes it also swaps the address space, which can flush TLB entries. The bigger hidden cost is cold CPU caches afterwards.",
            "A file descriptor is a small non-negative integer indexing the per-process table of open files, sockets and pipes. 0, 1 and 2 are stdin, stdout and stderr. Each process has a limit (ulimit -n, often 1024 by default on Linux shells), and hitting it gives 'Too many open files' (EMFILE).",
          ],
          formula: "process  = address space + fd table + 1..n threads\nthread   = stack + registers + PC (shares heap, fds)\nsyscall  = user mode -> kernel mode -> user mode\nfd       = int index into per-process open-file table",
          takeaway: "Thread switches are cheaper than process switches, but neither is free.",
        },
        example: {
          body: [
            "A Java service starts failing with 'java.net.SocketException: Too many open files' after a few hours. Every HTTP client call opened a new connection and the code never closed the response, so each call leaked one socket fd.",
            "You confirm it with 'ls /proc/<pid>/fd | wc -l' climbing steadily, or 'lsof -p <pid>'. The fix is try-with-resources (or a shared pooled client), not raising ulimit, which only delays the crash.",
          ],
          code: `// Leaks one fd per call if the stream is never closed
InputStream in = new URL(url).openStream();
String body = new String(in.readAllBytes());

// Fixed: the fd is released even if parsing throws
try (InputStream in2 = new URL(url).openStream()) {
    String body2 = new String(in2.readAllBytes());
}`,
          takeaway: "Sockets and files are fds. Leak them and the process eventually cannot accept or connect.",
        },
      },
      checks: [
        {
          id: 'fn-os-processes-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which of these do two threads in the same process NOT share?',
          options: [
            { text: 'Their call stacks', correct: true, why: "Each thread gets its own stack for local variables and return addresses. That is why local variables are thread-safe by default." },
            { text: 'The heap', why: "The heap is shared by every thread in the process. Objects created with new are visible to any thread holding a reference." },
            { text: 'Open file descriptors', why: "The fd table belongs to the process. A socket opened by one thread can be read by another." },
            { text: 'The virtual address space', why: "All threads of a process run in the same address space. That is the defining difference from separate processes." },
          ],
        },
        {
          id: 'fn-os-processes-q2',
          kind: 'choice',
          level: 2,
          prompt: "The interviewer asks: 'Why would you run a crash-prone image converter as a separate process instead of a thread in your service?'",
          options: [
            { text: 'Process isolation: if it segfaults or corrupts memory, only that process dies, not the service', correct: true, why: "Separate address spaces mean a crash or memory corruption cannot take down the parent. Browsers isolate tabs the same way." },
            { text: 'Processes are faster to create and switch than threads', why: "The opposite. Processes are heavier to create and switch because they carry their own address space." },
            { text: 'Threads cannot run native code', why: "Threads can run native code fine. The issue is that a native crash in a thread kills the whole process." },
          ],
        },
        {
          id: 'fn-os-processes-q3',
          kind: 'choice',
          level: 2,
          prompt: 'After a deploy, a Go service logs "accept: too many open files" under load. What is the most likely root cause to look for first?',
          options: [
            { text: 'Connections or response bodies not being closed, so socket fds leak', correct: true, why: "Each socket is an fd. In Go, forgetting resp.Body.Close() on an http.Client call is a classic leak. Check the fd count over time." },
            { text: 'The heap is too small', why: "Heap size is unrelated to the fd limit. EMFILE is a per-process descriptor limit." },
            { text: 'Too many goroutines are scheduled on one CPU', why: "Goroutine scheduling does not consume fds. Open sockets and files do." },
          ],
        },
        {
          id: 'fn-os-processes-q4',
          kind: 'multi',
          level: 3,
          prompt: 'A service with 2,000 platform threads on an 8-core box spends a lot of CPU in the kernel even though requests are simple. Which explanations are plausible?',
          options: [
            { text: 'Heavy context switching: far more runnable threads than cores', correct: true, why: "With 250 threads per core, the scheduler swaps constantly, and every switch costs cycles plus cache warm-up." },
            { text: 'Many small blocking system calls (tiny reads and writes)', correct: true, why: "Each syscall crosses into the kernel. Batching I/O or buffering reduces that time." },
            { text: 'Each thread has its own copy of the heap', why: "Threads share one heap. Per-thread memory is the stack, not the heap." },
            { text: 'Lock contention causing threads to park and wake repeatedly', correct: true, why: "Contended locks put threads to sleep in the kernel (futex on Linux) and wake them later, which shows up as kernel time and context switches." },
          ],
        },
      ],
      rehearse: [
        {
          id: 'fn-os-processes-r1',
          prompt: "What's the difference between a process and a thread?",
          seconds: 75,
          outline: [
            'Process: own virtual address space, fd table, at least one thread',
            'Thread: own stack, registers, program counter; shares heap and fds',
            'Trade-off: threads cheap to create and communicate, but share-everything means races',
            'Processes give isolation: a crash or corruption stays contained',
            'Concrete example from Java or Go',
          ],
          model: "A process is the unit of isolation: the OS gives it its own virtual address space, its own table of open files and sockets, and at least one thread. A thread is the unit of execution inside a process. Each thread has its own stack, registers and program counter, but it shares the heap and the file descriptors with every other thread in that process. So threads are cheaper to create and switch between, and they can communicate just by sharing objects, but that same sharing is why you need locks. Processes are heavier, but if one crashes or corrupts memory, the others are fine. In practice, my Spring Boot services were one JVM process with a pool of request threads all sharing the same heap, and in Go it's one process where the runtime multiplexes goroutines onto a handful of OS threads.",
          pitfalls: ['Saying threads have their own heap', 'Not mentioning the trade-off (isolation vs cheap sharing)', 'Confusing goroutines with OS threads'],
          followUps: ['What happens during a context switch?', 'How do two processes communicate?', 'How are goroutines different from OS threads?'],
        },
      ],
      minutes: 15,
    },
    {
      id: 'fn-os-memory',
      title: 'Virtual memory, stack and heap',
      hook: "You will understand why every process thinks it owns all of memory, and what lives on the stack versus the heap in Java and Go.",
      explain: {
        story: {
          body: [
            "Virtual memory is like every tenant getting a floor plan numbered from 0 to a huge number, even though the real building is shared. The OS keeps a map from each tenant's room numbers to actual rooms, and only furnishes a room the first time someone walks into it.",
            "The stack is a pile of sticky notes, one per function call: push when you call, pop when you return. It is fast and automatic but small. The heap is the warehouse for anything that must outlive a single call, and someone has to clean it up: you in C, the garbage collector in Java and Go.",
          ],
          takeaway: "Virtual memory gives isolation and the illusion of plenty. Stack = per-call, automatic. Heap = shared, outlives calls, needs GC.",
        },
        visual: {
          body: [
            "Draw a process's virtual address space as a tall bar. Code at the bottom, then the heap growing up, then a big gap, then thread stacks near the top growing down. The page table on the side maps 4 KiB virtual pages to physical frames or marks them 'not present'.",
            "Touching a not-present page triggers a page fault. A minor fault just maps a fresh zeroed frame. A major fault has to read from disk (a swapped page or a memory-mapped file), which is thousands of times slower.",
          ],
          code: `high  +------------------+
      | stack T1  (down) |   locals, return addrs
      | stack T2  (down) |
      |      ...         |
      | heap      (up)   |   new Order(), make([]int, n)
      | data / bss       |   globals, statics
low   | code             |
      +------------------+
 virtual page --page table--> physical frame | on disk | unmapped`,
          takeaway: "Each thread has a stack; the process has one heap; page tables map it all onto real RAM.",
        },
        math: {
          body: [
            "Pages are usually 4 KiB on x86-64 Linux (huge pages are 2 MiB or 1 GiB). The TLB caches recent virtual-to-physical translations, so random access across a huge working set is slower partly because of TLB misses.",
            "Default stack sizes: a Java platform thread typically reserves about 1 MiB (-Xss) on 64-bit Linux. A goroutine starts with a 2 KiB stack that the Go runtime grows by copying when needed. That gap is why a million goroutines are fine and a million Java platform threads are not.",
            "Stack allocation is a pointer bump and freeing is free on return. Heap allocation costs more and creates GC work. Go's escape analysis decides: if a value's address escapes the function (returned, stored in a global, captured by a goroutine), it goes on the heap.",
          ],
          formula: "page size      = 4 KiB (typical)\nJava thread    ≈ 1 MiB reserved stack (-Xss)\ngoroutine      = 2 KiB initial, grows dynamically\nStackOverflowError <- unbounded recursion fills one thread's stack",
          takeaway: "Deep recursion overflows the stack; too many live objects exhaust the heap. Different limits, different errors.",
        },
        example: {
          body: [
            "In Java, primitives and references in a method live on that thread's stack, and every object lives on the heap (the JIT can sometimes scalar-replace objects that never escape). Recursing 100,000 levels deep on a linked list throws StackOverflowError long before the heap is in trouble.",
            "In Go, run 'go build -gcflags=-m' to see escape decisions. Returning a pointer to a local is legal in Go (unlike C) because the compiler moves that value to the heap.",
          ],
          code: `func newUser(name string) *User {
    u := User{Name: name} // escapes: its address is returned
    return &u             // safe in Go; u is heap-allocated
}

func sum(xs []int) int {
    total := 0 // stays on the stack
    for _, x := range xs { total += x }
    return total
}`,
          takeaway: "Whether something is on the stack or heap is about lifetime, not about the keyword you used.",
          task: {
            title: "Stack or heap: where does it live",
            problem: "Write a Go function that builds a user from a name and returns a pointer to it, and one that adds up a slice of ints. The returned user must stay valid after its function has returned.",
            given: "newUser(\"Ada\"); sum([]int{2, 3, 4})",
            result: "A pointer to User{Name: \"Ada\"} that stays valid, then 9",
          },
        },
      },
      checks: [
        {
          id: 'fn-os-memory-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is the main purpose of virtual memory?',
          options: [
            { text: 'Give each process its own isolated address space mapped onto shared physical RAM', correct: true, why: "Isolation plus flexibility: processes cannot read each other's memory, and the OS can map, share or page memory behind the scenes." },
            { text: 'Make RAM faster', why: "Translation adds a small cost (mitigated by the TLB). Speed is not the purpose." },
            { text: 'Store the stack on disk', why: "Stacks live in RAM like other memory. Paging to disk is a side effect under memory pressure, not the goal." },
          ],
        },
        {
          id: 'fn-os-memory-q2',
          kind: 'choice',
          level: 2,
          prompt: 'This recursive Java method is called on a list with 500,000 nodes. What happens?',
          context: `int length(Node n) {
    if (n == null) return 0;
    return 1 + length(n.next);
}`,
          options: [
            { text: 'StackOverflowError: each call adds a frame to one thread\'s fixed-size stack', correct: true, why: "Java does not do tail-call elimination, and 500,000 frames exceed a typical 512 KiB to 1 MiB stack. Use a loop." },
            { text: 'OutOfMemoryError: Java heap space', why: "Frames go on the thread's stack, not the heap. The heap holds the nodes, which fit fine." },
            { text: 'It works; the JVM grows the stack as needed', why: "That is goroutine behaviour. Java platform thread stacks are fixed at creation." },
          ],
        },
        {
          id: 'fn-os-memory-q3',
          kind: 'choice',
          level: 2,
          prompt: "An interviewer asks why Go can comfortably run 100,000 goroutines but a Java service with 100,000 platform threads falls over. Best answer?",
          options: [
            { text: 'Goroutines start with tiny growable stacks (2 KiB) and are scheduled by the runtime; platform threads each reserve about 1 MiB and are kernel-scheduled', correct: true, why: "Memory per unit and scheduling cost are the two reasons. Java 21 virtual threads close much of this gap." },
            { text: 'Go does not use a heap', why: "Go has a heap and a garbage collector. Stack size and scheduling are the real difference." },
            { text: 'Java threads each get their own heap', why: "All Java threads share one heap. The per-thread cost is the stack and kernel bookkeeping." },
          ],
        },
        {
          id: 'fn-os-memory-q4',
          kind: 'choice',
          level: 3,
          prompt: 'A container reports the process using 3 GB of virtual memory but only 400 MB resident (RSS). The memory limit is 1 GB. Should you worry?',
          options: [
            { text: 'Not yet: virtual size counts reserved but untouched pages; RSS is what is actually in RAM and what the limit enforces', correct: true, why: "JVMs and Go runtimes reserve large address ranges up front. Watch RSS (and the cgroup's memory usage), not VSZ." },
            { text: 'Yes: the process is already 3x over its limit', why: "Virtual reservations do not consume physical memory until touched, so they do not count against the cgroup limit." },
            { text: 'Yes: it means 2.6 GB is swapped to disk', why: "Most of that virtual space was never touched at all, so it is not swapped. It just is not backed by anything yet." },
          ],
        },
      ],
      minutes: 14,
    },
    {
      id: 'fn-os-races',
      title: 'Race conditions and locks',
      hook: "You will spot a race in code, explain why count++ is not atomic, and choose between a mutex, a semaphore and a read-write lock.",
      predict: {
        prompt: 'Two threads each run count++ one million times on a shared int, no locking. What does count end up as?',
        options: ['Exactly 2,000,000', 'Somewhere below 2,000,000, different each run', 'It always crashes'],
        reveal: "Usually below 2,000,000 and different every run. count++ is three steps (read, add, write), and two threads can read the same old value, so one increment is lost.",
      },
      explain: {
        story: {
          body: [
            "Two people share one bank balance and both deposit 100 at the same moment. Each reads 500, each writes 600. The bank lost 100. That is a race condition: the result depends on timing, and a bad interleaving loses an update.",
            "A mutex is a single key to the room: whoever holds it works alone, and only they can give it back. A semaphore is a bowl of N tokens: up to N people at once, useful for limiting concurrency. A read-write lock lets any number of readers in together, but a writer needs the room empty.",
          ],
          takeaway: "Race = shared mutable state + at least one writer + no coordination.",
        },
        visual: {
          body: [
            "Draw two timelines side by side and interleave the three machine steps of count++. The lost update appears the moment both reads happen before either write.",
            "The critical section is the code between lock and unlock. Draw it as a box only one timeline can be inside at a time.",
          ],
          code: `count = 5
T1: read 5 ----------- add -> 6 -- write 6
T2:        read 5 -- add -> 6 -------------- write 6
result: 6   (expected 7, one update lost)

with a mutex:
T1: [lock read5 add write6 unlock]
T2:                               [lock read6 add write7 unlock]`,
          takeaway: "A lock turns the three steps into one indivisible step from other threads' point of view.",
        },
        math: {
          body: [
            "A data race is two accesses to the same memory location from different threads, at least one a write, with no happens-before ordering between them. A race condition is the broader bug where correctness depends on timing, for example check-then-act even with thread-safe pieces.",
            "Mutex: binary, has an owner, only the owner unlocks; Java synchronized and ReentrantLock, Go sync.Mutex. Counting semaphore: permits from 0..N, no ownership, any thread can release; Java Semaphore, Go a buffered channel or golang.org/x/sync/semaphore. RW lock: many readers or one writer; Java ReentrantReadWriteLock, Go sync.RWMutex. It only wins when reads dominate and critical sections are not tiny, because RW locks cost more per acquire.",
          ],
          formula: "mutex      : 1 holder, owner must release\nsemaphore  : up to N holders, no owner\nRW lock    : N readers XOR 1 writer\ndata race  : same location, ≥1 write, no happens-before",
          takeaway: "Use a mutex for exclusion, a semaphore for limiting, an RW lock for read-heavy shared data.",
        },
        example: {
          body: [
            "Check-then-act is the race that survives code review. Each call below is thread-safe on its own, but two requests can both see 'not present' and both create the cache entry or both reserve the last seat.",
            "The fix is to make check and act one atomic operation: computeIfAbsent, a single conditional SQL UPDATE, or a lock around both.",
          ],
          code: `// Race: both threads can pass the check
if (!cache.containsKey(key)) {
    cache.put(key, loadExpensive(key));
}

// Atomic per key in ConcurrentHashMap
cache.computeIfAbsent(key, k -> loadExpensive(k));

// Limit concurrent calls to a fragile downstream to 10
Semaphore permits = new Semaphore(10);
permits.acquire();
try { callDownstream(); } finally { permits.release(); }`,
          takeaway: "Thread-safe parts do not make a thread-safe whole.",
          task: {
            title: "Load a cache entry exactly once",
            problem: "Many threads ask a shared cache for the same key at once. The expensive load must run at most once per key, and no more than 10 calls may reach a fragile downstream service at the same time.",
            result: "loadExpensive runs once per key, and at most 10 callDownstream calls are in flight at any moment.",
          },
        },
      },
      checks: [
        {
          id: 'fn-os-races-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is the key difference between a mutex and a counting semaphore?',
          options: [
            { text: 'A mutex allows one holder and has an owner; a semaphore allows up to N holders and any thread may release it', correct: true, why: "Ownership and count are the two differences. A semaphore with 1 permit is not quite a mutex, because any thread can release it." },
            { text: 'A semaphore is faster than a mutex', why: "Speed is not the distinction. They solve different problems." },
            { text: 'A mutex works across processes and a semaphore does not', why: "Both exist in process-local and cross-process forms. That is not the core difference." },
          ],
        },
        {
          id: 'fn-os-races-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug. This counter is hit by many request threads.',
          context: `class Hits {
    private volatile int count = 0;
    void hit() { count++; }
    int get() { return count; }
}`,
          options: [
            { text: 'count++ is still read-modify-write; volatile gives visibility, not atomicity, so updates are lost', correct: true, why: "Use AtomicInteger (or LongAdder for very hot counters) or synchronize hit()." },
            { text: 'No bug: volatile makes the increment atomic', why: "This is the classic misconception. volatile guarantees other threads see the latest write; it cannot fuse read, add and write into one step." },
            { text: 'get() needs to be synchronized but hit() is fine', why: "The lost updates happen inside hit(). get() reading a volatile is fine for visibility." },
          ],
        },
        {
          id: 'fn-os-races-q3',
          kind: 'choice',
          level: 2,
          prompt: "Your service calls a partner API that falls over above 20 concurrent requests. You have 200 request threads. Which primitive fits?",
          options: [
            { text: 'A semaphore with 20 permits around the call', correct: true, why: "Limiting concurrency to N is exactly what a counting semaphore is for. A separate bounded pool of 20 also works." },
            { text: 'A mutex around the call', why: "That limits you to 1 concurrent call, throwing away 19 safe slots." },
            { text: 'A read-write lock', why: "There is no reader/writer distinction here. You just need a cap of 20." },
          ],
        },
        {
          id: 'fn-os-races-q4',
          kind: 'choice',
          level: 3,
          prompt: 'A config map is read on every request (thousands per second) and replaced about once an hour. The team wraps it in a ReentrantReadWriteLock. What is a simpler, usually faster design?',
          options: [
            { text: 'Build a new immutable map and swap a volatile (or AtomicReference) pointer to it', correct: true, why: "Readers do one volatile read and no locking; the writer publishes a complete new snapshot. Copy-on-write fits read-mostly data." },
            { text: 'Use a plain HashMap with no synchronization, since writes are rare', why: "Rare writes still race with reads. A HashMap modified during a read can return wrong results, and without a happens-before readers may never see the update." },
            { text: 'Use a single mutex for both reads and writes', why: "Correct but serialises thousands of readers for no reason." },
          ],
        },
      ],
      minutes: 16,
    },
    {
      id: 'fn-os-deadlock',
      title: 'Deadlock',
      hook: "You will name the four Coffman conditions, break one of them on purpose, and debug a deadlock from a thread dump.",
      explain: {
        story: {
          body: [
            "Two cars meet on a one-lane bridge from opposite ends. Each holds its half of the bridge and waits for the other to back up. Neither will, so they wait forever. That is deadlock.",
            "It needs four things at once: the lane fits one car (mutual exclusion), each car keeps its half while waiting (hold and wait), nobody can be forced to reverse (no preemption), and the waiting forms a cycle. Remove any one and deadlock is impossible.",
          ],
          takeaway: "Deadlock needs all four conditions. Prevention means guaranteeing at least one never holds.",
        },
        visual: {
          body: [
            "Draw a wait-for graph: threads as circles, an arrow from T1 to T2 meaning 'T1 waits for a lock T2 holds'. A deadlock is a cycle in that graph.",
            "The classic transfer bug: T1 locks account A then wants B; T2 locks B then wants A. The fix is a global lock order, for example always lock the lower account id first, so the arrows can never form a loop.",
          ],
          code: `T1: transfer(A -> B)   lock(A) ... wants B
T2: transfer(B -> A)   lock(B) ... wants A

   T1 --waits for B--> T2
    ^                   |
    +---waits for A-----+     cycle = deadlock

fix: lock(min(id)) then lock(max(id)) in both`,
          takeaway: "Deadlock is a cycle in the wait-for graph. Ordering locks makes cycles impossible.",
        },
        math: {
          body: [
            "The four Coffman conditions (1971), all necessary: mutual exclusion; hold and wait; no preemption; circular wait.",
            "Prevention, one condition at a time: avoid exclusive resources (immutable data, lock-free structures); acquire everything at once or release before waiting; allow preemption via tryLock with a timeout and back off; impose a total order on locks to kill circular wait. Lock ordering is the most common answer in practice.",
            "Databases detect rather than prevent. SQL Server's lock monitor finds cycles and kills one transaction as the 'deadlock victim' (error 1205); Postgres checks after deadlock_timeout (1 s default) and aborts one with 'deadlock detected'. Your code should retry the victim.",
          ],
          formula: "deadlock ⇔ mutual exclusion ∧ hold-and-wait ∧ no preemption ∧ circular wait\nbreak circular wait: lock in a global order\nbreak no-preemption: tryLock(timeout), release, retry",
          takeaway: "Know the four conditions by name, and lead with lock ordering as the fix.",
        },
        example: {
          body: [
            "Under load your Spring service freezes and the thread pool stops making progress. Take a thread dump with 'jstack <pid>' or 'jcmd <pid> Thread.print'. The JVM reports 'Found one Java-level deadlock' and shows which thread holds which monitor and waits for which.",
            "A subtler cause under load is pool starvation: tasks running in a pool submit sub-tasks to the same bounded pool and block waiting for them. Once every thread is waiting, no thread is left to run the sub-tasks. No lock cycle appears in the dump, just every worker parked on Future.get().",
          ],
          code: `void transfer(Account a, Account b, long amt) {
    Account first  = a.id() < b.id() ? a : b;
    Account second = first == a ? b : a;
    synchronized (first) {
        synchronized (second) {
            a.debit(amt);
            b.credit(amt);
        }
    }
}`,
          takeaway: "Thread dump first. Look for a lock cycle, or every worker blocked on work queued to the same pool.",
          task: {
            title: "Transfer money without deadlock",
            problem: "Move an amount from one account to another while other threads run transfers in the opposite direction. Both accounts must be held during the move, and no two transfers may wait on each other forever.",
            given: "a = account with id 2, b = account with id 1, amt = 30",
            result: "Locks account 1, then account 2; a is debited 30 and b is credited 30",
          },
        },
      },
      checks: [
        {
          id: 'fn-os-deadlock-q1',
          kind: 'multi',
          level: 1,
          prompt: 'Which are Coffman conditions for deadlock?',
          options: [
            { text: 'Mutual exclusion', correct: true, why: "At least one resource can be held by only one thread at a time." },
            { text: 'Hold and wait', correct: true, why: "A thread holds one resource while waiting for another." },
            { text: 'Circular wait', correct: true, why: "There is a cycle of threads each waiting on the next." },
            { text: 'Starvation', why: "Starvation is a different liveness problem: a thread never gets scheduled or never wins the lock, but others make progress." },
            { text: 'No preemption', correct: true, why: "Resources cannot be forcibly taken away from the holder." },
          ],
        },
        {
          id: 'fn-os-deadlock-q2',
          kind: 'choice',
          level: 2,
          prompt: 'The interviewer asks why your service deadlocked under load but never in testing. The code locks order then customer in checkout(), and customer then order in refund(). Best explanation?',
          options: [
            { text: 'Inconsistent lock order: under load, a checkout and a refund on the same records interleave, each holding the lock the other needs', correct: true, why: "The bug was always there; it needs concurrent calls on the same data with unlucky timing, which load provides. Fix with one global lock order." },
            { text: 'The thread pool was too small', why: "A bigger pool does not remove a lock cycle. It might even make the interleaving more likely." },
            { text: 'Garbage collection paused both threads', why: "A GC pause stops everything briefly and then resumes. It cannot create a permanent mutual wait." },
          ],
        },
        {
          id: 'fn-os-deadlock-q3',
          kind: 'choice',
          level: 2,
          prompt: "SQL Server logs error 1205: 'Transaction was deadlocked on lock resources with another process and has been chosen as the deadlock victim.' What should the application do?",
          options: [
            { text: 'Retry the transaction (with a small backoff), and investigate access order and indexing if it is frequent', correct: true, why: "The engine already broke the cycle by aborting your transaction. Retrying is safe; frequent deadlocks usually mean inconsistent table access order or scans locking too many rows." },
            { text: 'Add WITH (NOLOCK) to every query', why: "NOLOCK only affects reads, allows dirty and missing rows, and does nothing for write-write deadlocks." },
            { text: 'Nothing: the other transaction will roll back yours automatically and redo it', why: "The engine does not replay your work. Your transaction is rolled back and the error surfaces to your code." },
          ],
        },
        {
          id: 'fn-os-deadlock-q4',
          kind: 'choice',
          level: 3,
          prompt: 'A fixed pool of 8 threads runs tasks that each submit two sub-tasks to the same pool and call get() on them. Under load, throughput drops to zero. A thread dump shows no lock cycle. What is happening?',
          options: [
            { text: 'Pool-induced deadlock: all 8 threads are blocked waiting for sub-tasks that sit in the queue with no free thread to run them', correct: true, why: "Resource deadlock on the threads themselves. Use a separate pool for sub-tasks, or compose futures without blocking." },
            { text: 'A livelock between the 8 threads', why: "Livelock means threads are busy changing state without progress. Here they are parked, not spinning." },
            { text: 'The queue is unbounded, so tasks are lost', why: "Unbounded queues hold tasks; they do not lose them. The tasks are present but no thread is free." },
          ],
        },
      ],
      rehearse: [
        {
          id: 'fn-os-deadlock-r1',
          prompt: 'What is a deadlock, and how do you prevent one?',
          seconds: 90,
          outline: [
            'Definition: threads each waiting on a resource another holds, forever',
            'Four Coffman conditions by name',
            'Prevention by breaking one: global lock order, tryLock with timeout, acquire together',
            'Detection: thread dump in Java, databases pick a victim',
            'A concrete example (transfer between two accounts)',
          ],
          model: "A deadlock is when a set of threads are each waiting for a resource another one in the set holds, so none of them can ever proceed. It needs four conditions at once: mutual exclusion, hold and wait, no preemption, and circular wait. To prevent it you break one of them. The most practical is lock ordering: if every code path acquires locks in the same global order, say lower account id first in a transfer, a cycle can't form. Another option is tryLock with a timeout, so a thread backs off and releases what it holds instead of waiting forever. In Java you confirm a deadlock with a thread dump, jstack prints the cycle for you. Databases handle it differently: SQL Server and Postgres detect the cycle, abort one transaction as the victim, and your code should retry it.",
          pitfalls: ['Listing conditions without explaining how to break one', 'Confusing deadlock with starvation or livelock', 'Forgetting the database case'],
          followUps: ['How would you find a deadlock in production?', 'What is a livelock?', 'Can a single thread deadlock itself?'],
        },
      ],
      minutes: 16,
    },
    {
      id: 'fn-os-pools',
      title: 'Producer–consumer and thread pools',
      hook: "You will build a bounded producer–consumer queue and size and configure a thread pool without the classic ThreadPoolExecutor surprises.",
      explain: {
        story: {
          body: [
            "A restaurant kitchen: waiters (producers) pin orders on a rail, cooks (consumers) take them off. If the rail has room for 20 tickets, a flood of orders makes waiters wait instead of burying the kitchen. That rail is a bounded queue, and the waiting is backpressure.",
            "A thread pool is a fixed crew of cooks who stay on shift. Hiring a cook per order (a thread per task) is slow and unbounded; a crew plus a ticket rail is the standard shape for servers, batch jobs and ingestion pipelines.",
          ],
          takeaway: "Bound the queue so overload turns into backpressure, not out-of-memory.",
        },
        visual: {
          body: [
            "Draw producers on the left, a queue with a capacity in the middle, workers on the right. Mark the two blocking points: producers block when the queue is full, consumers block when it is empty.",
            "For ThreadPoolExecutor, draw the order it tries things in: core threads first, then the queue, then extra threads up to max, then the rejection policy. Many teams expect 'grow to max, then queue' and get the opposite.",
          ],
          code: `producers --put()--> [ bounded queue cap=N ] --take()--> workers
             blocks if full                 blocks if empty

ThreadPoolExecutor.execute(task):
 1. threads < core      -> start a new thread
 2. queue.offer(task)   -> queued
 3. threads < max       -> start a new thread
 4. else                -> RejectedExecutionHandler`,
          takeaway: "With an unbounded queue, step 2 never fails, so max threads is never used.",
        },
        math: {
          body: [
            "Little's law sizes pools and queues: concurrency L = arrival rate λ × time in system W. At 200 requests/s and 50 ms each, about 10 are in flight on average, so a pool of 10 just keeps up with no slack.",
            "Rule of thumb from Java Concurrency in Practice: CPU-bound pools around Ncpu (+1); I/O-bound pools around Ncpu × (1 + wait time / compute time). Measure, because the downstream (database connections, partner rate limits) is usually the real cap.",
            "Executors.newFixedThreadPool uses an unbounded LinkedBlockingQueue: overload grows the queue until memory runs out. Executors.newCachedThreadPool has no thread cap: overload creates threads until the box falls over. Prefer an explicit ThreadPoolExecutor with a bounded queue and a rejection policy.",
          ],
          formula: "L = λ × W          (Little's law)\nCPU-bound:  threads ≈ Ncpu\nI/O-bound:  threads ≈ Ncpu × (1 + wait/compute)",
          takeaway: "Size with Little's law, then cap by whatever is downstream.",
        },
        example: {
          body: [
            "A data-ingestion job reads rows fast from a file and writes them slowly to SQL Server. A bounded ArrayBlockingQueue between a reader thread and four writer threads keeps memory flat: the reader blocks whenever writers fall behind.",
            "CallerRunsPolicy is a neat backpressure trick for pools: when the pool and queue are full, the submitting thread runs the task itself, which naturally slows the producer.",
          ],
          code: `BlockingQueue<Row> q = new ArrayBlockingQueue<>(1_000);
// producer
for (Row r : reader) q.put(r);        // blocks when full
for (int i = 0; i < 4; i++) q.put(Row.POISON);
// each of 4 consumers
while (true) {
    Row r = q.take();                 // blocks when empty
    if (r == Row.POISON) break;
    writer.insert(r);
}

ExecutorService pool = new ThreadPoolExecutor(
    8, 8, 0, TimeUnit.SECONDS,
    new ArrayBlockingQueue<>(500),
    new ThreadPoolExecutor.CallerRunsPolicy());`,
          takeaway: "Bounded queue + fixed workers + an explicit overload policy.",
          task: {
            title: "Fast reader, slow writers",
            problem: "Rows are read from a file faster than four writers can save them. Hand every row to the writers with memory staying flat, stop each writer when the rows run out, and make a full task pool slow its submitter instead of failing.",
            result: "Every row is inserted once, at most 1,000 rows wait in memory, and all four writers exit.",
          },
        },
      },
      checks: [
        {
          id: 'fn-os-pools-q1',
          kind: 'choice',
          level: 1,
          prompt: 'In a producer–consumer setup, what does bounding the queue buy you?',
          options: [
            { text: 'Backpressure: producers slow down when consumers fall behind, so memory stays bounded', correct: true, why: "The full queue blocks or rejects producers, which is the system saying 'slow down'." },
            { text: 'Higher throughput', why: "A bound does not make consumers faster. It protects the system when producers are faster." },
            { text: 'Ordering guarantees', why: "FIFO ordering comes from the queue type, bounded or not." },
          ],
        },
        {
          id: 'fn-os-pools-q2',
          kind: 'choice',
          level: 2,
          prompt: 'What does this pool do when 100 tasks arrive at once and each takes 10 seconds?',
          context: `new ThreadPoolExecutor(
    4,                // core
    50,               // max
    60, TimeUnit.SECONDS,
    new LinkedBlockingQueue<>());   // unbounded`,
          options: [
            { text: 'Runs 4 at a time and queues 96; it never grows beyond 4 threads', correct: true, why: "Extra threads are added only when the queue rejects an offer, and an unbounded queue never does. max = 50 is dead configuration." },
            { text: 'Grows to 50 threads, then queues 50', why: "That is the intuitive reading, but ThreadPoolExecutor queues before growing past core." },
            { text: 'Rejects 50 tasks', why: "An unbounded queue accepts everything, so nothing is rejected (until memory runs out)." },
          ],
        },
        {
          id: 'fn-os-pools-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Requests arrive at 400 per second and each spends 25 ms waiting on the database. Roughly how many requests are in flight on average?',
          options: [
            { text: 'About 10', correct: true, why: "Little's law: L = λ × W = 400 × 0.025 = 10. Sizing below that means queueing grows without bound." },
            { text: 'About 400', why: "400 is the rate per second, not the number concurrently in flight." },
            { text: 'About 16', why: "400 / 25 mixes units. Multiply rate by time: 400 per s × 0.025 s." },
          ],
        },
        {
          id: 'fn-os-pools-q4',
          kind: 'choice',
          level: 3,
          prompt: 'An interviewer asks how you would stop a batch import from crashing with OutOfMemoryError when the database slows down. Best answer?',
          options: [
            { text: 'Put a bounded blocking queue between reader and writers so the reader blocks when writers fall behind, and cap writer concurrency to what the DB pool allows', correct: true, why: "This turns a slow consumer into a slower producer instead of a growing buffer, and respects the real downstream limit." },
            { text: 'Increase the heap', why: "That only delays the crash. An unbounded buffer grows as long as the producer is faster." },
            { text: 'Use a cached thread pool so more writers start automatically', why: "More writers against a slow DB make it slower, and cached pools have no thread cap." },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'fn-os-atomics',
      title: 'Atomics, CAS and memory visibility',
      hook: "You will explain compare-and-swap, why lock-free counters work, and why one thread can fail to see another thread's write at all.",
      explain: {
        story: {
          body: [
            "Compare-and-swap is editing a shared doc with a rule: 'change this cell to 7, but only if it still says 6'. If someone changed it meanwhile, your edit is refused, you re-read and try again. No one ever holds a lock.",
            "Visibility is a separate problem. Each core keeps its own copies of memory in caches and registers, and the compiler may reorder or hoist reads. Without a rule that forces sharing, one thread can loop forever on a flag another thread already set.",
          ],
          takeaway: "Atomicity: the update happens as one step. Visibility: other threads are guaranteed to see it.",
        },
        visual: {
          body: [
            "Draw a CAS retry loop: read current value, compute new value, CAS(expected=current, new). On failure, loop. Under low contention it succeeds the first time; under heavy contention threads spin and retry.",
            "Draw happens-before as an arrow from a write in T1 to a read in T2. Java creates that arrow for unlock→lock of the same monitor, volatile write→volatile read of the same field, Thread.start, and Thread.join. With no arrow, there is no guarantee.",
          ],
          code: `incrementAndGet():
  loop:
    cur  = value            // read
    next = cur + 1
    if CAS(value, cur, next)   // atomic: only if still cur
        return next
    // else someone else won; retry

T1: data = 42; ready = true (volatile)  ──hb──►  T2: if (ready) use(data)`,
          takeaway: "CAS = optimistic retry in hardware. volatile/locks = the happens-before arrow.",
        },
        math: {
          body: [
            "CAS(addr, expected, new) atomically sets addr to new only if it currently equals expected, and reports success. It is a single CPU instruction (for example LOCK CMPXCHG on x86). Java exposes it through AtomicInteger, AtomicReference and VarHandle; Go through sync/atomic CompareAndSwap and the atomic.Int64-style types.",
            "The ABA problem: a value goes A→B→A between your read and your CAS, so the CAS succeeds even though the state changed. It matters for lock-free linked structures; the fix is a version stamp (AtomicStampedReference).",
            "Under heavy contention on one counter, CAS loops waste work. LongAdder spreads increments across cells and sums them on read, trading exact instantaneous reads for much higher write throughput.",
          ],
          formula: "CAS(addr, expect, new): if *addr == expect { *addr = new; return true } else return false\nvolatile: visibility + ordering, NOT atomic read-modify-write\nAtomicX: visibility + atomic RMW via CAS",
          takeaway: "volatile for flags, atomics for counters and single-variable updates, locks for multi-variable invariants.",
        },
        example: {
          body: [
            "Below, without volatile, the JIT may hoist the read of running out of the loop, and the worker never stops. Declaring it volatile (or using AtomicBoolean) creates the happens-before edge.",
            "Atomics only protect one variable. If an invariant spans two fields (for example min ≤ max), two separate atomics can still be observed in an inconsistent state; you need a lock or one atomic reference to an immutable pair.",
          ],
          code: `class Worker implements Runnable {
    private boolean running = true;   // BUG: needs volatile
    public void run() {
        while (running) { doWork(); }
    }
    public void stop() { running = false; }
}

AtomicLong hits = new AtomicLong();
hits.incrementAndGet();          // atomic, lock-free

// Atomic update of a whole immutable snapshot
AtomicReference<Range> range = new AtomicReference<>(new Range(0, 10));
range.updateAndGet(r -> new Range(r.min(), r.max() + 1));`,
          takeaway: "One variable: atomic. Several variables with an invariant: lock or swap an immutable object.",
          task: {
            title: "Stop a worker and count hits safely",
            problem: "One thread must stop a worker loop running on another, many threads bump a shared hit counter, and a min and max pair must change together so no reader sees half an update.",
            result: "No hit is lost and range goes from (0, 10) to (0, 11) in one swap; stop() needs running volatile.",
          },
        },
      },
      checks: [
        {
          id: 'fn-os-atomics-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What does compare-and-swap do?',
          options: [
            { text: 'Atomically writes a new value only if the location still holds the expected value, and reports whether it did', correct: true, why: "That conditional, all-or-nothing write is the building block for lock-free counters and structures." },
            { text: 'Swaps two variables in memory', why: "That is a plain swap. CAS compares against an expected value before writing." },
            { text: 'Acquires a lock, compares, then releases', why: "CAS is a single hardware instruction with no lock held by your code." },
          ],
        },
        {
          id: 'fn-os-atomics-q2',
          kind: 'choice',
          level: 2,
          prompt: "What's the bug? stop() is called from another thread, but the worker keeps running forever on some JVMs.",
          context: `class Poller {
    private boolean stopped = false;
    void loop() { while (!stopped) { poll(); } }
    void stop() { stopped = true; }
}`,
          options: [
            { text: 'No happens-before between the write and the read, so the loop may never observe it; make stopped volatile', correct: true, why: "Without volatile or a lock, the JIT may legally hoist the read out of the loop. volatile forces each read to see the latest write." },
            { text: 'stopped should be an AtomicInteger counter', why: "An AtomicBoolean would also fix it, but the root issue is visibility, not counting." },
            { text: 'poll() must throw an exception to exit the loop', why: "Exceptions are not needed. The loop condition is correct; the read is just not guaranteed to see the update." },
          ],
        },
        {
          id: 'fn-os-atomics-q3',
          kind: 'choice',
          level: 2,
          prompt: 'A metrics counter is incremented by 64 threads on every request and read once per minute by a reporter. AtomicLong shows heavy CPU in its retry loop. Better choice?',
          options: [
            { text: 'LongAdder: spreads increments across cells to avoid contention, sums them on read', correct: true, why: "Designed for exactly this write-heavy, read-rarely pattern." },
            { text: 'A volatile long with ++', why: "Not atomic. You would lose increments." },
            { text: 'synchronized on every increment', why: "Correct but makes contention worse: threads now block instead of retrying." },
          ],
        },
        {
          id: 'fn-os-atomics-q4',
          kind: 'choice',
          level: 3,
          prompt: 'A class keeps low and high as two AtomicIntegers and must always satisfy low ≤ high. setLow and setHigh each validate then set. Is it thread-safe?',
          options: [
            { text: 'No: each field is atomic, but check-then-set across two fields can interleave and break low ≤ high', correct: true, why: "Invariants over multiple variables need a lock, or a single AtomicReference to an immutable (low, high) pair updated with CAS." },
            { text: 'Yes: atomics make every operation thread-safe', why: "Atomics make single-variable operations atomic. The invariant ties two variables together, which atomics alone cannot protect." },
            { text: 'Yes, as long as both fields are also volatile', why: "AtomicInteger already has volatile semantics. Visibility is not the problem; the compound check is." },
          ],
        },
      ],
      minutes: 15,
    },
  ],
  boss: [
    {
      id: 'fn-os-q1',
      kind: 'choice',
      level: 3,
      prompt: "During a load test, a Spring service's p99 latency jumps from 80 ms to 9 s, CPU is low, and the thread dump shows all 200 Tomcat threads in HikariPool.getConnection(). Most likely cause?",
      options: [
        { text: 'Connection-pool exhaustion: 200 threads compete for a pool of about 10 connections, and something holds connections too long', correct: true, why: "Low CPU plus threads parked on getConnection means waiting, not working. Look for long transactions, slow queries, or calls to other services made while holding a connection." },
        { text: 'A Java-level deadlock between Tomcat threads', why: "jstack would print 'Found one Java-level deadlock'. Threads waiting on a pool are blocked on a resource, not in a lock cycle." },
        { text: 'Too many context switches', why: "That would show high CPU, mostly in the kernel. Here CPU is low." },
      ],
    },
    {
      id: 'fn-os-q2',
      kind: 'multi',
      level: 3,
      prompt: 'Which of these code changes remove the race in a shared hit counter?',
      context: `class Stats { int hits; void hit() { hits++; } }`,
      options: [
        { text: 'Make hit() synchronized', correct: true, why: "The monitor makes the read-modify-write exclusive and provides visibility." },
        { text: 'Replace int with AtomicInteger and call incrementAndGet()', correct: true, why: "Atomic RMW via CAS, lock-free." },
        { text: 'Declare hits volatile', why: "Visibility only. Increments are still lost." },
        { text: 'Replace int with LongAdder and call increment()', correct: true, why: "Thread-safe and fast under heavy contention; reads sum the cells." },
      ],
    },
    {
      id: 'fn-os-q3',
      kind: 'choice',
      level: 2,
      prompt: 'Which single change guarantees two code paths can never deadlock on locks A and B?',
      options: [
        { text: 'Always acquire A before B in every code path', correct: true, why: "A global order removes circular wait, one of the four required conditions." },
        { text: 'Make the critical sections shorter', why: "Shorter sections make deadlock less likely, not impossible." },
        { text: 'Add more threads', why: "More threads add more chances for the bad interleaving." },
      ],
    },
    {
      id: 'fn-os-q4',
      kind: 'choice',
      level: 3,
      prompt: 'A Go service in a container with a 512 MiB limit is OOM-killed, while a heap profile shows only about 150 MiB of live heap. Which explanation is most plausible?',
      options: [
        { text: "Memory outside the live heap: GC headroom (by default the heap can grow to about 2× live before a collection), goroutine stacks, and memory the runtime has not yet returned to the OS", correct: true, why: "RSS is larger than the live heap. With GOGC=100 the heap target is about 2× live, plus stacks and fragmentation. GOMEMLIMIT lets the GC aim under the container limit." },
        { text: 'Virtual memory reservations count against the limit', why: "cgroups limit memory actually used (resident pages), not reserved address space." },
        { text: 'The fd table is consuming the memory', why: "Fds cost a little kernel memory each, nowhere near hundreds of MiB." },
      ],
    },
  ],
};
