import type { Unit } from '../../types.ts';

export const sdClassics: Unit = {
  id: 'sd-classics',
  track: 'system-design',
  title: 'Classic design walkthroughs',
  icon: 'CD',
  blurb: 'Guided walkthroughs of the most-asked prompts: requirements, entities, API, high-level design, two deep dives, and what mid-level must deliver.',
  concepts: [
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-design-url-shortener',
      title: 'Design a URL shortener (Bitly)',
      hook: 'A read-heavy key-value lookup whose interesting parts are generating short unique codes and serving redirects fast.',
      explain: {
        story: {
          body: [
            'Underneath, a URL shortener is one dictionary: short code to long URL. Everything else is about keeping that dictionary unique, fast to read and large.',
            'Functional requirements: create a short URL from a long one (optional custom alias and expiration), and redirect anyone who opens the short URL. Leave analytics and accounts out unless the interviewer wants them. Non-functional: codes are unique; redirects are fast (under about 100 ms p99); redirects favor availability over strict consistency; assume around 1 billion stored links and 100 million daily users.',
            'Core entities: ShortUrl (code, longUrl, createdAt, expiresAt, creatorId) and User if accounts exist. The design splits into a write path that mints codes and a heavily cached read path.',
          ],
          takeaway: 'One dictionary; the work is unique codes and fast reads.',
        },
        visual: {
          body: [
            'Draw the API first, then two paths. The write path goes through a service that gets a unique number from a counter, encodes it in base62 and inserts it with the code as the primary key.',
            'The read path goes CDN or edge, then read service, then Redis cache, and only on a miss to the database. Reads outnumber writes by orders of magnitude, so the read path is where caching pays off.',
          ],
          code: `POST /urls   { longUrl, customAlias?, expiresAt? }  -> 201 { shortUrl }
GET  /{code}                                     -> 302 Location: longUrl

write path
client ─► [LB] ─► [Write svc] ── next ID range ──► [Redis INCRBY counter]
                      │ base62(id) -> code
                      ▼
               [DB: urls(code PK, long_url, expires_at, creator_id)]
                      ▲ miss
read path             │
client ─► [CDN/edge] ─► [LB] ─► [Read svc] ─► [Redis cache: code -> url]
          302 + Location`,
          takeaway: 'Counter + base62 on writes; cache in front of the DB on reads.',
        },
        math: {
          body: [
            '1 billion links × about 500 bytes ≈ 500 GB, which one well-provisioned database can hold; you replicate for read throughput and availability rather than for size. Assume 1 billion redirects a day ≈ 11,600 per second on average, with peaks several times higher, against roughly 1 new link per thousand redirects.',
            'Code length: 62^6 ≈ 5.7 × 10^10 and 62^7 ≈ 3.5 × 10^12, so 7 base62 characters cover a billion links with huge headroom. Random codes still collide: by the birthday bound, collisions appear after about √(3.5 × 10^12) ≈ 1.9 million codes, so random or hashed schemes must check and retry.',
          ],
          formula: '62^6 ≈ 5.7 × 10^10    62^7 ≈ 3.5 × 10^12\n1B redirects/day ÷ 86,400 ≈ 11,600/s average\nstorage ≈ 1B × 500 B ≈ 500 GB',
          takeaway: '7 characters is plenty; random codes still need collision checks.',
        },
        example: {
          body: [
            'Deep dive 1, unique codes. Hashing the long URL and keeping 7 characters collides, so you must detect and re-salt. Random codes need an insert with a unique constraint and a retry. A global counter encoded in base62 never collides; to avoid a round trip per link, each write server reserves a block of 1,000 values with INCRBY. Sequential codes are guessable, which you can soften by scrambling the counter with a reversible permutation.',
            'Deep dive 2, fast redirects. Put a Redis cache in front of the database (hot links follow a power law, so a modest cache hits most traffic) and let a CDN serve the hottest codes. Choose 302 over 301: a 301 is cached by browsers, which saves load but means you cannot change or expire the link or count clicks. Check expiresAt on read and clean up expired rows in a background job.',
            'Mid-level must deliver: clear requirements, the two endpoints, a schema with code as the primary key, a working design with database and cache, and one code-generation scheme with its collision story.',
            'What impresses: numbers that justify 7 characters, counter batching, the 301 versus 302 trade-off, custom aliases sharing the same unique index, and abuse controls (rate limit link creation, scan for malicious URLs).',
          ],
          takeaway: 'Pick a collision-free code scheme, cache the read path, and explain 302.',
        },
      },
      checks: [
        {
          id: 'sd-design-url-shortener-q1',
          kind: 'choice',
          level: 2,
          prompt: 'Product wants click analytics on every redirect. Which redirect status should the shortener return?',
          options: [
            { text: '302 Found, so every click comes back through your servers', correct: true, why: 'A temporary redirect is not cached permanently by browsers, so each click is visible to you and the link can still change or expire.' },
            { text: '301 Moved Permanently, because it is faster', why: 'Browsers cache a 301, so repeat clicks skip your servers entirely and you lose the analytics product asked for.' },
            { text: '200 with the long page proxied through your servers', why: 'Proxying whole pages adds latency, bandwidth and security risk for no benefit. A redirect is the right tool.' },
          ],
        },
        {
          id: 'sd-design-url-shortener-q2',
          kind: 'choice',
          level: 2,
          prompt: "You proposed MD5(longUrl) and keeping the first 7 characters. The interviewer asks: 'What breaks?'",
          options: [
            { text: 'Different URLs can share the same 7-character prefix, so you must detect the collision on insert and retry with a salt', correct: true, why: 'Truncating a hash throws away most of its bits. Collisions are rare per insert but certain at scale, so you need a unique constraint and a retry.' },
            { text: 'MD5 is too slow to compute per request', why: 'MD5 is very fast. Speed is not the issue; truncation collisions are.' },
            { text: 'Nothing; MD5 output is unique', why: 'Even full hashes can collide, and 7 base62 characters is only about 42 bits.' },
          ],
        },
        {
          id: 'sd-design-url-shortener-q3',
          kind: 'choice',
          level: 3,
          prompt: "The interviewer says: 'Your Redis counter is a single point of failure and a hot spot.' Best response?",
          options: [
            { text: 'Each write server reserves ranges of 1,000 IDs at a time, and the high-water mark is persisted, so a restart resumes above it; codes may skip but never repeat', correct: true, why: 'Batching cuts counter traffic by 1,000× and lets servers keep minting during a brief counter outage. Skipped values are harmless.' },
            { text: 'Switch to random codes with no uniqueness check', why: 'That trades a solvable availability issue for silent collisions that send users to the wrong page.' },
            { text: 'Add a second Redis counter and alternate between them', why: 'Two independent counters hand out the same numbers unless you partition them (odd and even), and you still need persistence.' },
          ],
        },
        {
          id: 'sd-design-url-shortener-q4',
          kind: 'choice',
          level: 1,
          prompt: 'About how many distinct 7-character base62 codes exist?',
          options: [
            { text: 'About 3.5 trillion', correct: true, why: '62^7 ≈ 3.52 × 10^12. Plenty for billions of links.' },
            { text: 'About 57 billion', why: 'That is 62^6, the 6-character space.' },
            { text: 'About 78 billion', why: 'That is roughly 36^7, which counts only lowercase letters and digits.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'sd-design-url-shortener-r1',
          prompt: 'Design a URL shortener. Give me your first 5 minutes: requirements and API.',
          seconds: 180,
          outline: [
            'Core functional requirements (shorten, redirect) plus optional ones and what is out of scope',
            'Non-functional: unique codes, low-latency redirects, availability over consistency for reads',
            'Scale assumptions and the read-heavy ratio, and what that implies (caching)',
            'Core entities: ShortUrl, User',
            'POST /urls with body; user from the auth token, not the body',
            'GET /{code} with a redirect, and why 302 rather than 301',
            'Check in with the interviewer before moving to the high-level design',
          ],
          model:
            "Before I draw anything, let me pin down scope. Functionally, the core is two things: a user submits a long URL and gets back a short one, and anyone who opens the short URL is redirected to the original. I'll support custom aliases and expiration in the API as nice-to-haves, and leave analytics and user accounts out unless you want them. Does that match what you had in mind?\n\nNon-functional: codes must be unique, so two long URLs never share one. Redirects should be fast, say under 100 milliseconds at p99, because they sit in front of every click. This is extremely read-heavy, probably around a thousand redirects per link created, so I'll design the read path around caching. For redirects I'd favor availability over strict consistency: if a brand-new link takes a second to be readable everywhere, that's fine. I'll assume about a billion stored links and 100 million daily users, which tells me 7 base62 characters, about 3.5 trillion codes, is plenty.\n\nEntities are simple: a ShortUrl with the code, the long URL, created-at, an optional expiry and the creator, plus a User if we add accounts.\n\nAPI: POST /urls with longUrl and optional customAlias and expiresAt, returning 201 with the short URL. If we have accounts, the user comes from the auth token, never the body. Then GET /{code}, which returns a redirect with a Location header. I'd use 302 rather than 301: a 301 is cached by browsers, which saves load but means we can't change or expire the link or count clicks later.\n\nWith that, I'd like to sketch the high-level design: a write path that generates codes and a cached read path.",
          pitfalls: [
            'Jumping into hashing schemes before stating requirements',
            'Spending minutes on estimates that do not change the design',
            'Taking the user ID from the request body instead of the auth token',
          ],
          followUps: ['How do you generate the code without collisions?', 'One link goes viral at 200k redirects per second. What happens?', 'How do you expire links?'],
        },
      ],
      minutes: 22,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-design-rate-limiter',
      title: 'Design a distributed rate limiter',
      hook: 'A shared counter per client, checked on every request, that must be atomic, fast and safe to lose.',
      explain: {
        story: {
          body: [
            'A rate limiter is a bouncer counting entries per person. With one door it is easy; with fifty doors (gateway instances) the bouncers must share one count, and checking it cannot slow the line.',
            'Functional requirements: identify the client (user ID when authenticated, otherwise API key or IP), apply configurable rules such as 100 requests per minute per user per endpoint, and reject excess requests with 429 plus headers for remaining quota and Retry-After. Non-functional: add only a few milliseconds per request, work across many gateway instances, handle about 1 million requests per second, and stay available, which forces a fail-open or fail-closed decision.',
            'Entities: Rule (scope, endpoint, limit, window), the client identity, and per-client limiter state. For a token bucket that state is just a token count and a last-refill timestamp.',
          ],
          takeaway: 'Shared state, atomic updates, tiny latency budget, explicit failure policy.',
        },
        visual: {
          body: [
            'Place the limiter as middleware in the API gateway. On each request it runs one atomic script against a Redis cluster sharded by client key, then either forwards the request or returns 429.',
            'Rules live in a config store and are cached in every gateway, so the hot path makes exactly one Redis call.',
          ],
          code: `internal: isAllowed(clientKey, ruleId) -> { allowed, remaining, retryAfterSec }
external: 429 Too Many Requests
          X-RateLimit-Limit: 100   X-RateLimit-Remaining: 0   Retry-After: 12

client ─► [API gateway + limiter middleware] ── allowed ──► [backend services]
                  │  EVALSHA token_bucket(key, capacity, rate, now)
                  ▼
        [Redis cluster, sharded by client key]
                  ▲
        [Rules config (DB or etcd), cached in each gateway]`,
          takeaway: 'One atomic Redis call per request, rules cached locally.',
        },
        math: {
          body: [
            'Fixed window counts per calendar minute; a client can send the full limit at the end of one window and again at the start of the next, up to 2× the limit in a few seconds. Sliding window log stores every timestamp: exact but memory-heavy. Sliding window counter blends the previous and current window. Token bucket refills at rate r up to capacity C: bursts up to C, long-run rate r.',
            'State is small: 10 million active clients × about 100 bytes (key, two fields, overhead) ≈ 1 GB. Throughput is the constraint: a single Redis node handles on the order of 100,000 simple operations per second, so 1 million checks per second needs a cluster of 10 or more shards keyed by client.',
          ],
          formula: 'token bucket: tokens = min(C, tokens + r × (now − last)); allow if tokens ≥ 1, then tokens −= 1\nsliding window counter: estimate = prev × (1 − elapsed/window) + current\nfixed window worst case: ≈ 2 × limit around a window boundary',
          takeaway: 'Token bucket for bursts plus average rate; shard Redis for throughput.',
        },
        example: {
          body: [
            'Deep dive 1, races. Two gateways each read tokens = 1, both allow, both write 0: the client got two requests through. Do read, refill and decrement in one Lua script, which Redis runs atomically. For a fixed window, INCR plus EXPIRE is already atomic enough.',
            'Deep dive 2, availability and latency. If Redis is unreachable, fail open for ordinary APIs so the limiter never causes an outage, and fall back to a coarse in-memory limit per gateway; fail closed for abuse-sensitive endpoints such as login or one-time passcodes. Keep Redis in the same region, reuse connections, and for a single huge client consider local pre-counting to avoid a hot key.',
            'Mid-level must deliver: where the limiter sits, the client identity, one algorithm explained correctly, Redis as shared state, and 429 semantics.',
            'What impresses: the atomicity bug and Lua fix, an explicit fail-open versus fail-closed policy per endpoint, algorithm trade-offs with the fixed-window boundary burst, and sharding numbers.',
          ],
          takeaway: 'Atomic script for correctness, fail-open policy for availability.',
        },
      },
      checks: [
        {
          id: 'sd-design-rate-limiter-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which algorithm allows short bursts up to a fixed size while enforcing an average rate over time?',
          options: [
            { text: 'Token bucket', correct: true, why: 'The bucket capacity sets the burst size and the refill rate sets the long-run average.' },
            { text: 'Fixed window counter', why: 'It allows uncontrolled bursts at window boundaries rather than a configured burst size.' },
            { text: 'Sliding window log', why: 'It enforces an exact count per rolling window and has no separate burst parameter.' },
          ],
        },
        {
          id: 'sd-design-rate-limiter-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Your limiter does GET tokens, decides in Java, then SET tokens. Under load, clients exceed their limits. Why, and what is the fix?',
          options: [
            { text: 'Two gateways read the same value before either writes; move read-refill-decrement into one Lua script that Redis runs atomically', correct: true, why: 'Check-then-act across a network is a race. Redis executes a Lua script without interleaving other commands.' },
            { text: 'Redis is losing writes; enable persistence', why: 'Persistence protects against restarts, not interleaved reads and writes from two clients.' },
            { text: 'The TTL on the key is too short', why: 'TTL controls cleanup. The over-limit traffic comes from the race between GET and SET.' },
          ],
        },
        {
          id: 'sd-design-rate-limiter-q3',
          kind: 'choice',
          level: 3,
          prompt: 'The Redis cluster behind your limiter becomes unreachable. What should the limiter do for the public product-catalog API?',
          options: [
            { text: 'Fail open, applying a coarse in-memory limit per gateway instance until Redis returns', correct: true, why: 'The limiter exists to protect the service, not to become the outage. A local fallback still blunts abuse.' },
            { text: 'Fail closed and return 429 to everyone', why: 'That turns a limiter outage into a full product outage for every customer.' },
            { text: 'Block each request until Redis comes back', why: 'Requests pile up, threads exhaust, and the gateway itself falls over.' },
          ],
        },
        {
          id: 'sd-design-rate-limiter-q4',
          kind: 'choice',
          level: 2,
          prompt: 'With a fixed one-minute window and a limit of 100, a client sends 100 requests in the last second of one window and 100 in the first second of the next. What happened, and what fixes it?',
          options: [
            { text: '200 requests got through in about two seconds; a sliding window counter or token bucket smooths this', correct: true, why: 'Fixed windows reset abruptly. Sliding windows weight the previous window, and token buckets cap bursts at the bucket size.' },
            { text: 'The second batch is rejected because the limiter remembers the first', why: 'A fixed window forgets everything when the window resets, which is exactly the flaw.' },
            { text: 'Nothing unusual; 100 per minute was respected', why: 'Per calendar window, yes, but the client sent 2× the limit in a two-second span.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'sd-design-rate-limiter-r1',
          prompt: 'Design a distributed rate limiter. Give me your first 5 minutes: requirements, where it lives, and its interface.',
          seconds: 180,
          outline: [
            'Clarify: server-side limiter protecting our APIs, placed in the API gateway',
            'Functional: client identity, configurable rules, 429 with headers',
            'Non-functional: few ms of added latency, works across many gateways, scale, availability',
            'Failure policy: fail open for normal APIs, closed for abuse-sensitive ones',
            'Entities: Rule, client identity, per-client state',
            'Interface: internal isAllowed contract plus the external 429 and headers',
            'Name the algorithm you lean toward and why, then move to the design',
          ],
          model:
            "Let me clarify what kind of limiter this is. I'll assume a server-side limiter that protects our APIs and sits in the API gateway, rather than a client-side throttle. Functionally: identify the client, by user ID when authenticated, otherwise API key or IP; apply configurable rules like 100 requests per minute per user per endpoint; and when a client is over the limit, reject with 429 and headers that tell them their remaining quota and when to retry.\n\nNon-functional: it sits on every request, so it can only add a few milliseconds. It has to work across many gateway instances, so the counts live in a shared store, not in each server's memory. I'll aim for about a million requests per second. And it must be highly available, which forces a decision: if the limiter's store is down, I'd fail open for normal APIs so the limiter never causes an outage, and fail closed for abuse-sensitive endpoints like login. A small inaccuracy, a few extra requests at the edges, is acceptable.\n\nEntities: a Rule, meaning who it applies to, the endpoint, the limit and the window; the client identity; and per-client state, which for a token bucket is just a token count and the last refill time.\n\nInterface: it's middleware, so the main contract is internal: isAllowed of client key and rule ID, returning allowed, remaining and retry-after. Clients only see the 429 and the rate-limit headers. Rules are managed through an admin API and cached in each gateway.\n\nI'd lean toward a token bucket because it allows short bursts while enforcing an average rate, and its state is two numbers per client, kept in Redis and updated atomically with a Lua script. Shall I draw that?",
          pitfalls: [
            'Never deciding what happens when Redis is down',
            'Keeping counters in each server\'s memory without addressing multiple instances',
            'Listing every algorithm without choosing one',
          ],
          followUps: ['Two gateways race on the same key. How do you stop over-admitting?', 'How would you limit per tenant and per endpoint at the same time?', 'How do you change rules without a deploy?'],
        },
      ],
      minutes: 20,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-design-news-feed',
      title: 'Design a news feed (Facebook, X)',
      hook: 'Precompute feeds on write or assemble them on read, and handle the celebrity accounts that break either choice.',
      explain: {
        story: {
          body: [
            'A feed is a merged, time-sorted list of posts from everyone you follow. You can do the merging when someone posts (fan-out on write: drop the post into each follower\'s mailbox) or when someone opens the app (fan-out on read: walk to each friend\'s house and collect their latest posts).',
            'Functional requirements: create posts, follow users, and view a reverse-chronological feed with pagination. Non-functional: feed loads in under about 500 ms; eventual consistency is fine (a post may take up to a minute to appear); highly available; about 500 million daily users, a few hundred follows each, and some accounts with tens of millions of followers.',
            'Entities: User, Follow (follower, followee), Post, and Feed, a precomputed list of post IDs per user. The follower skew is what you design around.',
          ],
          takeaway: 'Mailboxes (write-time) versus gathering (read-time); celebrities break pure mailboxes.',
        },
        visual: {
          body: [
            'Write path: the post service stores the post and emits an event; fan-out workers look up the author\'s followers and push the post ID into each follower\'s feed list in Redis.',
            'Read path: the feed service reads the user\'s cached ID list, merges in recent posts from any celebrities they follow, then hydrates IDs into full posts from a post cache.',
          ],
          code: `POST /posts { content }                    -> 201 { postId }
PUT  /users/{id}/followers                 -> 204   (follower from auth token)
GET  /feed?cursor={lastPostId}&limit=20    -> { posts[], nextCursor }

write path
client ─► [Post svc] ─► [Posts DB]
              └─► [Kafka: post-created] ─► [Fan-out workers]
                         followers from [Follow DB / graph cache]
                                   ▼
                  [Feed cache: Redis list per user, ~500 post IDs]
read path
client ─► [Feed svc] ─► feed cache IDs + celebrity posts (pulled at read)
                    ─► [Post cache] hydrate IDs into posts`,
          takeaway: 'Push IDs to feed lists; pull celebrity posts at read; hydrate from a post cache.',
        },
        math: {
          body: [
            '500 million daily users posting 0.2 times a day is 100 million posts a day ≈ 1,160 posts per second. With 500 followers on average, fan-out on write is about 580,000 feed-list inserts per second.',
            'One post from a 100-million-follower account is 100 million inserts by itself, minutes of work for the fan-out fleet, mostly for followers who will not open the app today. Storing 500 post IDs × 8 bytes for 500 million users is about 2 TB, so you keep precomputed feeds only for recently active users and rebuild on demand for others.',
          ],
          formula: '100M posts/day ÷ 86,400 ≈ 1,160 posts/s\n× 500 followers ≈ 580,000 inserts/s (fan-out on write)\n500M users × 500 IDs × 8 B ≈ 2 TB of feed cache',
          takeaway: 'Average fan-out is fine; the follower skew is what hurts.',
        },
        example: {
          body: [
            'Deep dive 1, celebrities. Use a hybrid: fan out on write for normal accounts, but above a follower threshold (say 1 million) skip fan-out and store the post only in the author\'s recent-posts cache. At read time the feed service merges the user\'s precomputed list with recent posts from the few celebrities they follow. Also skip fan-out to inactive users and rebuild their feed if they return.',
            'Deep dive 2, pagination and freshness. Use a cursor (the last post ID seen; Snowflake IDs sort by time) instead of an offset, because new posts arriving at the top shift offsets and cause duplicates or skips. Store only IDs in feed lists and hydrate from a post cache, so edits and deletes apply in one place.',
            'Mid-level must deliver: the three endpoints, the schemas, a working design (even pure fan-out on read with an index on author and time), and a clear explanation of fan-out on write versus read when asked.',
            'What impresses: the hybrid with a threshold and numbers, skipping inactive users, cursor pagination tied to time-sortable IDs, and ranking described as a later stage over a candidate list.',
          ],
          takeaway: 'Hybrid fan-out, cursor pagination, IDs not bodies.',
        },
      },
      checks: [
        {
          id: 'sd-design-news-feed-q1',
          kind: 'choice',
          level: 2,
          prompt: 'What is the main weakness of pure fan-out on write?',
          options: [
            { text: 'A post from an account with millions of followers triggers millions of writes, most for users who will not read them soon', correct: true, why: 'Write amplification scales with follower count, and follower counts are extremely skewed.' },
            { text: 'Feed reads become slow', why: 'Reads are the strength of fan-out on write: the feed is precomputed.' },
            { text: 'Posts can never be deleted', why: 'Deletes are handled by hydrating from a post store that knows a post is gone.' },
          ],
        },
        {
          id: 'sd-design-news-feed-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Why use a cursor (last post ID seen) instead of ?offset=40 for feed pagination?',
          options: [
            { text: 'New posts at the top shift every offset, so offset paging shows duplicates or skips posts while the user scrolls', correct: true, why: 'A cursor anchors on a specific post, so inserts above it do not change what comes next.' },
            { text: 'Offsets are not supported by Redis', why: 'Redis supports range reads by index. The issue is correctness under inserts.' },
            { text: 'Cursors make the response smaller', why: 'Response size is the same. The benefit is stable pagination.' },
          ],
        },
        {
          id: 'sd-design-news-feed-q3',
          kind: 'choice',
          level: 3,
          prompt: "Interviewer: 'In your hybrid design, an account with 80 million followers posts. Walk me through it.'",
          options: [
            { text: 'The post is stored and added to that author\'s recent-posts cache only; when a follower loads the feed, the service merges those recent celebrity posts with the follower\'s precomputed list', correct: true, why: 'This skips 80 million writes and costs each reader a small merge across the handful of celebrities they follow.' },
            { text: 'Fan-out workers write it to all 80 million feeds, just with more workers', why: 'That is the pure fan-out-on-write cost the hybrid exists to avoid.' },
            { text: 'Followers do not see it until they visit the author\'s profile', why: 'That breaks the core functional requirement that followed posts appear in the feed.' },
          ],
        },
        {
          id: 'sd-design-news-feed-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Should the per-user feed cache store full post bodies or only post IDs?',
          options: [
            { text: 'Only IDs, hydrated from a separate post cache', correct: true, why: 'IDs are 8 bytes, so feeds stay small, and an edit or delete updates one post record instead of millions of feed copies.' },
            { text: 'Full bodies, so reads need no second lookup', why: 'Memory grows by the post size times the follower count, and every edit must touch millions of copies.' },
            { text: 'Neither; recompute everything per request', why: 'That is pure fan-out on read, which is slow for users following many accounts.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'sd-design-news-feed-r1',
          prompt: 'Design a news feed like Facebook\'s. Give me your first 5 minutes: requirements, entities and API.',
          seconds: 180,
          outline: [
            'Functional: post, follow, view a reverse-chronological feed; ranking and comments out of scope',
            'Non-functional: fast feed load, eventual consistency acceptable, high availability',
            'Scale, and call out the follower skew (celebrities) as the design driver',
            'Entities: User, Follow, Post, Feed',
            'API: POST /posts, follow endpoint with the user from the token, GET /feed with a cursor',
            'Explain cursor over offset pagination',
            'Preview the fan-out on write versus read decision',
          ],
          model:
            "Let me scope it first. Functionally: users can create posts, follow other users, and view a feed of posts from the people they follow, newest first, with infinite scroll. I'll leave likes, comments and ML ranking out unless you'd like them; ranking can plug in later as a stage on top of the candidate list.\n\nNon-functional: the feed should load fast, say under 500 milliseconds at p99. Eventual consistency is fine: if a new post takes up to a minute to show up for followers, nobody is hurt. It should be highly available. For scale I'll assume about 500 million daily users with a few hundred follows each, and, importantly, some accounts with tens of millions of followers. That skew is what I'll design around.\n\nCore entities: User; Follow, which is a follower and followee pair; Post; and Feed, a precomputed list of post IDs per user.\n\nAPI: POST /posts with the content, returning the post ID. PUT /users/{id}/followers to follow someone, with the follower taken from the auth token. And GET /feed with a cursor and a limit, returning a page of posts and the next cursor. I'm using a cursor, the ID of the last post seen, rather than an offset, because new posts arriving at the top would shift offsets and cause duplicates or skipped posts while scrolling.\n\nThe key decision in the high-level design is fan-out on write versus on read. I'll start with fan-out on write for normal accounts and come back to celebrities in the deep dive. Okay to move on?",
          pitfalls: [
            'Designing ranking and ML before the basic feed works',
            'Offset pagination without noticing the shifting-feed problem',
            'Ignoring the celebrity problem until the interviewer raises it',
          ],
          followUps: ['What happens when someone with 100 million followers posts?', 'How do you handle a deleted post that is already in feeds?', 'A user follows 5,000 accounts. Does your read path still work?'],
        },
      ],
      minutes: 22,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-design-chat',
      title: 'Design a chat app (WhatsApp, Messenger)',
      hook: 'Hold a live connection to every online user, persist each message before acknowledging it, and deliver to offline devices later.',
      explain: {
        story: {
          body: [
            'Chat is a post office with a phone line to every customer who is home. When a letter arrives, you first file a copy (persist), then ring the recipient if they are home (push over their open connection), and otherwise keep it in their box until they come back (inbox plus a push notification).',
            'Functional requirements: one-to-one and group chats (groups capped around 100 members), real-time send and receive, and receiving messages sent while offline. Read receipts, presence and media are extensions. Non-functional: under about 500 ms delivery for online users, no lost messages once the sender sees "sent", consistent per-chat ordering, and scale of about 1 billion users and 20 billion messages a day.',
            'Entities: User, Chat (with participants), Message (chatId, messageId, senderId, body, createdAt), and Client, because one user has several devices and delivery is tracked per device.',
          ],
          takeaway: 'File first, ring if home, keep in the box if not.',
        },
        visual: {
          body: [
            'Clients hold a WebSocket to some chat server. A connection registry maps each user to the server they are on. To deliver, the sender\'s server persists the message, then publishes it to the recipient\'s channel; whichever server holds that connection pushes it down.',
            'Offline recipients keep pending message IDs in an inbox per device and get an APNs or FCM push notification. When they reconnect, they drain the inbox and acknowledge.',
          ],
          code: `WebSocket commands
  -> sendMessage { chatId, clientMsgId, body }   <- ack { messageId }
  <- newMessage  { chatId, messageId, sender, body }  -> delivered { messageId }
REST: GET /chats/{id}/messages?before={messageId}   (history)

Client A ══WS══► [Chat server 1] ── 1. persist ──► [Messages DB: PK chatId, sort messageId]
                       │ 2. lookup B        [Registry: userId -> server (Redis)]
                       │ 3. publish         [Pub/sub: channel per user]
                       ▼
Client B ◄══WS══ [Chat server 7]  4. push, B acks, remove from inbox
offline B: [Inbox: (user, device) -> pending IDs] + push via APNs / FCM`,
          takeaway: 'Persist, look up, publish, push, acknowledge.',
        },
        math: {
          body: [
            '20 billion messages a day ≈ 231,000 per second on average, with peaks perhaps 2 to 3× that. At about 200 bytes per message with metadata, that is roughly 4 TB of new data per day, so the message store is a partitioned database (Cassandra or DynamoDB style) keyed by chatId and sorted by messageId.',
            'If 100 million users are connected at peak and you plan conservatively for about 100,000 WebSocket connections per server, you need on the order of 1,000 chat servers. Connections are long-lived, so the load balancer must support them, and deploys must drain connections gradually.',
          ],
          formula: '20B msgs/day ÷ 86,400 ≈ 231,000 msgs/s\n20B × 200 B ≈ 4 TB/day\n100M concurrent ÷ 100k per server ≈ 1,000 servers',
          takeaway: 'Hundreds of thousands of writes per second and a thousand stateful servers.',
        },
        example: {
          body: [
            'Deep dive 1, delivery and ordering. The client attaches a clientMsgId so a retry after a dropped connection is de-duplicated. The server persists, assigns a time-sortable messageId (Snowflake-style) that defines order within the chat, then acknowledges: that is the "sent" tick. The recipient acknowledges receipt, which clears the inbox entry. At-least-once delivery plus de-duplication by ID gives effectively-once.',
            'Deep dive 2, routing and presence. With the registry plus pub/sub (Redis pub/sub or Kafka), any server can reach any user without knowing the topology. Group messages fan out to each member\'s channel, which is fine at 100 members. Presence uses heartbeats that refresh a key with a TTL of about 30 seconds; push presence changes only to contacts currently viewing the chat, and skip presence for large groups.',
            'Mid-level must deliver: WebSockets and why, persist-before-ack, an offline inbox, a working cross-server routing story, and a message schema keyed by chat.',
            'What impresses: client message IDs for idempotent sends, server-assigned sortable IDs for ordering, per-device delivery state, numbers for connections and throughput, and connection draining during deploys.',
          ],
          takeaway: 'Idempotent send, server-ordered IDs, per-device acks, registry plus pub/sub.',
        },
      },
      checks: [
        {
          id: 'sd-design-chat-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why do chat designs use WebSockets instead of clients polling an HTTP endpoint?',
          options: [
            { text: 'The server must push messages the moment they arrive; one persistent two-way connection does that with low latency and no wasted polls', correct: true, why: 'Polling either adds delay (long intervals) or wastes huge numbers of empty requests (short intervals).' },
            { text: 'HTTP cannot carry text messages', why: 'HTTP carries text fine. The problem is that the server cannot initiate a plain HTTP response.' },
            { text: 'WebSockets guarantee delivery', why: 'WebSockets give a transport. Delivery guarantees come from persistence and acknowledgements you design.' },
          ],
        },
        {
          id: 'sd-design-chat-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A sender\'s phone drops its connection right after sending, reconnects and resends. How do you avoid a duplicate message?',
          options: [
            { text: 'The client generates a clientMsgId once per message; the server de-duplicates on (senderId, clientMsgId)', correct: true, why: 'An idempotency key per message makes retries safe, the same idea as idempotent payment APIs.' },
            { text: 'Never retry; ask the user to resend', why: 'Users would lose messages whenever the network blips, breaking the delivery guarantee.' },
            { text: 'Compare message text against the last message', why: 'People legitimately send the same text twice ("ok", "haha"), so text matching drops real messages.' },
          ],
        },
        {
          id: 'sd-design-chat-q3',
          kind: 'choice',
          level: 3,
          prompt: "Interviewer: 'User A is connected to chat server 1 and messages user B, who is connected to server 7. How does the message reach B?'",
          options: [
            { text: 'Server 1 persists it and publishes to B\'s pub/sub channel; server 7, subscribed for its connected users, pushes it down B\'s socket', correct: true, why: 'A registry or per-user channel decouples servers. Any server can reach any user without a full mesh.' },
            { text: 'Server 1 broadcasts it to all 1,000 chat servers', why: 'Every message would hit every server, multiplying load by the fleet size.' },
            { text: 'B\'s phone polls server 1 for new messages', why: 'That brings back polling and requires every client to know every server.' },
          ],
        },
        {
          id: 'sd-design-chat-q4',
          kind: 'choice',
          level: 2,
          prompt: 'When should the server send the "sent" acknowledgement back to the sender?',
          options: [
            { text: 'After the message is durably written to the message store', correct: true, why: 'Once the sender sees "sent", a server crash must not lose it, so durability comes first.' },
            { text: 'As soon as the WebSocket frame arrives', why: 'A crash before the write would lose a message the sender believes was sent.' },
            { text: 'Only after the recipient reads it', why: 'That is a read receipt, a separate state. Senders need to know quickly that the system has it.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'sd-design-chat-r1',
          prompt: 'Design WhatsApp. Give me your first 5 minutes: requirements and the API between client and server.',
          seconds: 180,
          outline: [
            'Functional: 1:1 and group chats with a size cap, real-time send and receive, offline delivery',
            'Name extensions (receipts, presence, media) and defer them',
            'Non-functional: low latency, no lost messages, per-chat ordering, scale numbers',
            'Entities: User, Chat, Message, Client (per device)',
            'WebSocket for real-time with sendMessage carrying a clientMsgId, plus acks',
            'REST for history with a cursor',
            'Preview the high-level pieces: chat servers, registry, message store',
          ],
          model:
            "Let me nail down scope. Functionally: one-to-one and group chats, with groups capped at around 100 members; sending and receiving messages in real time; and getting messages that arrived while you were offline when you reconnect. Read receipts, presence and media are nice-to-haves I can cover if we have time.\n\nNon-functional: delivery under about half a second for online users. Guaranteed delivery: once the sender sees the sent tick, the message must never be lost. Messages appear in the same order for everyone in a chat. And scale: around a billion users and maybe 20 billion messages a day, which is a couple of hundred thousand messages per second on average.\n\nEntities: User; Chat with its participants; Message with a chat ID, a server-assigned message ID, the sender and the body; and Client, because one user can have several devices and I'll track delivery per device.\n\nAPI: real-time traffic goes over a WebSocket, since the server needs to push to clients. From the client: sendMessage with the chat ID, a client-generated message ID for de-duplication, and the body, answered by an ack carrying the server's message ID. createChat and updating participants are similar commands. From the server: newMessage, which the client acknowledges so we can mark it delivered and clear it from that device's inbox. Older history can be a plain REST call, GET /chats/{id}/messages with a before cursor.\n\nNext I'd draw the chat servers, a registry of which server each user is connected to, and the message store. Does that scope work for you?",
          pitfalls: [
            'Choosing polling without discussing push',
            'Acknowledging messages before persisting them',
            'Forgetting users have multiple devices',
          ],
          followUps: ['How do you guarantee ordering in a group chat?', 'How does presence work without flooding the system?', 'How do you deploy new chat servers without dropping a million connections?'],
        },
      ],
      minutes: 24,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-design-ticketmaster',
      title: 'Design ticket booking (Ticketmaster)',
      hook: 'A read-heavy catalog wrapped around one fiercely contended write: claiming a specific seat without ever selling it twice.',
      explain: {
        story: {
          body: [
            'Picture a box office where everyone sees the same seat chart. A clerk can put a seat on hold for ten minutes while you find your card; if you do not pay in time, the hold lapses and the seat returns. The rule that matters is that two clerks can never hand out the same seat.',
            'Functional requirements: view an event with its seat map, search events, and book (reserve seats, pay, confirm). Non-functional: strong consistency for booking (no double booking); availability and low latency for browsing and search; survive surges where millions arrive for about 50,000 seats; read-heavy, roughly 100 views per booking.',
            'Entities: Event, Venue, Performer, Ticket (one seat for one event, with status AVAILABLE, RESERVED or BOOKED and a reservedUntil time), and Booking (user, tickets, payment, status).',
          ],
          takeaway: 'Strong consistency for the claim, availability for everything else.',
        },
        visual: {
          body: [
            'Browse and search are served from caches and Elasticsearch, fed from Postgres by change data capture. The booking path sits behind a virtual waiting room that admits users at a rate the database can handle.',
            'Reserve is one conditional update per seat. Payment goes through Stripe, and Stripe\'s webhook moves the booking to confirmed and the tickets to BOOKED.',
          ],
          code: `GET  /events/{id}                          -> event, venue, seat availability
GET  /search?q=&date=&city=                -> events[]
POST /bookings { eventId, ticketIds[] }    -> { bookingId, expiresAt }   (reserve)
POST /webhooks/stripe                      -> confirm booking (payment succeeded)

client ─► [CDN] ─► [API gateway] ─► [Event svc]  ─► [Postgres: events, venues, tickets]
                       │           [Search svc] ─► [Elasticsearch] ◄── CDC ── Postgres
                       ▼
              [Virtual waiting room] ── admit N/s ──► [Booking svc]
                                             │ conditional UPDATE tickets (hold 10 min)
                                             ▼
                                   [Stripe] ── webhook ──► BOOKED`,
          takeaway: 'Cache the reads, queue the surge, make the claim one atomic write.',
        },
        math: {
          body: [
            'If 10 million users show up for 50,000 seats, at most 0.5% can succeed. Letting all of them hit the booking database is pointless load; a waiting room admitting a few thousand users per second keeps the database healthy and the experience fair.',
            'Seat-map polling is a hidden read storm: 10 million users refreshing every 5 seconds is 2 million requests per second. Serve availability from a cache and push updates over SSE or WebSockets instead of letting clients poll the database.',
            'The claim itself is one conditional update; the database guarantees that only one transaction changes the row.',
          ],
          formula: "reserve: UPDATE tickets SET status='RESERVED', booking_id=:b, reserved_until=now() + interval '10 minutes'\n         WHERE id=:t AND (status='AVAILABLE' OR (status='RESERVED' AND reserved_until < now()))\n         -- 1 row: the seat is yours; 0 rows: someone else holds it\nconfirm: UPDATE tickets SET status='BOOKED' WHERE id=:t AND booking_id=:b AND status='RESERVED'",
          takeaway: '0.5% can win, so queue the rest and make the claim atomic.',
        },
        example: {
          body: [
            'Deep dive 1, no double booking. Holding a database row lock (SELECT ... FOR UPDATE) during payment fails: payment takes minutes, so locks and connections pile up. The status-plus-expiry conditional update above is simple and lives in one database. A Redis lock per seat with a 10 minute TTL also works and expires on its own, but you now keep two systems consistent, and the database write at confirm must still be the source of truth. If payment succeeds after a hold expired and someone else claimed the seat, confirm changes 0 rows and you refund automatically.',
            'Deep dive 2, surges. A virtual waiting room gives each user a queue position (a Redis sorted set by arrival time) and admits batches; an SSE or WebSocket connection tells them when it is their turn. Event pages come from the CDN and search from Elasticsearch, so the catalog stays fast while booking is throttled.',
            'Mid-level must deliver: the three core flows, a ticket table with status, a reserve-then-confirm flow with expiry, and a correct way to prevent double booking.',
            'What impresses: rejecting long-held locks with a reason, the waiting room with numbers, handling payment after hold expiry, separating consistency needs (strong for claims, eventual for search), and push updates for the seat map.',
          ],
          takeaway: 'Short holds with atomic claims, a waiting room for surges.',
        },
      },
      checks: [
        {
          id: 'sd-design-ticketmaster-q1',
          kind: 'choice',
          level: 2,
          prompt: 'Why not hold a SELECT ... FOR UPDATE row lock on the seat while the user enters payment details?',
          options: [
            { text: 'Payment takes minutes of user think-time; holding locks and connections that long exhausts the pool and blocks other work', correct: true, why: 'Database transactions should be short. Model the hold as data (status plus expiry), not as an open lock.' },
            { text: 'Postgres does not support row locks', why: 'It does. The problem is holding them across minutes of user interaction.' },
            { text: 'Row locks allow double booking', why: 'They would prevent double booking. They just do not scale to long holds.' },
          ],
        },
        {
          id: 'sd-design-ticketmaster-q2',
          kind: 'choice',
          level: 3,
          prompt: 'A user\'s 10 minute hold expires, another user claims the seat, and then the first user\'s payment succeeds. What should the confirm step do?',
          options: [
            { text: 'Its conditional update finds the seat no longer held by this booking (0 rows), so mark the booking failed and refund automatically', correct: true, why: 'The database state is the source of truth. A conditional confirm makes this race safe, and the refund handles the money.' },
            { text: 'Overwrite the second user\'s reservation because payment already succeeded', why: 'That double-books or steals a seat someone else legitimately holds.' },
            { text: 'Ignore it; the race is too rare to matter', why: 'At on-sale scale, rare races happen thousands of times. You need a defined outcome.' },
          ],
        },
        {
          id: 'sd-design-ticketmaster-q3',
          kind: 'choice',
          level: 3,
          prompt: "Interviewer: '10 million users hit Buy at 10:00 AM EST for 50,000 seats. What protects your booking database?'",
          options: [
            { text: 'A virtual waiting room that queues users and admits them at a rate the booking service can handle', correct: true, why: 'Only 0.5% can succeed anyway. Admission control turns an unbounded spike into a steady, fair flow.' },
            { text: 'Autoscale the database to handle 10 million concurrent bookings', why: 'Contention is on the same rows. Adding hardware does not make 10 million users fighting over 50,000 seats cheaper.' },
            { text: 'Cache booking results in the CDN', why: 'Bookings are per-user writes. A CDN cannot absorb them.' },
          ],
        },
        {
          id: 'sd-design-ticketmaster-q4',
          kind: 'multi',
          level: 2,
          prompt: 'Which parts of the system can be eventually consistent? Select all that apply.',
          options: [
            { text: 'Search results', correct: true, why: 'An index a few seconds behind the database is fine for discovery.' },
            { text: 'The seat map shown while browsing', correct: true, why: 'Slight staleness is acceptable because the reserve step does the authoritative check.' },
            { text: 'Event descriptions and venue info', correct: true, why: 'Rarely changing content can be cached at the CDN.' },
            { text: 'The reserve write that claims a seat', why: 'This must be strongly consistent, or two users can buy the same seat.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'sd-design-ticketmaster-r1',
          prompt: 'Design Ticketmaster. Give me your first 5 minutes: requirements, entities and API.',
          seconds: 180,
          outline: [
            'Functional: view event and seats, search, book (reserve, pay, confirm)',
            'Split non-functional needs: strong consistency for booking, availability for browse and search',
            'Surge traffic and the read-heavy ratio',
            'Entities: Event, Venue, Performer, Ticket with status and hold expiry, Booking',
            'API: event, search, reserve returning an expiry, confirm via payment webhook',
            'User from the auth token',
            'Flag the reserve step under contention as the deep dive',
          ],
          model:
            "Let me start with requirements. Functionally: users can view an event with its seat map, search for events by name, date or location, and book tickets, which means picking seats, holding them while paying, and getting a confirmed booking. I'll keep resale, dynamic pricing and admin tools out of scope.\n\nThe non-functional requirements split in two. Booking needs strong consistency: we must never sell the same seat twice. Browsing and search should favor availability and low latency; a seat map that's a second stale is fine because the reserve step does the real check. The system has to survive surges, since a popular on-sale can bring millions of users in the same minute for maybe 50,000 seats. And it's read-heavy, something like a hundred views per booking.\n\nEntities: Event, Venue, Performer; Ticket, which is one seat for one event with a status of available, reserved or booked and a reserved-until time; and Booking, which ties a user to tickets and a payment.\n\nAPI: GET /events/{id} returns the event, venue and seat availability. GET /search with query, date and location filters. Booking is two steps. POST /bookings with the event and ticket IDs reserves the seats and returns a booking ID and an expiry, say ten minutes out. Then the client pays through Stripe, and Stripe's webhook to us confirms the booking and marks the tickets booked. The user always comes from the auth token.\n\nThe hard part is clearly the reserve step under contention, so after the high-level boxes I'd like to go deep there. Sound good?",
          pitfalls: [
            'Treating the whole system as needing strong consistency',
            'Holding a database lock while the user pays',
            'No plan for the on-sale surge',
          ],
          followUps: ['How exactly do you prevent two users reserving the same seat?', 'What happens if payment succeeds after the hold expired?', 'How do you keep the seat map live for millions of viewers?'],
        },
      ],
      minutes: 24,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-design-dropbox',
      title: 'Design file sync (Dropbox, Google Drive)',
      hook: 'Split metadata from bytes, move files as hashed chunks straight to blob storage, and sync devices from a change log.',
      explain: {
        story: {
          body: [
            'Think of a library: the catalog (who owns which book, which edition, where it sits) is small and must be precise, while the books themselves are bulky and live in the stacks. Dropbox keeps metadata in a database and file bytes in blob storage like S3, cut into chunks.',
            'Functional requirements: upload, download, share, and automatic sync across devices. Non-functional: durability first (never lose a file); availability over consistency for most reads (another device seeing a change a few seconds late is fine); files up to about 50 GB with resumable uploads; bandwidth-efficient sync; hundreds of millions of users.',
            'Entities: File (owner, name, folder, current version), FileVersion (ordered list of chunk hashes), Chunk (content hash, size, blob key), Share (file, user, permission), and Device (sync cursor).',
          ],
          takeaway: 'Small precise catalog in a database; bulky chunks in blob storage.',
        },
        visual: {
          body: [
            'Upload is three steps: the client tells the metadata service the chunk hashes, receives presigned URLs for chunks the server lacks, uploads those directly to S3, then commits the new version.',
            'Other devices learn about the change through a notification channel (WebSocket or long-poll) and call the changes endpoint with their cursor, then download only the chunks they do not have.',
          ],
          code: `POST /files/upload-init { name, size, chunkHashes[] } -> { fileId, missing: [{ hash, presignedUrl }] }
PUT  {presignedUrl}   (chunk bytes, directly to S3)
POST /files/{id}/commit { baseVersion, chunkHashes[] } -> { version }
GET  /files/{id}       -> { metadata, chunks: [{ hash, presignedUrl }] }
GET  /changes?cursor=  -> { changes[], nextCursor }

[Sync client] ── hashes ──► [Metadata svc] ─► [Metadata DB: files, versions, chunks, shares]
      │                           │ presigned URLs
      └──── PUT chunks ──────────► [Blob store: S3, key = chunk hash]
[Other devices] ◄── notify ── [Notification svc: WS / long-poll] ◄── commit event`,
          takeaway: 'Bytes bypass your servers; metadata commits make versions visible.',
        },
        math: {
          body: [
            'With 5 MB chunks, a 50 GB file is 10,000 chunks. That matches S3 multipart upload limits (at most 10,000 parts, at least 5 MB per part except the last), so larger files need larger chunks. Dropbox has publicly described using 4 MB blocks.',
            'Editing 1 MB inside a 1 GB file re-uploads one or two chunks (5 to 10 MB) instead of 1 GB. Identical chunks share a hash (SHA-256, 32 bytes), so a chunk already stored, by you or in an earlier version, is never uploaded twice.',
            'Fixed-size chunks have a trap: inserting one byte near the start shifts every later boundary and changes every hash. Content-defined chunking uses a rolling hash to place boundaries where the content matches a pattern, so most chunks survive an insert.',
          ],
          formula: '50 GB ÷ 5 MB = 10,000 chunks   (S3 multipart: ≤ 10,000 parts, ≥ 5 MB each)\nedit 1 MB of 1 GB: upload ≈ 1-2 chunks, not 1 GB\nchunk identity = SHA-256(content)  ⇒ dedup across versions',
          takeaway: 'Chunk hashes give resumable uploads, delta sync and dedup in one idea.',
        },
        example: {
          body: [
            'Deep dive 1, large uploads. Presigned URLs let clients write to S3 directly, so file bytes never pass through your application servers, yet access stays controlled by short-lived signatures. The client hashes chunks first, the server reports which are missing, and the upload resumes from wherever it stopped. The commit creates the new version in one metadata transaction, only after every chunk exists.',
            'Deep dive 2, sync and conflicts. Each device stores a cursor into its user\'s change log; a notification wakes it, it fetches changes since the cursor, and downloads only new chunks. Two devices editing the same base version conflict: the commit carries baseVersion, the second commit fails the version check, and the client saves its copy as a "conflicted copy", the approach Dropbox uses, instead of silently overwriting.',
            'Mid-level must deliver: the metadata versus blob split, chunked upload through presigned URLs, a schema for files and versions, and a basic sync mechanism.',
            'What impresses: resumable and deduplicated uploads by hash, optimistic version checks with conflicted copies, content-defined chunking, and S3 limits used in the numbers.',
          ],
          takeaway: 'Presigned chunk uploads, versioned commits, cursor-based sync.',
        },
      },
      checks: [
        {
          id: 'sd-design-dropbox-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why have clients upload file chunks to S3 through presigned URLs instead of through your API servers?',
          options: [
            { text: 'File bytes skip your servers, so they are not a bandwidth bottleneck, while the short-lived signature still enforces access', correct: true, why: 'Your servers handle small metadata calls; blob storage is built for heavy byte traffic.' },
            { text: 'Presigned URLs encrypt the file automatically', why: 'Encryption is a separate setting (TLS in transit, server-side encryption at rest). Presigning is about delegated, time-limited access.' },
            { text: 'S3 refuses uploads from servers', why: 'Servers can upload to S3. Routing gigabytes through them is just wasteful.' },
          ],
        },
        {
          id: 'sd-design-dropbox-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A user changes a few kilobytes in the middle of a 2 GB video project file. With chunking, what does the client upload?',
          options: [
            { text: 'Only the chunk or chunks whose hash changed, then a commit with the new chunk list', correct: true, why: 'Unchanged chunks keep their hashes and are already stored, so only the changed ones move.' },
            { text: 'The full 2 GB again', why: 'That is what chunking exists to avoid.' },
            { text: 'Nothing until the user closes the file', why: 'Sync timing is a client policy. The question is what moves when it syncs.' },
          ],
        },
        {
          id: 'sd-design-dropbox-q3',
          kind: 'choice',
          level: 3,
          prompt: 'Two offline laptops edit the same file from version 7, then both come online. What should happen?',
          options: [
            { text: 'Both commit with baseVersion 7; the first wins, the second fails the version check and is saved as a conflicted copy', correct: true, why: 'Optimistic concurrency detects the conflict, and keeping both versions loses no work.' },
            { text: 'Last writer wins silently', why: 'One person\'s edits vanish without a trace, a serious failure for a storage product.' },
            { text: 'Merge the bytes automatically', why: 'Generic binary files cannot be merged safely. Only specific formats support merging.' },
          ],
        },
        {
          id: 'sd-design-dropbox-q4',
          kind: 'choice',
          level: 3,
          prompt: "Interviewer: 'You use fixed 4 MB chunks. A user inserts one paragraph at the start of a large text file. What happens to your delta sync?'",
          options: [
            { text: 'Every later boundary shifts, so nearly every chunk hash changes and the whole file re-uploads; content-defined chunking fixes this', correct: true, why: 'Boundaries chosen by a rolling hash over the content move with the data, so only chunks near the edit change.' },
            { text: 'Only the first chunk changes', why: 'Fixed offsets mean every byte after the insert moves into a different chunk position.' },
            { text: 'Nothing changes because hashes ignore position', why: 'A chunk hash covers its exact bytes. Shifted bytes produce different hashes.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'sd-design-dropbox-r1',
          prompt: 'Design Dropbox. Give me your first 5 minutes: requirements, entities and API.',
          seconds: 180,
          outline: [
            'Functional: upload, download, share, sync across devices; search and live co-editing out of scope',
            'Non-functional: durability first, availability over consistency, large files and resumable uploads, bandwidth-efficient sync',
            'Call out the metadata versus blob split early',
            'Entities: File, FileVersion, Chunk, Share, Device',
            'Upload API: init with hashes, presigned chunk PUTs, commit with baseVersion',
            'Download, share and changes-with-cursor endpoints',
          ],
          model:
            "Let me scope it. Functionally: users can upload a file, download a file, share a file with other users, and have files sync automatically across their devices. Search and real-time collaborative editing I'll treat as out of scope.\n\nNon-functional: durability is the top priority; we can never lose a file. Availability over consistency for most reads: if another device sees a change a few seconds late, that's acceptable. Files can be large, say up to 50 gigabytes, so uploads must be resumable. Sync should be bandwidth-efficient: changing a small part of a big file shouldn't re-upload the whole thing. And scale is hundreds of millions of users.\n\nThat suggests the main split right away: file metadata goes in a database, and the bytes go in blob storage like S3, cut into chunks.\n\nEntities: File, with owner, name, folder and current version; FileVersion, an ordered list of chunk hashes; Chunk, identified by its content hash; Share, a file, user and permission; and Device, for sync state.\n\nAPI: upload is three steps. POST /files/upload-init with the name, size and list of chunk hashes; the server answers with which chunks it doesn't have and a presigned URL for each. The client PUTs those chunks straight to blob storage, so file bytes never go through our servers. Then POST /files/{id}/commit with the chunk list and the base version it edited, which creates the new version. Download is GET /files/{id}, returning metadata and presigned URLs. Sharing is POST /files/{id}/shares. And sync uses GET /changes with a cursor, returning everything that changed since then.\n\nWant me to go into the high-level design next?",
          pitfalls: [
            'Storing file bytes in the database',
            'Uploading whole files through the API servers',
            'No answer for conflicting edits from two devices',
          ],
          followUps: ['How do you resume a 50 GB upload that failed at 60%?', 'Two devices edit the same file offline. Then what?', 'How do other devices learn about a change quickly?'],
        },
      ],
      minutes: 24,
    },
    // ─────────────────────────────────────────────────────────────────────────
    {
      id: 'sd-design-notifications',
      title: 'Design a notification system',
      hook: 'A queue-driven pipeline that checks preferences, renders templates and delivers through push, SMS and email providers reliably, without spamming or double-sending.',
      explain: {
        story: {
          body: [
            'A notification system is a mailroom for the whole company. Any department drops off a request; the mailroom checks whether the recipient opted out, fills in the letter template, sorts it into the right outgoing bin (push, SMS, email), and couriers deliver it, retrying if a courier is down.',
            'Functional requirements: internal services send a notification to a user or a segment over chosen channels; users manage preferences and opt-outs; scheduled sends; delivery status. Non-functional: at-least-once delivery with de-duplication; transactional messages within seconds, marketing within minutes; absorb bursts (100 million users in an hour); isolate channels so one provider\'s outage does not block the others.',
            'Entities: Notification (id, recipient, type, payload, channels, idempotency key, status), Template, UserPreference, DeviceToken, and DeliveryAttempt.',
          ],
          takeaway: 'Check, render, sort by channel, deliver with retries.',
        },
        visual: {
          body: [
            'Callers hit the notification API, which de-duplicates on the idempotency key, checks preferences, renders the template and enqueues one message per channel. Each channel has its own topic and worker pool calling its provider, with retries and a dead-letter queue.',
            'Provider callbacks (delivered, bounced, invalid token) flow back into a delivery log that the status endpoint reads.',
          ],
          code: `POST /notifications { userId | segmentId, type, data, channels?, idempotencyKey, sendAt? }
     -> 202 { notificationId }
GET  /notifications/{id}               -> status per channel
GET|PUT /users/me/notification-preferences

[Order svc] [Auth svc] [Marketing tool]
        │
        ▼
[Notification API] ── dedupe, prefs, template ──► [Notifications DB]
        │                         (sendAt? -> [Scheduler])
        ▼
[Kafka: push | sms | email]   (+ priority lane for transactional)
     │          │          │
[Push wkrs] [SMS wkrs] [Email wkrs] ── retry with backoff ──► [DLQ]
     │          │          │
 APNs / FCM   Twilio    SES / SendGrid ── callbacks ──► [Delivery log]`,
          takeaway: 'One queue and worker pool per channel; retries and a DLQ per channel.',
        },
        math: {
          body: [
            'Transactional volume of 50 million a day is only about 580 per second. A marketing broadcast to 100 million users within an hour is about 28,000 per second, and segments must be expanded in batches (100 million users in jobs of 1,000 is 100,000 jobs).',
            'Providers cap throughput (SMS sender numbers and email reputation in particular), so queues absorb the burst and workers send at the provider\'s allowed rate. Delivery is at-least-once from the queue; an idempotent consumer keyed by notification ID and channel turns that into effectively-once for everything you control.',
          ],
          formula: '50M/day ÷ 86,400 ≈ 580/s (transactional)\n100M in 1 h ÷ 3,600 ≈ 28,000/s (broadcast)\nat-least-once queue + idempotent consumer ⇒ effectively once',
          takeaway: 'Bursts are the sizing driver; queues smooth them to provider limits.',
        },
        example: {
          body: [
            'Deep dive 1, reliability without duplicates. The API stores the notification with a unique idempotency key before enqueueing (use the outbox pattern so the database write and the enqueue cannot diverge). Workers record per-channel state, retry timeouts and 5xx errors with jittered backoff, send to a DLQ after N attempts, and delete device tokens the provider reports as invalid. One gap remains: if a worker crashes after the provider accepted but before recording success, the retry duplicates it. Pass an idempotency key to providers that accept one and accept rare duplicates elsewhere.',
            'Deep dive 2, isolation and priority. Separate topics and worker pools per channel act as bulkheads, so an SMS provider outage only backs up SMS. Put transactional messages (passcodes, password resets) in their own priority lane so a 50 million message campaign never delays them. Enforce per-user rate limits and quiet hours in the user\'s own time zone.',
            'Mid-level must deliver: the API, preference checks, queue-based async delivery per channel, retries with a DLQ, and device token storage.',
            'What impresses: idempotency end to end with the honest provider-side gap, the outbox pattern, priority lanes, segment expansion in batches, and provider rate limits shaping the design.',
          ],
          takeaway: 'Idempotent pipeline, per-channel bulkheads, a fast lane for transactional.',
        },
      },
      checks: [
        {
          id: 'sd-design-notifications-q1',
          kind: 'choice',
          level: 2,
          prompt: 'Why give each channel (push, SMS, email) its own queue and worker pool instead of one shared queue?',
          options: [
            { text: 'Isolation: when one provider is slow or down, only its queue backs up and the other channels keep flowing', correct: true, why: 'This is the bulkhead pattern. A shared queue lets one stuck channel block all of them.' },
            { text: 'Kafka cannot hold different message types in one topic', why: 'It can. The reason is failure isolation and independent scaling.' },
            { text: 'It reduces the total number of messages', why: 'The message count is the same. What changes is how failures spread.' },
          ],
        },
        {
          id: 'sd-design-notifications-q2',
          kind: 'choice',
          level: 2,
          prompt: 'During a 50 million message marketing campaign, password-reset codes arrive 20 minutes late. What design change fixes this?',
          options: [
            { text: 'A separate high-priority lane (topic and workers) for transactional messages', correct: true, why: 'Transactional and bulk traffic have different latency needs and must not share one FIFO line.' },
            { text: 'Send marketing faster', why: 'Provider limits cap the send rate. Bulk traffic will always queue, so it must not block urgent traffic.' },
            { text: 'Drop password resets during campaigns', why: 'That breaks a critical user flow for a marketing send.' },
          ],
        },
        {
          id: 'sd-design-notifications-q3',
          kind: 'choice',
          level: 3,
          prompt: "Interviewer: 'A push worker calls APNs, APNs accepts, and the worker crashes before recording success. What happens, and what do you do about it?'",
          options: [
            { text: 'The message is redelivered from the queue and sent again; pass an idempotency key where the provider supports one and accept rare duplicates otherwise', correct: true, why: 'Exactly-once delivery to an external provider is not achievable in general. Name the gap and bound it.' },
            { text: 'Nothing; Kafka guarantees exactly-once delivery to APNs', why: 'Kafka transactions cover Kafka reads and writes, not side effects in an external system.' },
            { text: 'Disable retries so duplicates are impossible', why: 'Then every transient failure loses a notification, violating at-least-once.' },
          ],
        },
        {
          id: 'sd-design-notifications-q4',
          kind: 'multi',
          level: 2,
          prompt: 'Which checks belong in the notification service before a message is enqueued for sending? Select all that apply.',
          options: [
            { text: 'The user\'s channel preferences and opt-outs', correct: true, why: 'Respecting opt-outs is a legal and trust requirement owned by the platform.' },
            { text: 'De-duplication by the caller\'s idempotency key', correct: true, why: 'Callers retry too. The key stops a retried request from notifying twice.' },
            { text: 'Quiet hours and per-user rate limits', correct: true, why: 'Central enforcement prevents every team from spamming users independently.' },
            { text: 'Recomputing the order total in the order notification', why: 'Business data belongs to the calling service. The platform should render what it is given.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'sd-design-notifications-r1',
          prompt: 'Design a notification system. Give me your first 5 minutes: requirements, entities and API.',
          seconds: 180,
          outline: [
            'Clarify: internal platform that other services call',
            'Functional: user or segment, multiple channels, preferences, scheduling, status',
            'Non-functional: at-least-once with dedupe, latency by message type, burst throughput, channel isolation',
            'Entities: Notification, Template, UserPreference, DeviceToken, DeliveryAttempt',
            'API: POST /notifications returning 202 with an idempotency key; status and preference endpoints',
            'Preview: per-channel queues and workers, retries and a DLQ',
          ],
          model:
            "Let me scope it. I'm assuming this is an internal platform: other services, like orders or auth, call us to notify a user. Functionally: send a notification to one user or a segment over push, SMS and email; respect each user's preferences and opt-outs; support scheduled sends; and let the caller check delivery status. Building the marketing campaign tool itself is out of scope.\n\nNon-functional: delivery must be reliable, at least once, but users shouldn't see duplicates, so we de-duplicate. Transactional messages like one-time passcodes need to go out within seconds; marketing can take minutes. We need to absorb bursts: a broadcast to 100 million users in an hour is close to 28,000 sends per second. And channels must be isolated, so an SMS provider outage doesn't hold up push.\n\nEntities: Notification, with an ID, recipient, type, payload, channels, an idempotency key and status; Template; UserPreference; DeviceToken for push; and DeliveryAttempt for the status log.\n\nAPI: POST /notifications with the user or segment ID, the type, template data, optional channels, an idempotency key and an optional send-at time. It returns 202 Accepted with a notification ID, because the actual sending is asynchronous. GET /notifications/{id} returns status per channel. Users manage preferences with GET and PUT on /users/me/notification-preferences.\n\nFor the design I'm picturing an API that validates and de-duplicates, then a queue per channel with workers calling APNs, FCM, Twilio and an email provider, with retries and a dead-letter queue. Should I draw that out?",
          pitfalls: [
            'Sending synchronously inside the API request',
            'One shared queue for every channel and priority',
            'Claiming exactly-once delivery to external providers',
          ],
          followUps: ['How do you avoid sending the same notification twice?', 'How do you send to 100 million users without overwhelming providers?', 'How do you handle device tokens that are no longer valid?'],
        },
      ],
      minutes: 22,
    },
  ],
  boss: [
    {
      id: 'sd-classics-q1',
      kind: 'choice',
      level: 3,
      prompt: 'One short link goes viral at 200,000 redirects per second, all for the same code. Your Redis cache shard holding that key is saturated. What is the best fix?',
      options: [
        { text: 'Serve the redirect from the CDN edge with a short cache lifetime, and keep a small in-process cache on each read server for hot codes', correct: true, why: 'Hot keys are solved by caching closer to the user, so one Redis shard stops seeing every request.' },
        { text: 'Add more Redis shards', why: 'The key hashes to one shard no matter how many you add. Sharding does not split a single hot key.' },
        { text: 'Switch the redirect to 301 so browsers cache it forever', why: 'It helps repeat visitors only, and you lose the ability to change, expire or count the link.' },
      ],
    },
    {
      id: 'sd-classics-q2',
      kind: 'choice',
      level: 3,
      prompt: 'Which mechanism do the Ticketmaster seat claim and the Dropbox version commit both rely on to avoid lost updates?',
      options: [
        { text: 'A conditional write that succeeds only if the row still matches the expected state or version', correct: true, why: 'Seat claims check status and expiry; commits check baseVersion. Both are optimistic concurrency control.' },
        { text: 'A long-held database row lock', why: 'Both designs avoid long locks because users take seconds or minutes between read and write.' },
        { text: 'Last-writer-wins timestamps', why: 'Last-writer-wins silently loses one of the updates, exactly what both designs must prevent.' },
      ],
    },
    {
      id: 'sd-classics-q3',
      kind: 'choice',
      level: 3,
      prompt: 'Product wants chat groups with 100,000 members. Which idea from the news feed design transfers best?',
      options: [
        { text: 'Stop fanning each message out to every member; store it once in the group\'s log and let members pull on read, with lightweight notifications', correct: true, why: 'Like celebrity posts, huge fan-out on write is wasteful. Read-time pulling scales with active readers, not members.' },
        { text: 'Keep per-member fan-out and add more chat servers', why: '100,000 deliveries per message multiplied by message rate is enormous write amplification, mostly for inactive members.' },
        { text: 'Disable ordering for large groups', why: 'Ordering is unrelated to the fan-out cost and still matters to users.' },
      ],
    },
    {
      id: 'sd-classics-q4',
      kind: 'choice',
      level: 2,
      prompt: 'At the mid level (Meta E4, Amazon SDE II), what matters most to finish in a 45 minute design round?',
      options: [
        { text: 'A complete, working design that meets every functional requirement, with a clear API and data model; the interviewer may lead the deep dives', correct: true, why: 'Mid-level is judged on driving the basics end to end. Finding and leading deep dives unprompted is the senior bar.' },
        { text: 'One very deep dive on consensus, even if the API is unfinished', why: 'Missing functional requirements is the most common mid-level failure. Depth does not make up for an incomplete design.' },
        { text: 'Detailed capacity estimates for every component before any design', why: 'Estimates are useful only where they change a decision. Spending the first 15 minutes on them leaves the design unfinished.' },
      ],
    },
    {
      id: 'sd-classics-q5',
      kind: 'multi',
      level: 3,
      prompt: 'Which of these need strong consistency rather than eventual consistency? Select all that apply.',
      options: [
        { text: 'Claiming a seat for a concert', correct: true, why: 'Two users must never both succeed, so the claim must be linearizable on that seat.' },
        { text: 'Ensuring a new short code is not already taken', correct: true, why: 'Uniqueness needs an authoritative check, such as a unique index or a counter that never repeats.' },
        { text: 'A user\'s news feed contents', why: 'A post appearing a few seconds late is fine. Feeds are a classic eventual-consistency case.' },
        { text: 'Online/offline presence dots in chat', why: 'Presence is approximate by nature, and staleness of a few seconds is acceptable.' },
      ],
    },
  ],
};
