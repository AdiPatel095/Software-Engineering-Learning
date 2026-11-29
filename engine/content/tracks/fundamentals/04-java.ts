import type { Unit } from '../../types.ts';

export const javaDeepDive: Unit = {
  id: 'fn-java',
  track: 'fundamentals',
  title: 'Java deep dive',
  icon: 'JV',
  blurb: "HashMap internals, Java concurrency tools, the JVM and GC, async and virtual threads, and the Spring @Transactional traps you have probably already hit.",
  concepts: [
    {
      id: 'fn-java-hashmap',
      title: 'HashMap internals and equals/hashCode',
      hook: "You will explain buckets, load factor, resizing and treeification, and why breaking the equals/hashCode contract or mutating a key loses entries.",
      predict: {
        prompt: 'You put a key in a HashMap, then change a field of the key object that hashCode() uses. What does map.get(key) return now?',
        options: ['The value, as before', 'Probably null', 'It throws ConcurrentModificationException'],
        reveal: "Probably null. The entry was filed in the bucket for the old hash. The new hash points at a different bucket, so the lookup searches the wrong place, and the entry is stranded.",
      },
      explain: {
        story: {
          body: [
            "A HashMap is a coat check with numbered hooks. hashCode() turns your ticket into a hook number, and several coats can end up on the same hook, so at pickup the attendant also compares tickets with equals() to find yours.",
            "If two tickets are 'equal' but produce different hook numbers, the attendant looks on the wrong hook. If you scribble on your ticket after checking the coat, the number changes and nobody can find it. Those are the two classic HashMap bugs.",
          ],
          takeaway: "hashCode picks the bucket; equals finds the entry within it.",
        },
        visual: {
          body: [
            "Draw an array of 16 buckets. Each holds null, a single node, a linked list of nodes with the same bucket index, or (if a list gets long) a red-black tree. Each node stores hash, key, value and next.",
            "Show the index computation: spread the hash by XOR-ing its high 16 bits into the low bits, then AND with (capacity − 1), which works because capacity is always a power of two.",
          ],
          code: `table (capacity 16, load factor 0.75 -> resize after 12 entries)
 [0] null
 [1] ("cat",3) -> ("act",7)        collision: same index, compare equals()
 [2] null
 ...
 [9] TreeNode root ...             >8 nodes in one bucket -> red-black tree
 [15] ("dog",1)

hash  = h ^ (h >>> 16)            h = key.hashCode()
index = hash & (capacity - 1)     capacity is a power of two`,
          takeaway: "Array of buckets; lists for collisions; trees when a bucket gets crowded.",
        },
        math: {
          body: [
            "Defaults: initial capacity 16 (allocated lazily on first put), load factor 0.75, so the table doubles once size exceeds capacity × 0.75 (12, then 24, ...). Resizing rehashes every entry, O(n), but happens rarely enough that put is amortised O(1).",
            "A bucket converts from a linked list to a red-black tree when it grows past TREEIFY_THRESHOLD = 8 and the table has at least 64 buckets (MIN_TREEIFY_CAPACITY); with a smaller table it resizes instead. Trees turn back into lists at 6. This caps worst-case lookups at O(log n) for Comparable keys instead of O(n) when many keys collide.",
            "The contract: if a.equals(b) then a.hashCode() == b.hashCode(). The reverse need not hold (collisions are allowed). equals must be reflexive, symmetric, transitive and consistent. HashMap allows one null key (hash 0) and null values; it is not thread-safe, and iteration order is unspecified (use LinkedHashMap for insertion order).",
          ],
          formula: "resize when size > capacity × 0.75\nindex = (h ^ (h >>> 16)) & (capacity − 1)\nget/put: O(1) average, O(log n) worst in a treeified bucket\na.equals(b) ⇒ a.hashCode() == b.hashCode()",
          takeaway: "Average O(1) depends on a good hashCode and a sensible load factor.",
        },
        example: {
          body: [
            "A class overrides equals but not hashCode. Two equal Money objects get different identity hash codes, land in different buckets, and the map holds 'duplicates' while get() with an equal key returns null.",
            "Java records generate equals and hashCode from their components, and immutable keys cannot be mutated after insertion. Making map keys records (or other immutable types like String) removes both bugs at once.",
          ],
          code: `class Money {                         // BUG: equals without hashCode
    final long cents; final String ccy;
    Money(long c, String y) { cents = c; ccy = y; }
    @Override public boolean equals(Object o) {
        return o instanceof Money m && m.cents == cents && m.ccy.equals(ccy);
    }
}
Map<Money, String> m = new HashMap<>();
m.put(new Money(500, "USD"), "five");
m.get(new Money(500, "USD"));        // null: different buckets

record Money2(long cents, String ccy) {}   // equals + hashCode + immutable
Map<Money2, String> m2 = new HashMap<>();
m2.put(new Money2(500, "USD"), "five");
m2.get(new Money2(500, "USD"));      // "five"`,
          takeaway: "Override both or neither; prefer immutable keys such as records.",
          task: {
            title: "Use a value object as a map key",
            problem: "Store a value under an amount and currency, then look it up with a new but equal amount. The lookup must find the stored value.",
            result: "m2.get(new Money2(500, \"USD\")) returns \"five\"; the same get on the Money map usually gives null.",
          },
        },
      },
      checks: [
        {
          id: 'fn-java-hashmap-q1',
          kind: 'choice',
          level: 1,
          prompt: 'With default settings, when does a HashMap first resize?',
          options: [
            { text: 'When the 13th entry is added (size exceeds 16 × 0.75 = 12)', correct: true, why: "The threshold is capacity × load factor. Passing it doubles the table to 32." },
            { text: 'When the 17th entry is added', why: "It resizes before the table is full, at 75% occupancy, to keep chains short." },
            { text: 'When any bucket has 8 entries', why: "A crowded bucket triggers treeification (or a resize if the table is under 64). The normal resize trigger is total size." },
          ],
        },
        {
          id: 'fn-java-hashmap-q2',
          kind: 'choice',
          level: 2,
          prompt: 'What does this print?',
          context: `class Key {
    int id;
    Key(int id) { this.id = id; }
    @Override public boolean equals(Object o) { return o instanceof Key k && k.id == id; }
    @Override public int hashCode() { return Integer.hashCode(id); }
}
Map<Key, String> map = new HashMap<>();
Key k = new Key(1);
map.put(k, "a");
k.id = 2;
System.out.println(map.get(k) + " " + map.get(new Key(1)) + " " + map.size());`,
          options: [
            { text: 'null null 1', correct: true, why: "get(k) hashes to id 2's bucket, which is empty. get(new Key(1)) finds the right bucket, but the stored key now has id 2, so equals fails. The entry is still counted but unreachable." },
            { text: 'a a 1', why: "The stored key mutated, so neither lookup matches both hash and equals." },
            { text: 'a null 1', why: "get(k) uses k's current hash (id 2), which points to a different bucket from where the entry was filed." },
          ],
        },
        {
          id: 'fn-java-hashmap-q3',
          kind: 'choice',
          level: 2,
          prompt: "Every key's hashCode() returns 42. What happens to HashMap performance as it grows to 100,000 Comparable keys?",
          options: [
            { text: 'All keys share one bucket, which becomes a red-black tree, so lookups degrade to O(log n)', correct: true, why: "Treeification limits the damage for Comparable keys. Before Java 8 this was an O(n) linked list." },
            { text: 'Nothing changes; HashMap re-hashes bad hash codes', why: "The spreading step mixes bits of the hash, but identical hash codes stay identical." },
            { text: 'It throws an exception once a bucket overflows', why: "Buckets have no size limit; they just get slower." },
          ],
        },
        {
          id: 'fn-java-hashmap-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Why does HashMap keep its capacity a power of two?',
          options: [
            { text: 'So the bucket index is a fast bitmask, hash & (n − 1), and entries split cleanly into two buckets on resize', correct: true, why: "A mask replaces modulo. On doubling, each entry stays at index i or moves to i + oldCapacity based on one bit." },
            { text: 'Because memory is allocated in powers of two', why: "Allocation granularity is unrelated. The reason is the cheap index calculation and resize split." },
            { text: 'To guarantee no collisions', why: "Collisions still happen; that is why buckets hold lists and trees." },
          ],
        },
      ],
      rehearse: [
        {
          id: 'fn-java-hashmap-r1',
          prompt: 'Explain how a HashMap works internally.',
          seconds: 120,
          outline: [
            'Array of buckets; hashCode spread and masked to an index',
            'Collisions chain in a list; equals finds the exact key',
            'Load factor 0.75: double and rehash past the threshold; amortised O(1)',
            'Java 8+: buckets past 8 nodes become red-black trees (table at least 64)',
            'equals/hashCode contract and the mutable-key bug',
            'Not thread-safe: ConcurrentHashMap for concurrency',
          ],
          model: "A HashMap is backed by an array of buckets. When I put a key, it calls hashCode, mixes the high bits into the low bits, and masks it with the array length minus one to get a bucket index. That's why the capacity is always a power of two. Different keys can land in the same bucket, so each bucket holds a small linked list of nodes, and on lookup it walks that list comparing hashes and then equals to find the exact key. To keep those lists short, there's a load factor, 0.75 by default: once the number of entries passes three quarters of the capacity, it doubles the array and redistributes the entries. That resize is O(n), but it's rare, so get and put are O(1) on average. Since Java 8, if one bucket gets more than eight entries and the table is big enough, that bucket turns into a red-black tree, so even a terrible hash function gives O(log n) instead of O(n). The two bugs I watch for are overriding equals without hashCode, which puts equal keys in different buckets, and mutating a key after inserting it, which strands the entry. Using immutable keys like records avoids both. And it's not thread-safe, so for shared maps I'd use ConcurrentHashMap.",
          pitfalls: ['Saying lookups are always O(1)', 'Forgetting equals is used after the hash', 'Not mentioning thread safety'],
          followUps: ['How does ConcurrentHashMap differ?', 'What happens if hashCode is constant?', 'Why 0.75?', 'How is LinkedHashMap different?'],
        },
      ],
      minutes: 18,
    },
    {
      id: 'fn-java-concurrency',
      title: 'synchronized, ReentrantLock, volatile and ConcurrentHashMap',
      hook: "You will choose the right Java concurrency tool for a job and spot check-then-act bugs even in code that uses ConcurrentHashMap.",
      explain: {
        story: {
          body: [
            "synchronized is a door that locks itself when you walk in and unlocks when you leave, even if you leave by falling out the window (an exception). ReentrantLock is a door with a manual lock: more features, like 'try the handle and give up after two seconds', but you must remember to unlock it.",
            "volatile is not a lock at all. It is a rule that every read sees the latest write and that writes are not reordered around it. ConcurrentHashMap is a map whose doors are per bucket, so many threads can work in different parts of it at once.",
          ],
          takeaway: "synchronized: simple and safe. ReentrantLock: flexible, manual. volatile: visibility only. ConcurrentHashMap: fine-grained, atomic per-key operations.",
        },
        visual: {
          body: [
            "Draw Collections.synchronizedMap as one lock around the whole map: every thread queues at one door. Draw ConcurrentHashMap as many buckets: inserting into an empty bucket is a CAS, a collision locks only that bucket's first node, and reads take no lock.",
          ],
          code: `synchronizedMap:  [ LOCK | b0 b1 b2 ... b15 ]   one thread at a time

ConcurrentHashMap (Java 8+):
  b0 [ ]  <- CAS insert into empty bin, no lock
  b1 [n]->[n]  <- synchronized(first node of b1) for collisions
  b2 [n]
  get(): no lock, volatile reads
  size(): summed from striped counters (approximate under concurrent updates)`,
          takeaway: "Contention is per bucket, not per map.",
        },
        math: {
          body: [
            "synchronized: intrinsic monitor, reentrant, block-structured, released automatically on exit or exception; wait/notify for conditions. ReentrantLock: reentrant, plus tryLock(), tryLock(timeout), lockInterruptibly(), optional fairness, and multiple Condition objects; always unlock in finally. Both establish happens-before between unlock and the next lock.",
            "volatile on a field gives visibility and prevents reordering around it, but compound actions (count++, check-then-act) are still races. Classic use: a stop flag, or the instance field in double-checked locking, which is broken without volatile.",
            "ConcurrentHashMap: no null keys or values (null would be ambiguous with 'absent'); compute, computeIfAbsent, merge and putIfAbsent are atomic per key; iterators are weakly consistent (no ConcurrentModificationException). Keep functions passed to compute short and never modify the same map inside them.",
          ],
          formula: "need simple mutual exclusion          -> synchronized\nneed timeout / interruptible / fairness -> ReentrantLock\nneed one flag visible across threads   -> volatile / AtomicBoolean\nshared map with per-key updates        -> ConcurrentHashMap.merge/compute",
          takeaway: "Thread-safe collection does not mean thread-safe sequence of calls.",
        },
        example: {
          body: [
            "A request counter per endpoint uses ConcurrentHashMap, but the code does get, add one, then put. Two threads read 5 and both write 6. merge does the read-modify-write atomically for that key.",
            "Double-checked locking for a lazily created client: without volatile, another thread can see a non-null reference to a partially constructed object. In modern Java, prefer the holder-class idiom or just initialise eagerly.",
          ],
          code: `// BUG: check-then-act across two calls
Integer c = counts.get(path);
counts.put(path, c == null ? 1 : c + 1);
// Fixed: atomic per key
counts.merge(path, 1, Integer::sum);

class Clients {
    private static volatile ApiClient instance;   // volatile required
    static ApiClient get() {
        ApiClient c = instance;
        if (c == null) {
            synchronized (Clients.class) {
                c = instance;
                if (c == null) instance = c = new ApiClient();
            }
        }
        return c;
    }
}`,
          takeaway: "Use the map's atomic methods instead of get-then-put.",
          task: {
            title: "Count requests per endpoint safely",
            problem: "Many threads count requests per path in a shared map, and all of them need one lazily created API client. No count may be lost and only one client may ever be built.",
            result: "Each path's count equals its number of requests; every get() returns the same ApiClient, built once.",
          },
        },
      },
      checks: [
        {
          id: 'fn-java-concurrency-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What can ReentrantLock do that synchronized cannot?',
          options: [
            { text: 'Try to acquire with a timeout and give up', correct: true, why: "tryLock(timeout) lets a thread back off, which also helps avoid deadlock. Interruptible acquisition and multiple Conditions are other extras." },
            { text: 'Be re-entered by the same thread', why: "Both are reentrant." },
            { text: 'Release automatically when an exception is thrown', why: "That is synchronized's advantage. ReentrantLock must be unlocked in finally." },
          ],
        },
        {
          id: 'fn-java-concurrency-q2',
          kind: 'choice',
          level: 2,
          prompt: "What's the bug? Many threads call record() concurrently.",
          context: `private final Map<String, Integer> counts = new ConcurrentHashMap<>();
void record(String path) {
    if (!counts.containsKey(path)) {
        counts.put(path, 0);
    }
    counts.put(path, counts.get(path) + 1);
}`,
          options: [
            { text: 'Each call is thread-safe, but the sequence is not: increments are lost between get and put', correct: true, why: "Replace the body with counts.merge(path, 1, Integer::sum), which is atomic for that key." },
            { text: 'ConcurrentHashMap does not allow Integer values', why: "Any non-null value is allowed. The issue is the compound operation." },
            { text: 'No bug: ConcurrentHashMap makes all usage thread-safe', why: "It makes each method atomic, not your sequence of method calls." },
          ],
        },
        {
          id: 'fn-java-concurrency-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Why does double-checked locking need the instance field to be volatile?',
          options: [
            { text: 'Without it, another thread can see the reference before the constructor\'s writes are visible, and use a half-built object', correct: true, why: "volatile prevents that reordering and publishes the fully constructed object safely." },
            { text: 'To make the synchronized block faster', why: "volatile is about visibility and ordering, not lock speed." },
            { text: 'Because static fields are not shared between threads otherwise', why: "Static fields are shared; the problem is when writes become visible and in what order." },
          ],
        },
        {
          id: 'fn-java-concurrency-q4',
          kind: 'choice',
          level: 3,
          prompt: 'A cache uses computeIfAbsent(key, k -> loadFromDb(k)), where loadFromDb takes 2 seconds. Under load, unrelated keys also stall. Why?',
          options: [
            { text: 'computeIfAbsent holds the bucket lock while the function runs, so other keys hashing to the same bin wait behind a slow load', correct: true, why: "Keep compute functions fast. For slow loads, store a future (computeIfAbsent(k, x -> CompletableFuture.supplyAsync(...))) or use a cache library like Caffeine." },
            { text: 'ConcurrentHashMap locks the entire map during computeIfAbsent', why: "It locks only the affected bin, but a slow function makes that bin a bottleneck for every key in it." },
            { text: 'The database pool is exhausted', why: "Possible separately, but the described stall of unrelated keys points at holding the bin lock during slow work." },
          ],
        },
      ],
      minutes: 16,
    },
    {
      id: 'fn-java-gc',
      title: 'JVM memory and garbage collection',
      hook: "You will name the JVM memory areas, explain generational collection, compare G1 and ZGC, and diagnose a GC pause or leak from logs.",
      explain: {
        story: {
          body: [
            "Most objects die young: a request's DTOs, strings and lists are garbage milliseconds later. The JVM exploits that with a nursery (young generation) that it sweeps often and cheaply, moving the few survivors to an older area that is collected rarely.",
            "G1 cleans the house room by room, aiming to keep each pause under a target. ZGC does almost all its cleaning while you keep living in the house, so pauses stay tiny, at the cost of some extra CPU and memory.",
          ],
          takeaway: "Short-lived objects are cheap; long-lived growth is what hurts.",
        },
        visual: {
          body: [
            "Draw the JVM's memory: the heap (G1 splits it into equal regions labelled eden, survivor, old, humongous), metaspace for class metadata, one stack per thread, the code cache for JIT output, and direct buffers. Only the heap is controlled by -Xmx.",
          ],
          code: `JVM process memory (RSS)
+-- heap (-Xmx) -------------------------------------+
| G1 regions: [E][E][S][O][O][E][H H][O][ ][E] ...   |
|  E = eden  S = survivor  O = old  H = humongous    |
+----------------------------------------------------+
 metaspace (classes)  | thread stacks (-Xss each) | code cache | direct buffers

young GC: copy live E -> S (or O if old enough); free all E
mixed GC: young + some O regions with the most garbage`,
          takeaway: "Heap is only part of RSS; container limits must leave room for the rest.",
        },
        math: {
          body: [
            "G1 is the default collector since JDK 9 on server-class machines; it is regional and generational and targets -XX:MaxGCPauseMillis (default 200 ms). ZGC (-XX:+UseZGC) is mostly concurrent with pauses typically under a millisecond regardless of heap size; it became generational in JDK 21 (opt-in) and generational-only from JDK 24. Parallel GC maximises throughput for batch jobs.",
            "By default the max heap is 25% of available memory (MaxRAMPercentage = 25), and the JVM reads container limits. In a 2 GiB container that is only 512 MiB, a frequent surprise. Set -XX:MaxRAMPercentage (often 60–75) or -Xmx explicitly.",
            "Error messages tell you which area ran out: 'Java heap space' (heap), 'Metaspace' (class loading, often a classloader leak), 'unable to create native thread' (OS thread limit or memory), 'GC overhead limit exceeded' (Parallel GC spending almost all its time collecting).",
          ],
          formula: "default heap max = 25% of RAM / container limit\nG1 pause target = 200 ms (MaxGCPauseMillis)\nleak signal: old-gen occupancy after each full or mixed GC keeps rising",
          takeaway: "Know the default collector, the default heap size, and which OOM message means what.",
        },
        example: {
          body: [
            "p99 latency spikes every few minutes. Turn on GC logging with -Xlog:gc*:file=gc.log:time,uptime and line spikes up with pauses. Look for Full GC events, 'to-space exhausted' (evacuation failure), or humongous allocations, which are objects at least half a region in size, such as huge byte arrays.",
            "If heap after each collection climbs steadily, suspect a leak: take a heap dump with jcmd <pid> GC.heap_dump and open it in Eclipse MAT to find the dominator, often a static map used as a cache with no eviction. If heap is fine but pauses are long, tune or switch collectors (ZGC for latency-sensitive services). Also rule out non-GC causes like CPU throttling in the container.",
          ],
          code: `# GC log with timestamps (JDK 9+ unified logging)
java -Xlog:gc*:file=gc.log:time,uptime -XX:MaxRAMPercentage=70 -jar app.jar

# Live view of generation occupancy, every 1 s
jstat -gcutil <pid> 1000

# Heap dump for leak analysis, and a 60 s flight recording
jcmd <pid> GC.heap_dump /tmp/app.hprof
jcmd <pid> JFR.start duration=60s filename=/tmp/app.jfr`,
          takeaway: "Logs first, then heap dump for leaks or JFR for allocation hot spots.",
        },
      },
      checks: [
        {
          id: 'fn-java-gc-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why do generational collectors collect the young generation much more often than the old one?',
          options: [
            { text: 'Most objects die young, so young collections free a lot of memory cheaply by copying only the few survivors', correct: true, why: "The weak generational hypothesis. Cost is proportional to live objects, and few are live in eden." },
            { text: 'The young generation is always larger', why: "It is usually smaller. Frequency comes from allocation rate and object lifetimes." },
            { text: 'Old objects cannot be collected', why: "They can; old collections are just rarer and costlier." },
          ],
        },
        {
          id: 'fn-java-gc-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A Spring Boot app in a 4 GiB container with no heap flags throws "OutOfMemoryError: Java heap space" at about 1 GiB of heap. Why?',
          options: [
            { text: 'The default max heap is 25% of the container limit, so about 1 GiB; set MaxRAMPercentage or -Xmx', correct: true, why: "The JVM respects the container limit but uses a conservative default fraction." },
            { text: 'The container is leaking memory', why: "The heap hit its configured ceiling; nothing says the container leaked." },
            { text: 'Spring Boot caps the heap at 1 GiB', why: "Spring does not set heap limits. The JVM's defaults do." },
          ],
        },
        {
          id: 'fn-java-gc-q3',
          kind: 'choice',
          level: 2,
          prompt: 'GC logs show old-generation occupancy after each collection: 1.1, 1.4, 1.8, 2.3, 2.9 GB over two hours, ending in OOM. What do you do next?',
          options: [
            { text: 'Treat it as a leak: take a heap dump and find what retains the growing objects', correct: true, why: "Live data growing after every collection means something keeps references. MAT's dominator tree usually points straight at it." },
            { text: 'Switch from G1 to ZGC', why: "A different collector cannot free objects that are still referenced." },
            { text: 'Double the heap', why: "That buys time, but the growth continues and OOM returns later." },
          ],
        },
        {
          id: 'fn-java-gc-q4',
          kind: 'choice',
          level: 3,
          prompt: "The interviewer asks: 'Your service has a strict 10 ms p99 and a 32 GB heap. G1 pauses are 80–150 ms. What would you try?'",
          options: [
            { text: 'Switch to generational ZGC, whose mostly concurrent design keeps pauses around a millisecond independent of heap size, and reduce allocation rate where profiling shows hot spots', correct: true, why: "ZGC trades some CPU and memory overhead for very short pauses, which fits strict latency targets." },
            { text: 'Set MaxGCPauseMillis=5 on G1', why: "It is a target, not a guarantee. G1 cannot reliably hit 5 ms on a large heap and may collect so often that throughput drops." },
            { text: 'Call System.gc() between requests', why: "Explicit GC triggers a full collection, usually making pauses worse." },
          ],
        },
      ],
      minutes: 16,
    },
    {
      id: 'fn-java-async',
      title: 'CompletableFuture and virtual threads',
      hook: "You will avoid the common CompletableFuture traps and explain what Java 21 virtual threads fix, and what they do not.",
      explain: {
        story: {
          body: [
            "CompletableFuture is a to-do chain: when this finishes, do that. Two traps: running blocking work on the shared ForkJoinPool everyone else also uses, and forgetting the difference between 'then transform the result' and 'then start another async task'.",
            "Virtual threads make threads cheap, like hiring as many temporary helpers as you have tasks. Each helper can block on I/O without hogging a real OS thread. But if all of them need one of ten database connections, they still queue for those ten.",
          ],
          takeaway: "CompletableFuture: pick your executor and compose correctly. Virtual threads: cheap blocking, same downstream limits.",
        },
        visual: {
          body: [
            "Draw thenApply as map: CF<T> plus T→U gives CF<U>. Draw thenCompose as flatMap: CF<T> plus T→CF<U> gives CF<U>. Using thenApply with a function that returns a future gives the awkward CF<CF<U>>.",
            "Draw virtual threads as many small boxes mounted on a few carrier threads (a ForkJoinPool sized to the cores). When one blocks on a socket it unmounts and another mounts, so carriers stay busy.",
          ],
          code: `thenApply  : CF<T> + (T -> U)      = CF<U>
thenCompose: CF<T> + (T -> CF<U>)  = CF<U>
thenApply  : CF<T> + (T -> CF<U>)  = CF<CF<U>>   (usually a bug)

virtual threads              carriers (≈ cores)
 v1 v2 v3 ... v10000   --->  [c1] [c2] [c3] [c4]
 v2 blocks on JDBC  -> unmounts, frees c2 for v57
 pinned (JDK 21-23): blocking inside synchronized keeps the carrier`,
          takeaway: "compose for async-then-async; virtual threads unmount on blocking I/O.",
        },
        math: {
          body: [
            "supplyAsync and runAsync without an executor use ForkJoinPool.commonPool(), whose parallelism is about cores − 1 and which is shared with parallel streams. Blocking calls there starve everything using it; pass a dedicated executor for I/O. Exceptions propagate down the chain and are only seen via join() (CompletionException), get() (ExecutionException), or exceptionally/handle/whenComplete. A failed future nobody observes fails silently. Java 9 added orTimeout and completeOnTimeout.",
            "Virtual threads (final in Java 21, JEP 444) are JVM-scheduled threads with small, growable stacks. Create one per task (Executors.newVirtualThreadPerTaskExecutor()) and do not pool them. Spring Boot 3.2+ enables them with spring.threads.virtual.enabled=true.",
            "Limits: they help I/O-bound concurrency, not CPU-bound work. In JDK 21–23, blocking inside synchronized pins the carrier thread (JDK 24 removed most of that pinning, JEP 491); ReentrantLock does not pin. They do not raise downstream capacity: a HikariCP pool of 10 still means 10 concurrent queries, so cap concurrency with a Semaphore or pool size rather than thread count.",
          ],
          formula: "supplyAsync(task)        -> commonPool (≈ cores − 1, shared)\nsupplyAsync(task, ioPool) -> your executor\nvirtual threads: throughput ↑ for blocking I/O; DB/HTTP limits unchanged",
          takeaway: "Never block the common pool; with virtual threads, cap concurrency at the real bottleneck.",
        },
        example: {
          body: [
            "An endpoint fans out to three downstream services. Using supplyAsync without an executor and blocking HTTP clients, it is fine in tests and stalls in production, because a few dozen concurrent requests occupy every common-pool thread.",
            "Below, a dedicated executor (virtual threads are a good fit for blocking I/O) runs the calls, the optional risk score falls back on timeout or error, and orTimeout bounds the whole wait.",
          ],
          code: `ExecutorService io = Executors.newVirtualThreadPerTaskExecutor();

CompletableFuture<Profile> p = CompletableFuture.supplyAsync(() -> profiles.get(id), io);
CompletableFuture<List<Order>> o = CompletableFuture.supplyAsync(() -> orders.recent(id), io);
CompletableFuture<Risk> r = p
    .thenCompose(prof -> riskClient.scoreAsync(prof))      // flatMap, not thenApply
    .completeOnTimeout(Risk.UNKNOWN, 500, TimeUnit.MILLISECONDS)
    .exceptionally(ex -> Risk.UNKNOWN);                     // optional part degrades

CompletableFuture.allOf(p, o, r)
    .orTimeout(2, TimeUnit.SECONDS)
    .join();                       // throws CompletionException if p or o failed

Dashboard d = new Dashboard(p.join(), o.join(), r.join());`,
          takeaway: "Explicit executor, compose for dependent async calls, always handle failure and time out.",
          task: {
            title: "Build a dashboard from three services",
            problem: "Fetch a user's profile and recent orders in parallel, then a risk score that needs the profile. The risk score is optional, and the whole wait is capped at 2 seconds.",
            result: "Dashboard of all three; risk is UNKNOWN on error or after 500 ms; failed profile or orders throws.",
          },
        },
      },
      checks: [
        {
          id: 'fn-java-async-q1',
          kind: 'choice',
          level: 1,
          prompt: 'When do you use thenCompose instead of thenApply?',
          options: [
            { text: 'When the next step itself returns a CompletableFuture', correct: true, why: "thenCompose flattens it to CF<U>. thenApply would give CF<CF<U>>." },
            { text: 'When the next step is CPU-heavy', why: "Weight of work is about which executor runs it (the Async variants), not compose vs apply." },
            { text: 'When you want to handle exceptions', why: "That is exceptionally, handle or whenComplete." },
          ],
        },
        {
          id: 'fn-java-async-q2',
          kind: 'choice',
          level: 2,
          prompt: 'This runs fine locally but under production load all async work stalls, including unrelated parallel streams. Why?',
          context: `List<CompletableFuture<Price>> fs = skus.stream()
    .map(sku -> CompletableFuture.supplyAsync(() -> pricingHttp.fetch(sku))) // blocking HTTP
    .toList();
fs.forEach(CompletableFuture::join);`,
          options: [
            { text: 'Blocking HTTP calls occupy every thread of the shared ForkJoinPool.commonPool()', correct: true, why: "The common pool has about cores − 1 threads and is shared JVM-wide. Pass a dedicated executor for blocking work." },
            { text: 'join() deadlocks the main thread', why: "join() blocks the caller until completion, which is fine here. The starvation is in the pool doing the work." },
            { text: 'toList() is not thread-safe', why: "The stream is sequential and toList() runs on one thread." },
          ],
        },
        {
          id: 'fn-java-async-q3',
          kind: 'choice',
          level: 2,
          prompt: 'A team enables virtual threads in Spring Boot to "handle 10x more traffic". Their bottleneck is a HikariCP pool of 20 Postgres connections. What happens?',
          options: [
            { text: 'Many more requests are accepted concurrently, but they queue for the same 20 connections, so DB-bound throughput barely changes and pool timeouts may increase', correct: true, why: "Virtual threads remove the thread-count limit, not the database limit. Size and protect the real bottleneck." },
            { text: 'Throughput rises 10x because virtual threads are faster', why: "They are cheaper to block, not faster to execute. The database is the constraint." },
            { text: 'Virtual threads cannot use JDBC', why: "They can; blocking JDBC calls are a primary use case." },
          ],
        },
        {
          id: 'fn-java-async-q4',
          kind: 'choice',
          level: 3,
          prompt: 'On JDK 21 with virtual threads, throughput collapses when a hot code path does a blocking network call inside a synchronized block. Why, and what is the fix?',
          options: [
            { text: 'Blocking inside synchronized pins the virtual thread to its carrier, so carriers are exhausted; switch to ReentrantLock or move to JDK 24+, where JEP 491 removed this pinning', correct: true, why: "A pinned virtual thread cannot unmount, so the small carrier pool behaves like a tiny platform thread pool." },
            { text: 'Virtual threads do not support synchronized', why: "They do; the problem is pinning while blocking, not correctness." },
            { text: 'synchronized always deadlocks with virtual threads', why: "Pinning hurts throughput; it is not inherently a deadlock." },
          ],
        },
      ],
      minutes: 18,
    },
    {
      id: 'fn-java-transactional',
      title: 'Spring @Transactional pitfalls',
      hook: "You will explain how Spring applies @Transactional through a proxy, why self-invocation and checked exceptions surprise people, and how propagation settings behave.",
      explain: {
        story: {
          body: [
            "@Transactional does not change your method. Spring wraps your bean in a proxy, a receptionist who starts a transaction, passes the call to you, and commits or rolls back on your way out. Calls that come through the receptionist get a transaction.",
            "If one method in the bean calls another directly (this.save()), it never passes the receptionist, so the annotation on the inner method does nothing. That one fact explains most @Transactional surprises.",
          ],
          takeaway: "Transactions apply only when the call goes through the Spring proxy.",
        },
        visual: {
          body: [
            "Draw controller → proxy → ReportService. The proxy box says begin / call / commit or rollback. Draw a second arrow from inside ReportService.submit() to this.audit(): it bypasses the proxy.",
          ],
          code: `Controller --> [ Proxy: begin tx ] --> ReportService.submit()
                                         |
                                         +--> this.audit()   (no proxy: REQUIRES_NEW ignored)
              [ Proxy: commit / rollback ] <--

REQUIRED     (default) join the current tx or start one
REQUIRES_NEW suspend the current tx, start a new one (new connection)
NESTED       savepoint inside the current tx (JDBC savepoints)
MANDATORY    must already be in a tx, else exception`,
          takeaway: "Self-calls skip the proxy; REQUIRES_NEW costs a second connection.",
        },
        math: {
          body: [
            "Rollback rules: by default only unchecked exceptions (RuntimeException, Error) roll back. A checked exception commits the work done so far unless you set rollbackFor. Catching an exception inside the method means the proxy never sees it, so it commits.",
            "Propagation: REQUIRED joins or starts; REQUIRES_NEW suspends the outer transaction and opens a new physical one on a separate connection; NESTED uses a savepoint; SUPPORTS, NOT_SUPPORTED and NEVER control running without one. If an inner REQUIRED method throws and the outer method catches it, the shared transaction is already marked rollback-only, and the outer commit throws UnexpectedRollbackException.",
            "Proxy limits: self-invocation is not intercepted; private methods are never transactional with proxies (public is the safe rule; Spring 6 also supports protected and package-private on class-based proxies). readOnly = true is a hint that lets the driver and Hibernate optimise. isolation can be set per method, for example Isolation.SERIALIZABLE.",
          ],
          formula: "rollback by default: RuntimeException, Error\ncommit by default  : checked exceptions (unless rollbackFor)\nREQUIRES_NEW = +1 connection per nested call while the outer one is held",
          takeaway: "Know the default rollback rule and the extra-connection cost of REQUIRES_NEW.",
        },
        example: {
          body: [
            "An audit log must be saved even when the main submission rolls back, so audit() is annotated REQUIRES_NEW. It is called as this.audit(), so it silently joins the outer transaction and rolls back with it. Moving audit() into a separate AuditService bean, called through its proxy, fixes it.",
            "Under load, REQUIRES_NEW can deadlock the connection pool: with a pool of 10 and 10 concurrent outer transactions, each holding a connection, every inner call waits for an 11th connection that never frees up.",
          ],
          code: `@Service
class ReportService {
    private final AuditService audit;   // separate bean -> goes through a proxy
    ReportService(AuditService audit) { this.audit = audit; }

    @Transactional(rollbackFor = ValidationException.class)
    public void submit(Report r) throws ValidationException {
        repo.save(r);
        audit.record(r.id(), "SUBMITTED");  // REQUIRES_NEW works here
        validate(r);                          // checked exception now rolls back
    }
}

@Service
class AuditService {
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(long id, String event) { auditRepo.save(new Audit(id, event)); }
}`,
          takeaway: "Put transactional boundaries on separate beans and be explicit about rollback.",
          task: {
            title: "Keep the audit log when a submit fails",
            problem: "Submitting a report saves it and writes an audit entry. If validation then fails, the save must roll back but the audit entry must stay.",
            result: "A failed validate(r) rolls back the save; the SUBMITTED audit row stays committed.",
          },
        },
      },
      checks: [
        {
          id: 'fn-java-transactional-q1',
          kind: 'choice',
          level: 1,
          prompt: 'By default, which exceptions cause a Spring @Transactional method to roll back?',
          options: [
            { text: 'Unchecked exceptions (RuntimeException and Error)', correct: true, why: "Checked exceptions commit unless you configure rollbackFor." },
            { text: 'Any exception', why: "This is the most common misconception. Checked exceptions do not trigger rollback by default." },
            { text: 'Only exceptions annotated with @Rollback', why: "@Rollback is for tests. Rollback rules come from the @Transactional attributes." },
          ],
        },
        {
          id: 'fn-java-transactional-q2',
          kind: 'choice',
          level: 2,
          prompt: "What's the bug? The audit row is never saved when process() fails.",
          context: `@Service
public class OrderService {
    @Transactional
    public void process(Order o) {
        saveAudit(o);            // must persist even if process fails
        repo.save(o);
        throw new IllegalStateException("payment declined");
    }
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void saveAudit(Order o) { auditRepo.save(new Audit(o.id())); }
}`,
          options: [
            { text: 'saveAudit is a self-invocation, so it bypasses the proxy and runs inside the outer transaction, which rolls back', correct: true, why: "Move saveAudit into another bean (or inject the proxy) so REQUIRES_NEW actually applies." },
            { text: 'REQUIRES_NEW only works on private methods', why: "Proxies cannot intercept private methods at all. The issue here is the internal call." },
            { text: 'IllegalStateException is checked, so nothing rolls back', why: "It is unchecked, which is why the outer transaction (and the joined audit) rolls back." },
          ],
        },
        {
          id: 'fn-java-transactional-q3',
          kind: 'choice',
          level: 2,
          prompt: 'An outer @Transactional method calls an inner @Transactional (REQUIRED) method in another bean, catches the RuntimeException it throws, and continues. At the end, Spring throws UnexpectedRollbackException. Why?',
          options: [
            { text: 'The inner method shares the outer transaction, and its exception marked that transaction rollback-only, so the outer commit cannot succeed', correct: true, why: "With REQUIRED there is one physical transaction. Use REQUIRES_NEW or NESTED if the inner failure should be isolated, or do not catch and continue." },
            { text: 'Catching exceptions is not allowed in transactional methods', why: "It is allowed; the shared transaction's status is what matters." },
            { text: 'The two beans use different DataSources', why: "Nothing suggests that, and it would cause different errors." },
          ],
        },
        {
          id: 'fn-java-transactional-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Under a load test, a service with a HikariCP pool of 10 hangs completely. Each request runs a @Transactional method that calls a REQUIRES_NEW method on another bean. Why?',
          options: [
            { text: 'Pool deadlock: 10 outer transactions hold all connections while each inner REQUIRES_NEW waits for an extra connection', correct: true, why: "Each request needs two connections at once. Avoid REQUIRES_NEW on hot paths, or size the pool so concurrent requests × 2 fits." },
            { text: 'REQUIRES_NEW takes a table lock', why: "Propagation does not change lock granularity. The hang is waiting for connections." },
            { text: 'Hikari does not support nested transactions', why: "Hikari just hands out connections; REQUIRES_NEW simply asks for another one." },
          ],
        },
      ],
      rehearse: [
        {
          id: 'fn-java-transactional-r1',
          prompt: 'How does @Transactional work in Spring, and what are the gotchas?',
          seconds: 90,
          outline: [
            'Spring wraps the bean in a proxy that begins, commits or rolls back',
            'Self-invocation bypasses the proxy; private methods are not intercepted',
            'Default rollback only on unchecked exceptions; rollbackFor for checked',
            'Propagation: REQUIRED joins; REQUIRES_NEW suspends and uses a new connection',
            'Rollback-only trap and keeping transactions short (no remote calls inside)',
          ],
          model: "Spring implements @Transactional with a proxy around the bean. When a call comes in through the proxy, it gets a connection, begins a transaction, calls my method, and commits or rolls back on the way out. The biggest gotcha is that only calls through the proxy count, so if one method in the same class calls another annotated method directly, the inner annotation is ignored. The second is the rollback rule: by default only runtime exceptions and errors roll back, so a checked exception commits unless I set rollbackFor. For propagation, the default REQUIRED joins an existing transaction, while REQUIRES_NEW suspends it and opens a separate one on a second connection, which is useful for audit logs but can exhaust the pool under load. And if an inner REQUIRED call throws and I catch it, the shared transaction is already marked rollback-only, so the outer commit fails with UnexpectedRollbackException. In the Spring Boot services I work on, I also try to keep transactions short and avoid remote calls inside them, because the connection is held the whole time.",
          pitfalls: ['Saying any exception rolls back', 'Not knowing about self-invocation', 'Ignoring the connection cost of REQUIRES_NEW'],
          followUps: ['How would you make the audit log survive a rollback?', 'What does readOnly = true do?', 'How do you set the isolation level per method?'],
        },
      ],
      minutes: 16,
    },
  ],
  boss: [
    {
      id: 'fn-java-q1',
      kind: 'choice',
      level: 3,
      prompt: "A HashMap<String, List<Order>> is shared by request threads in a Spring singleton and occasionally loses entries or returns wrong lists. What's the right fix?",
      options: [
        { text: 'Use ConcurrentHashMap and update with computeIfAbsent(key, k -> new CopyOnWriteArrayList<>()).add(o) or a similar thread-safe value', correct: true, why: "The map needs to be concurrent, and the per-key list must also be safe for concurrent adds." },
        { text: 'Mark the map field volatile', why: "volatile protects the reference, not the map's internal structure." },
        { text: 'Wrap only the get() calls in synchronized', why: "Writers still race with each other and with readers." },
      ],
    },
    {
      id: 'fn-java-q2',
      kind: 'multi',
      level: 3,
      prompt: 'Which statements are true?',
      options: [
        { text: 'Two objects with equal hashCode values must be equal', why: "Collisions are allowed. Only the reverse (equal objects have equal hash codes) is required." },
        { text: 'G1 is the default collector on modern server JVMs', correct: true, why: "G1 has been the default since JDK 9 on server-class machines." },
        { text: 'A checked exception thrown from a @Transactional method commits by default', correct: true, why: "Only unchecked exceptions roll back unless rollbackFor is set." },
        { text: 'Virtual threads make CPU-bound work faster', why: "They help when threads spend time blocked on I/O. CPU-bound work is limited by cores." },
      ],
    },
    {
      id: 'fn-java-q3',
      kind: 'choice',
      level: 2,
      prompt: 'Which choice makes this lazy cache safe and fast for concurrent readers?',
      context: `private Map<String, Config> cache = new HashMap<>();
Config get(String k) {
    Config c = cache.get(k);
    if (c == null) { c = load(k); cache.put(k, c); }
    return c;
}`,
      options: [
        { text: 'Make cache a ConcurrentHashMap and use cache.computeIfAbsent(k, this::load)', correct: true, why: "Lock-free reads, atomic per-key load. Keep load fast or cache futures if it is slow." },
        { text: 'Make get synchronized and keep the HashMap', why: "Correct but serialises every reader behind one lock." },
        { text: 'Make cache volatile', why: "Volatile does not make HashMap operations thread-safe." },
      ],
    },
    {
      id: 'fn-java-q4',
      kind: 'choice',
      level: 3,
      prompt: 'p99 latency spikes line up exactly with GC log entries showing "Pause Full (G1 Compaction Pause)". What does that tell you first?',
      options: [
        { text: 'G1 fell back to a full stop-the-world collection, usually because the old generation filled faster than concurrent marking could keep up, or heap is too small or leaking', correct: true, why: "Check old-gen occupancy after GC (leak vs too small), allocation rate and humongous objects, then size the heap or reduce allocation." },
        { text: 'Normal young collections are slow', why: "Young pauses are logged as Pause Young. A full compaction pause is the expensive fallback." },
        { text: 'The JIT is recompiling methods', why: "JIT activity is not logged as a G1 pause." },
      ],
    },
  ],
};
