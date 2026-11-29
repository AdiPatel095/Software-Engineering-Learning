import type { Unit } from '../../types.ts';

export const sdReliability: Unit = {
  id: 'sd-reliability',
  track: 'system-design',
  title: 'Distributed systems and reliability',
  icon: 'REL',
  blurb: 'Consensus and quorums, locks with fencing tokens, unique IDs, failure-handling patterns, availability math and observability.',
  concepts: [
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-consensus-quorums',
      title: 'Leader election, Raft and quorums',
      hook: "Why clusters run an odd number of nodes, how Raft picks exactly one leader, and what W + R > N really guarantees.",
      predict: {
        prompt: 'A coordination cluster has 4 nodes instead of 3. How many node failures can it survive while still accepting writes?',
        options: ['1', '2', '3'],
        reveal: 'Only 1. Writes need a majority, and the majority of 4 is 3, so losing 2 nodes stops the cluster. A 4th node adds cost without adding fault tolerance, which is why you see 3, 5 and 7 node clusters.',
      },
      explain: {
        story: {
          body: [
            "Picture a club of five members that only acts on a majority vote of three. Any two groups of three must share at least one member, so two conflicting decisions can never both pass. That overlap is the whole trick behind quorums.",
            "Leader election works the same way. The chair (the leader) sends regular 'still here' heartbeats. If a member stops hearing them, it waits a random amount of time, declares a new numbered term and asks for votes. Whoever collects a majority for that term is the one leader, and anyone who sees a higher term number steps down.",
            "In an interview you almost never implement Raft. You say: 'I'll use etcd or ZooKeeper for leader election and small, critical config; they run a consensus protocol so only one leader exists per term', and you can explain why a majority is what makes that safe.",
          ],
          takeaway: 'Majorities always overlap, so a majority vote can never produce two winners.',
        },
        visual: {
          body: [
            'Draw five circles with one marked as leader. Arrows show the leader replicating each log entry; an entry is committed once a majority (3 of 5) has stored it.',
            'Then draw a partition line. The side with 2 nodes cannot commit anything or elect anyone. The side with 3 nodes times out, starts a higher term and elects a new leader. When the network heals, the old leader sees the higher term and steps down, and its uncommitted entries are overwritten.',
          ],
          code: `Normal operation (term 7, leader A)
  client -> A* --AppendEntries--> B  C  D  E
            entry #42 commits once 3 of 5 store it

Network partition
  | A*  B |          | C  D  E |
  minority (2)       majority (3)
  A cannot commit    C times out, starts term 8,
  clients time out   wins 3 votes -> C* takes writes

Partition heals
  A sees term 8 > 7 -> steps down to follower
  A's uncommitted entries are replaced by C's log`,
          takeaway: 'Only the majority side can make progress; the minority side stalls instead of diverging.',
        },
        math: {
          body: [
            'A cluster of N nodes needs a majority of ⌊N/2⌋ + 1 to elect a leader or commit an entry. To survive f failures you need N = 2f + 1 nodes, which is why even sizes are wasteful.',
            'Raft details worth naming: each node votes at most once per term, and only for a candidate whose log is at least as up to date as its own, so a new leader always holds every committed entry. Election timeouts are randomized (the Raft paper uses 150 to 300 ms as an example) so nodes rarely start elections at the same moment and split the vote.',
            'Leaderless stores (Dynamo-style, Cassandra) use quorums differently: write to W of N replicas, read from R of them. If W + R > N, every read set overlaps the latest write set in at least one replica. That overlap is necessary but not sufficient for strong consistency: sloppy quorums, concurrent writes and last-write-wins clocks can still surprise you.',
          ],
          formula: 'majority(N) = ⌊N/2⌋ + 1\nfailures tolerated f = ⌊(N − 1)/2⌋\nN=3 → f=1   N=4 → f=1   N=5 → f=2   N=7 → f=3\nleaderless overlap rule: W + R > N   (e.g. N=3, W=2, R=2)',
          takeaway: '2f + 1 nodes survive f failures; W + R > N makes reads overlap writes.',
        },
        example: {
          body: [
            "Prompt: 'Design a job scheduler. Only one scheduler instance may dispatch jobs at a time.' Run three scheduler replicas. Each one campaigns for leadership in etcd using a lease with a 10 second TTL; the winner keeps renewing the lease, and the others watch the election key.",
            'If the leader crashes, its lease expires and a follower wins within seconds. The etcd cluster itself runs on 3 or 5 nodes so it survives 1 or 2 failures.',
            'The interviewer pushes: what if the old leader is frozen in a long GC pause and wakes up still believing it leads? That is the gap between being elected and acting safely. You close it with a fencing token (next concept) or by making job dispatch idempotent so a duplicate dispatch is harmless.',
          ],
          takeaway: 'Use a consensus service for election, then still guard the side effects.',
        },
      },
      checks: [
        {
          id: 'sd-consensus-quorums-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Your team wants an etcd cluster that keeps accepting writes with any 2 nodes down. What is the minimum cluster size?',
          options: [
            { text: '5 nodes', correct: true, why: 'Majority of 5 is 3, so 2 can fail and 3 still form a quorum. N = 2f + 1 = 5.' },
            { text: '4 nodes', why: 'Majority of 4 is 3. Losing 2 leaves 2, which is not a majority, so writes stop.' },
            { text: '3 nodes', why: 'Majority of 3 is 2. Losing 2 leaves 1 node, which cannot commit anything.' },
            { text: '6 nodes', why: 'Six tolerates 2 failures, but so does 5 at lower cost. Even sizes add nodes without adding tolerance.' },
          ],
        },
        {
          id: 'sd-consensus-quorums-q2',
          kind: 'choice',
          level: 2,
          prompt: "You configured a leaderless store with N = 3, W = 1, R = 1 for speed. The interviewer asks: 'Can a read miss a write that already succeeded?'",
          options: [
            { text: 'Yes. W + R = 2 is not greater than 3, so the read can land on a replica the write has not reached yet', correct: true, why: 'With W + R ≤ N the read and write sets may not overlap. W = 2, R = 2 would force an overlap.' },
            { text: 'No. A successful write means all replicas have it', why: 'With W = 1 success means one replica acknowledged. The other two catch up asynchronously.' },
            { text: 'Only during a network partition', why: 'Ordinary replication lag is enough. No partition is needed for a stale read when W + R ≤ N.' },
          ],
        },
        {
          id: 'sd-consensus-quorums-q3',
          kind: 'choice',
          level: 2,
          prompt: 'A 5-node Raft cluster splits into groups of 2 and 3. The old leader is in the group of 2. What happens to writes clients send to it?',
          options: [
            { text: 'They cannot commit, because the leader cannot reach a majority; clients time out or retry against the new leader', correct: true, why: 'The old leader can append locally but never gets 3 acknowledgements, so nothing commits. The 3-node side elects a new leader in a higher term.' },
            { text: 'Both sides accept writes and merge them when the partition heals', why: 'That is multi-leader behaviour. Raft forbids it: only a majority can commit, so there is never anything to merge.' },
            { text: 'The 2-node side elects its own leader so both halves stay available', why: 'Electing a leader also needs a majority (3 votes). The minority cannot elect anyone.' },
          ],
        },
        {
          id: 'sd-consensus-quorums-q4',
          kind: 'choice',
          level: 3,
          prompt: "The interviewer pushes back: 'Why do you need etcd? Just make the alive node with the lowest IP the leader, using heartbeats.' What is the strongest reply?",
          options: [
            { text: 'During a partition each side sees a different set of alive nodes, so each side picks its own lowest IP and you get two leaders', correct: true, why: "This is split brain. Majority voting guarantees at most one leader per term because two majorities must overlap. 'Lowest alive IP' has no such guarantee." },
            { text: 'Heartbeats are too slow to detect failures', why: 'Heartbeat speed is tunable. The real flaw is that different nodes can disagree on who is alive.' },
            { text: 'IP addresses are not unique across data centers', why: 'Uniqueness is easy to fix with node IDs. The problem remains that partitioned groups disagree about membership.' },
          ],
        },
        {
          id: 'sd-consensus-quorums-q5',
          kind: 'multi',
          level: 2,
          prompt: 'Which are good uses of etcd or ZooKeeper in a design? Select all that apply.',
          options: [
            { text: 'Electing the single active scheduler', correct: true, why: 'Leader election is the core use case for these systems.' },
            { text: 'Storing small, critical config such as which shard lives where', correct: true, why: 'Small, strongly consistent metadata that many services watch fits well.' },
            { text: 'Lease-based locks with a monotonically increasing revision usable as a fencing token', correct: true, why: 'etcd revisions and ZooKeeper zxids increase monotonically, which makes them good fencing tokens.' },
            { text: 'Storing the stream of user click events', why: 'Consensus writes are slow and every write goes through the leader. High-volume event streams belong in Kafka or similar.' },
          ],
        },
      ],
      minutes: 18,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-distributed-locks',
      title: 'Distributed locks and fencing tokens',
      hook: 'A lock with a timeout can expire while its holder still thinks it owns it; a fencing token lets the resource reject the stale holder.',
      explain: {
        story: {
          body: [
            "A lease lock is like a parking meter. You pay for 30 minutes, run into a store and get stuck in line. The meter expires whether or not you are done, and someone else takes the spot. Locks with a TTL work the same way: they guarantee the lock frees up if you crash, but they also free up if you are merely slow.",
            "Slow happens in real systems: a long garbage-collection pause, a VM migration, a network stall. Client 1 takes the lock, freezes for 40 seconds, the lease expires, client 2 takes it and writes, and then client 1 wakes up and writes too. Both believed they held the lock.",
            "Hotel key cards solve the same problem. When a new guest checks in, the room lock learns a newer key number and rejects older cards. A fencing token is that number: the lock service hands out an increasing token with each grant, and the storage rejects any write carrying a token lower than one it has already seen.",
          ],
          takeaway: 'Timeouts protect liveness; fencing tokens protect correctness.',
        },
        visual: {
          body: [
            'Draw three horizontal timelines: lock service, client 1, client 2, and a fourth for storage. Client 1 gets token 33 and then a long pause bar. The lease expires; client 2 gets token 34 and writes; storage records 34 as the highest token.',
            'Client 1 wakes and writes with token 33. Storage compares 33 with 34 and rejects it. Without the token check, client 1 would silently overwrite client 2.',
          ],
          code: `lock svc   grant(33) .......lease expires.... grant(34)
client 1   acquire --[ GC pause ...................... ]-- write(tok=33)
client 2                                   acquire -- write(tok=34)
storage                                    max_seen = 34    33 < 34 -> REJECT`,
          takeaway: 'The resource, not the client, enforces the order of tokens.',
        },
        math: {
          body: [
            'A Redis lock on a single instance: SET with NX (only if absent) and PX (expiry in ms), storing a random value unique to this holder. Release with a Lua script that deletes only if the value still matches, so you never delete a lock someone else now holds.',
            "The fencing rule is one comparison at the resource: accept a write only if its token is greater than the highest token seen. A plain Redis SET lock gives you no token; etcd's revision numbers and ZooKeeper's zxid or sequential znodes increase monotonically, so they can serve as tokens.",
            'TTL sizing is a trade-off. Too short and the lease expires during normal work; too long and a crashed holder blocks everyone for the full TTL. Long jobs renew the lease periodically (a heartbeat) and still fence their writes.',
          ],
          code: `acquire:  SET lock:batch:7 <uuid> NX PX 30000     -> OK or nil
release:  if GET lock:batch:7 == <uuid> then DEL   (Lua script, atomic)

fence at the resource (SQL):
  UPDATE batches SET status = 'DONE', fence = :tok
  WHERE id = 7 AND fence < :tok            -- 0 rows -> stale holder, abort`,
          takeaway: 'Unique value for safe release, increasing token for safe writes.',
        },
        example: {
          body: [
            "Prompt: 'Only one worker should process each nightly invoice batch.' First ask whether you need a distributed lock at all. If the batch is a row in your database, a conditional update does the job: UPDATE batches SET owner = me, version = version + 1 WHERE id = 7 AND status = 'PENDING'. One row changes or none do, atomically, with no extra system.",
            "If the work touches several systems (files in S3, an external API), use a lease from etcd or ZooKeeper, renew it while you work, and pass the lease's revision as a fencing token to every resource that can check it.",
            "Interview signal: mid-level candidates say 'Redis lock with TTL'. Stronger candidates add 'and since the lease can expire under a GC pause, I'll fence writes with a monotonically increasing token, or design the write to be idempotent.'",
          ],
          takeaway: 'Prefer an atomic conditional write; reach for a distributed lock only when you must coordinate across systems.',
        },
      },
      checks: [
        {
          id: 'sd-distributed-locks-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why does a Redis lock store a random per-holder value, and check it before deleting the key on release?',
          options: [
            { text: 'So a client whose lease already expired cannot delete a lock that another client now holds', correct: true, why: 'Without the check, a slow client would DEL the new holder\'s lock and let a third client in.' },
            { text: 'To encrypt the lock key', why: 'The value is an identity check, not encryption.' },
            { text: 'Because Redis requires every key to have a unique value', why: 'Redis has no such requirement. The uniqueness is purely for safe release.' },
          ],
        },
        {
          id: 'sd-distributed-locks-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A worker takes a Redis lock with a 30 second TTL, then runs a job that sometimes takes 45 seconds. What is the best fix?',
          options: [
            { text: 'Renew the lease periodically while the job runs, and fence the writes with a token', correct: true, why: 'Renewal keeps the lease alive during normal slow work; fencing covers the cases where renewal itself stalls.' },
            { text: 'Raise the TTL to one hour', why: 'A crashed worker would now block the batch for an hour, and a long pause can still outlive any TTL.' },
            { text: 'Check that the lock is still held right before each write', why: 'There is a race between the check and the write. A pause after the check gives the same bug.' },
          ],
        },
        {
          id: 'sd-distributed-locks-q3',
          kind: 'choice',
          level: 3,
          prompt: "The interviewer asks: 'Your lock holder pauses for 60 seconds after acquiring the lock. What actually prevents it from corrupting data when it wakes up?'",
          options: [
            { text: 'The storage rejects its write because its fencing token is lower than the one the newer holder used', correct: true, why: 'Only the resource can reliably compare tokens at write time, regardless of how long the client paused.' },
            { text: 'Redlock across five Redis instances', why: 'Redlock makes acquiring the lock more robust but still issues no fencing token and still relies on timing, so a paused holder can still write.' },
            { text: 'A longer TTL on the lock', why: 'Any TTL can be outlived by a pause. A longer TTL only makes crash recovery slower.' },
            { text: 'Nothing can prevent it; distributed locks are unsafe', why: 'Fencing tokens or idempotent writes make it safe. Locks alone cannot.' },
          ],
        },
        {
          id: 'sd-distributed-locks-q4',
          kind: 'choice',
          level: 2,
          prompt: 'Two users try to book the same seat, and the seat is one row in Postgres. Do you need a distributed lock?',
          options: [
            { text: 'No. A conditional UPDATE ... WHERE status = AVAILABLE is atomic in one database; check that one row changed', correct: true, why: 'The database already serializes writes to a row. A separate lock service adds a failure mode and buys nothing here.' },
            { text: 'Yes. Any concurrent write needs a Redis lock', why: 'Databases provide atomic single-row updates and transactions. Use them before adding infrastructure.' },
            { text: 'Yes, because Postgres cannot handle two writers', why: 'Postgres handles concurrent writers fine with row-level locking under the hood.' },
          ],
        },
      ],
      minutes: 15,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-unique-ids',
      title: 'Unique IDs at scale (Snowflake)',
      hook: 'Generate unique, roughly time-ordered 64-bit IDs on every machine without a central counter.',
      explain: {
        story: {
          body: [
            'A deli with one ticket dispenser works until the line wraps around the block: everyone waits on one machine, and if it jams nothing moves. Give each counter its own dispenser that prints the counter number in front of the ticket, and tickets stay unique without coordination.',
            'That is the problem with a single database auto-increment once you shard or run many writers. Random UUIDs fix uniqueness but scatter inserts across the index and carry no time order.',
            'Twitter\'s Snowflake design packs the time, a machine number and a per-millisecond sequence into one 64-bit integer. Every machine generates IDs locally, IDs sort roughly by creation time, and they fit in a BIGINT column.',
          ],
          takeaway: 'Time + machine + sequence = unique without a central counter.',
        },
        visual: {
          body: [
            'Draw a 64-bit box split into four fields. The top bit stays 0 so the number is positive. Then 41 bits of milliseconds since a custom epoch, 10 bits of machine ID, and 12 bits of sequence that resets each millisecond.',
            'Because the timestamp is in the high bits, sorting IDs numerically sorts them by time, which keeps B-tree inserts appending at the right edge of the index.',
          ],
          code: `bit 63 | bits 62..22             | bits 21..12  | bits 11..0
  0    | ms since custom epoch   | machine ID   | sequence
 sign  | 41 bits                 | 10 bits      | 12 bits

id = (ms - EPOCH) << 22  |  machine << 12  |  seq`,
          takeaway: 'High bits are time, so IDs sort by creation time.',
        },
        math: {
          body: [
            '41 bits of milliseconds is 2^41 ms ≈ 69.7 years from your chosen epoch. 10 bits allow 1,024 machines. 12 bits allow 4,096 IDs per millisecond per machine, about 4.1 million per second per machine.',
            'UUIDv4 has 122 random bits, so collisions are negligible, but it is 128 bits and random, which causes index page splits and poor cache locality. UUIDv7 (standardized in RFC 9562, 2024) puts a 48-bit millisecond timestamp first, so it sorts by time like Snowflake while staying decentralized.',
            'Short codes are a different problem. A 63-bit number needs up to 11 base62 characters (62^10 ≈ 8.4 × 10^17 is less than 2^63 ≈ 9.2 × 10^18), too long for a URL shortener that wants 7.',
          ],
          formula: '2^41 ms ≈ 69.7 years\n2^10 = 1,024 machines\n2^12 = 4,096 IDs per ms per machine ≈ 4.1M/s\n62^7 ≈ 3.5 × 10^12 codes (7 base62 chars)',
          takeaway: 'Know the bit split and what each field limits.',
        },
        example: {
          body: [
            'A minimal generator. Machine IDs come from config, a Kubernetes StatefulSet ordinal, or a registration in etcd at startup. The method is synchronized so two threads on one machine never share a sequence number.',
            'The dangerous case is the clock moving backwards (an NTP correction). If the generator kept going it could reissue a timestamp and sequence it already used, producing duplicates. Refuse, or wait until the clock passes the last timestamp.',
          ],
          code: `public final class Snowflake {
  private static final long EPOCH = 1735689600000L; // custom epoch (start of 2025, UTC)
  private final long machineId;                      // 0..1023
  private long lastMs = -1, seq = 0;

  public Snowflake(long machineId) { this.machineId = machineId; }

  public synchronized long next() {
    long now = System.currentTimeMillis();
    if (now < lastMs) throw new IllegalStateException("clock moved backwards");
    if (now == lastMs) {
      seq = (seq + 1) & 4095;                        // 12-bit sequence
      if (seq == 0) {                                // used all 4,096 this ms
        while ((now = System.currentTimeMillis()) <= lastMs) { }
      }
    } else {
      seq = 0;
    }
    lastMs = now;
    return ((now - EPOCH) << 22) | (machineId << 12) | seq;
  }
}`,
          takeaway: 'Guard the clock-going-backwards case or you will mint duplicates.',
          task: {
            title: 'Unique ID generator',
            problem: 'Generate 64-bit IDs that are unique across up to 1,024 machines and sort roughly by creation time, and refuse rather than repeat an ID if the clock goes back.',
            given: 'new Snowflake(1); next() twice, both in the millisecond EPOCH + 1',
            result: '4198400, then 4198401',
          },
        },
      },
      checks: [
        {
          id: 'sd-unique-ids-q1',
          kind: 'choice',
          level: 1,
          prompt: 'With a 12-bit sequence field, how many IDs can one Snowflake machine issue in a single millisecond?',
          options: [
            { text: '4,096', correct: true, why: '2^12 = 4,096. After that the generator waits for the next millisecond.' },
            { text: '1,024', why: 'That is 2^10, the number of machine IDs, not the sequence range.' },
            { text: '12', why: '12 is the number of bits, not the number of values they can hold.' },
          ],
        },
        {
          id: 'sd-unique-ids-q2',
          kind: 'choice',
          level: 2,
          prompt: "The interviewer asks: 'Why not just use the database auto-increment for order IDs?' Your orders table is sharded across 16 Postgres instances. Best answer?",
          options: [
            { text: 'Each shard has its own sequence, so IDs collide across shards; a central counter would be a bottleneck and single point of failure', correct: true, why: 'Auto-increment is fine on one database. Sharding is exactly where it breaks, which is why decentralized schemes exist.' },
            { text: 'Auto-increment IDs are too slow to generate', why: 'Generating them is cheap. The problem is uniqueness across shards and the single writer.' },
            { text: 'Postgres does not support auto-increment', why: 'It does (identity columns, sequences). The issue is coordination across many databases.' },
          ],
        },
        {
          id: 'sd-unique-ids-q3',
          kind: 'choice',
          level: 2,
          prompt: 'An NTP correction moves one machine\'s clock back by 5 ms. What can a naive Snowflake generator (no backwards check) do?',
          options: [
            { text: 'Reissue timestamp and sequence pairs it already used, creating duplicate IDs', correct: true, why: 'Same machine ID + same timestamp + same sequence = same ID. The fix is to refuse or wait until the clock passes the last timestamp.' },
            { text: 'Nothing; the sequence number guarantees uniqueness', why: 'The sequence resets each millisecond, so repeating a millisecond repeats sequences too.' },
            { text: 'Produce negative IDs', why: 'The sign bit stays 0 as long as the timestamp is after the epoch. The real risk is duplicates.' },
          ],
        },
        {
          id: 'sd-unique-ids-q4',
          kind: 'choice',
          level: 3,
          prompt: 'You are designing chat. Message IDs must be unique across a sharded store and should let clients sort messages by send time. Which ID scheme fits best?',
          options: [
            { text: 'A Snowflake-style time-sortable 64-bit ID generated by the chat servers', correct: true, why: 'Unique without coordination, sortable by time, and compact. Many chat designs use exactly this.' },
            { text: 'UUIDv4 generated by the client', why: 'Unique, but random, so it carries no order. Clients would need a separate timestamp to sort.' },
            { text: 'Auto-increment from one global database', why: 'Every message would hit one counter: a throughput bottleneck and single point of failure.' },
            { text: 'A hash of the message text', why: 'Two people sending "ok" collide, and hashes carry no time order.' },
          ],
        },
      ],
      minutes: 14,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-resilience-patterns',
      title: 'Timeouts, retries, circuit breakers, bulkheads',
      hook: 'Keep one slow dependency from taking down everything that calls it.',
      explain: {
        story: {
          body: [
            'Imagine a kitchen where every cook waits at the back door for one late supplier. Soon no orders go out at all, even dishes that need nothing from that supplier. That is a cascading failure: a slow dependency ties up threads and connections until the caller is dead too.',
            'Four habits stop it. Timeouts: stop waiting after a set time. Retries with jitter: try again later, but not all at the same instant. Circuit breakers: after repeated failures, stop calling for a while and fail fast. Bulkheads: give each dependency its own small pool, like a ship\'s watertight compartments, so one flooded compartment does not sink the ship.',
          ],
          takeaway: 'Bound the waiting, spread the retries, stop calling the broken thing, isolate the damage.',
        },
        visual: {
          body: [
            'Draw the circuit breaker as three states. Closed passes calls through and counts failures. When failures cross a threshold it trips to open and rejects calls instantly. After a cool-down it goes half-open and lets a few trial calls through: success closes it, failure opens it again.',
            'Next to it, draw a service with separate thread pools per dependency: 40 threads for payments, 20 for recommendations, the rest for everything else. When payments hangs, only its 40 threads block.',
          ],
          code: `             failure rate ≥ threshold
   CLOSED  ───────────────────────────►  OPEN   (reject fast)
     ▲                                     │
     │ trial calls succeed                 │ cool-down (e.g. 30 s)
     │                                     ▼
     └───────────────────────────────  HALF-OPEN
              trial call fails ─────────► OPEN

  Bulkheads:  [payments pool: 40] [recs pool: 20] [default pool: 140]`,
          takeaway: 'Open circuit = fail fast; bulkhead = failure stays in its compartment.',
        },
        math: {
          body: [
            "Little's law explains why missing timeouts kill services: requests in flight = arrival rate × latency. At 100 requests per second and 50 ms latency you have 5 in flight; if the dependency slows to 5 s you need 500 threads, and a 200-thread pool is exhausted in about two seconds.",
            'Exponential backoff with full jitter (from the AWS Architecture Blog) picks a random sleep between 0 and the exponential ceiling, which spreads retries out instead of synchronizing them into waves.',
            'Retries multiply across layers. If each of L layers makes 1 + r attempts, the bottom service sees (1 + r)^L attempts per user request. Three layers that each retry 3 times turn one request into 64 calls, exactly when the bottom service is already struggling.',
          ],
          formula: "in-flight = arrival rate × latency          (Little's law)\nsleep = random(0, min(cap, base × 2^attempt))  (full jitter)\namplification = (1 + retries)^layers      3 layers × 3 retries → 4^3 = 64",
          takeaway: 'Latency fills pools; retries at every layer multiply load.',
        },
        example: {
          body: [
            'Scenario: an order service calls a payment service, which slows from 50 ms to 5 s. Set a timeout a little above the payment service\'s normal p99 (say 800 ms). Retry at most twice, with jittered backoff, and only because the charge request carries an idempotency key; never blindly retry a non-idempotent POST.',
            'Add a circuit breaker that opens at a 50% failure rate over the last 20 calls and probes again after 30 s. Cap concurrent payment calls at 40 with a bulkhead. In Spring Boot, Resilience4j provides all four as annotations or decorators.',
            'Decide the fallback with the product: for payments, fail the checkout clearly and let the user retry; for recommendations, render the page without them. Retry in one layer only, usually the one closest to the caller, and let inner layers fail fast.',
          ],
          code: `long backoffMs(int attempt) {                 // attempt = 0, 1, 2, ...
  long base = 100, cap = 10_000;
  long ceiling = Math.min(cap, base * (1L << attempt));
  return ThreadLocalRandom.current().nextLong(ceiling + 1);   // full jitter
}`,
          takeaway: 'Timeout + idempotent retry with jitter + breaker + bulkhead + a planned fallback.',
        },
      },
      checks: [
        {
          id: 'sd-resilience-patterns-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why add random jitter to exponential backoff?',
          options: [
            { text: 'So clients that failed at the same moment do not all retry at the same moment and knock the service over again', correct: true, why: 'Without jitter, retries arrive in synchronized waves (a thundering herd). Randomness spreads them out.' },
            { text: 'To make retries faster on average', why: 'Jitter usually makes individual waits shorter, but the purpose is de-synchronizing clients, not speed.' },
            { text: 'To hide retries from monitoring', why: 'Retries should be visible in metrics. Jitter is about load shape.' },
          ],
        },
        {
          id: 'sd-resilience-patterns-q2',
          kind: 'multi',
          level: 2,
          prompt: 'Which calls are safe for a client library to retry automatically after a timeout? Select all that apply.',
          options: [
            { text: 'GET /users/42/profile', correct: true, why: 'Reads have no side effects, so repeating them is safe.' },
            { text: 'PUT /users/42/email with the full new value', correct: true, why: 'PUT that sets a value is idempotent: applying it twice leaves the same state.' },
            { text: 'POST /charges with an Idempotency-Key header the server de-duplicates on', correct: true, why: 'The key turns a non-idempotent operation into a safe one: the server returns the first result for repeats.' },
            { text: 'POST /charges with no idempotency key', why: 'A timeout does not tell you whether the charge happened. Retrying can charge the customer twice.' },
          ],
        },
        {
          id: 'sd-resilience-patterns-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Your service gets 100 requests per second and has a 200-thread pool. A downstream call slows from 50 ms to 5 s, and you have no timeout. What happens?',
          options: [
            { text: 'You need about 500 threads (100 × 5 s), so the pool fills in about two seconds and every endpoint stalls', correct: true, why: "Little's law: in-flight = rate × latency. Threads blocked on the slow call starve requests that never touch it." },
            { text: 'Only requests that call the slow service are affected', why: 'They share the thread pool. Once it is full, unrelated requests queue too, unless you use a bulkhead.' },
            { text: 'Latency rises to 5 s but nothing fails', why: 'Queues grow without bound, upstream callers time out, and the service effectively goes down.' },
          ],
        },
        {
          id: 'sd-resilience-patterns-q4',
          kind: 'choice',
          level: 3,
          prompt: "The interviewer says: 'The circuit breaker to the recommendations service is open. What does the product page do?'",
          options: [
            { text: 'Render the page without recommendations, or with a cached popular-items list, and keep the core page fast', correct: true, why: 'Graceful degradation: a non-critical dependency failing should shrink the page, not break it.' },
            { text: 'Return a 503 for the whole page until the breaker closes', why: 'That turns a minor feature outage into a full outage, which is what the breaker was meant to prevent.' },
            { text: 'Keep calling recommendations with longer timeouts', why: 'That defeats the breaker and brings back the thread exhaustion.' },
          ],
        },
        {
          id: 'sd-resilience-patterns-q5',
          kind: 'choice',
          level: 3,
          prompt: 'Gateway, API service and data service each retry failed calls 3 times. During a database brownout, the database sees a load spike far above normal. What is the best fix?',
          options: [
            { text: 'Retry in one layer only (with jitter and a retry budget) and have the other layers fail fast', correct: true, why: 'Retries multiply: 4 × 4 × 4 = 64 attempts per user request. One retrying layer with a budget caps the amplification.' },
            { text: 'Increase retries to 5 so more requests eventually succeed', why: 'That raises amplification to 6^3 = 216 and deepens the overload.' },
            { text: 'Remove all timeouts so calls never fail', why: "Without timeouts the callers' thread pools fill and the outage cascades upward." },
          ],
        },
      ],
      minutes: 18,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-availability-failover',
      title: 'Availability math and failover',
      hook: 'Turn "five nines" into minutes of downtime, compute availability for series and redundant parts, and know what failover can lose.',
      explain: {
        story: {
          body: [
            'Old holiday lights were wired in series: one dead bulb and the whole string went dark. Your request path is the same. If the load balancer, the service and the database must all work, every extra hop lowers availability.',
            'Redundancy is wiring in parallel: two app servers where either one is enough. Now both must fail at once to cause an outage, which is far less likely, as long as they do not fail for the same reason.',
            'Failover is the act of switching to the spare. For stateless app servers it is just the load balancer skipping an unhealthy host. For a database it means promoting a replica, and any writes the replica had not received yet can be lost.',
          ],
          takeaway: 'Series multiplies availability down; parallel redundancy multiplies failure down.',
        },
        visual: {
          body: [
            'Draw the request path as boxes in a row, each labelled with its availability, and multiply across. Then draw the app tier as two boxes stacked in parallel and compute the failure probability of both at once.',
            'For the database, draw primary and standby with a replication arrow and a health checker. When the checker sees repeated failures, it promotes the standby and moves the virtual IP or DNS record to it.',
          ],
          code: `Series: every box must work
  LB (99.99%) ─► App (99.9%) ─► DB (99.9%)
  0.9999 × 0.999 × 0.999 ≈ 99.79%

Parallel: any one is enough
         ┌─► App A (99%) ─┐
  LB ────┤                ├─►  1 − (0.01 × 0.01) = 99.99%
         └─► App B (99%) ─┘

Active-passive DB
  primary ══ replication ══► standby
  health check fails 3× ─► promote standby, repoint VIP/DNS`,
          takeaway: 'Multiply in series; multiply failure probabilities in parallel.',
        },
        math: {
          body: [
            'Series: A = A1 × A2 × ... × An. Parallel with independent failures: A = 1 − (1 − A1)(1 − A2)...(1 − An). The independence assumption is the weak spot: replicas in one zone, a shared bad deploy or the same config push fail together.',
            'Memorize the downtime budgets below; interviewers like hearing that 99.99% leaves about 4 minutes a month, which rules out any manual recovery step.',
            'RTO (recovery time objective) is how long recovery may take. RPO (recovery point objective) is how much recent data you may lose. Asynchronous replication means RPO > 0: writes acknowledged by the old primary but not yet shipped are gone after failover. Synchronous replication gets RPO = 0 at the cost of write latency.',
          ],
          formula: 'series:   A = Π Aᵢ\nparallel: A = 1 − Π (1 − Aᵢ)\n\navailability   per year     per 30 days\n99%            3.65 days    7.2 h\n99.9%          8.76 h       43.2 min\n99.95%         4.38 h       21.6 min\n99.99%         52.6 min     4.32 min\n99.999%        5.26 min     ≈ 26 s',
          takeaway: 'Three nines ≈ 43 min/month; four nines ≈ 4 min/month.',
        },
        example: {
          body: [
            'Interviewer: the path is API gateway (99.99%), order service (99.95%), Postgres primary (99.95%), and the target is 99.99%. In series: 0.9999 × 0.9995 × 0.9995 ≈ 99.89%, which allows about 47 minutes of downtime a month against a budget of about 4.',
            'Fixes: run the order service on several instances across three availability zones (two independent 99.95% instances give 1 − 0.0005² ≈ 99.99998%). Give Postgres a synchronous standby in another zone with automated failover; now the database\'s downtime is mostly the failover time, about a minute per incident.',
            'Then name the risk: automated failover can cause split brain if the old primary comes back still accepting writes. Use quorum-based failover (for example Patroni with etcd) and fence the old primary so it cannot take writes.',
          ],
          takeaway: 'Compute the chain, add redundancy where it is weakest, and name the failover risk.',
        },
      },
      checks: [
        {
          id: 'sd-availability-failover-q1',
          kind: 'choice',
          level: 1,
          prompt: 'A request must pass through two components, each 99.9% available. What is the end-to-end availability?',
          options: [
            { text: 'About 99.8%', correct: true, why: '0.999 × 0.999 = 0.998. Components in series multiply.' },
            { text: '99.9%', why: 'Each extra required component adds its own chance of failure, so the chain is worse than either part.' },
            { text: '99.9999%', why: 'That is the parallel formula. Here both must work, which is series.' },
          ],
        },
        {
          id: 'sd-availability-failover-q2',
          kind: 'choice',
          level: 2,
          prompt: 'You run two independent app servers behind a load balancer, each 99% available. Either one can serve all traffic. What is the app tier\'s availability?',
          options: [
            { text: '99.99%', correct: true, why: 'Both down at once: 0.01 × 0.01 = 0.0001, so availability is 1 − 0.0001 = 99.99%.' },
            { text: '98.01%', why: 'That is 0.99 × 0.99, the series formula. Here only one must work.' },
            { text: '99.5%', why: 'Availability does not average. Redundancy multiplies the failure probabilities.' },
          ],
        },
        {
          id: 'sd-availability-failover-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Your Postgres primary replicates asynchronously to a standby. The primary dies and the standby is promoted. What can go wrong?',
          options: [
            { text: 'Writes the primary acknowledged but had not yet shipped are lost (RPO > 0)', correct: true, why: 'Async means the client got success before the standby had the data. Synchronous replication avoids this at a latency cost.' },
            { text: 'Nothing; replication guarantees zero data loss', why: 'Only synchronous replication (or quorum commits) guarantees that. Async trades durability for latency.' },
            { text: 'The standby will refuse to be promoted', why: 'Promotion works. The issue is that its data may be slightly behind.' },
          ],
        },
        {
          id: 'sd-availability-failover-q4',
          kind: 'choice',
          level: 3,
          prompt: "You claim three replicas at 99.9% each give 1 − 0.001³ availability. The interviewer asks: 'Is that realistic?' Best answer?",
          options: [
            { text: 'Only if failures are independent; replicas in one zone, a shared bad deploy or config fail together, so spread across zones and stagger deploys', correct: true, why: 'Correlated failures dominate real outages. The parallel formula is an upper bound that you earn by removing shared causes.' },
            { text: 'Yes, the math is exact for any three replicas', why: 'The formula assumes independence. Real replicas share code, config and often infrastructure.' },
            { text: 'No, because three replicas always lose quorum', why: 'Three replicas keep a majority with one down. The issue is correlation, not quorum.' },
          ],
        },
        {
          id: 'sd-availability-failover-q5',
          kind: 'choice',
          level: 1,
          prompt: 'Roughly how much downtime does a 99.99% availability target allow per 30-day month?',
          options: [
            { text: 'About 4 minutes', correct: true, why: '0.0001 × 43,200 minutes ≈ 4.3 minutes. Too short for any manual recovery step.' },
            { text: 'About 43 minutes', why: 'That is three nines (99.9%).' },
            { text: 'About 26 seconds', why: 'That is five nines (99.999%).' },
          ],
        },
      ],
      minutes: 15,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-observability',
      title: 'Observability: metrics, logs, traces, SLOs, p99',
      hook: 'Know what to measure, how to set targets with SLIs and SLOs, and why p99 matters more than the average.',
      explain: {
        story: {
          body: [
            'Metrics are the car dashboard: cheap numbers over time that tell you something is wrong. Logs are the flight recorder: detailed events you search after the fact. Traces are package tracking: one request\'s journey through every service, with how long each hop took.',
            'An SLO is a promise you make to yourself ("99.9% of checkout requests succeed over 30 days"). An SLA is a contract with customers with money attached, so it is set looser than the SLO. The gap between the SLO and 100% is the error budget: room for deploys and experiments before reliability work takes priority.',
            'Averages hide pain. If 1% of requests take 3 seconds, the average looks fine, but your heaviest users hit that 1% many times a day. That is why designs talk about p99 latency.',
          ],
          takeaway: 'Metrics detect, traces locate, logs explain; SLOs decide what matters.',
        },
        visual: {
          body: [
            'Draw a trace as a waterfall: the root span is the whole request, child spans are each downstream call, and bar length is time. The slow span jumps out immediately.',
            'Beside it, sketch a dashboard per service with the RED metrics (rate, errors, duration as p50/p99) and saturation (CPU, queue depth, pool usage), which together match Google\'s four golden signals.',
          ],
          code: `trace 7f3a   GET /checkout                          820 ms
├─ auth-service     validate token          12 ms
├─ cart-service     load cart               40 ms
├─ pricing-service  quote                  610 ms   ◄ slow span
│   └─ SQL  SELECT ... FROM promo_rules    590 ms   (missing index)
└─ payment-service  authorize               95 ms

dashboard per service: rate | errors | p50 / p99 latency | saturation`,
          takeaway: 'A trace turns "checkout is slow" into "one query in pricing is slow".',
        },
        math: {
          body: [
            'p99 is the latency that 99% of requests beat. You cannot average p99s from ten servers to get the fleet p99; aggregate the underlying histograms (or sketches) and compute the percentile from the merged data.',
            'Fan-out amplifies the tail. If one request calls 100 backends in parallel and each is slow 1% of the time, the chance that at least one is slow is 1 − 0.99^100 ≈ 63%. The backend\'s p99 becomes the user\'s typical experience.',
            'Error budget = (1 − SLO) × valid requests. Alert on burn rate, how fast you are spending it: burning at 14.4× the sustainable rate for one hour uses 2% of a 30-day budget (14.4 × 1 h ÷ 720 h), a common paging threshold from the Google SRE Workbook.',
          ],
          formula: 'P(at least one slow of n) = 1 − (1 − p)^n      n=100, p=0.01 → ≈ 63%\nerror budget = (1 − SLO) × requests            99.9% of 100M → 100,000 failures\nbudget used = burn rate × window ÷ SLO period   14.4 × 1 h ÷ 720 h = 2%',
          takeaway: 'Merge histograms, respect fan-out, alert on budget burn.',
        },
        example: {
          body: [
            'Write the SLOs for a checkout API. Availability SLI: share of valid requests that do not return 5xx, measured at the load balancer. Latency SLI: share of requests that finish under 300 ms. SLO: 99.9% for both over a rolling 30 days.',
            'Page a human when the budget burns fast (14.4× over 1 hour, confirmed over 5 minutes); open a ticket when it burns slowly (for example 1× sustained over 3 days). Do not page on CPU at 80%, which may be perfectly healthy.',
            "In an interview wrap-up, one sentence earns credit: 'I'd emit RED metrics per endpoint, structured logs carrying the trace ID, OpenTelemetry tracing across services, and page on SLO burn rate rather than raw resource alerts.'",
          ],
          takeaway: 'SLIs from the user\'s view, SLOs with budgets, alerts on burn rate.',
        },
      },
      checks: [
        {
          id: 'sd-observability-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which statement matches SLI, SLO and SLA correctly?',
          options: [
            { text: 'SLI is the measured ratio, SLO is the internal target for it, SLA is the customer contract with penalties', correct: true, why: 'Indicator, objective, agreement. The SLA is set looser than the SLO so you breach your own target before the contract.' },
            { text: 'SLA is the internal target, SLO is the contract', why: 'Reversed. The agreement (SLA) is external and contractual.' },
            { text: 'They are three names for the same uptime number', why: 'They differ: one is a measurement, one a goal, one a legal promise.' },
          ],
        },
        {
          id: 'sd-observability-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Ten servers each report their own p99 latency. How do you get the fleet-wide p99?',
          options: [
            { text: 'Merge the latency histograms from all servers and compute p99 from the combined distribution', correct: true, why: 'Percentiles do not average. Histograms (or mergeable sketches) can be combined, then the percentile is read off.' },
            { text: 'Average the ten p99 values', why: 'A busy server with a bad tail would be under-weighted, and percentiles are not linear. The result is meaningless.' },
            { text: 'Take the maximum of the ten p99 values', why: 'That over-states the fleet p99 when the slow server handles little traffic.' },
          ],
        },
        {
          id: 'sd-observability-q3',
          kind: 'choice',
          level: 2,
          prompt: 'A search request fans out to 100 shards in parallel and waits for all of them. Each shard is slow on 1% of requests. Roughly what share of user requests are slow?',
          options: [
            { text: 'About 63%', correct: true, why: '1 − 0.99^100 ≈ 0.63. With fan-out, a backend\'s rare tail becomes the user\'s common case.' },
            { text: 'About 1%', why: 'That would be true for a single call. Waiting on 100 calls gives 100 chances to be slow.' },
            { text: '100%', why: 'Close to it for larger fan-outs, but at n = 100 and p = 1% it is about 63%.' },
          ],
        },
        {
          id: 'sd-observability-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Which alert should wake an engineer at 3 AM EST?',
          options: [
            { text: 'Checkout error budget burning at 14.4× the sustainable rate over the last hour', correct: true, why: 'It measures user pain directly and means a large share of the monthly budget is going fast.' },
            { text: 'CPU above 80% on one host', why: 'High CPU may be harmless. Page on symptoms users feel, not on causes that might not matter.' },
            { text: 'A single 500 error in the logs', why: 'Single errors are expected. Paging on them causes alert fatigue.' },
          ],
        },
      ],
      minutes: 16,
    },
  ],
  boss: [
    {
      id: 'sd-reliability-q1',
      kind: 'choice',
      level: 3,
      prompt: 'Three report workers use etcd leader election so only the leader writes the daily report to S3. After a 50 second GC pause, the old leader wakes and overwrites the new leader\'s report. Which change fixes this properly?',
      options: [
        { text: 'Pass the leader\'s lease revision as a fencing token and have the write path reject tokens lower than the last accepted one', correct: true, why: 'Election alone cannot stop a paused leader from acting. The resource must reject stale tokens (or the write must be idempotent and versioned).' },
        { text: 'Increase the lease TTL to 5 minutes', why: 'Pauses can outlast any TTL, and a crashed leader now blocks reports for 5 minutes.' },
        { text: 'Add two more workers so a majority is harder to lose', why: 'Cluster size affects election availability, not whether a paused ex-leader acts on stale beliefs.' },
      ],
    },
    {
      id: 'sd-reliability-q2',
      kind: 'choice',
      level: 3,
      prompt: 'A database recovers after a 2 minute outage and immediately falls over again under a wall of requests. Clients retry with a fixed 1 second delay. What combination best prevents the second collapse?',
      options: [
        { text: 'Exponential backoff with full jitter on clients, a circuit breaker that half-opens with a few trial calls, and load shedding at the database tier', correct: true, why: 'Jitter spreads the retry wave, the breaker ramps traffic back gradually, and shedding protects the database from overload.' },
        { text: 'Shorter fixed delays so the backlog clears faster', why: 'Synchronized retries arriving sooner make the thundering herd worse.' },
        { text: 'Add more retries in every layer', why: 'Retries multiply across layers and amplify exactly the load that killed the database.' },
      ],
    },
    {
      id: 'sd-reliability-q3',
      kind: 'choice',
      level: 3,
      prompt: 'Path: CDN (99.99%) → two redundant API servers (99.9% each, either suffices) → database (99.95%). Ignoring correlated failures, what is end-to-end availability, and which part limits it?',
      options: [
        { text: 'About 99.94%; the database is the limiting part', correct: true, why: 'API tier = 1 − 0.001² ≈ 99.9999%. Total ≈ 0.9999 × 0.999999 × 0.9995 ≈ 99.94%. The single database dominates.' },
        { text: 'About 99.8%; the API servers are the limiting part', why: 'Redundancy makes the API tier the strongest part. The single database is the weak link.' },
        { text: 'About 99.99%; the CDN is the limiting part', why: 'The database at 99.95% alone caps the chain below 99.99%.' },
      ],
    },
    {
      id: 'sd-reliability-q4',
      kind: 'multi',
      level: 3,
      prompt: 'Your payment API\'s p99 jumped from 300 ms to 2 s, while p50 is unchanged. Which first steps make sense? Select all that apply.',
      options: [
        { text: 'Open slow traces from the p99 bucket and find which span grew', correct: true, why: 'Traces localize tail latency to a specific downstream call or query.' },
        { text: 'Check saturation signals: connection pool waits, queue depth, GC pauses', correct: true, why: 'A stable median with a bad tail often means queuing or pauses that hit a fraction of requests.' },
        { text: 'Compare the timing against recent deploys and config changes', correct: true, why: 'Most incidents follow a change. Correlating timelines is a fast first check.' },
        { text: 'Conclude nothing is wrong because the average latency barely moved', why: 'Averages hide tails. A 2 s p99 means 1 in 100 payments is slow, and fan-out callers feel it more often.' },
      ],
    },
    {
      id: 'sd-reliability-q5',
      kind: 'choice',
      level: 2,
      prompt: 'A team runs etcd on 2 nodes "for redundancy". What is the problem?',
      options: [
        { text: 'The majority of 2 is 2, so losing either node stops writes; it is less available than one node', correct: true, why: 'With 2 nodes there are two ways to fail and zero tolerance. Use 3 nodes to tolerate 1 failure.' },
        { text: 'Nothing; 2 nodes tolerate 1 failure', why: 'Consensus needs a majority. One node out of two is not a majority.' },
        { text: 'etcd requires exactly 5 nodes', why: '3, 5 and 7 are all common. The issue is that 2 cannot tolerate any failure.' },
      ],
    },
  ],
};
