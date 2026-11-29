import type { Unit } from '../../types.ts';

export const sdFramework: Unit = {
  id: 'sd-framework',
  track: 'system-design',
  title: 'The design interview framework',
  icon: 'FW',
  blurb: 'A repeatable 45-minute plan (requirements, entities, API, high-level design, deep dives) plus the estimation, networking and API basics every design leans on.',
  concepts: [
    {
      id: 'sd-delivery-framework',
      title: 'The delivery framework',
      hook: 'A fixed sequence of steps keeps a 45-minute design round on track and guarantees you finish a working design before you go deep.',
      minutes: 15,
      predict: {
        prompt: 'The interviewer says "Design Bitly." What should your first move be?',
        options: ['Draw a load balancer and some app servers', 'Ask what the system must do and at what scale', 'Estimate ten years of storage'],
        reveal: 'Strong candidates start with requirements. Boxes drawn before you know the requirements are guesses, and estimation only matters once you know which numbers would change a decision.',
      },
      explain: {
        story: {
          body: [
            'Think of a contractor building a house. They confirm what the client wants, list the rooms, agree where the plumbing connects, frame the whole house, and only then obsess over the tricky staircase. Skip the framing and you have a perfect staircase in an empty lot.',
            'Interviewers grade against a rubric: problem understanding, a design that works end to end, depth on the hard parts, and communication. The framework makes sure each rubric item gets visible evidence before time runs out.',
            'The most common failure is running out of time with a beautiful cache design but no way to actually create a short URL. A fixed order prevents that.',
          ],
          takeaway: 'Breadth first, then depth: a complete simple design beats a half-finished clever one.',
        },
        visual: {
          body: [
            'Split the whiteboard into regions you fill left to right, top to bottom. Requirements and entities stay visible the whole time, so you can point back at them during deep dives.',
            'The high-level design gets the biggest space. Every API endpoint should map to a path through its boxes. Deep-dive notes go at the bottom as a short list you work through.',
          ],
          code: `+------------------+ +-----------+ +----------------------+
| REQUIREMENTS     | | ENTITIES  | | API                  |
| FR: create link  | | User      | | POST /v1/urls        |
|     redirect     | | ShortUrl  | |   -> {code}          |
| NFR: 100:1 reads | |           | | GET /{code}          |
|  <100ms p99,     | |           | |   -> 302 Location    |
|  high avail.     | |           | |                      |
+------------------+ +-----------+ +----------------------+
+---------------------------------------------------------+
| HIGH-LEVEL DESIGN                                       |
|  Client -> LB -> URL service -> Postgres                |
|                      \\-> Redis cache                    |
+---------------------------------------------------------+
| DEEP DIVES: unique codes | hot links | expiry           |
+---------------------------------------------------------+`,
          takeaway: 'Fill the board in order and keep requirements visible.',
        },
        math: {
          body: [
            'A typical round is 45 minutes, with a few minutes of introductions and a few for your questions at the end. That leaves roughly 35 to 40 minutes of design.',
            'Functional requirements are the top three "users should be able to" statements. Non-functional requirements are three to five quantified qualities: scale, latency, availability versus consistency, durability. "Fast" is not a requirement; "redirect in under 100 ms p99" is.',
            'The data-flow step is only for pipeline-style systems (crawler, ad-click aggregator). Skip it for request/response products.',
          ],
          formula: 'Requirements        ~5 min   (3 FRs, 3-5 quantified NFRs)\nCore entities       ~2 min   (bulleted nouns)\nAPI                 ~5 min   (REST by default)\n[Data flow]         ~5 min   (pipelines only)\nHigh-level design   ~10-15 min (every endpoint satisfied)\nDeep dives          ~10 min  (NFRs, bottlenecks, failures)',
          takeaway: 'Rough budget: 5 / 2 / 5 / 15 / 10 minutes.',
        },
        example: {
          body: [
            'URL shortener. Requirements: users can create a short URL (optional custom alias and expiration) and anyone can follow it to the original. NFRs: about 100 reads per write, redirects under 100 ms p99, availability over consistency for redirects, but codes must be unique.',
            'Entities: User, ShortUrl (code, longUrl, ownerId, expiresAt). API: POST /v1/urls returns the code; GET /{code} returns a 302 redirect. A 302 rather than a 301 keeps browsers from caching the redirect forever, so expiry and analytics still work.',
            'High-level design: client, load balancer, URL service, database. Then deep dives: how to generate unique codes (counter plus base62 versus hashing), how to make redirects fast (cache), and how to handle a viral link.',
          ],
          takeaway: 'Two endpoints, four boxes, then go deep on code generation and the read path.',
        },
      },
      checks: [
        {
          id: 'sd-delivery-framework-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which order does the standard delivery framework follow?',
          options: [
            { text: 'Requirements, core entities, API, high-level design, deep dives', correct: true, why: 'Yes. Each step feeds the next: entities come from requirements, endpoints operate on entities, and the design serves the endpoints.' },
            { text: 'High-level design, API, requirements, deep dives', why: 'Drawing boxes before agreeing on requirements means you may design the wrong system and have to redraw.' },
            { text: 'Estimation, database choice, high-level design, API', why: 'Estimation is optional and the database choice should follow from access patterns, which come from the API. Starting there skips understanding the problem.' },
            { text: 'Deep dives first on the hardest part, then fill in the rest', why: 'Going deep first risks never delivering a design that meets all functional requirements, which is the core bar at mid-level.' },
          ],
        },
        {
          id: 'sd-delivery-framework-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which of these is a well-formed non-functional requirement?',
          options: [
            { text: 'Redirects return in under 100 ms at p99 while serving 10,000 requests per second', correct: true, why: 'It is quantified (latency percentile and load), so it can drive design choices like caching and can be checked later.' },
            { text: 'The system should be fast and scalable', why: 'Unquantified. Every system "should be fast"; it gives you nothing to design against.' },
            { text: 'Use Redis for caching', why: 'That is a solution, not a requirement. Requirements describe what the system must achieve, not how.' },
            { text: 'Users can create short links with custom aliases', why: 'That is a functional requirement: something a user can do, not a quality the system must have.' },
          ],
        },
        {
          id: 'sd-delivery-framework-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Twenty-five minutes in, you are still debating which hash function to use for short codes, and there is no high-level design on the board yet. What is the best move?',
          options: [
            { text: 'Say you will pick a simple approach for now, finish the end-to-end design, and come back to code generation as a deep dive', correct: true, why: 'This protects the core bar (a working design for all functional requirements) and signals you know where the depth is. You can return to it with the time left.' },
            { text: 'Keep going until the hash choice is settled; correctness matters most', why: 'With no design on the board after 25 minutes you are at risk of failing the round regardless of how good the hash discussion is.' },
            { text: 'Ask the interviewer to pick the hash function so you can move on', why: 'Handing off a decision you own looks passive. Make a reasonable call, state the trade-off, and move on.' },
          ],
        },
        {
          id: 'sd-delivery-framework-q4',
          kind: 'choice',
          level: 3,
          prompt: 'While you sketch the high-level design, the interviewer asks: "What happens if two users request the same custom alias at the same moment?" How should you respond?',
          options: [
            { text: 'Answer it briefly: a unique constraint (or conditional insert) on code means the second insert fails and that user gets a 409; then continue the design', correct: true, why: 'Interviewer probes are signals of what they care about. A short, concrete answer shows you understand concurrency, and you keep momentum.' },
            { text: 'Tell them you will cover it in the deep dives', why: 'Deferring a direct question can feel dismissive. A one-sentence answer now costs little; you can expand later if they want.' },
            { text: 'Redesign the system around a distributed lock service', why: 'Overkill. The database already enforces uniqueness atomically; adding a lock service adds a component and a failure mode for no gain.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'sd-delivery-framework-r1',
          prompt: 'Design a URL shortener like Bitly. Talk me through your first five minutes, before you draw the architecture.',
          seconds: 120,
          outline: [
            'Confirm the top three functional requirements as "users should be able to" statements',
            'Call out what is out of scope (analytics, accounts) and check with the interviewer',
            'State quantified non-functional requirements: read/write ratio, latency target, availability vs consistency',
            'Name the one strict guarantee: short codes must be unique',
            'List core entities and the two API endpoints',
            'Say what comes next: simple end-to-end design, then deep dives on the hard parts',
          ],
          model: 'Before I draw anything, I want to make sure we agree on what we are building. Functionally, users should be able to create a short URL from a long one, optionally with a custom alias or an expiration, and anyone with the short link should be redirected to the original. I would leave analytics and account management out of scope unless you want them in. Non-functionally, this is very read-heavy, I would guess around a hundred redirects per link created, so redirects need to be fast, say under 100 milliseconds at p99, and highly available. For redirects I would rather serve a slightly stale answer than fail. The one thing that has to be strict is that two links never get the same code. I will only do capacity math if it changes a decision. The core entities are the user and the short URL, which holds the code, the long URL, the owner and the expiration. The API is a POST to /v1/urls that returns the code, and a GET on /{code} that returns a 302 redirect. Next I will draw the simplest design that serves those two endpoints, and then I would like to go deep on generating unique codes and on making the redirect path fast.',
          pitfalls: [
            'Listing ten features instead of the top three',
            'Saying "fast and scalable" with no numbers',
            'Jumping into database or cache choices before the API exists',
            'Spending five minutes on estimation that changes nothing',
          ],
          followUps: [
            'Why 302 instead of 301?',
            'How would you generate codes so two servers never collide?',
            'What changes if we need click analytics?',
          ],
        },
      ],
    },
    {
      id: 'sd-level-signals',
      title: 'Mid-level vs senior signals',
      hook: 'Interviewers level you by how much of the conversation you drive and how deep you go unprompted, so aim deliberately at the mid-level bar and reach past it where you can.',
      minutes: 10,
      explain: {
        story: {
          body: [
            'Think of a driving test. A mid-level driver gets everyone to the destination safely while the examiner occasionally points out a turn. A senior driver spots the roadwork two blocks ahead and reroutes before anyone says a word.',
            'Your target roles (Google L4, Meta E4, Amazon SDE II) are mid-level. The bar there is breadth: you drive requirements, API, schema and the high-level design yourself, and the design satisfies every functional requirement. It is acceptable for the interviewer to steer the deep dives.',
            'Senior candidates find the hard part early and go deep on it unprompted, with numbers and failure modes. One widely quoted line from Hello Interview: a senior candidate who spends twenty minutes on the schema reads as mid-level.',
          ],
          takeaway: 'Mid-level: drive the whole design and meet every requirement. Senior: also lead the depth.',
        },
        visual: {
          body: [
            'Picture one row per framework step and two columns: what a mid-level answer shows and what a senior answer adds. The left column is your must-have list; the right column is how you earn a stronger rating.',
          ],
          code: `STEP          MID-LEVEL (target)            SENIOR ADDS
------------  ----------------------------  ---------------------------
Requirements  confirms FRs + NFRs           spots the hard NFR early
API / schema  drives it, clean entities     moves fast, keeps it brief
High-level    meets ALL functional reqs     already shaped by the NFRs
Deep dives    goes deep when asked          picks them, leads them
Trade-offs    names options + a choice      quantifies, covers failure
Pacing        finishes the design           finishes AND goes deep`,
          takeaway: 'The left column is non-negotiable for you; the right column is upside.',
        },
        example: {
          body: [
            'Prompt: design a news feed. Candidate A confirms requirements, sketches post/follow/feed APIs, draws a working fan-out design, and when asked about celebrities with 50 million followers proposes a hybrid: fan-out on write for most users, fan-out on read for celebrities. That is a solid mid-level answer.',
            'Candidate B says during requirements: "The hard part is celebrities; fan-out on write would mean 50 million cache writes per post, so I will plan a hybrid." They then budget time for that deep dive themselves. Same knowledge, but B led the depth, which reads as senior.',
            'Formats vary by company and change often. In 2025-2026 candidate reports, Meta E4 and Amazon SDE II loops include a system design round, Google L4 often does not have a dedicated one, and OpenAI is reported to hold L4-equivalent candidates to a bar closer to senior. Confirm with your recruiter.',
          ],
          takeaway: 'Naming the hard part yourself is the cheapest way to look stronger.',
        },
      },
      checks: [
        {
          id: 'sd-level-signals-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is the single most important bar for a mid-level system design round?',
          options: [
            { text: 'A design that meets all the functional requirements, which you drove yourself', correct: true, why: 'Yes. Breadth and completeness are the mid-level core. Depth is a bonus; an incomplete design is hard to recover from.' },
            { text: 'Deep expertise in one database engine', why: 'Depth in one area cannot replace a complete design. Mid-level rubrics weight breadth.' },
            { text: 'Naming as many technologies as possible', why: 'Name-dropping without trade-offs is a negative signal. Interviewers want reasons, not a catalog.' },
          ],
        },
        {
          id: 'sd-level-signals-q2',
          kind: 'choice',
          level: 2,
          prompt: 'At about minute 30, the interviewer asks: "How would you handle a user with 50 million followers?" What does this usually mean for a mid-level candidate?',
          options: [
            { text: 'It is a normal interviewer-led deep dive; give a concrete trade-off answer', correct: true, why: 'At mid-level the interviewer is expected to steer some deep dives. Answer with options and a choice (for example a fan-out hybrid), not panic.' },
            { text: 'You have failed because you did not raise it yourself', why: 'Raising it yourself would be a plus, but being asked is not a failure at mid-level. How you answer matters most.' },
            { text: 'You should restart the design with this in mind', why: 'Restarting wastes the remaining time. Extend the existing design to handle the hot case.' },
          ],
        },
        {
          id: 'sd-level-signals-q3',
          kind: 'multi',
          level: 3,
          prompt: 'Which behaviors push a mid-level candidate toward a strong hire? Select all that apply.',
          options: [
            { text: 'Proposing a deep dive on the obvious bottleneck before being asked', correct: true, why: 'Leading depth is a senior signal; doing it even once lifts a mid-level packet.' },
            { text: 'Stating assumptions out loud and checking them with the interviewer', correct: true, why: 'Design rounds are graded as a two-way conversation; validating assumptions shows judgment and avoids designing the wrong thing.' },
            { text: 'Using numbers only when they change a decision', correct: true, why: 'Targeted estimation shows you know why you are calculating, which is stronger than ritual math.' },
            { text: 'Waiting for the interviewer to tell you what to do next', why: 'Passivity reads as junior. You should drive the steps; the interviewer redirects when needed.' },
            { text: 'Spending 20 minutes perfecting the schema', why: 'This is the classic pacing failure. The schema needs key fields, not perfection, so the design can be finished.' },
          ],
        },
      ],
    },
    {
      id: 'sd-estimation',
      title: 'Back-of-envelope estimation',
      hook: 'A few memorized latency numbers and one trick (a day is about 100,000 seconds) let you size QPS and storage in a minute, and know when the numbers do not matter.',
      minutes: 15,
      predict: {
        prompt: '1 billion requests per day is roughly how many requests per second on average?',
        options: ['About 1,000', 'About 10,000', 'About 100,000'],
        reveal: 'About 10,000 (exactly 11,574). A day is 86,400 seconds, which you round to 100,000 for speed: 10⁹ / 10⁵ = 10⁴. Peaks are usually 2 to 3 times the average.',
      },
      explain: {
        story: {
          body: [
            'Estimation is a tool for making decisions, not a ritual. The only question it answers is: does this fit on one machine, or do I need caching, replicas or sharding? If the answer would not change your design, the math is wasted minutes.',
            'Hello Interview recommends skipping upfront estimation unless it changes the design, and doing the math during deep dives when a decision depends on it. A good line: "I will do the math when it affects a choice."',
            'You do need a small set of numbers in your head, because some decisions (cross-region latency, cache versus database) are impossible to reason about without them.',
          ],
          takeaway: 'Estimate to decide, not to impress.',
        },
        visual: {
          body: [
            'Draw a latency ladder. Each rung is roughly 10 to 100 times slower than the one above. These are orders of magnitude for modern hardware; exact values vary by hardware and setup.',
            'The ladder explains most design moves: memory beats disk, a same-datacenter hop is cheap, and a cross-continent round trip can blow a 50 ms budget on its own.',
          ],
          code: `~1 ns        L1 cache hit
~100 ns      main memory (RAM) read
~10-100 µs   SSD random read
~0.5 ms      round trip inside one datacenter
<1 ms        Redis GET from an app server (incl. network)
~1-10 ms     indexed database point lookup
~10 ms       spinning-disk seek
~70-150 ms   cross-continent / transoceanic round trip`,
          takeaway: 'RAM is ns, SSD is µs, network hops are ms, other continents are ~100 ms.',
        },
        math: {
          body: [
            'Round aggressively: a day is about 10⁵ seconds, a year about 3 × 10⁷ seconds. Multiply bytes by counts using powers of ten: a thousand 1 KB items is 1 MB, a million is 1 GB, a billion is 1 TB.',
            'Rough single-node capacities, useful only as sanity checks: a well-tuned Postgres node handles thousands to low tens of thousands of simple queries per second; a Redis node handles on the order of 100,000 simple operations per second; one database node holds a few TB comfortably. These depend heavily on hardware and query shape, so say "roughly".',
          ],
          formula: '1 day ≈ 86,400 s ≈ 10⁵ s\nQPS_avg  = requests per day / 10⁵\nQPS_peak ≈ 2-3 × QPS_avg\nstorage per year = items/day × bytes/item × 365\n10⁶ × 1 KB = 1 GB    10⁹ × 1 KB = 1 TB',
          takeaway: 'Divide by 10⁵ for QPS; multiply by 365 for yearly storage.',
        },
        example: {
          body: [
            'Twitter-like service: 200 million daily users, each posts 2 tweets a day. Writes: 4 × 10⁸ / 10⁵ = 4,000 per second average, about 10,000 at peak. If each user reads 100 tweets a day, reads are 2 × 10¹⁰ / 10⁵ = 200,000 per second. Conclusion: reads dominate, so caching the feed matters far more than write throughput.',
            'Storage: 4 × 10⁸ tweets × about 300 bytes of text = 120 GB a day, about 44 TB a year (media lives in blob storage). That outgrows one database node within a year, so plan for partitioning.',
            'Counter-example: an internal tool for 10,000 employees. Say in one sentence that it fits easily on a single database, and spend the time on the actual hard part.',
          ],
          takeaway: 'The output of estimation is a design decision, stated out loud.',
        },
      },
      checks: [
        {
          id: 'sd-estimation-q1',
          kind: 'choice',
          level: 1,
          prompt: '1 million requests per day is roughly what average QPS?',
          options: [
            { text: 'About 10 per second', correct: true, why: '10⁶ / 10⁵ = 10 (exactly about 11.6). Low enough that a single server handles it easily.' },
            { text: 'About 1,000 per second', why: 'That would be about 86 million a day. You likely divided by 1,000 instead of about 100,000 seconds.' },
            { text: 'About 100 per second', why: 'Off by 10×. A day has about 10⁵ seconds, not 10⁴.' },
          ],
        },
        {
          id: 'sd-estimation-q2',
          kind: 'choice',
          level: 2,
          prompt: 'You store 500 million new records a day at 2 KB each and keep them for 5 years. Roughly how much raw storage is that, before replication?',
          options: [
            { text: 'About 1.8 PB', correct: true, why: '5 × 10⁸ × 2 KB = 1 TB per day. 1 TB × 365 × 5 ≈ 1,825 TB ≈ 1.8 PB. Multiply by the replication factor (often 3) for the real footprint.' },
            { text: 'About 1.8 TB', why: 'That is under two days of data. 500 million × 2 KB is already 1 TB per day.' },
            { text: 'About 180 TB', why: 'Off by 10×. Check the days: 365 × 5 = 1,825 days at 1 TB each.' },
            { text: 'About 18 PB', why: 'Too high by 10×. 1 TB a day for about 1,800 days is about 1.8 PB.' },
          ],
        },
        {
          id: 'sd-estimation-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Your service is in Virginia and must answer users in Europe within 50 ms p99. Every request currently reads from a database in Virginia. What do the latency numbers tell you?',
          options: [
            { text: 'The transatlantic round trip alone is roughly 70-100 ms, so you need data or cached responses served from a European region or edge', correct: true, why: 'Physics sets the floor: no amount of query tuning removes the ocean crossing. Edge caching or a regional replica is the only way under 50 ms.' },
            { text: 'Add an index; database lookups are the bottleneck', why: 'An indexed lookup is about 1-10 ms. The network round trip dominates and an index cannot shorten it.' },
            { text: 'Use HTTP/2 to remove the latency', why: 'HTTP/2 multiplexes requests over one connection, but it cannot make a single round trip faster than the speed of light allows.' },
          ],
        },
        {
          id: 'sd-estimation-q4',
          kind: 'choice',
          level: 3,
          prompt: 'The prompt is an internal expense-approval tool for 5,000 employees. Should you spend five minutes on capacity estimation?',
          options: [
            { text: 'No. State in one sentence that the load fits on a single database and app tier, and spend the time on the workflow and data model', correct: true, why: 'Estimation that cannot change the design wastes time. Saying why you are skipping it still shows you thought about scale.' },
            { text: 'Yes. Interviewers always expect a full QPS and storage calculation', why: 'Current guidance (for example Hello Interview) is to estimate only when the numbers drive a decision. Ritual math can hurt pacing.' },
            { text: 'Yes, and design for 100× growth with sharding from day one', why: 'Over-engineering for imaginary scale is a negative signal. Design for the stated requirements and mention how you would evolve.' },
          ],
        },
      ],
    },
    {
      id: 'sd-networking',
      title: 'Networking and API styles',
      hook: 'Know what each HTTP version buys you, when REST, gRPC or GraphQL fits, and how to push real-time updates with WebSockets, SSE or long polling.',
      minutes: 15,
      explain: {
        story: {
          body: [
            'REST over HTTP is the standard envelope everyone can read, which is why it is the default in interviews. gRPC is a dedicated pneumatic tube between your own offices: fast and strictly typed, but you need the tube on both ends. GraphQL is a menu where the client writes its own order, which is great when many different clients want different slices of data.',
            'For real-time updates, imagine waiting for a restaurant order. Long polling is calling and having them keep you on hold until it is ready, then calling again. Server-sent events (SSE) is them calling you each time there is news, one way. A WebSocket is an open phone line where both of you can talk at any time.',
          ],
          takeaway: 'Default to REST; reach for gRPC, GraphQL, SSE or WebSockets only with a reason.',
        },
        visual: {
          body: [
            'Draw the three real-time patterns as client and server timelines. Long polling makes a new request after every response. SSE keeps one HTTP response open and streams events down it. A WebSocket upgrades one connection and then carries messages both ways.',
            'Under the WebSocket picture, add the part candidates forget: connections are stateful, so you need a registry of which server holds which user, and a pub/sub channel so any server can deliver to any user.',
          ],
          code: `LONG POLL   C --GET--> S (holds...)   <--data--  C --GET--> S ...
SSE         C --GET--> S  <--ev--  <--ev--  <--ev--   (one way, HTTP)
WEBSOCKET   C --Upgrade--> S  <==msg==>  <==msg==>    (full duplex)

WebSocket fan-in:
  User A -> WS server 1 --publish--> [Redis pub/sub] --> WS server 7 -> User B
                     \\--- registry: userB -> server 7 ---/`,
          takeaway: 'Real-time choice: direction of traffic plus how stateful you can afford to be.',
        },
        math: {
          body: [
            'HTTP/1.1 handles one request at a time per connection, so browsers open several connections. HTTP/2 multiplexes many streams over one TCP connection with binary framing and header compression, but a lost TCP packet still stalls every stream (head-of-line blocking). HTTP/3 runs over QUIC on UDP, so loss on one stream does not block the others, and connection setup needs fewer round trips.',
            'TCP gives reliable, ordered delivery with a handshake. UDP gives neither but has less overhead, which suits video calls, games and DNS where a late packet is useless anyway.',
          ],
          formula: 'REST     : resources + HTTP verbs, JSON, cacheable GETs. Default.\ngRPC     : protobuf over HTTP/2, typed contracts, streaming. Internal.\nGraphQL  : one endpoint, client picks fields. Many varied clients.\nLong poll: request held until data/timeout. Simple fallback.\nSSE      : server -> client stream over HTTP, auto-reconnect.\nWebSocket: bidirectional, persistent, stateful connection.',
        },
        example: {
          body: [
            'Chat with messages and typing indicators in both directions: WebSockets. Streaming tokens from an LLM to a browser: SSE, which is what major LLM APIs such as OpenAI\'s use for streaming. Live score page that only receives updates: SSE. A low-traffic notification badge: long polling is fine and simplest.',
            'Java services calling each other thousands of times per second with strict contracts: gRPC. A public API used by web, iOS and partners that each need different fields: REST with good resource design, or GraphQL if over-fetching is a real, stated problem.',
          ],
          takeaway: 'Match the protocol to who talks, how often, and in which direction.',
        },
      },
      checks: [
        {
          id: 'sd-networking-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which option is a one-way, server-to-client stream over ordinary HTTP with built-in browser reconnection?',
          options: [
            { text: 'Server-sent events (SSE)', correct: true, why: 'SSE keeps one HTTP response open and pushes events. The browser EventSource API reconnects automatically.' },
            { text: 'WebSockets', why: 'WebSockets are bidirectional and use an upgraded connection rather than a plain HTTP response stream.' },
            { text: 'Long polling', why: 'Long polling ends the response after each update, and the client must issue a new request.' },
            { text: 'gRPC unary calls', why: 'A unary call is one request and one response; it does not push ongoing updates.' },
          ],
        },
        {
          id: 'sd-networking-q2',
          kind: 'choice',
          level: 2,
          prompt: 'You are designing a group chat with typing indicators, read receipts and messages flowing both ways. Which transport fits best?',
          options: [
            { text: 'WebSockets', correct: true, why: 'Frequent small messages in both directions are exactly what a persistent full-duplex connection is for.' },
            { text: 'SSE plus a POST for every keystroke', why: 'It works, but typing indicators and receipts generate constant client-to-server traffic; one bidirectional connection is cleaner and cheaper.' },
            { text: 'Short polling every second', why: 'Wastes requests when nothing changes and still adds up to a second of delay.' },
          ],
        },
        {
          id: 'sd-networking-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Two internal Java services exchange high-volume requests and you want a strict, versioned contract with generated clients. What do you pick?',
          options: [
            { text: 'gRPC with protobuf', correct: true, why: 'Typed schemas, generated stubs, compact binary encoding and HTTP/2 multiplexing make it a strong fit for internal service-to-service calls.' },
            { text: 'GraphQL', why: 'GraphQL shines when many different clients need different fields. Between two internal services it adds a query layer you do not need.' },
            { text: 'WebSockets', why: 'A persistent bidirectional channel is not needed for request/response calls and complicates load balancing.' },
          ],
        },
        {
          id: 'sd-networking-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Your chat runs on 20 WebSocket servers behind a load balancer. User A is connected to server 1 and sends a message to user B, connected to server 7. What must your design include?',
          options: [
            { text: 'A registry of which server holds each user\'s connection plus a pub/sub or routing layer so server 1 can hand the message to server 7', correct: true, why: 'Stateful connections mean delivery depends on finding the right server. A user-to-server map (for example in Redis) plus pub/sub is the standard answer.' },
            { text: 'Sticky sessions on the load balancer', why: 'Stickiness keeps A on server 1, but it does nothing to get a message from server 1 to server 7.' },
            { text: 'Store the message and let B\'s client poll the database', why: 'It delivers eventually, but it throws away the real-time property that justified WebSockets.' },
            { text: 'A CDN in front of the WebSocket servers', why: 'CDNs cache content; they do not route user-to-user messages between your servers.' },
          ],
        },
      ],
    },
    {
      id: 'sd-api-design',
      title: 'API design essentials',
      hook: 'A clean API maps to your entities, pages with cursors, survives retries with idempotency keys, and takes the user\'s identity from the auth token, never the request body.',
      minutes: 15,
      explain: {
        story: {
          body: [
            'Your API is the contract the whole design hangs off. Resources should be the core entities you just listed, as plural nouns: /tweets, /users/{id}/followers. Verbs come from HTTP: POST creates, GET reads, PUT replaces, PATCH updates, DELETE removes.',
            'Three details separate a careful answer from a sloppy one. Pagination should survive data changing underneath the user. Writes that move money or create orders must be safe to retry. And identity comes from the authenticated token: if the body says "userId: 42", any user can claim to be 42.',
            'That last point is the kind of finding security scanners flag, and a natural place to say why you never trust client-supplied identity.',
          ],
          takeaway: 'Entities become resources; identity comes from the token; risky writes carry idempotency keys.',
        },
        visual: {
          body: [
            'Write the endpoints in a column under the API heading, one line each, with the method, path, key inputs and response. Mark the auth header once at the top instead of putting a user id in every body.',
          ],
          code: `Authorization: Bearer <JWT>   (server derives userId from it)

POST  /v1/tweets               {text}             -> 201 {tweet}
GET   /v1/tweets/{id}                             -> 200 {tweet}
GET   /v1/feed?cursor=abc&limit=20                -> 200 {items, nextCursor}
POST  /v1/payments  Idempotency-Key: 7f3c-...     -> 201 {payment}
      {amount, currency, sourceId}`,
          takeaway: 'One line per endpoint, nouns for paths, no user id in bodies.',
        },
        math: {
          body: [
            'Offset pagination (LIMIT 20 OFFSET k) makes the database walk and discard k rows, so deep pages get slower, and rows inserted while the user scrolls shift everything, causing duplicates or skips. Cursor (keyset) pagination remembers the last row seen and seeks past it with an index.',
            'An operation is idempotent if doing it twice has the same effect as doing it once. By HTTP semantics GET, PUT and DELETE are idempotent and POST is not, so POSTs that matter carry a client-generated idempotency key. The server stores key → result and returns the stored result on a retry.',
          ],
          formula: 'Offset : ... ORDER BY created_at DESC LIMIT n OFFSET k   cost ~ O(k + n)\nCursor : ... WHERE (created_at, id) < (:lastTs, :lastId)\n         ORDER BY created_at DESC, id DESC LIMIT n         cost ~ O(log N + n)\nIdempotent: f(f(x)) = f(x)',
          takeaway: 'Cursors are stable and index-friendly; offsets are neither at scale.',
        },
        example: {
          body: [
            'A payments endpoint in Spring Boot. The user id comes from the validated JWT. The idempotency key is scoped per user, and a retry with the same key returns the original result instead of charging twice.',
            'In production you insert the key first with a unique constraint on (userId, key) and an "in progress" status, so two concurrent retries cannot both pass the check. Saving the result in the same transaction as the charge record keeps them consistent.',
          ],
          code: `@PostMapping("/v1/payments")
public ResponseEntity<PaymentDto> create(
    @AuthenticationPrincipal Jwt jwt,              // identity from token
    @RequestHeader("Idempotency-Key") String key,
    @RequestBody CreatePayment req) {              // no userId in body
  String userId = jwt.getSubject();
  Optional<PaymentDto> prior = idempotency.find(userId, key);
  if (prior.isPresent()) {
    return ResponseEntity.ok(prior.get());         // retry: replay result
  }
  PaymentDto result = payments.charge(userId, req);
  idempotency.save(userId, key, result);           // unique (userId, key)
  return ResponseEntity.status(201).body(result);
}`,
          takeaway: 'Same key, same result: retries become safe.',
          task: {
            title: 'Idempotent payment endpoint',
            problem: 'Create a payment for the signed-in user. A client that retries the same request with the same key must get the first answer back and must never be charged twice.',
            result: 'Two calls with the same user and key make one charge; the second returns the first result with 200.',
          },
        },
      },
      checks: [
        {
          id: 'sd-api-design-q1',
          kind: 'choice',
          level: 1,
          prompt: 'For POST /v1/posts, where should the server get the author\'s user id?',
          options: [
            { text: 'From the authenticated session or token (for example the JWT subject)', correct: true, why: 'The token is verified by the server, so it cannot be forged by editing the request. This prevents users acting as someone else.' },
            { text: 'From a userId field in the JSON body', why: 'Any client can put any id in the body. Trusting it lets one user post as another.' },
            { text: 'From a query parameter', why: 'Same problem as the body: it is client-controlled and trivially changed.' },
          ],
        },
        {
          id: 'sd-api-design-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Users scrolling an infinite feed report seeing the same post twice while new posts arrive. The API uses ?page=N&size=20. What is the fix?',
          options: [
            { text: 'Switch to cursor pagination keyed on (created_at, id) of the last item returned', correct: true, why: 'A cursor anchors to a specific row, so inserts at the top do not shift later pages. It also uses the index instead of scanning skipped rows.' },
            { text: 'Increase the page size to 100', why: 'Fewer pages means fewer chances to see the bug, but every insert still shifts offsets.' },
            { text: 'Deduplicate on the client', why: 'Hides duplicates but not skipped posts, and deep offsets still get slower.' },
          ],
        },
        {
          id: 'sd-api-design-q3',
          kind: 'choice',
          level: 2,
          prompt: 'A mobile client sends POST /v1/orders, the response times out, and the client retries. How do you prevent a duplicate order?',
          options: [
            { text: 'Have the client send an idempotency key; the server stores it with the result and returns the stored result for repeats', correct: true, why: 'The server cannot tell a retry from a new order without a key. With one, the second request is recognized and replayed.' },
            { text: 'Tell the client never to retry', why: 'Timeouts are ambiguous: the order may or may not exist. Without retries, users lose orders; with naive retries, they get duplicates.' },
            { text: 'Change POST to GET so it is idempotent', why: 'GET must not have side effects. Changing the verb does not make creating an order safe to repeat.' },
          ],
        },
        {
          id: 'sd-api-design-q4',
          kind: 'multi',
          level: 3,
          prompt: 'Which HTTP methods are idempotent by definition in the HTTP specification? Select all that apply.',
          options: [
            { text: 'GET', correct: true, why: 'Reading has no side effects, so repeating it changes nothing.' },
            { text: 'PUT', correct: true, why: 'PUT replaces the resource with the given state; doing it twice leaves the same state.' },
            { text: 'DELETE', correct: true, why: 'After the first delete the resource is gone; repeating it leaves it gone (the response code may differ, the effect does not).' },
            { text: 'POST', why: 'POST typically creates something new each time, which is why it needs idempotency keys for safe retries.' },
            { text: 'PATCH', why: 'PATCH is not guaranteed idempotent: "increment count by 1" applied twice gives a different result.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'sd-framework-q1',
      kind: 'choice',
      level: 2,
      prompt: 'Asked to design a notification system, you have listed nine functional requirements three minutes in. What is the best next move?',
      options: [
        { text: 'Pick the top three, confirm them with the interviewer, and mark the rest out of scope', correct: true, why: 'Scoping is part of the signal. Three agreed requirements leave time to design and go deep; nine guarantee a shallow answer.' },
        { text: 'Keep all nine to show thoroughness', why: 'You will not have time to design nine features well. Breadth without completion reads worse than focused scope.' },
        { text: 'Skip requirements and start drawing to save time', why: 'Requirements are what you design against. Skipping them risks solving the wrong problem.' },
      ],
    },
    {
      id: 'sd-framework-q2',
      kind: 'choice',
      level: 2,
      prompt: 'An app has 50 million daily users who each open it 10 times a day, and each open loads the feed. Roughly what peak feed QPS should you plan for?',
      options: [
        { text: 'About 10,000-15,000 QPS', correct: true, why: '5 × 10⁸ loads a day / 10⁵ seconds = 5,000 average. Peaks of 2-3× give 10,000-15,000.' },
        { text: 'About 500 QPS', why: 'Off by 10× or more. 500 million loads a day is about 5,000 a second on average.' },
        { text: 'About 500,000 QPS', why: 'Too high by 100×. Check the division: 5 × 10⁸ / 10⁵ = 5 × 10³.' },
      ],
    },
    {
      id: 'sd-framework-q3',
      kind: 'choice',
      level: 3,
      prompt: 'A live sports page has 5 million concurrent viewers. Scores update every few seconds and viewers never send anything back. Which push mechanism fits best?',
      options: [
        { text: 'SSE: one long-lived HTTP stream per viewer, server to client only', correct: true, why: 'Traffic is one way, SSE works over standard HTTP infrastructure, and the browser reconnects automatically. Nothing needs a full-duplex channel.' },
        { text: 'WebSockets for every viewer', why: 'It works, but you pay for bidirectional, stateful connections when viewers never talk back.' },
        { text: 'Long polling', why: 'Each update ends a response and forces 5 million new requests every few seconds, which is far more overhead than one open stream.' },
        { text: 'gRPC server streaming directly from browsers', why: 'Browsers do not speak native gRPC; you would need gRPC-Web and a proxy, adding complexity for no benefit here.' },
      ],
    },
    {
      id: 'sd-framework-q4',
      kind: 'multi',
      level: 3,
      prompt: 'Spot the problems in this API sketch. Select all that apply.',
      context: 'POST /v1/orders\n  body: { "userId": 42, "items": [...], "total": 18.50 }\n\nGET /v1/orders?page=5000&size=20\n\nGET /v1/stores/{storeId}/orders',
      options: [
        { text: 'The user id comes from the body instead of the auth token', correct: true, why: 'Any client can claim to be user 42. Derive identity from the verified token.' },
        { text: 'Deep offset pagination (page 5000)', correct: true, why: 'The database must skip about 100,000 rows, and inserts shift pages. Use a cursor.' },
        { text: 'Order creation has no idempotency key, so a retried timeout can create a duplicate order', correct: true, why: 'Orders are exactly the kind of POST that must be safe to retry.' },
        { text: 'The client sends the total, which the server might trust', correct: true, why: 'Prices must be computed server-side from items; a client-supplied total can be tampered with.' },
        { text: 'Using plural nouns like /orders and /stores', why: 'Plural resource nouns are the normal REST convention and are not a problem.' },
      ],
    },
  ],
};
