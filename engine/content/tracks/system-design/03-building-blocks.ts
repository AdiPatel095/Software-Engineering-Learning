import type { Unit } from '../../types.ts';

export const sdBlocks: Unit = {
  id: 'sd-blocks',
  track: 'system-design',
  title: 'Building blocks',
  icon: 'BB',
  blurb: 'The components you reach for in every design: caches, load balancers and CDNs, queues and streams, rate limiters, and the retry, outbox and saga patterns that keep writes correct.',
  concepts: [
    {
      id: 'sd-caching',
      title: 'Caching strategies',
      hook: 'A cache trades freshness for speed; you need to pick a write strategy, an expiry and eviction policy, and a plan for stampedes, invalidation and hot keys.',
      minutes: 20,
      predict: {
        prompt: 'Your cache hit rate improves from 90% to 99%. How much does the load reaching the database drop?',
        options: ['About 10%', 'About 2×', 'About 10×'],
        reveal: 'About 10×. The database only sees misses: 10% of traffic before, 1% after. Small hit-rate gains near the top have huge effects on the backing store.',
      },
      explain: {
        story: {
          body: [
            'A cache is the notepad next to your phone with the numbers you call most. Looking there is far faster than searching the phone book, but if someone changes their number your notepad is wrong until you fix it.',
            'Cache-aside (lazy loading) is the default: the app checks the cache, and on a miss reads the database and fills the cache. Write-through writes to the cache and database together, so the cache is always warm but every write pays both. Write-back (write-behind) writes only to the cache and flushes later, which is fast but loses data if the cache node dies first.',
            'Most cache bugs are about time: entries that never expire, entries that all expire at once, and writes that race with reads. TTLs, jitter and delete-on-write handle most of them.',
          ],
          takeaway: 'Default to cache-aside with a TTL and delete the key when the source changes.',
        },
        visual: {
          body: [
            'Draw the app between the cache and the database. Number the read path: 1 check cache, 2 on miss read DB, 3 write result into cache. Draw the write path separately: 1 update DB, 2 delete the cache key.',
            'Mark two danger spots: the moment a hot key expires (stampede) and a single key receiving a big share of traffic (hot key).',
          ],
          code: `READ (cache-aside)                 WRITE
 App --1 GET k--> [Redis]           App --1 UPDATE--> [DB]
  |  hit: return                    App --2 DEL k---> [Redis]
  |  miss:
  +--2 SELECT--> [DB]
  +--3 SET k, TTL--> [Redis]

Write-through: App -> cache -> DB (sync)  always warm, slower writes
Write-back   : App -> cache ..later.. DB  fast writes, can lose data`,
          takeaway: 'Read: check, miss, fill. Write: update the DB, then delete the key.',
        },
        math: {
          body: [
            'Average latency is a weighted mix of hits and misses. Load on the database is only the miss traffic, so hit rate controls how small the database can be.',
            'Percentiles behave differently from the average. If more than 1% of requests miss, the p99 request is a miss, so p99 is roughly the database latency no matter how fast the cache is. To meet a tight p99, either push the hit rate above 99% or make the misses themselves fast enough.',
          ],
          formula: 'avg latency ≈ h × t_cache + (1 − h) × (t_cache + t_db)\nDB load     = (1 − h) × QPS\nh = 0.90, t_cache = 1 ms, t_db = 20 ms → 0.9×1 + 0.1×21 = 3 ms\nIf miss rate > 1%  →  p99 ≈ t_cache + t_db',
          takeaway: 'Hit rate drives the average and DB load; miss latency drives p99.',
        },
        example: {
          body: [
            'URL shortener redirects at 100,000 reads per second. Use cache-aside in Redis keyed by code, TTL of about a day plus random jitter so entries do not expire together, and LRU eviction (Redis allkeys-lru). If 100 million hot links average about 500 bytes, that is about 50 GB, a small Redis cluster.',
            'A link going viral can overload one Redis shard, so add a small in-process cache on each app server with a few seconds of TTL. When a popular entry expires, let only one request rebuild it (request coalescing or a short lock) while others wait or get the stale value.',
            'When an owner edits or deletes a link, update the database and then delete the key. Deleting instead of setting avoids a race where two writers leave the older value in the cache.',
          ],
          code: `String resolve(String code) {
  String key = "url:" + code;
  String url = redis.get(key);
  if (url != null) return url;                    // hit
  url = db.findLongUrl(code);                     // miss: source of truth
  if (url != null) {
    redis.setex(key, 86_400 + rnd.nextInt(3_600), url); // TTL + jitter
  }
  return url;
}

void update(String code, String newUrl) {
  db.updateLongUrl(code, newUrl);                 // 1. write the DB
  redis.del("url:" + code);                       // 2. invalidate
}`,
          takeaway: 'TTL plus jitter, delete on write, coalesce rebuilds, local cache for viral keys.',
          task: {
            title: 'Fast short-link redirects',
            problem: 'Return the long URL for a short code under very heavy reads without asking the database every time, and stop serving the old URL once an owner edits the link.',
            given: 'resolve("ab12"), nothing stored under url:ab12, the DB maps ab12 to "https://x.io/a"',
            result: 'Returns "https://x.io/a" and stores it under url:ab12 for 86,400 to 89,999 seconds',
          },
        },
      },
      checks: [
        {
          id: 'sd-caching-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is the main risk of a write-back (write-behind) cache?',
          options: [
            { text: 'Writes acknowledged by the cache can be lost if the cache node fails before flushing to the database', correct: true, why: 'The database is updated later, so the cache briefly holds the only copy. That is the price of fast writes.' },
            { text: 'Reads are always slower than with no cache', why: 'Reads are served from the cache and are fast. The risk is durability, not read speed.' },
            { text: 'The cache can never be evicted', why: 'Write-back caches still evict; dirty entries are flushed before eviction.' },
          ],
        },
        {
          id: 'sd-caching-q2',
          kind: 'choice',
          level: 2,
          prompt: 'The interviewer says reads are 100× writes and must be under 50 ms p99. Reads are indexed point lookups that take about 80 ms p99 on the database under load. What do you add?',
          options: [
            { text: 'A Redis cache-aside layer in front of the database, sized so the hit rate stays above 99% for the hot set', correct: true, why: 'Read-heavy and latency-bound is the textbook cache case. Because p99 is set by misses once they exceed 1%, you size for a very high hit rate (and also relieve the database so misses get faster).' },
            { text: 'A write-back cache', why: 'Write-back speeds up writes, which are not the problem here, and adds data-loss risk.' },
            { text: 'Another index on the same column', why: 'The lookups are already indexed. A duplicate index adds write cost and no read benefit.' },
            { text: 'Switch to stronger isolation', why: 'Isolation affects concurrent correctness, not read latency; stronger levels usually add overhead.' },
          ],
        },
        {
          id: 'sd-caching-q3',
          kind: 'choice',
          level: 2,
          prompt: 'A very popular key expires and 10,000 concurrent requests miss at once and hit the database. What is this, and what is the standard fix?',
          options: [
            { text: 'A cache stampede (thundering herd); let one request rebuild the value while others wait or serve the stale copy, and refresh hot keys early', correct: true, why: 'Coalescing (single-flight or a short lock) turns 10,000 database reads into one. Early or probabilistic refresh avoids the cliff entirely.' },
            { text: 'Cache poisoning; disable the cache for that key', why: 'Poisoning means bad data in the cache. Disabling the cache would send all traffic to the database permanently.' },
            { text: 'A hot partition; add more database shards', why: 'The burst is caused by synchronized misses, not data distribution. More shards do not stop 10,000 simultaneous misses on one key.' },
          ],
        },
        {
          id: 'sd-caching-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Why do many teams delete the cache key after a database write instead of writing the new value into the cache?',
          options: [
            { text: 'Two concurrent writers can set the cache in the opposite order from their database commits, leaving an old value cached; deleting lets the next read load the committed value', correct: true, why: 'Delete-on-write is simpler to make correct. A short TTL remains as a backstop for the rarer read-after-delete race.' },
            { text: 'Deleting is faster than setting in Redis', why: 'Both are fast O(1) operations. The reason is correctness under concurrency, not speed.' },
            { text: 'Setting values would break LRU eviction', why: 'Setting values is how caches are filled; it does not interfere with eviction.' },
          ],
        },
        {
          id: 'sd-caching-q5',
          kind: 'choice',
          level: 3,
          prompt: 'Hit rate is 95%, a cache read takes 2 ms, and a database read takes 100 ms. Roughly what is p99 latency?',
          options: [
            { text: 'About 100 ms', correct: true, why: '5% of requests miss, which is more than 1%, so the 99th-percentile request is a miss: about 2 + 100 ms.' },
            { text: 'About 7 ms', why: 'That is roughly the average (0.95×2 + 0.05×102 ≈ 7 ms). Percentiles are set by the slow tail, not the mean.' },
            { text: 'About 2 ms', why: 'That is the hit latency. Only the p95 and below can be hits when 5% of requests miss.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'sd-caching-r1',
          prompt: 'Walk me through your caching strategy for the redirect path of the URL shortener.',
          seconds: 120,
          outline: [
            'Justify the cache: read-heavy ratio and the latency target',
            'Pattern: cache-aside in Redis keyed by short code',
            'Expiry and eviction: TTL with jitter, LRU, rough cache size',
            'Invalidation: update the DB, then delete the key',
            'Stampede protection for popular keys',
            'Hot keys: local in-process cache for viral links',
            'Failure mode: what happens if Redis is down',
          ],
          model: 'Redirects are about a hundred times more frequent than creates, and I want them under 100 milliseconds at p99, so the read path is where caching pays off. I would use cache-aside with Redis keyed by the short code: check Redis, on a miss read Postgres and write the result back with a TTL of about a day plus some random jitter, so entries do not all expire together. Eviction would be LRU. If about 100 million links are hot at around 500 bytes each, that is roughly 50 gigabytes, so a small Redis cluster. Links rarely change, but when an owner edits or deletes one, I update the database first and then delete the key, rather than setting it, to avoid racing writers leaving a stale value. For popular links I would coalesce misses so only one request rebuilds an expired entry. A link that goes viral can overload one Redis shard, so each app server also keeps a tiny in-memory cache with a few seconds of TTL. If Redis goes down, redirects fall back to the database and its read replicas, slower but still working, and I would alert on the hit rate.',
          pitfalls: [
            'Adding a cache without saying why (ratio and latency target)',
            'Forgetting invalidation when a link is edited or deleted',
            'Ignoring the stampede when a hot key expires',
            'Assuming the cache never fails',
          ],
          followUps: [
            'How would you cache negative results for codes that do not exist?',
            'Why not just use a CDN for redirects?',
            'What hit rate do you need to meet the p99 target?',
          ],
        },
      ],
    },
    {
      id: 'sd-load-balancing',
      title: 'Load balancers and CDNs',
      hook: 'Load balancers spread traffic across stateless servers and route around failures; CDNs serve content from the edge so most requests never reach you.',
      minutes: 15,
      explain: {
        story: {
          body: [
            'A load balancer is the host at a busy restaurant seating guests across tables so no waiter is swamped, and skipping any waiter who has gone home. It only works well when any waiter can serve any guest, which is why you keep app servers stateless and put sessions in a shared store.',
            'A CDN is a chain of local convenience stores stocked from a central warehouse. Most customers get what they need nearby; only a miss goes back to the warehouse (your origin). It is ideal for images, video, scripts and other content many people request.',
          ],
          takeaway: 'Stateless servers behind a load balancer; static and cacheable content at the edge.',
        },
        visual: {
          body: [
            'Draw the request path left to right: client, DNS, CDN edge, L7 load balancer, a pool of app servers, then data stores. Static paths stop at the CDN; API paths continue to the load balancer, which routes by path and health-checks every server.',
          ],
          code: `Client -> DNS -> [CDN edge] --hit--> response (images, JS, video)
                       | miss / API
                       v
                 [L7 load balancer]  TLS termination, route by path
                  /api/*      /ws/*         health checks
                  v            v
            [app x N]     [WS servers]   (stateless; sessions in Redis)
                  \\            /
                   [DB]   [Redis]`,
          takeaway: 'The CDN absorbs static load; the load balancer spreads the rest.',
        },
        math: {
          body: [
            'L4 load balancers route by IP and port at the transport layer (for example AWS NLB). They are very fast and protocol-agnostic but cannot see HTTP. L7 load balancers understand HTTP (for example AWS ALB, NGINX, Envoy): they route by path or header, terminate TLS and retry.',
            'Algorithms: round robin (equal servers, similar requests), weighted round robin (mixed server sizes), least connections (request durations vary widely), and hashing on a key such as user id (stickiness or cache locality; consistent hashing limits reshuffling).',
            'Redundancy math: components in series multiply availabilities; redundant components in parallel fail only if all fail.',
          ],
          formula: 'Series  : A = A1 × A2 × ...         0.999 × 0.999 ≈ 0.998\nParallel: A = 1 − (1 − A1)(1 − A2)   1 − 0.001² = 0.999999\n99.9%  ≈ 8.8 hours down per year\n99.99% ≈ 53 minutes down per year',
          takeaway: 'Series multiplies risk; parallel redundancy removes it.',
        },
        example: {
          body: [
            'Photo-sharing app: uploads go to object storage (for example S3); images are served through a pull CDN, which fetches from the origin on the first miss and then serves from the edge. Each upload gets a content-hashed URL with Cache-Control: max-age=31536000, immutable, so edges cache it for a year and a new version is simply a new URL.',
            'API calls go through an L7 load balancer to stateless app servers in two availability zones. Long-running export requests mixed with fast reads make least connections a better choice than round robin. Push CDNs (you upload content ahead of time) fit large, predictable assets like a game patch.',
          ],
          takeaway: 'Version URLs instead of purging; pick the algorithm from request shape.',
        },
      },
      checks: [
        {
          id: 'sd-load-balancing-q1',
          kind: 'choice',
          level: 1,
          prompt: 'You need to send /api/* to one service and /images/* to another, and terminate TLS at the balancer. Which type do you need?',
          options: [
            { text: 'An L7 (application) load balancer', correct: true, why: 'Path-based routing requires reading the HTTP request, which only L7 balancers do.' },
            { text: 'An L4 (transport) load balancer', why: 'L4 sees IPs and ports, not URL paths, so it cannot route by /api versus /images.' },
            { text: 'DNS round robin', why: 'DNS returns IP addresses for a hostname and knows nothing about paths. It also reacts slowly to failures because of caching.' },
          ],
        },
        {
          id: 'sd-load-balancing-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Some requests take 10 ms and others 10 seconds (report exports), and round robin leaves some servers overloaded. Which algorithm helps?',
          options: [
            { text: 'Least connections', correct: true, why: 'It sends new work to the server with the fewest in-flight requests, which naturally steers around servers stuck on long jobs.' },
            { text: 'Weighted round robin', why: 'Weights fix differences in server size, not differences in request duration.' },
            { text: 'Random', why: 'Random has the same blind spot as round robin: it ignores how busy each server already is.' },
          ],
        },
        {
          id: 'sd-load-balancing-q3',
          kind: 'choice',
          level: 2,
          prompt: 'A load balancer (99.99% available) sits in front of two redundant app servers (each 99.9% available). Roughly what is the availability of the pair of tiers?',
          options: [
            { text: 'About 99.99%', correct: true, why: 'The app tier fails only if both fail: 1 − 0.001² = 0.999999. In series with the balancer: 0.9999 × 0.999999 ≈ 0.9999. The balancer is now the weak link.' },
            { text: 'About 99.8%', why: 'That treats the two app servers as if they were in series. Redundant servers are in parallel.' },
            { text: '100%', why: 'Redundancy shrinks the failure probability but never to zero, and the balancer is still a single component.' },
          ],
        },
        {
          id: 'sd-load-balancing-q4',
          kind: 'choice',
          level: 3,
          prompt: 'You deploy a new app.css, but users keep getting the old one for hours because the CDN caches it. What is the most robust fix going forward?',
          options: [
            { text: 'Fingerprint filenames (app.3f9a1c.css) and reference the new name from the HTML, with long cache lifetimes on the fingerprinted files', correct: true, why: 'A new file name is a new cache entry, so updates are instant everywhere while old versions can still be cached forever.' },
            { text: 'Set a 10-second TTL on all static files', why: 'It fixes freshness but sends far more requests back to the origin and slows pages for everyone.' },
            { text: 'Purge the entire CDN on every deploy', why: 'Purges take time to propagate and cause an origin traffic spike. It is a fallback, not the design.' },
          ],
        },
      ],
    },
    {
      id: 'sd-queues-streams',
      title: 'Queues and streams',
      hook: 'Queues decouple producers from consumers; knowing how Kafka and SQS differ on ordering, replay and delivery guarantees lets you pick the right one and design idempotent consumers.',
      minutes: 18,
      explain: {
        story: {
          body: [
            'SQS (and RabbitMQ) is a to-do pile: each task is handed to one worker, and when the worker says "done" the task is thrown away. Kafka is a ledger: events are appended and kept for a retention period, and every team reads it at its own bookmark, so several services can process the same events and rewind to replay them.',
            'Both decouple: the producer does not wait for the slow work, bursts are buffered, and consumers scale independently. The catch is that networks fail, so in practice messages are delivered at least once. Consumers must handle duplicates.',
          ],
          takeaway: 'Queue = work handed out once. Log = events kept for many readers.',
        },
        visual: {
          body: [
            'Draw a Kafka topic as several horizontal partitions, each an ordered log with offsets. A consumer group has consumers, and each partition is assigned to exactly one consumer in the group. A second group reads the same partitions independently.',
            'For SQS, draw a queue and a worker taking a message: it becomes invisible for the visibility timeout; if the worker does not delete it in time, it reappears. After maxReceiveCount failed attempts the redrive policy moves it to a dead-letter queue.',
          ],
          code: `KAFKA topic "orders" (key = orderId)
 P0: [0][1][2][3][4] ->  group "email":     consumer A (P0, P1)
 P1: [0][1][2]       ->                     consumer B (P2)
 P2: [0][1][2][3]    ->  group "analytics": consumer X (P0, P1, P2)
 order guaranteed only within a partition; each group has own offsets

SQS
 producer -> [queue] -> worker (message invisible for timeout)
                |   delete on success; reappears on timeout
                +-> after maxReceiveCount -> [dead-letter queue]`,
          takeaway: 'Kafka: partitions, groups, offsets. SQS: visibility timeout, delete, DLQ.',
        },
        math: {
          body: [
            'At-most-once: commit or acknowledge before processing, so a crash loses the message. At-least-once: acknowledge after processing, so a crash causes redelivery and duplicates. Exactly-once delivery across arbitrary systems is not achievable; "effectively once" means at-least-once delivery plus idempotent processing. Kafka transactions give exactly-once for read-process-write within Kafka, but external side effects such as sending an email still need idempotency.',
            'Ordering: Kafka orders within a partition, so use a key (such as order id) to keep related events together. Parallelism in a consumer group is capped by partition count. SQS standard queues are at-least-once with best-effort ordering; SQS FIFO queues order within a message group and deduplicate within a 5-minute window.',
            'Backpressure: if producers outpace consumers, the backlog grows at the difference. Watch consumer lag, then scale consumers (up to partition count), batch, or slow and shed producers.',
          ],
          formula: 'backlog growth = produce rate − consume rate\n12,000/s − 10,000/s = 2,000/s → 7.2 M messages per hour\nmax useful consumers in a group = number of partitions\neffectively-once = at-least-once + idempotent consumer',
          takeaway: 'Plan for duplicates, order by key, and watch lag.',
        },
        example: {
          body: [
            'Order placed: the order service publishes OrderPlaced to a Kafka topic keyed by order id. Email, inventory and analytics are separate consumer groups, each with its own offset, so a slow analytics job never delays emails, and analytics can replay a week of events after a bug fix.',
            'Each consumer is idempotent: it records processed event ids (or uses a unique constraint) and skips repeats. A message that fails repeatedly is retried a few times with backoff, then parked in a dead-letter topic for inspection instead of blocking its partition.',
            'If you only need a work queue (resize this image, one worker each, no replay), SQS is simpler: no partitions to plan, automatic scaling, and a built-in DLQ via the redrive policy.',
          ],
          takeaway: 'Kafka for fan-out and replay; SQS for simple work queues.',
        },
      },
      checks: [
        {
          id: 'sd-queues-streams-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What ordering does Kafka guarantee?',
          options: [
            { text: 'Order within a single partition', correct: true, why: 'Each partition is an append-only log read in offset order. Across partitions there is no global order, which is why related events share a key.' },
            { text: 'Global order across the whole topic', why: 'Only true with one partition, which limits throughput to one consumer per group.' },
            { text: 'No ordering at all', why: 'Partitions are strictly ordered. The lack of ordering is across partitions.' },
          ],
        },
        {
          id: 'sd-queues-streams-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Three services must each process every payment event independently, and you need to replay the last 7 days after a bug. Which fits best?',
          options: [
            { text: 'Kafka with one consumer group per service and 7+ days of retention', correct: true, why: 'Retained logs plus independent offsets give fan-out and replay for free.' },
            { text: 'One SQS standard queue shared by the three services', why: 'Each message goes to only one consumer, and it is deleted after processing, so there is no fan-out or replay.' },
            { text: 'Direct synchronous HTTP calls from the payment service to all three', why: 'Couples the producer to every consumer\'s uptime and offers no replay.' },
          ],
        },
        {
          id: 'sd-queues-streams-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Your consumers use at-least-once delivery. What must they do?',
          options: [
            { text: 'Handle duplicates idempotently, for example by recording processed message ids or using unique constraints', correct: true, why: 'At-least-once means a message can arrive again after a crash or timeout. Idempotent processing makes the repeat harmless.' },
            { text: 'Nothing; at-least-once means each message arrives exactly once', why: 'At-least-once means "one or more times". Duplicates are expected.' },
            { text: 'Acknowledge messages before processing them', why: 'That converts the system to at-most-once and loses messages on a crash.' },
          ],
        },
        {
          id: 'sd-queues-streams-q4',
          kind: 'choice',
          level: 3,
          prompt: 'A topic has 6 partitions. You scale the consumer group to 10 instances because lag is growing. What happens?',
          options: [
            { text: 'Only 6 consumers get partitions; 4 sit idle, so throughput tops out unless you add partitions or speed up processing', correct: true, why: 'Within a group each partition is owned by one consumer, so the partition count caps parallelism.' },
            { text: 'Throughput rises by 10/6', why: 'Extra consumers beyond the partition count have nothing to read.' },
            { text: 'Partitions are split automatically to match', why: 'Kafka does not split partitions automatically. Adding partitions is an explicit operation and changes key-to-partition mapping.' },
          ],
        },
        {
          id: 'sd-queues-streams-q5',
          kind: 'choice',
          level: 3,
          prompt: 'One malformed message fails every time it is processed, and the consumer for its partition keeps retrying it while lag grows behind it. What should the design include?',
          options: [
            { text: 'A bounded retry count with backoff, then move the message to a dead-letter queue or topic and continue', correct: true, why: 'A poison message must not block everything behind it. The DLQ keeps it for debugging and replay after a fix.' },
            { text: 'Retry forever; the message will eventually succeed', why: 'A malformed message never succeeds, and retrying blocks the partition indefinitely.' },
            { text: 'Silently skip it', why: 'Dropping without a trace loses data and hides bugs. Park it in a DLQ and alert.' },
          ],
        },
      ],
    },
    {
      id: 'sd-rate-limiting',
      title: 'Rate limiting',
      hook: 'Token buckets, fixed windows and sliding windows cap how fast a client can call you; running them on shared Redis makes the limit hold across many servers.',
      minutes: 16,
      explain: {
        story: {
          body: [
            'A token bucket is an arcade card that refills one credit every second, up to a maximum of ten. You can spend ten quickly in a burst, then you are limited to the refill rate. That matches real traffic: short bursts are fine, sustained floods are not.',
            'Fixed windows ("100 per minute, reset on the minute") are simple but leaky at the edges. Sliding windows smooth that out. Whatever the algorithm, if every server keeps its own count, a user spread across 20 servers gets 20 times the limit, so the counter must live somewhere shared.',
          ],
          takeaway: 'Token bucket for burst-friendly limits; shared state for a real global limit.',
        },
        visual: {
          body: [
            'Draw a bucket with capacity b and a tap dripping r tokens per second. Each request takes a token or is rejected with HTTP 429 and a Retry-After header.',
            'Then draw where it runs: an API gateway or middleware in front of the services, calling Redis with one atomic script per request.',
          ],
          code: `        refill r tokens/s
              |
          +-------+  capacity b
          | ● ● ● |
          +---+---+
              | take 1 per request (else 429 Retry-After)
Client -> [API gateway / middleware] --EVAL script--> [Redis]
                    |  allowed
                    v
               [services]`,
          takeaway: 'Bucket size sets the burst; refill rate sets the long-run limit.',
        },
        math: {
          body: [
            'Token bucket: capacity b allows a burst of b requests; long-run throughput is r per second. Fixed window: counting per calendar minute lets a client send the full limit at the end of one minute and again at the start of the next, up to 2× in a few seconds.',
            'Sliding window log stores every timestamp (exact, memory heavy). Sliding window counter keeps only two counters and weights the previous window by how much of it still overlaps.',
          ],
          formula: 'Token bucket: tokens = min(b, tokens + r × Δt); allow if tokens ≥ 1\nFixed window worst case ≈ 2 × limit around a boundary\nSliding counter estimate =\n  prev_count × (1 − elapsed / window) + curr_count',
        },
        example: {
          body: [
            'A per-user limit of 10 requests burst and 1 per second sustained, enforced across all API servers. A Lua script in Redis reads the bucket, refills it based on elapsed time, takes a token and writes it back. Redis runs the script atomically, so two servers cannot both take the last token.',
            'Use the Redis server clock (TIME) or a monotonic source if app server clocks drift. Decide the failure mode up front: for a normal product API, fail open with a coarse local limit if Redis is unreachable; for login or one-time-code endpoints, fail closed.',
          ],
          code: `-- KEYS[1] bucket key; ARGV: capacity, refill_per_sec, now_ms
local cap  = tonumber(ARGV[1])
local rate = tonumber(ARGV[2])
local now  = tonumber(ARGV[3])
local b = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(b[1]) or cap
local ts     = tonumber(b[2]) or now
tokens = math.min(cap, tokens + (now - ts) / 1000 * rate)
local allowed = 0
if tokens >= 1 then
  tokens = tokens - 1
  allowed = 1
end
redis.call('HSET', KEYS[1], 'tokens', tokens, 'ts', now)
redis.call('PEXPIRE', KEYS[1], math.ceil(cap / rate * 1000))
return allowed`,
          takeaway: 'One atomic script per request keeps a shared limit correct.',
        },
      },
      checks: [
        {
          id: 'sd-rate-limiting-q1',
          kind: 'choice',
          level: 1,
          prompt: 'A token bucket has capacity 10 and refills 1 token per second. A client has been idle for a minute. How many requests can it send instantly?',
          options: [
            { text: '10', correct: true, why: 'The bucket refills only up to its capacity, so after any long idle period it holds 10 tokens for a burst.' },
            { text: '60', why: 'Refill is capped at capacity. Idle time beyond 10 seconds earns nothing extra.' },
            { text: '1', why: 'That would be a bucket of capacity 1. Capacity is what allows bursts.' },
          ],
        },
        {
          id: 'sd-rate-limiting-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A fixed-window limiter allows 100 requests per calendar minute. What is the most a client can send in the two seconds around 12:00:00?',
          options: [
            { text: 'About 200', correct: true, why: '100 at 11:59:59 count against the old window and 100 at 12:00:00 against the new one. Sliding windows close this gap.' },
            { text: '100', why: 'The counter resets at the boundary, so the limit applies separately on each side of it.' },
            { text: 'About 3', why: 'Fixed windows do not spread requests evenly; they only cap the total per window.' },
          ],
        },
        {
          id: 'sd-rate-limiting-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Each of 20 API servers keeps an in-memory counter enforcing 100 requests per minute per user. Requests are spread evenly. What limit does a user really get?',
          options: [
            { text: 'Up to about 2,000 per minute; move the counter to a shared store like Redis for a real global limit', correct: true, why: 'Each server enforces its own 100, so the user can get 100 from each of 20 servers.' },
            { text: 'Exactly 100 per minute', why: 'That holds only if the servers share state or every user is pinned to one server.' },
            { text: 'About 5 per minute', why: 'Servers do not divide the limit among themselves unless you configure them to.' },
          ],
        },
        {
          id: 'sd-rate-limiting-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Your Redis-backed limiter protects a public product API. Redis becomes unreachable for two minutes. What is the usual default behavior?',
          options: [
            { text: 'Fail open with a coarse per-server in-memory limit, and alert', correct: true, why: 'Rejecting everything would turn a limiter outage into a full product outage. A local fallback keeps rough protection. (Security-sensitive endpoints like login may choose to fail closed.)' },
            { text: 'Fail closed: reject all requests until Redis returns', why: 'For a product API this is a self-inflicted outage. Fail closed only where abuse is worse than downtime.' },
            { text: 'Disable all limits and send no alert', why: 'You lose all protection and nobody knows. At minimum keep a local fallback and alert.' },
          ],
        },
      ],
    },
    {
      id: 'sd-reliable-writes',
      title: 'Retries, outbox and sagas',
      hook: 'Safe retries need idempotency and jittered backoff; the outbox pattern keeps database writes and published events in sync; sagas replace distributed transactions with compensating steps.',
      minutes: 18,
      explain: {
        story: {
          body: [
            'A timeout tells you nothing: the request may have failed, or it may have succeeded and only the reply got lost. So you retry, and the receiver must make a repeat harmless. That is why retries and idempotency always go together.',
            'The dual-write problem: you save an order to the database and then publish OrderPlaced to Kafka. If the process dies between the two, the order exists but nobody hears about it. The outbox pattern writes the event into an outbox table in the same transaction as the order, and a separate relay publishes it.',
            'A saga handles a business operation spread across services (charge payment, reserve stock, book a courier) as a sequence of local transactions. If a later step fails, earlier steps are undone by compensating actions, like a refund, rather than one global rollback.',
          ],
          takeaway: 'Retry with backoff, make it idempotent, publish through an outbox, compensate with sagas.',
        },
        visual: {
          body: [
            'Draw the outbox: one service box writing two rows in one transaction, a relay (poller or change data capture such as Debezium) reading the outbox table and publishing to Kafka, and consumers that deduplicate on event id.',
            'Below it, draw a saga as a row of steps with forward arrows, and backward arrows labeled with compensations.',
          ],
          code: `OUTBOX
 [Order svc] --one txn--> orders row + outbox row  (same DB)
                               |
                  [relay: poll or CDC] --publish--> [Kafka] --> consumers
                  marks row sent          (at-least-once: dedupe on id)

SAGA (orchestrated)
 charge payment -> reserve stock -> book courier
       ^               ^               X fails
       |               +-- release stock (compensate)
       +------------------ refund payment (compensate)`,
          takeaway: 'Outbox: one transaction, then relay. Saga: forward steps, backward compensations.',
        },
        math: {
          body: [
            'Exponential backoff doubles the wait each attempt, up to a cap. Without jitter, thousands of clients that failed together retry together, in synchronized waves. Full jitter picks a random wait between 0 and the backoff, spreading them out.',
            'Retries multiply across layers. If three layers each try up to 4 times (1 attempt plus 3 retries), one user request can become 4³ = 64 calls to the bottom service during an outage. Retry at one layer, cap attempts, and use retry budgets or circuit breakers.',
            'Two-phase commit (2PC) makes participants vote, then commit together. It is atomic but blocking: if the coordinator dies after the vote, participants hold locks until it returns. Sagas avoid the locks but give up isolation: other requests can see intermediate states.',
          ],
          formula: 'full jitter: sleep = random(0, min(cap, base × 2^attempt))\nretry amplification = (attempts per layer)^layers   e.g. 4³ = 64\nretry: timeouts, 5xx, 429 (honor Retry-After), only if idempotent\ndo not retry: 400, 401, 403, 404, validation errors',
          takeaway: 'Jitter avoids waves; one retrying layer avoids amplification.',
        },
        example: {
          body: [
            'Placing an order in Spring Boot. The order row and the outbox event commit together or not at all. A relay publishes the event and marks it sent; it may publish twice after a crash, so consumers dedupe on the event id.',
            'Downstream, an orchestrator runs the saga: charge payment (with an idempotency key), reserve stock, book a courier. If no courier is available, it releases the stock and refunds the payment, and marks the order failed. Each step and compensation must itself be idempotent, because the orchestrator may retry them.',
          ],
          code: `@Transactional
public Order placeOrder(String userId, CreateOrder req) {
  Order order = orders.save(Order.from(userId, req));  // business row
  outbox.save(new OutboxEvent(
      UUID.randomUUID(),            // event id for consumer dedupe
      "OrderPlaced",
      order.getId(),
      toJson(order)));              // same transaction as the order
  return order;                     // both rows commit, or neither
}
// A separate relay (poller or CDC on the WAL) publishes unsent
// outbox rows to Kafka and marks them sent. Delivery is
// at-least-once, so every consumer must be idempotent.`,
          takeaway: 'Never write to the database and the broker as two separate steps.',
          task: {
            title: 'Place an order and announce it',
            problem: 'Save a new order and make sure an OrderPlaced event is published for it: never lost after the order saves, and never sent for an order that did not save.',
            result: 'The order row and its OrderPlaced outbox row both commit, or neither does.',
          },
        },
      },
      checks: [
        {
          id: 'sd-reliable-writes-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What problem does the transactional outbox pattern solve?',
          options: [
            { text: 'A database write and a message publish that must both happen, where a crash between them would leave them out of sync', correct: true, why: 'Writing the event in the same database transaction makes the pair atomic; the relay then publishes it reliably.' },
            { text: 'Slow database queries', why: 'The outbox does not speed up queries; it is about consistency between the database and the message broker.' },
            { text: 'Messages arriving out of order', why: 'Ordering depends on how the relay and broker partition events. The outbox addresses lost or phantom events, not ordering.' },
          ],
        },
        {
          id: 'sd-reliable-writes-q2',
          kind: 'multi',
          level: 2,
          prompt: 'Your client calls an idempotent endpoint. Which responses should it retry with backoff? Select all that apply.',
          options: [
            { text: '503 Service Unavailable', correct: true, why: 'A transient server-side condition; a later attempt may succeed.' },
            { text: 'A timeout with no response', correct: true, why: 'The outcome is unknown, and because the endpoint is idempotent a retry is safe.' },
            { text: '429 Too Many Requests with Retry-After', correct: true, why: 'Retry, but wait at least as long as the server asks.' },
            { text: '400 Bad Request', why: 'The request itself is invalid; sending it again will fail the same way.' },
            { text: '403 Forbidden', why: 'A permission problem does not fix itself between attempts.' },
          ],
        },
        {
          id: 'sd-reliable-writes-q3',
          kind: 'choice',
          level: 2,
          prompt: 'After a 30-second outage, thousands of clients retry with pure exponential backoff (1 s, 2 s, 4 s ...) and the service falls over again at each step. What is missing?',
          options: [
            { text: 'Jitter, so retries spread randomly instead of arriving in synchronized waves', correct: true, why: 'Clients that failed together back off by the same amounts and return together. Random jitter breaks the synchronization.' },
            { text: 'Shorter backoff intervals', why: 'Retrying sooner makes the waves arrive faster and hit harder.' },
            { text: 'More retries per client', why: 'More attempts add more load to a service that is already struggling.' },
          ],
        },
        {
          id: 'sd-reliable-writes-q4',
          kind: 'choice',
          level: 3,
          prompt: 'In an order saga, payment was charged and stock reserved, then courier booking fails permanently. What happens?',
          options: [
            { text: 'The orchestrator runs compensations in reverse: release the stock, refund the payment, mark the order failed', correct: true, why: 'Sagas have no global rollback. Each completed step has a compensating action that semantically undoes it.' },
            { text: 'The database rolls back all three services automatically', why: 'Each service committed its own local transaction. Nothing spans them unless you use 2PC, which sagas deliberately avoid.' },
            { text: 'Retry courier booking forever', why: 'A permanent failure will not succeed. Retry transient errors a bounded number of times, then compensate.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'sd-blocks-q1',
      kind: 'choice',
      level: 2,
      prompt: 'A sliding-window-counter limiter allows 100 requests per minute. The previous minute had 80 requests; the current minute has 30 so far, and you are 25% into it. Does the next request pass?',
      options: [
        { text: 'Yes: the estimate is 80 × 0.75 + 30 = 90, under 100', correct: true, why: 'The previous window still overlaps 75% of the sliding minute, so it contributes 60, plus 30 current.' },
        { text: 'No: 80 + 30 = 110 exceeds 100', why: 'That ignores the weighting. Only the overlapping part of the previous window counts.' },
        { text: 'Yes: only the current window\'s 30 count', why: 'That is a fixed window, which is the edge-burst problem sliding windows exist to fix.' },
      ],
    },
    {
      id: 'sd-blocks-q2',
      kind: 'choice',
      level: 3,
      prompt: 'A product catalog serves global users. Reads are about 1,000× writes, updates happen a few times a day, and the requirement is under 50 ms p99 everywhere. The database is in one US region. What do you design?',
      options: [
        { text: 'Cache API responses at the CDN edge with a short TTL (plus purge or versioning on update), backed by a regional Redis cache', correct: true, why: 'A transatlantic or transpacific round trip alone is 70-150 ms, so only edge-served responses can meet 50 ms worldwide. Rare updates make edge caching safe.' },
        { text: 'Add read replicas in the US region', why: 'Replicas add capacity but leave the cross-ocean round trip, which already exceeds 50 ms.' },
        { text: 'Shard the database', why: 'Sharding addresses write and storage limits, neither of which is the problem.' },
        { text: 'Use a write-back cache', why: 'It speeds up writes, which are rare here, and adds data-loss risk.' },
      ],
    },
    {
      id: 'sd-blocks-q3',
      kind: 'multi',
      level: 3,
      prompt: 'A payment consumer reads ChargeRequested events from Kafka (at-least-once) and calls a card processor. Customers occasionally get charged twice. Which changes fix it? Select all that apply.',
      options: [
        { text: 'Pass a stable idempotency key (for example the payment id) to the processor', correct: true, why: 'If the same event is processed twice, the processor recognizes the key and does not charge again.' },
        { text: 'Record processed event ids in a table with a unique constraint and skip repeats', correct: true, why: 'Consumer-side dedupe turns at-least-once delivery into effectively-once processing.' },
        { text: 'Commit the Kafka offset before calling the processor', why: 'That switches to at-most-once: no duplicates, but a crash after committing loses the charge entirely.' },
        { text: 'Add more partitions', why: 'Partitions affect parallelism, not duplicate delivery.' },
      ],
    },
    {
      id: 'sd-blocks-q4',
      kind: 'multi',
      level: 2,
      prompt: 'Which statements about Kafka and SQS are true? Select all that apply.',
      options: [
        { text: 'Kafka keeps messages for a retention period, so consumers can replay from an earlier offset', correct: true, why: 'Reading does not delete. Each group tracks its own offset and can rewind.' },
        { text: 'SQS has built-in dead-letter queues configured with a redrive policy and maxReceiveCount', correct: true, why: 'After a message is received too many times without being deleted, SQS moves it to the DLQ.' },
        { text: 'SQS FIFO queues preserve order within a message group', correct: true, why: 'Ordering is per message group id; different groups can be processed in parallel.' },
        { text: 'Kafka guarantees global ordering across all partitions of a topic', why: 'Ordering holds only within a partition. Use a key to keep related events in one partition.' },
        { text: 'A standard SQS queue delivers each message exactly once', why: 'Standard queues are at-least-once with best-effort ordering, so consumers must handle duplicates.' },
      ],
    },
  ],
};
