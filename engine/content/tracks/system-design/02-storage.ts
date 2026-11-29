import type { Unit } from '../../types.ts';

export const sdStorage: Unit = {
  id: 'sd-storage',
  track: 'system-design',
  title: 'Storage and data',
  icon: 'DB',
  blurb: 'Choose a database from access patterns, then index, replicate, shard and pick a consistency level you can defend.',
  concepts: [
    {
      id: 'sd-db-choice',
      title: 'Choosing a database',
      hook: 'Pick the database from the access patterns your API implies, and justify it in one or two sentences instead of holding a SQL versus NoSQL debate.',
      minutes: 18,
      explain: {
        story: {
          body: [
            'You have probably used the main families already. SQL Server and PostgreSQL are relational: tables with enforced relationships, joins and transactions. MongoDB is a document store: each record is a JSON-like document you usually read whole.',
            'The other two families are wide-column stores (Cassandra, Bigtable), built for huge write volumes read back by a partition key, and key-value stores (Redis, DynamoDB), built for "give me the value for this key" at massive scale. DynamoDB is a key-value and document store with a partition key and optional sort key.',
            'Hello Interview\'s advice is to have one default and only deviate with a reason: Postgres for product-style designs, DynamoDB or similar for infrastructure-style designs. Modern Postgres handles JSONB, terabytes on one node and read replicas, so "SQL does not scale" is not a valid argument.',
          ],
          takeaway: 'Default to Postgres; switch when an access pattern demands it, and say which one.',
        },
        visual: {
          body: [
            'Draw a short decision tree from the questions you ask about the data. Start at "relational with transactions?" and branch on access pattern and write volume.',
          ],
          code: `Many relationships, ad-hoc queries, multi-row transactions?
  yes -> RELATIONAL (Postgres, MySQL, SQL Server)
  no  -> How is data read?
         whole aggregate by id, flexible fields
             -> DOCUMENT (MongoDB, DynamoDB)
         by partition key + sorted range, very high writes
             -> WIDE-COLUMN (Cassandra, Bigtable, ScyllaDB)
         get/set by key, sub-ms, TTLs
             -> KEY-VALUE (Redis, DynamoDB)
Plus: blobs -> object storage (S3); search -> Elasticsearch`,
          takeaway: 'The branches are access patterns, not brand names.',
        },
        math: {
          body: [
            'Each family constrains the queries you can run efficiently. Relational: any query the indexes support, joins across tables, ACID transactions across rows. Document: fast reads of one document by id or secondary index; joins are limited (MongoDB has $lookup) and you usually denormalize.',
            'Wide-column: a query must name the partition key, and rows within a partition come back sorted by the clustering key. You design one table per query. DynamoDB is similar: queries need the partition key, can range over the sort key, and other patterns need a global secondary index.',
          ],
          formula: 'Cassandra: PRIMARY KEY ((conversation_id), sent_at)\n  efficient: WHERE conversation_id = ? AND sent_at > ?\n  not efficient: WHERE sender_id = ?   (needs another table)\nDynamoDB : PK = conversation_id, SK = sent_at\n  other access pattern -> Global Secondary Index',
          takeaway: 'NoSQL trades query flexibility for predictable scale on known access patterns.',
        },
        example: {
          body: [
            'E-commerce orders, payments and inventory: Postgres. The data is relational, admins run ad-hoc queries, and placing an order should update order, payment and stock rows in one transaction.',
            'Chat messages at about 1 billion a day (about 10,000 writes a second on average), always read as "latest messages in this conversation": a wide-column store keyed by conversation_id with a time-ordered clustering key. Writes are cheap appends and each read hits one partition.',
            'Sessions keyed by session id with a 30-minute expiry: Redis. It is a pure key lookup with built-in TTL and sub-millisecond reads.',
          ],
          takeaway: 'Name the access pattern, then the store.',
        },
      },
      checks: [
        {
          id: 'sd-db-choice-q1',
          kind: 'choice',
          level: 1,
          prompt: 'The dominant query is "the 50 newest messages in conversation X" at 50,000 writes per second. Which family fits best?',
          options: [
            { text: 'Wide-column store partitioned by conversation_id, clustered by time', correct: true, why: 'All of a conversation lives in one partition, already sorted by time, and LSM-based wide-column stores absorb heavy writes well.' },
            { text: 'Relational database with a join across users and messages', why: 'Postgres can do it at lower scale, but 50,000 sustained writes a second on one primary is a stretch without sharding.' },
            { text: 'Redis as the only store', why: 'Redis is memory-bound and usually not the durable system of record for an ever-growing message history.' },
          ],
        },
        {
          id: 'sd-db-choice-q2',
          kind: 'choice',
          level: 2,
          prompt: 'You chose Postgres for users, orders and payments. The interviewer asks: "Why not MongoDB?" Which answer is strongest?',
          options: [
            { text: 'The data is relational and queried many ways, and orders and payments need multi-row transactions with constraints. MongoDB could work, but Postgres fits these access patterns natively', correct: true, why: 'It ties the choice to access patterns and stays accurate: MongoDB has supported multi-document transactions since 4.0, so the argument is fit, not capability.' },
            { text: 'MongoDB cannot do transactions', why: 'Out of date. MongoDB added multi-document ACID transactions in version 4.0. Saying this can cost credibility.' },
            { text: 'SQL databases are always faster', why: 'Speed depends on the workload. Blanket claims without access patterns are a weak justification.' },
          ],
        },
        {
          id: 'sd-db-choice-q3',
          kind: 'choice',
          level: 2,
          prompt: 'You need a session store: get and set by session id, 30-minute expiry, about 200,000 operations per second, sub-millisecond reads. What do you use?',
          options: [
            { text: 'Redis (key-value, in-memory, native TTL)', correct: true, why: 'Pure key access with expiry is exactly what Redis is built for, and a small cluster handles this rate.' },
            { text: 'Postgres with a sessions table and a cron job to delete old rows', why: 'It works at small scale, but 200,000 ops a second of churn on a relational primary is expensive and slower than needed.' },
            { text: 'Elasticsearch', why: 'A search engine is built for full-text and aggregations, not high-rate key lookups with expiry.' },
          ],
        },
        {
          id: 'sd-db-choice-q4',
          kind: 'choice',
          level: 3,
          prompt: 'The interviewer says the data will reach 50 TB and asks whether Postgres can still work. What is the best answer?',
          options: [
            { text: 'Yes, by partitioning or sharding on a key like user_id (for example with Citus), accepting that cross-shard queries and transactions get harder; if access is purely by key, a natively partitioned store like DynamoDB is also reasonable', correct: true, why: 'It answers the question, names the cost, and offers an alternative tied to the access pattern.' },
            { text: 'No, relational databases cannot scale horizontally', why: 'A common myth. Sharded Postgres and MySQL run some of the largest products; the cost is operational complexity, not impossibility.' },
            { text: 'Yes, just buy a bigger machine', why: 'Vertical scaling helps for a while, but 50 TB with heavy traffic usually exceeds what one node handles well, and it is a single point of failure.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'sd-db-choice-r1',
          prompt: 'We are storing order history for a food-delivery app. Talk me through how you would choose between Postgres and DynamoDB.',
          seconds: 120,
          outline: [
            'Start from the access patterns: list the main reads and writes',
            'State the scale assumption and whether one node fits',
            'Name what Postgres gives (transactions, joins, ad-hoc queries) and what it costs at scale',
            'Name what DynamoDB gives (key-based scale, managed partitioning) and what it costs (fixed access patterns, GSIs)',
            'Make a decision and tie it to the requirements',
            'Mention your hands-on experience with relational and document stores briefly',
          ],
          model: 'I would start from the access patterns. For order history the main ones are: write an order when it is placed, update its status a few times, show a customer their recent orders, and let support or the store look up orders by id or by store and time range. Orders also connect to payments and menu items, and placing one should be atomic. I have worked with both relational databases and document stores, so I am comfortable with both models. Postgres gives me transactions, foreign keys and flexible queries, which fits the support and reporting lookups well. Its cost is that past a few terabytes or very high write rates I need to partition, probably by customer or store. DynamoDB gives me effortless horizontal scale on key-based access, like partition key customer_id and sort key created_at for "my recent orders", but every other access pattern needs a secondary index designed up front, and ad-hoc reporting is painful. Given the order volume I assumed, which fits on a primary with read replicas, and the need for transactional writes and varied queries, I would choose Postgres, and revisit if write volume grows past what one primary handles.',
          pitfalls: [
            'Arguing SQL versus NoSQL in general instead of from access patterns',
            'Claiming relational databases cannot scale',
            'Choosing DynamoDB without saying how you would serve the non-key queries',
          ],
          followUps: [
            'What would make you switch to DynamoDB?',
            'How would you shard the orders table if you had to?',
            'Where would reporting queries run so they do not hurt the primary?',
          ],
          draft: true,
        },
      ],
    },
    {
      id: 'sd-indexing',
      title: 'Indexes: B-tree, LSM, composite and covering',
      hook: 'Indexes turn full scans into lookups; knowing B-trees versus LSM trees and how composite column order works lets you justify both your database and your schema.',
      minutes: 16,
      predict: {
        prompt: 'A table has an index on (status, created_at). Can it efficiently serve WHERE created_at > yesterday with no condition on status?',
        options: ['Yes, the index contains created_at', 'No, or only poorly', 'Only if the table is small'],
        reveal: 'Not efficiently. A composite index is sorted by status first, then created_at within each status, like a phone book sorted by last name then first name. Finding everyone named "Sam" means reading the whole book.',
      },
      explain: {
        story: {
          body: [
            'An index is the index at the back of a book: a sorted list of keys pointing to where the data lives, so you jump to a page instead of reading every page. It costs extra space and has to be updated every time the book changes.',
            'A B-tree index keeps that list sorted in place, like a filing cabinet where you insert each new card in its exact spot. An LSM tree is more like a journal: you scribble new entries at the end quickly, and periodically recopy them into neatly sorted volumes. The journal is faster to write; looking something up may mean checking a few volumes.',
            'If you have tuned queries, execution plans showing an index seek versus a scan are exactly this idea in practice.',
          ],
          takeaway: 'Indexes trade write cost and space for read speed.',
        },
        visual: {
          body: [
            'B-tree: draw a short, wide tree. The root and inner nodes hold key ranges; the leaves hold sorted keys pointing at rows. Three or four levels cover billions of rows because each node holds hundreds of keys.',
            'LSM: draw writes landing in an in-memory table (with a write-ahead log for durability), which is flushed into immutable sorted files on disk. Background compaction merges those files. Reads check memory first, then the files, using Bloom filters to skip files that cannot contain the key.',
          ],
          code: `B-TREE (Postgres, MySQL InnoDB, SQL Server)
            [  M  ]
        /            \\
   [ D  H ]        [ R  W ]
   / |  \\          /  |  \\
 leaves: sorted keys -> row pointers   (update in place)

LSM TREE (Cassandra, RocksDB, ScyllaDB, HBase)
 write -> WAL + memtable (RAM) --flush--> SSTable L0
                                  compaction merges
                         SSTable L1 ... Ln (sorted, immutable)
 read  -> memtable -> Bloom filter -> SSTables`,
          takeaway: 'B-tree: sorted in place, read-optimized. LSM: append then merge, write-optimized.',
        },
        math: {
          body: [
            'A B-tree lookup costs O(log_b N) page reads, where the fanout b is in the hundreds. With b = 500 and N = 10⁹ rows, log₅₀₀(10⁹) ≈ 3.3, so about four page reads, most of them already cached in memory.',
            'A composite index on (a, b, c) is sorted by a, then b, then c. It can serve queries that constrain a leftmost prefix: a; a and b; a and b and c. Put equality columns first and the range or sort column last. MongoDB documents this as the ESR rule: Equality, Sort, Range.',
            'A covering index contains every column the query needs, so the database answers from the index alone (an index-only scan) without visiting the table. Every index slows inserts and updates, since each one must be maintained on every write.',
          ],
          formula: 'B-tree height ≈ log_b(N),  b ~ 100s  →  3-4 levels for 10⁹ rows\nIndex (a, b, c) serves:  a | a,b | a,b,c | a + ORDER BY b\n                not:     b alone | c alone | b,c\nRule: equality columns first, then sort, then range',
        },
        example: {
          body: [
            'Query: a store\'s 50 most recent orders since a date, returning only id and total. An index on (store_id, created_at) lets the database seek to the store and walk backward by time. Adding order_id and total as included columns makes it covering, so the table is never touched.',
            'In SQL Server the syntax is a nonclustered index with INCLUDE; Postgres has supported INCLUDE since version 11. Note that an index on (created_at, store_id) would be much worse here: the equality column must come first.',
          ],
          code: `SELECT order_id, total
FROM orders
WHERE store_id = ? AND created_at >= ?
ORDER BY created_at DESC
LIMIT 50;

-- equality first, range/sort second, extra columns included
CREATE INDEX idx_orders_store_time
  ON orders (store_id, created_at DESC)
  INCLUDE (order_id, total);`,
          takeaway: 'Equality column first, range column second, include what you select.',
        },
      },
      checks: [
        {
          id: 'sd-indexing-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which storage structure is generally optimized for very high write throughput?',
          options: [
            { text: 'LSM tree', correct: true, why: 'Writes go to memory and a sequential log, then flush as sorted files. There is no random in-place page update on the write path.' },
            { text: 'B-tree', why: 'B-trees update pages in place, which means more random I/O per write. They are generally better for read-heavy workloads.' },
            { text: 'Hash index on a single column', why: 'A hash index speeds up equality lookups but says nothing about write throughput and cannot serve range queries.' },
          ],
        },
        {
          id: 'sd-indexing-q2',
          kind: 'multi',
          level: 2,
          prompt: 'A table has an index on (user_id, created_at). Which queries can use it efficiently? Select all that apply.',
          options: [
            { text: 'WHERE user_id = ?', correct: true, why: 'user_id is the leftmost column, so the index can seek straight to that user.' },
            { text: 'WHERE user_id = ? AND created_at > ?', correct: true, why: 'Equality on the first column then a range on the second is the ideal shape for this index.' },
            { text: 'WHERE user_id = ? ORDER BY created_at DESC LIMIT 20', correct: true, why: 'Within one user the rows are already sorted by created_at, so no separate sort is needed.' },
            { text: 'WHERE created_at > ?', why: 'created_at is not the leftmost column. Rows for that time range are scattered across every user, so the index cannot seek to them.' },
          ],
        },
        {
          id: 'sd-indexing-q3',
          kind: 'choice',
          level: 2,
          prompt: 'What makes an index "covering" for a query?',
          options: [
            { text: 'The index contains every column the query reads, so it can be answered without touching the table', correct: true, why: 'Yes. That saves a lookup per row back to the table (a key lookup in SQL Server terms), which matters a lot for hot queries.' },
            { text: 'The index covers every row in the table', why: 'All normal indexes cover every row. "Covering" is about columns needed by a specific query.' },
            { text: 'The index is on the primary key', why: 'A primary key index is covering only if the query needs nothing beyond the indexed columns (or the table is clustered on it).' },
          ],
        },
        {
          id: 'sd-indexing-q4',
          kind: 'choice',
          level: 3,
          prompt: 'The interviewer asks: "Why not just index every column so every query is fast?" What is the best answer?',
          options: [
            { text: 'Every index must be updated on every insert and update, so writes slow down and storage grows; you index for the queries you actually run', correct: true, why: 'This names the real cost (write amplification and space) and gives the principle: indexes follow access patterns.' },
            { text: 'Databases limit you to one index per table', why: 'False. Tables commonly have several indexes; the limit is cost, not a hard rule.' },
            { text: 'Indexes only help on small tables', why: 'Backwards. Indexes matter most on large tables, where a full scan is expensive.' },
          ],
        },
      ],
    },
    {
      id: 'sd-replication',
      title: 'Replication and read-your-writes',
      hook: 'Replicas give you read scale and survive failures, but asynchronous copies lag, so you must decide which reads can be stale and fix the ones that cannot.',
      minutes: 15,
      explain: {
        story: {
          body: [
            'Picture a head chef who writes every recipe change in the master book, while assistants copy the changes into their own books a little later. Anyone can read from an assistant\'s book, so many people can read at once, but an assistant who has not caught up gives yesterday\'s recipe.',
            'That is leader-follower replication. All writes go to the leader; followers apply the leader\'s change log. Adding followers multiplies read capacity and gives you a standby for failover, but it does not add write capacity.',
            'The classic bug: a user edits their profile, refreshes, and sees the old name because the read hit a follower that had not caught up. Fixing that is called read-your-writes consistency.',
          ],
          takeaway: 'Replicas scale reads and availability, not writes, and they lag.',
        },
        visual: {
          body: [
            'Draw the leader in the middle with arrows to two or three followers labeled "async log". Writes enter only the leader; reads fan out to followers. Annotate the arrow with "lag: ms to seconds".',
            'Beside it, draw the leaderless variant used by Dynamo-style stores such as Cassandra: the client writes to W of N replicas and reads from R of them.',
          ],
          code: `          writes                    reads
 App ---------> [ LEADER ] ---async log---> [ FOLLOWER 1 ] <--- App
                    |      \\--async log---> [ FOLLOWER 2 ] <--- App
                    |                    lag: ms .. seconds
             failover: promote a follower

Leaderless (N = 3):  write to W = 2 replicas, read from R = 2
                     2 + 2 > 3  -> read set overlaps write set`,
          takeaway: 'One writer, many readers, and a lag arrow you must reason about.',
        },
        math: {
          body: [
            'Synchronous replication waits for a follower to confirm before acknowledging the write: no data loss on failover, but every write pays the extra round trip and stalls if that follower is down. Asynchronous replication acknowledges immediately: fast, but a leader crash loses writes not yet copied. Many systems use semi-synchronous: one follower synchronous, the rest asynchronous.',
            'In leaderless systems with N replicas, a write must reach W of them and a read asks R of them. If W + R > N, every read set overlaps every write set in at least one replica, so the read can see the latest acknowledged write (with caveats around concurrent writes and failures).',
          ],
          formula: 'Quorum overlap:   W + R > N\n  N = 3, W = 2, R = 2   → overlap ≥ 1 replica\n  N = 3, W = 1, R = 1   → no guarantee (fast, may be stale)\nRead capacity ≈ (followers + 1) × per-node reads\nWrite capacity ≈ one leader (unchanged by replicas)',
          takeaway: 'W + R > N buys overlap; lowering W or R buys latency.',
        },
        example: {
          body: [
            'Scenario: a social app with one Postgres primary and three read replicas. A user posts a comment, the page reloads from a replica, and the comment is missing. Fix options, cheapest first:',
            'Route a user\'s reads of their own data to the leader for a short window after they write (for example 10-30 seconds, tracked in their session). Or record the leader\'s log position at write time and only read from a replica that has reached it. To avoid the related "time going backward" bug across refreshes, pin each user to one replica (monotonic reads).',
            'Everyone else\'s view of the comment can lag by a second without harm. Strong consistency is only needed where the user would notice.',
          ],
          takeaway: 'Fix read-your-writes for the writer; let everyone else be eventually consistent.',
        },
      },
      checks: [
        {
          id: 'sd-replication-q1',
          kind: 'choice',
          level: 1,
          prompt: 'You add three read replicas to a single-leader Postgres setup. What scales?',
          options: [
            { text: 'Read throughput (and you gain failover candidates), but not write throughput', correct: true, why: 'Every write still goes through the one leader and is replayed on every follower. Replicas only spread reads.' },
            { text: 'Both reads and writes roughly fourfold', why: 'Followers cannot accept writes in leader-follower replication; they apply the leader\'s log.' },
            { text: 'Write throughput only', why: 'Replicas add work to the write path, if anything. They help reads.' },
          ],
        },
        {
          id: 'sd-replication-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A user updates their display name, the page reloads, and the old name appears. Reads go to async replicas. What is the most targeted fix?',
          options: [
            { text: 'Serve that user\'s reads of their own profile from the leader for a short window after a write', correct: true, why: 'This gives read-your-writes for the person who would notice, while everyone else keeps reading from replicas.' },
            { text: 'Make all replication synchronous', why: 'It fixes the symptom but slows every write and lets one slow follower block the leader. Too broad for a single-user problem.' },
            { text: 'Send all reads to the leader', why: 'It works, but throws away the read scaling the replicas were added for.' },
          ],
        },
        {
          id: 'sd-replication-q3',
          kind: 'choice',
          level: 2,
          prompt: 'A leaderless store has N = 5 replicas and you write with W = 3. What is the smallest R that guarantees each read overlaps the latest successful write?',
          options: [
            { text: 'R = 3', correct: true, why: '3 + 3 = 6 > 5, so any 3 readers include at least one replica that took the write.' },
            { text: 'R = 2', why: '3 + 2 = 5, which is not greater than 5. The two replicas you read could both be ones that missed the write.' },
            { text: 'R = 1', why: '3 + 1 = 4 ≤ 5. A single replica read may well be one of the two that did not get the write.' },
            { text: 'R = 5', why: 'This also satisfies the rule, but it is not the smallest, and it means one slow replica slows every read.' },
          ],
        },
        {
          id: 'sd-replication-q4',
          kind: 'choice',
          level: 3,
          prompt: 'With asynchronous replication, the leader crashes and a follower is promoted. What is the main risk?',
          options: [
            { text: 'Writes the old leader acknowledged but had not yet shipped are lost, and if the old leader comes back still thinking it is leader you can get split brain', correct: true, why: 'Async acknowledgments promise durability on one node only. Failover needs fencing so the old leader cannot keep accepting writes.' },
            { text: 'No risk; promotion is lossless by definition', why: 'Only synchronous (or semi-synchronous) replication guarantees the promoted follower has every acknowledged write.' },
            { text: 'Reads become slower because there are fewer followers', why: 'Possibly true but minor. The serious risk is losing acknowledged writes and having two leaders.' },
          ],
        },
      ],
    },
    {
      id: 'sd-sharding',
      title: 'Sharding and partitioning',
      hook: 'When one node cannot hold the data or the writes, you split by a shard key; the key choice decides whether load is even, which queries stay cheap, and how painful growth is.',
      minutes: 16,
      explain: {
        story: {
          body: [
            'A library that outgrows its building can split books across branches. Split by author\'s last name (range) and browsing "all authors starting with M" is easy, but one branch drowns if every new bestseller starts with M. Split by a hash of the book id and load is even, but "all authors starting with M" means asking every branch.',
            'That is the core trade-off: range partitioning keeps neighbors together for range scans but risks hot spots; hash partitioning spreads load but scatters ranges. Either way, choose the shard key so your most common query hits exactly one shard.',
            'A hot key is a single key with outsized traffic, such as a celebrity account or a viral event. No amount of extra shards helps, because one key lives on one shard.',
          ],
          takeaway: 'The shard key should match your main access pattern and spread load evenly.',
        },
        visual: {
          body: [
            'Draw a consistent-hashing ring. Each node owns the arc of hash space up to its position, and each key goes to the next node clockwise. Adding a node only steals keys from its clockwise neighbor.',
            'Real systems place many virtual nodes per physical node around the ring, which evens out load and spreads a failed node\'s keys over many survivors.',
          ],
          code: `            hash ring (0 .. 2³²)
                 [A]
          k1 •         • k2
       [D]                 [B]
          k4 •         • k3
                 [C]
  key -> next node clockwise:  k1->A  k2->B  k3->C  k4->D
  add node E between A and B -> only keys in (A, E] move to E

  Virtual nodes: A1..A100, B1..B100, ... spread on the ring`,
          takeaway: 'On a ring, adding a node moves only its share of keys.',
        },
        math: {
          body: [
            'With naive hash(key) mod N, changing N remaps almost every key: going from N to N + 1 shards moves about N/(N + 1) of keys, so 4 to 5 moves about 80%. Consistent hashing moves only about 1/(N + 1), so 4 to 5 moves about 20%, which is just the new node\'s fair share.',
            'A hot key receiving a fraction f of all traffic puts f × total load on one shard regardless of shard count. Mitigations split the key (append a suffix 0-9 and spread across ten shards, then merge on read), cache it, or give it dedicated capacity.',
          ],
          formula: 'mod-N resharding: fraction moved ≈ N / (N + 1)     (4 → 5: ~80%)\nconsistent hash : fraction moved ≈ 1 / (N + 1)     (4 → 5: ~20%)\nhot key load    = f × total QPS  (independent of shard count)\nlogical shards  : e.g. 1,024 partitions mapped onto physical nodes',
        },
        example: {
          body: [
            'Chat messages: shard by conversation_id. "Load this conversation" hits one shard and messages stay ordered there. Sharding by message_id would spread each conversation across every shard and turn every read into a scatter-gather.',
            'Multi-tenant SaaS sharded by tenant_id where one tenant is 30% of traffic: move that tenant to dedicated shards, or shard it internally by (tenant_id, user_id). For future growth, pre-split into many logical partitions (say 1,024) mapped onto a few physical nodes, so resharding is moving whole partitions, not rehashing rows.',
            'Cross-shard queries (global leaderboards, admin reports) are served by a separate pipeline into an analytics store or by scatter-gather with a limit, not by the sharded OLTP path.',
          ],
          takeaway: 'Shard by the id of the thing you read together.',
        },
      },
      checks: [
        {
          id: 'sd-sharding-q1',
          kind: 'choice',
          level: 1,
          prompt: 'You range-shard an events table by timestamp. What problem appears?',
          options: [
            { text: 'All new writes land on the newest shard, which becomes a hot spot', correct: true, why: 'Time-ordered keys send every insert to the same range. A common fix is a compound key such as (hash bucket, time).' },
            { text: 'Range scans over time become impossible', why: 'The opposite: range sharding by time makes time-range scans easy. The problem is write concentration.' },
            { text: 'Data cannot be replicated', why: 'Sharding and replication are independent; each shard can be replicated normally.' },
          ],
        },
        {
          id: 'sd-sharding-q2',
          kind: 'choice',
          level: 2,
          prompt: 'You go from 4 to 5 shards using hash(key) mod N. Roughly what fraction of keys must move?',
          options: [
            { text: 'About 80%', correct: true, why: 'A key stays put only when hash mod 4 equals hash mod 5, which happens for about 1 in 5 keys. Consistent hashing would move only about 20%.' },
            { text: 'About 20%', why: 'That is what consistent hashing achieves. Plain mod N remaps far more.' },
            { text: 'About 50%', why: 'Not a property of either scheme. Work through mod 4 versus mod 5 on a few numbers to see that most change.' },
          ],
        },
        {
          id: 'sd-sharding-q3',
          kind: 'choice',
          level: 2,
          prompt: 'One celebrity\'s profile receives 40% of all reads, and its shard is overloaded. You double the number of shards. What happens?',
          options: [
            { text: 'Nothing improves for that key: it still lives on one shard. You need key splitting, caching or replicas for that key', correct: true, why: 'Hot-key load does not depend on shard count. Cache the profile or replicate it across several nodes.' },
            { text: 'Load on the hot shard halves', why: 'Doubling shards spreads other keys, but the celebrity key still maps to exactly one shard.' },
            { text: 'Consistent hashing automatically splits hot keys', why: 'Consistent hashing balances key counts, not per-key traffic. It does not split a single key.' },
          ],
        },
        {
          id: 'sd-sharding-q4',
          kind: 'choice',
          level: 3,
          prompt: 'For a chat app whose main read is "messages in conversation X, newest first", which shard key is best?',
          options: [
            { text: 'conversation_id', correct: true, why: 'Every read targets one shard and messages for a conversation stay together and ordered. Very large group chats may need sub-partitioning by time.' },
            { text: 'message_id', why: 'Load is even, but each conversation is scattered across all shards, so every read becomes a scatter-gather.' },
            { text: 'sender_user_id', why: 'A conversation has multiple senders, so loading it would hit several shards and need a merge.' },
            { text: 'created_at', why: 'Time-range sharding makes the newest shard hot and scatters a conversation across time ranges.' },
          ],
        },
      ],
    },
    {
      id: 'sd-consistency',
      title: 'Consistency, CAP and isolation',
      hook: 'Decide per feature whether stale reads are acceptable, explain the choice with CAP and PACELC, and prevent double-booking with the right transactional pattern.',
      minutes: 18,
      explain: {
        story: {
          body: [
            'A bank balance and a like count are both numbers, but you treat them differently. If two ATMs disagree on your balance, money can be spent twice. If two people see 1,203 versus 1,205 likes for a moment, nobody cares. Strong consistency is for the first kind of data; eventual consistency is fine for the second.',
            'CAP says that when the network splits replicas apart, a system must either refuse some requests (stay consistent) or answer with possibly stale data (stay available). PACELC adds the everyday case: even with no partition, you trade latency against consistency, because waiting for replicas to agree takes time.',
            'In an interview, state consistency per feature, not for the whole system: "seat booking must be strongly consistent; the event listing can be eventually consistent."',
          ],
          takeaway: 'Consistency is a per-feature decision, justified by what goes wrong if data is stale.',
        },
        visual: {
          body: [
            'Draw two data centers with a broken link between them and a client on each side writing to the same record. Ask out loud: does the right side reject writes (CP) or accept them and reconcile later (AP)?',
            'Under it, write the PACELC line so you remember that most of the time there is no partition and the real trade is latency.',
          ],
          code: `  Client 1 -> [ DC East ]  ~~X~~ partition ~~X~~  [ DC West ] <- Client 2
                 x = 5                                  x = ?

  CP: West refuses or waits      -> correct, but unavailable
  AP: West answers / accepts     -> available, may be stale

  PACELC:  if Partition -> choose A or C
           Else          -> choose Latency or Consistency`,
          takeaway: 'Partitions force A vs C; normal operation forces L vs C.',
        },
        math: {
          body: [
            'Strong (linearizable): every read sees the latest completed write, as if there were one copy. Eventual: if writes stop, replicas converge. Read-your-writes: you always see your own writes. Causal: if B was caused by A, nobody sees B without A.',
            'Isolation levels define which anomalies a transaction can see. Read committed is the default in both Postgres and SQL Server. Postgres repeatable read is snapshot isolation: no non-repeatable reads, but write skew is still possible. Only serializable prevents all of these, at the cost of retries or blocking.',
          ],
          formula: 'Level             dirty read  non-repeatable  phantom  write skew\nRead uncommitted  possible    possible        possible possible\nRead committed    no          possible        possible possible\nRepeatable read*  no          no              varies   possible\nSerializable      no          no              no       no\n* Postgres repeatable read = snapshot isolation',
          takeaway: 'Default read committed does not stop double-booking on its own.',
        },
        example: {
          body: [
            'Ticketmaster seat holds. Two users click the same seat. Under read committed, "check if available, then insert a hold" lets both checks pass before either insert. Make the check and the write one atomic statement: a conditional update that only succeeds if the seat is still available, then check the affected row count.',
            'Alternatives: SELECT ... FOR UPDATE to lock the row, a unique constraint on (event_id, seat_id) in a holds table, or serializable isolation with retries. Meanwhile the event search page reads from replicas or a search index and can be seconds stale.',
          ],
          code: `-- atomic hold: succeeds for exactly one user
UPDATE seats
   SET status = 'HELD',
       held_by = :userId,
       hold_expires_at = now() + interval '10 minutes'
 WHERE seat_id = :seatId
   AND (status = 'AVAILABLE'
        OR (status = 'HELD' AND hold_expires_at < now()));
-- rows affected = 1 -> you got it; 0 -> someone else did`,
          takeaway: 'Put the check and the write in one atomic statement.',
        },
      },
      checks: [
        {
          id: 'sd-consistency-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What does CAP say a distributed system must choose between during a network partition?',
          options: [
            { text: 'Consistency and availability', correct: true, why: 'With replicas cut off, a node can either refuse requests to avoid stale answers or answer with what it has.' },
            { text: 'Consistency and partition tolerance, picking any two of three at all times', why: 'Partitions happen whether you like it or not, so "P" is not really optional. The choice arises when one occurs.' },
            { text: 'Latency and throughput', why: 'That is a performance trade-off, not what CAP describes. PACELC brings latency in for the no-partition case.' },
          ],
        },
        {
          id: 'sd-consistency-q2',
          kind: 'multi',
          level: 2,
          prompt: 'Which of these can usually tolerate eventual consistency? Select all that apply.',
          options: [
            { text: 'Like and view counts on a post', correct: true, why: 'A count that is briefly behind harms nobody, and relaxing consistency lets you absorb huge write rates.' },
            { text: 'Another user\'s profile bio', correct: true, why: 'A few seconds of staleness is invisible. Only the editor needs read-your-writes.' },
            { text: 'Deducting money from a wallet balance', why: 'Stale reads here allow double spending. Balance changes need strong consistency (or a carefully reconciled ledger).' },
            { text: 'Assigning a specific concert seat', why: 'Two users must never hold the same seat. This needs an atomic, strongly consistent write.' },
          ],
        },
        {
          id: 'sd-consistency-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug: under read committed, two users book the last room at the same moment and both succeed.',
          context: 'BEGIN;\nSELECT count(*) FROM bookings WHERE room_id = 7 AND night = :d;  -- 0\n-- application checks: 0 < capacity 1, OK\nINSERT INTO bookings (room_id, night, user_id) VALUES (7, :d, :u);\nCOMMIT;',
          options: [
            { text: 'Check-then-insert is not atomic: both transactions read 0 before either inserts. Use a unique constraint on (room_id, night), a row lock, or serializable isolation', correct: true, why: 'This is write skew. Read committed does not stop it. A constraint or lock makes the second insert fail or wait.' },
            { text: 'The SELECT should use count(1) instead of count(*)', why: 'They behave the same. The problem is concurrency, not the count syntax.' },
            { text: 'COMMIT is missing a retry', why: 'Retrying would not help: both commits succeed, which is exactly the bug.' },
          ],
        },
        {
          id: 'sd-consistency-q4',
          kind: 'choice',
          level: 3,
          prompt: 'There is no network partition right now, yet your replicated database still makes you choose something per request. According to PACELC, what is it?',
          options: [
            { text: 'Latency versus consistency: wait for replicas to agree, or answer fast from one that may be behind', correct: true, why: 'This is the "Else" half of PACELC. For example, DynamoDB reads are eventually consistent by default, and strongly consistent reads are an option you request per read.' },
            { text: 'Availability versus partition tolerance', why: 'With no partition there is nothing to tolerate. PACELC\'s point is that latency is the everyday trade.' },
            { text: 'Nothing: without a partition, every system is strongly consistent', why: 'Async replicas can be behind at any time. Consistency still costs the latency of coordination.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'sd-storage-q1',
      kind: 'choice',
      level: 2,
      prompt: 'A read-heavy service (100 reads per write) on one Postgres primary sees read p99 climbing while write latency is fine and the reads already use good indexes. What do you add first?',
      options: [
        { text: 'Read replicas behind a read/write split, with read-your-writes handling for users\' own recent changes', correct: true, why: 'The bottleneck is read capacity on one node. Replicas spread reads; the read-your-writes rule handles the lag that comes with them.' },
        { text: 'Shard the database by user id', why: 'Sharding solves write and storage limits. Writes are fine here, so sharding adds complexity without targeting the problem.' },
        { text: 'Raise the isolation level to serializable', why: 'Stricter isolation adds coordination and makes reads slower, not faster.' },
        { text: 'Migrate to Cassandra', why: 'A rewrite onto a write-optimized store does not address a read-capacity problem that replicas (or a cache) solve cheaply.' },
      ],
    },
    {
      id: 'sd-storage-q2',
      kind: 'choice',
      level: 2,
      prompt: 'A leaderless store runs with N = 3, W = 1, R = 1. What do you get?',
      options: [
        { text: 'Very low latency, but reads may miss the latest write because read and write sets need not overlap', correct: true, why: '1 + 1 = 2, which is not greater than 3. It is a deliberate latency-over-consistency choice.' },
        { text: 'Strong consistency, because every replica eventually gets every write', why: 'Eventually is not strongly. Right after a write, a read may hit a replica that has not received it.' },
        { text: 'Writes fail if any replica is down', why: 'With W = 1 a write needs only one replica, so this setting is very tolerant of failures.' },
      ],
    },
    {
      id: 'sd-storage-q3',
      kind: 'choice',
      level: 3,
      prompt: 'You are ingesting 1 million metric points per second, always queried by (metric name, time range). Which storage design fits best?',
      options: [
        { text: 'An LSM-based wide-column or time-series store, partitioned by (metric, time bucket) and clustered by timestamp', correct: true, why: 'LSM absorbs the write rate, the time bucket stops any single metric partition from growing forever, and the query hits one or a few partitions in order.' },
        { text: 'A single Postgres table with a B-tree index on timestamp', why: '1 million inserts per second exceeds a single relational primary, and a timestamp-only index makes every insert hit the same hot end of the tree.' },
        { text: 'A document store with one document per metric holding an array of all points', why: 'Documents would grow without bound and every write rewrites a huge document.' },
      ],
    },
    {
      id: 'sd-storage-q4',
      kind: 'multi',
      level: 3,
      prompt: 'Which statements are true? Select all that apply.',
      options: [
        { text: 'Hash sharding makes range scans over the shard key expensive', correct: true, why: 'Adjacent keys hash to different shards, so a range becomes a scatter-gather across all of them.' },
        { text: 'A composite index on (a, b) can serve WHERE a = ? ORDER BY b without a separate sort', correct: true, why: 'Within each value of a, rows are already ordered by b.' },
        { text: 'Asynchronous replication can lose acknowledged writes on failover', correct: true, why: 'The leader acknowledged before followers had the change; if it dies, the promoted follower never saw it.' },
        { text: 'Consistent hashing removes hot keys', why: 'It balances how many keys each node owns, not how much traffic one key receives.' },
        { text: 'Adding read replicas increases write throughput', why: 'Every replica replays every write; only the leader accepts writes.' },
      ],
    },
  ],
};
