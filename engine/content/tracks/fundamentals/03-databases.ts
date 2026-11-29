import type { Unit } from '../../types.ts';

export const databases: Unit = {
  id: 'fn-db',
  track: 'fundamentals',
  title: 'Database internals',
  icon: 'DB',
  blurb: "How SQL Server, Postgres and Mongo store, index, lock and version your data, and how to turn that into strong answers about your own query tuning.",
  concepts: [
    {
      id: 'fn-db-storage',
      title: 'B-trees vs LSM trees',
      hook: "You will explain why relational databases use B-trees, why write-heavy stores use LSM trees, and what each trades away.",
      explain: {
        story: {
          body: [
            "A B-tree is a well-organised filing cabinet: every folder has a fixed place, so finding one is quick, but adding a page means opening the right drawer and sometimes reshuffling it. Reads are cheap; each write is a small random edit.",
            "An LSM tree is an inbox tray: new papers go on top instantly, and every so often someone sorts the tray into tidy boxes and merges old boxes together. Writes are very cheap, but a read may have to check the tray and several boxes.",
          ],
          takeaway: "B-tree: update in place, read-optimised. LSM: append and merge later, write-optimised.",
        },
        visual: {
          body: [
            "Draw a B+tree three levels deep: a root page, internal pages with keys and child pointers, and leaf pages holding rows (clustered) or keys plus row pointers (secondary), linked left to right for range scans.",
            "Draw an LSM: writes go to the write-ahead log and an in-memory memtable; when full it is flushed as an immutable sorted file (SSTable). Background compaction merges SSTables. Reads check the memtable, then SSTables newest first, using Bloom filters to skip files that cannot contain the key.",
          ],
          code: `B+tree (8 KB pages, fan-out ~hundreds)
            [ 40 | 80 ]
          /      |      \\
   [10|20|30] [50|60|70] [90|..]      internal
     |  |  |    |  |  |
   leaf <-> leaf <-> leaf <-> leaf    rows / row pointers

LSM
 write -> WAL + memtable --flush--> L0: [sst][sst]
                                    L1: [ sst ][ sst ]  <- compaction
 read  -> memtable -> L0 -> L1 ... (Bloom filter skips files)`,
          takeaway: "B-tree depth stays tiny because each page holds hundreds of keys.",
        },
        math: {
          body: [
            "B+tree lookups are O(log_f n) page reads, where the fan-out f is in the hundreds. With f = 500, three levels address 500³ = 125 million keys and four levels about 62 billion, and the top levels stay cached in memory. Postgres and SQL Server both use 8 KB pages.",
            "LSM trees turn random writes into sequential ones, giving high write throughput, at the cost of read amplification (several places to check) and write amplification (data rewritten during compaction). RocksDB, LevelDB, Cassandra and ScyllaDB use LSMs.",
            "Your databases: SQL Server and Postgres indexes are B-trees (Postgres also has GIN, GiST, BRIN and hash). MongoDB's default WiredTiger engine stores collections and indexes as B-trees.",
          ],
          formula: "B+tree lookup ≈ log_f(n) page reads, f ≈ 100–500\n500^3 = 1.25 × 10^8 keys in 3 levels\nLSM: cheap writes; reads check memtable + several SSTables",
          takeaway: "Read-heavy, range-query OLTP: B-tree. Very high ingest with simpler reads: LSM.",
        },
        example: {
          body: [
            "An interviewer asks you to design storage for an event log ingesting 200k writes per second, read mostly by recent key. An LSM-based store fits: sequential writes keep up with ingest, and recent data is in the memtable or newest SSTables.",
            "For an internal business app, with frequent filtered reads, joins and range queries on dates and amounts, a B-tree relational database such as PostgreSQL or SQL Server is the right shape.",
          ],
          takeaway: "Match the structure to the access pattern, and say the trade-off out loud.",
        },
      },
      checks: [
        {
          id: 'fn-db-storage-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why do B-tree indexes need only 3–4 page reads to find one row among hundreds of millions?',
          options: [
            { text: 'Each page holds hundreds of keys, so the tree is very wide and shallow', correct: true, why: "High fan-out makes the height log base ~500 of n, and the top levels are usually cached." },
            { text: 'Rows are hashed directly to their page', why: "That describes a hash index. B-trees keep keys sorted, which is what makes range scans possible." },
            { text: 'The whole table is always in memory', why: "Not required. Even on disk, a shallow tree means few page reads." },
          ],
        },
        {
          id: 'fn-db-storage-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which workload most favours an LSM-tree store over a B-tree?',
          options: [
            { text: 'Very high-rate inserts of time-series or event data, with simple key lookups', correct: true, why: "LSMs batch writes in memory and flush them sequentially, sustaining far higher ingest." },
            { text: 'Complex ad-hoc reporting with many range scans and joins', why: "Reads in an LSM may touch several files. B-tree relational engines serve this better." },
            { text: 'A small table that is read constantly and rarely written', why: "Writes are not the bottleneck, so the LSM advantage does not apply." },
          ],
        },
        {
          id: 'fn-db-storage-q3',
          kind: 'choice',
          level: 3,
          prompt: "An interviewer asks what 'compaction' is and what happens if it falls behind in an LSM store. Best answer?",
          options: [
            { text: 'Background merging of SSTables that drops overwritten and deleted entries; if it lags, files pile up, reads slow down and disk usage grows', correct: true, why: "Read amplification rises with the number of files to check, and stale data is not reclaimed." },
            { text: 'Rebalancing B-tree pages after a split; falling behind causes deadlocks', why: "That conflates the two structures. Compaction is an LSM concept." },
            { text: 'Compressing the WAL; falling behind loses data', why: "Compaction merges data files. The WAL protects durability independently." },
          ],
        },
      ],
      minutes: 13,
    },
    {
      id: 'fn-db-indexes',
      title: 'Indexes, column order and query plans',
      hook: "You will choose a composite index column order, read an execution plan, and explain why an index speeds reads but slows writes.",
      predict: {
        prompt: 'You have an index on (store_id, created_at). Which query can it NOT seek efficiently?',
        options: ['WHERE store_id = 7', 'WHERE store_id = 7 AND created_at > ?', 'WHERE created_at > ?'],
        reveal: "The third. A composite index is sorted by its first column, then the second within it, like a phone book by last name then first name. Without store_id, matching created_at values are scattered across every store's section.",
      },
      explain: {
        story: {
          body: [
            "An index is the index at the back of a textbook: instead of reading every page (a table scan), you jump to the right ones. But every time the book changes, the index must be updated too, so each extra index slows every insert, update and delete that touches its columns.",
            "A composite index is a phone book sorted by last name, then first name. It is great for 'Rivera, Sam' and for 'everyone named Rivera', useless for 'everyone named Sam'.",
          ],
          takeaway: "Indexes trade write cost and storage for read speed. Column order decides which queries they serve.",
        },
        visual: {
          body: [
            "Draw the index (store_id, created_at) as sorted pairs: (7, Jan 1), (7, Jan 3), (7, Feb 2), (8, Jan 1)... A query for store 7 after Jan 2 seeks to (7, Jan 2) and reads forward until store_id changes. A query on created_at alone has no starting point.",
            "Draw a plan tree, read from the innermost leaf up. Scan nodes at the leaves, joins in the middle, sort or aggregate at the top. The node with the biggest gap between estimated and actual rows is usually the problem.",
          ],
          code: `Postgres: EXPLAIN (ANALYZE, BUFFERS) SELECT ...
Limit  (actual time=0.05..0.31 rows=20)
  -> Index Scan using ix_orders_store_created on orders
       Index Cond: (store_id = 7 AND created_at > '2025-06-01')
       (actual rows=20 loops=1)  Buffers: shared hit=6

before the index:
  -> Seq Scan on orders  Filter: (store_id = 7 ...)
       Rows Removed by Filter: 4,812,330

SQL Server: Index Seek (good)  vs  Index/Table Scan,  Key Lookup (extra trip per row)`,
          takeaway: "Seek = jump to a range. Scan = read everything. Filter removing millions of rows = missing index.",
        },
        math: {
          body: [
            "Leftmost-prefix rule: an index on (a, b, c) supports seeks on a; a and b; a, b and c; and a = ? ORDER BY b. Put equality-filtered columns first and the range or sort column last, because columns after a range predicate cannot be used for seeking. Some engines (Oracle, MySQL 8.0.13+, Postgres 18) can skip-scan on b alone when a has few distinct values, but do not rely on it.",
            "A covering index contains every column the query needs, enabling an index-only scan in Postgres or avoiding Key Lookups in SQL Server (use INCLUDE columns). Write cost: each insert updates every index on the table; an update touches each index containing a changed column.",
            "Indexes stop helping when the predicate is not sargable: a function on the column (WHERE YEAR(created_at) = 2025), a leading wildcard (LIKE '%abc'), or an implicit type conversion. In SQL Server, comparing a varchar column to an nvarchar parameter can convert every row and turn a seek into a scan. Low-selectivity filters (status with 3 values) often scan anyway because reading most of the table is cheaper.",
          ],
          formula: "index (a, b, c) serves: a | a,b | a,b,c | a=? ORDER BY b\nrule: equality columns first, then range/sort column\nwrite cost ∝ number of indexes touched",
          takeaway: "Equality first, range last; keep predicates sargable; measure with the actual plan.",
        },
        example: {
          body: [
            "A Spring endpoint lists a user's expense reports by status, newest first: WHERE employee_id = ? AND status = ? ORDER BY submitted_at DESC. The plan shows a clustered index scan and a sort.",
            "Index (employee_id, status, submitted_at) lets the engine seek to the employee and status and read rows already in date order, no sort needed. INCLUDE the few displayed columns and the Key Lookups disappear as well.",
          ],
          code: `-- SQL Server
CREATE INDEX ix_reports_emp_status_date
  ON expense_report (employee_id, status, submitted_at DESC)
  INCLUDE (amount, title);

-- Not sargable: function on the column forces a scan
SELECT * FROM expense_report WHERE YEAR(submitted_at) = 2025;
-- Sargable rewrite: a range on the bare column
SELECT * FROM expense_report
WHERE submitted_at >= '2025-01-01' AND submitted_at < '2026-01-01';`,
          takeaway: "Design the index from the WHERE and ORDER BY, then confirm the seek in the plan.",
          task: {
            title: "Speed up a filtered, sorted list",
            problem: "List one employee's expense reports with a given status, newest first, without reading the whole table or sorting; and find every report submitted in 2025.",
            result: "The list query seeks the index and reads rows already in date order; the 2025 filter is sargable.",
          },
        },
      },
      checks: [
        {
          id: 'fn-db-indexes-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why does adding indexes slow down inserts?',
          options: [
            { text: 'Every index on the table must be updated with each new row', correct: true, why: "Five indexes means roughly five extra B-tree inserts per row, plus more WAL or log volume." },
            { text: 'Indexes lock the whole table during inserts', why: "Normal inserts take row or page locks, not table locks. The cost is maintaining each index structure." },
            { text: 'They do not; indexes only affect reads', why: "Indexes are copies of data in sorted form, and copies must be kept in sync." },
          ],
        },
        {
          id: 'fn-db-indexes-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which index best serves this query?',
          context: `SELECT id, total FROM orders
WHERE store_id = ? AND status = 'OPEN' AND created_at >= ?
ORDER BY created_at;`,
          options: [
            { text: '(store_id, status, created_at)', correct: true, why: "Two equality columns first, then the range and sort column. The engine seeks once and reads in order." },
            { text: '(created_at, store_id, status)', why: "Leading with the range column means scanning every store's rows in that date range and filtering." },
            { text: 'Separate single-column indexes on each column', why: "The engine might combine them, but one composite index matching the query is far more efficient and avoids a sort." },
          ],
        },
        {
          id: 'fn-db-indexes-q3',
          kind: 'choice',
          level: 2,
          prompt: 'There is an index on created_at, but this query still does a full scan. Why?',
          context: `SELECT * FROM orders
WHERE date_trunc('day', created_at) = '2025-06-01';  -- Postgres`,
          options: [
            { text: 'Wrapping the column in a function makes the predicate non-sargable, so the index order cannot be used', correct: true, why: "Rewrite as created_at >= '2025-06-01' AND created_at < '2025-06-02', or create an expression index on date_trunc('day', created_at). The range form works in every engine." },
            { text: 'SELECT * always forces a table scan', why: "SELECT * may add lookups, but it does not prevent a seek on a good predicate." },
            { text: 'Date columns cannot be indexed', why: "They can and commonly are." },
          ],
        },
        {
          id: 'fn-db-indexes-q4',
          kind: 'choice',
          level: 3,
          prompt: "EXPLAIN ANALYZE shows a node estimated at 12 rows but actually returning 480,000, and the planner chose a nested loop. What is the likely problem and fix?",
          options: [
            { text: 'Stale or insufficient statistics misled the planner; run ANALYZE (or UPDATE STATISTICS), then recheck the plan', correct: true, why: "Bad estimates lead to bad join choices. A nested loop is great for 12 rows and terrible for 480,000." },
            { text: 'The server needs more RAM', why: "Memory does not fix a plan chosen on wrong row counts." },
            { text: 'Nested loops are always slow; force a hash join everywhere', why: "Nested loops are ideal for small outer inputs. The issue is the misestimate, not the operator." },
          ],
        },
      ],
      rehearse: [
        {
          id: 'fn-db-indexes-r1',
          prompt: 'Your resume says you made slow queries much faster. How did you find and fix them?',
          seconds: 150,
          outline: [
            'Context: the app, the symptom, and how it was noticed',
            'How you measured: baseline timings, execution plans, query stats',
            'What the plans showed (scans, key lookups, N+1, non-sargable predicates)',
            'The specific fixes and why each worked',
            'Result with the real numbers and how you verified them',
            'What you would do next or do differently',
          ],
          model: "At [your company] I work on [the app], [the stack, for example Java and Spring Boot services over SQL Server or PostgreSQL]. We noticed [the symptom, for example slow page loads on a specific screen or a timed-out batch], and I started by getting a baseline: [how you measured, for example timing the endpoint and capturing the actual execution plan with SET STATISTICS IO and TIME ON]. The plans showed [what you found, for example a clustered index scan with a residual predicate, key lookups, or a function on a date column that made it non-sargable]. On the application side I also checked how many queries each request ran, because [whether there was an N+1 pattern in the Spring code]. The fixes were [the changes, for example a composite index ordered equality columns first with INCLUDE columns, rewriting the predicate as a range, and collapsing per-row queries into one join]. I re-ran the same measurements afterwards and [the real before and after numbers for the main query]. If I did it again, I'd [what you would add, for example set up Query Store or a slow-query alert so regressions get caught automatically].",
          pitfalls: ['Saying "I added an index" with no measurement or plan', 'Taking credit for team work without saying what you personally did', 'Quoting numbers you cannot explain the baseline for'],
          followUps: ['How did you decide on the column order?', 'Did the new index slow down writes?', 'How did you make sure it did not regress later?', 'What is parameter sniffing?'],
          draft: true,
        },
      ],
      minutes: 18,
    },
    {
      id: 'fn-db-app-side',
      title: 'N+1 queries and connection pooling',
      hook: "You will spot N+1 queries in ORM code, fix them, and size a connection pool against the database's real limits.",
      explain: {
        story: {
          body: [
            "N+1 is going to the store once for a shopping list, then going back once for every item on it. Each trip is quick, but 200 trips add up. The fix is one trip with the whole list.",
            "A connection pool is a set of rented cars kept running in the lot. Opening a fresh database connection means TCP, TLS, authentication and, in Postgres, a new server process; renting one from the pool is nearly free. But the lot has a fixed number of cars, and that number is set by the database, not by how many requests you get.",
          ],
          takeaway: "Batch the trips; reuse connections; size the pool to the database, not the traffic.",
        },
        visual: {
          body: [
            "Draw the timeline of an N+1: one query for 50 orders, then 50 small queries for each order's store. With 1 ms round trips that is 51 ms of pure waiting, plus per-query overhead on the server.",
            "Draw a pool: 200 request threads on the left, 10 connections in the middle, one database on the right. Threads borrow, use and return. If a thread holds a connection while it calls a slow HTTP API, the 10 run out and everyone queues.",
          ],
          code: `N+1                         fixed
SELECT * FROM orders;       SELECT o.*, s.name
SELECT * FROM store WHERE   FROM orders o
  id = 1;                   JOIN store s ON s.id = o.store_id;
SELECT ... id = 2;
... x 50                    (or WHERE id IN (...) in one batch)

[200 threads] --borrow--> [pool: 10 conns] ---> DB (max_connections=100)
          waits here when all 10 are out`,
          takeaway: "Query count should not grow with result size. Pool size is a cap, not a target.",
        },
        math: {
          body: [
            "JPA defaults: @ManyToOne and @OneToOne are EAGER, @OneToMany and @ManyToMany are LAZY. Accessing a lazy collection inside a loop fires one query per parent. Fixes: JOIN FETCH, @EntityGraph, or Hibernate batch fetching (default_batch_fetch_size), which loads children with IN (...) batches.",
            "Spring Boot uses HikariCP with maximumPoolSize defaulting to 10. Postgres max_connections defaults to 100, and each connection is a backend process using several MB, so 20 app instances × 10 connections already saturates it; PgBouncer multiplexes many client connections onto fewer server ones. Go's database/sql pools too: SetMaxOpenConns defaults to unlimited (0) and SetMaxIdleConns to 2, so set both.",
            "HikariCP's guidance starts from connections ≈ cores × 2 + effective spindles on the database server, which is surprisingly small. More connections than the database can run concurrently only adds contention.",
          ],
          formula: "N+1 cost ≈ (N + 1) × round trip\ntotal connections = instances × pool size ≤ DB limit (minus admin headroom)\nHikari starting point: pool ≈ DB cores × 2 + spindles",
          takeaway: "Add up pools across every instance before you raise any pool size.",
        },
        example: {
          body: [
            "A Spring endpoint returns 100 expense reports with their line items. Logs with spring.jpa.show-sql (or Hibernate statistics) show 101 queries. One JOIN FETCH query replaces them.",
            "In Go, a Gin handler that opens sql.Open per request creates a new pool every time and never closes it. sql.Open should run once at startup; the *sql.DB is safe for concurrent use and is the pool.",
          ],
          code: `// N+1: one query for reports, then one per report for items
List<Report> reports = repo.findByEmployeeId(empId);
for (Report r : reports) total += r.getItems().size(); // lazy load each time

// Fixed: one query
@Query("select distinct r from Report r left join fetch r.items where r.employeeId = :emp")
List<Report> findWithItems(@Param("emp") long emp);

// Go: one pool for the whole process
db, err := sql.Open("pgx", dsn)
db.SetMaxOpenConns(20)
db.SetMaxIdleConns(20)
db.SetConnMaxLifetime(30 * time.Minute)`,
          takeaway: "Watch query counts per request in logs, and create pools once at startup.",
          task: {
            title: "Load reports with their items",
            problem: "Load an employee's expense reports together with their line items, and give a Go service one shared database pool for its whole life.",
            result: "100 reports and their items load in 1 query, not 101; one pool of at most 20 connections.",
          },
        },
      },
      checks: [
        {
          id: 'fn-db-app-side-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is an N+1 query problem?',
          options: [
            { text: 'One query loads N parent rows, then N more queries load related data one parent at a time', correct: true, why: "Query count grows with result size. A join or a batched IN query fixes it." },
            { text: 'A query that returns one row too many', why: "That is an off-by-one bug, unrelated to N+1." },
            { text: 'A query that joins N + 1 tables', why: "Joining many tables is one query. N+1 is about many separate round trips." },
          ],
        },
        {
          id: 'fn-db-app-side-q2',
          kind: 'choice',
          level: 2,
          prompt: 'How many SQL queries does this code run for 50 orders, if Order.customer is a lazy @ManyToOne and customers are all distinct?',
          context: `List<Order> orders = orderRepo.findTop50ByOrderByIdDesc();
for (Order o : orders) {
    names.add(o.getCustomer().getName());
}`,
          options: [
            { text: '51', correct: true, why: "One for the orders, then one per order when each lazy customer proxy is first touched." },
            { text: '1', why: "Only with a JOIN FETCH or entity graph. Lazy associations load on first access." },
            { text: '2', why: "That is what batch fetching or an IN query would give you, not the default." },
          ],
        },
        {
          id: 'fn-db-app-side-q3',
          kind: 'choice',
          level: 2,
          prompt: 'You run 30 instances of a service, each with HikariCP maximumPoolSize = 10, against a Postgres server with max_connections = 100. What happens under load?',
          options: [
            { text: 'Instances fail to get connections ("too many clients") because 300 requested connections exceed the server limit', correct: true, why: "Pools add up across instances. Lower per-instance pools, add PgBouncer, or both." },
            { text: 'Nothing; pools share connections across instances', why: "Each instance has its own pool. They do not share." },
            { text: 'Postgres queues the extra connections until slots free up', why: "Postgres rejects connections beyond max_connections; it does not queue them." },
          ],
        },
        {
          id: 'fn-db-app-side-q4',
          kind: 'choice',
          level: 3,
          prompt: "A Spring service's threads all wait on HikariPool.getConnection, but the database shows most connections idle in transaction. What is the likely code smell?",
          options: [
            { text: 'A @Transactional method holds its connection while doing slow non-database work, such as a remote HTTP call', correct: true, why: "The connection is checked out for the whole transaction. Move remote calls outside it or shorten the transaction." },
            { text: 'The pool is too large', why: "A larger pool would reduce waiting, not cause it. The problem is connections held but not used." },
            { text: 'Postgres is out of disk', why: "That would cause errors on writes, not idle-in-transaction sessions." },
          ],
        },
      ],
      minutes: 16,
    },
    {
      id: 'fn-db-transactions',
      title: 'Transactions, ACID and isolation levels',
      hook: "You will define ACID precisely, map each isolation level to the anomalies it allows, and recognise write skew in a design.",
      explain: {
        story: {
          body: [
            "A transaction is a bundle: either everything in it happens or nothing does, and once it says 'done' it stays done. Isolation is how much one bundle can see of another one still being packed.",
            "Strict isolation is like everyone taking turns at a single desk: always correct, slow. Weaker levels let people work side by side and accept specific, named glitches. Your job in an interview is to name the glitch and the level that prevents it.",
          ],
          takeaway: "ACID describes the bundle; isolation levels choose which concurrency anomalies you tolerate.",
        },
        visual: {
          body: [
            "Draw the standard grid: rows are isolation levels, columns are anomalies, cells say allowed or prevented. Then draw a two-transaction timeline for each anomaly.",
          ],
          code: `                   dirty   non-repeat.  phantom   write skew
READ UNCOMMITTED   yes     yes          yes       yes
READ COMMITTED     no      yes          yes       yes
REPEATABLE READ    no      no           yes*      yes
SNAPSHOT           no      no           no        yes
SERIALIZABLE       no      no           no        no
* ANSI allows it; Postgres REPEATABLE READ (a snapshot) prevents it

write skew (on-call rule: at least 1 doctor on call)
T1: count on-call = 2 -> set Alice off
T2: count on-call = 2 -> set Bob off       both commit: 0 on call`,
          takeaway: "Each step up the ladder removes one anomaly and costs some concurrency.",
        },
        math: {
          body: [
            "ACID: Atomicity, all or nothing (rollback). Consistency, constraints and invariants hold before and after. Isolation, concurrent transactions behave as if run in some order, to the degree the level promises. Durability, committed data survives a crash (write-ahead log flushed on commit).",
            "Dirty read: seeing another transaction's uncommitted write. Non-repeatable read: reading the same row twice and getting different values because someone committed in between. Phantom: re-running a range query and getting new rows. Lost update: two read-modify-writes, one overwrites the other. Write skew: two transactions read overlapping data, each writes something different based on what it read, and together they break an invariant neither broke alone.",
            "Defaults: Postgres READ COMMITTED (its REPEATABLE READ is snapshot isolation; SERIALIZABLE is Serializable Snapshot Isolation and aborts conflicting transactions with SQLSTATE 40001, so retry). SQL Server READ COMMITTED using locks unless READ_COMMITTED_SNAPSHOT is on (it is on by default in Azure SQL Database); SNAPSHOT is available as an option. MySQL InnoDB REPEATABLE READ.",
          ],
          formula: "A: all or nothing   C: invariants hold   I: as-if-serial (to a degree)   D: survives crash\nRC prevents dirty reads; RR adds stable rows; SERIALIZABLE prevents write skew",
          takeaway: "Know the defaults for your databases and that SERIALIZABLE means 'be ready to retry'.",
        },
        example: {
          body: [
            "Two approvers hit 'approve' on the same expense at the same moment, and each reads the balance remaining in the budget before writing. At READ COMMITTED both see room for it and both approve: a lost update or write skew depending on the schema.",
            "Fixes, from simplest: make it one atomic conditional update and check the row count; lock the rows you read (SELECT ... FOR UPDATE, or UPDLOCK in SQL Server); or run at SERIALIZABLE and retry on serialization failure.",
          ],
          code: `-- Atomic conditional update: no read-then-write gap
UPDATE budget
SET remaining = remaining - :amount
WHERE id = :budgetId AND remaining >= :amount;
-- rows affected = 0  ->  insufficient budget, reject

-- Postgres: lock the rows you base the decision on
BEGIN;
SELECT remaining FROM budget WHERE id = :budgetId FOR UPDATE;
-- decide, then UPDATE ...
COMMIT;`,
          takeaway: "Push the check into the write when you can; lock or serialise when you cannot.",
          task: {
            title: "Approve against a shared budget",
            problem: "Two approvers may spend from the same budget at the same moment. Take the amount off only if enough remains, and reject the spend otherwise.",
            result: "remaining never goes below zero; a spend that does not fit changes 0 rows and is rejected.",
          },
        },
      },
      checks: [
        {
          id: 'fn-db-transactions-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which anomaly does READ COMMITTED prevent?',
          options: [
            { text: 'Dirty reads', correct: true, why: "You never see another transaction's uncommitted changes. Non-repeatable reads and phantoms are still possible." },
            { text: 'Phantom reads', why: "New rows committed by others can appear in a re-run range query at READ COMMITTED." },
            { text: 'Write skew', why: "Write skew is only fully prevented at SERIALIZABLE." },
          ],
        },
        {
          id: 'fn-db-transactions-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Within one transaction you SELECT a row\'s price twice and get 10, then 12, because another transaction committed in between. What anomaly is this, and what is the lowest level that prevents it?',
          options: [
            { text: 'Non-repeatable read; REPEATABLE READ', correct: true, why: "The same row changed between reads. REPEATABLE READ (or snapshot) keeps it stable for your transaction." },
            { text: 'Dirty read; READ COMMITTED', why: "The other transaction had committed, so this was not a dirty read." },
            { text: 'Phantom; SERIALIZABLE', why: "Phantoms are new rows matching a range. Here an existing row changed." },
          ],
        },
        {
          id: 'fn-db-transactions-q3',
          kind: 'choice',
          level: 3,
          prompt: 'A rule says at least one manager must remain on the approval rota. Two transactions at Postgres REPEATABLE READ each check that 2 managers are on the rota, then each removes a different manager. Both commit. What happened?',
          options: [
            { text: 'Write skew: each read a consistent snapshot and wrote different rows, so snapshot isolation saw no conflict', correct: true, why: "SERIALIZABLE (SSI) would abort one of them; alternatively lock the rows read with SELECT ... FOR UPDATE." },
            { text: 'A dirty read', why: "Neither transaction saw uncommitted data; each saw a clean snapshot." },
            { text: 'A lost update on the same row', why: "They updated different rows, which is exactly why there was no write-write conflict to detect." },
          ],
        },
        {
          id: 'fn-db-transactions-q4',
          kind: 'choice',
          level: 2,
          prompt: 'What does Durability in ACID actually require of the database?',
          options: [
            { text: 'Once COMMIT returns, the change survives a crash, typically because the write-ahead log was flushed to stable storage', correct: true, why: "Data pages can be written later; the log is what makes the commit durable." },
            { text: 'Data is replicated to another region', why: "Replication improves availability. ACID durability is about the commit surviving a crash of this database." },
            { text: 'Transactions never fail', why: "Transactions can abort; durability concerns committed ones." },
          ],
        },
      ],
      rehearse: [
        {
          id: 'fn-db-transactions-r1',
          prompt: 'Walk me through the transaction isolation levels and the anomalies each one allows.',
          seconds: 120,
          outline: [
            'Define the anomalies: dirty read, non-repeatable read, phantom, write skew (lost update)',
            'READ UNCOMMITTED -> READ COMMITTED -> REPEATABLE READ / SNAPSHOT -> SERIALIZABLE, removing one anomaly at each step',
            'Defaults: Postgres and SQL Server READ COMMITTED; Postgres RR is snapshot; SQL Server uses locks unless RCSI',
            'Write skew example and how to fix it (SERIALIZABLE with retry, or locking reads)',
            'Trade-off: stronger isolation costs concurrency or retries',
          ],
          model: "Isolation levels are about which concurrency anomalies you're willing to tolerate. The weakest, read uncommitted, allows dirty reads, seeing data another transaction hasn't committed. Read committed stops that, and it's the default in both SQL Server and Postgres, but you can still get non-repeatable reads, where the same row changes between two reads, and phantoms, where a range query picks up new rows. Repeatable read keeps rows you've read stable; in Postgres it's actually a snapshot, so it also prevents phantoms. What snapshot isolation still allows is write skew: two transactions read the same data, each updates a different row based on it, and together they break a rule, like both removing the last two people from an on-call rota. Serializable prevents that. In Postgres it does it optimistically, aborting one transaction with a serialization error, so you need retry logic. In practice I'd usually avoid the problem by making the check part of the write, a conditional UPDATE and check the row count, or lock the rows I'm deciding on with SELECT FOR UPDATE.",
          pitfalls: ['Listing level names without the anomalies they prevent', 'Not knowing your own databases\' defaults', 'Claiming SERIALIZABLE is free'],
          followUps: ['What is MVCC?', 'How would you prevent double-spending a budget?', 'What does NOLOCK actually do in SQL Server?'],
        },
      ],
      minutes: 20,
    },
    {
      id: 'fn-db-locking',
      title: 'MVCC vs locking, optimistic vs pessimistic',
      hook: "You will explain why readers block writers in default SQL Server but not in Postgres, and choose optimistic or pessimistic locking for a given workload.",
      explain: {
        story: {
          body: [
            "Locking is a library with one copy of each book: if someone is editing it, you wait to read it. MVCC is a library that photocopies the page whenever someone edits it, so readers get the last finished copy instantly while the editor works. Postgres works like the second library by default; SQL Server, out of the box on-premises, like the first.",
            "Optimistic locking assumes conflicts are rare: work freely, and at save time check nobody changed it first. Pessimistic locking assumes conflicts are likely: lock the row before you start so nobody else can.",
          ],
          takeaway: "MVCC: readers do not block writers. Optimistic: detect conflicts at write time. Pessimistic: prevent them up front.",
        },
        visual: {
          body: [
            "Draw a Postgres row as versions: each tuple has xmin (the transaction that created it) and xmax (the one that deleted or replaced it). A reader's snapshot decides which version is visible. Old versions linger until VACUUM removes them.",
            "Draw SQL Server under default READ COMMITTED: a writer holds an exclusive (X) lock on the row; a reader requesting a shared (S) lock waits until the writer commits.",
          ],
          code: `Postgres MVCC (row id 42)
  v1 xmin=100 xmax=205  balance=50   <- visible to snapshots before 205
  v2 xmin=205 xmax=--   balance=80   <- visible after 205 commits
  reader never waits for writer 205

SQL Server READ COMMITTED (locking)
  T1: UPDATE row 42   holds X lock ------------ COMMIT
  T2: SELECT row 42   wants S lock ... waits ...      -> reads 80`,
          takeaway: "Versions instead of read locks: that is the whole idea of MVCC.",
        },
        math: {
          body: [
            "Postgres: every UPDATE writes a new tuple version; readers use snapshots and never take row read locks. Writers still block writers on the same row. Long-running transactions keep old versions alive and cause bloat, which is why idle-in-transaction sessions are harmful. SQL Server: with READ_COMMITTED_SNAPSHOT ON, reads use row versions kept in tempdb, similar to MVCC. WITH (NOLOCK) means READ UNCOMMITTED: dirty reads and even missed or duplicated rows during page splits.",
            "Lock granularity: row, page, table. SQL Server escalates to a table lock when one statement holds roughly 5,000 locks on an object, which can suddenly block everyone; batching large updates avoids it.",
            "Optimistic: a version column; UPDATE ... SET version = version + 1 WHERE id = ? AND version = ?; zero rows updated means someone else won, so reload and retry or report a conflict. JPA does this with @Version and throws OptimisticLockException. Pessimistic: SELECT ... FOR UPDATE in Postgres, WITH (UPDLOCK, ROWLOCK) in SQL Server, LockModeType.PESSIMISTIC_WRITE in JPA.",
          ],
          formula: "optimistic : UPDATE ... WHERE id=? AND version=?  -> 0 rows = conflict\npessimistic: SELECT ... FOR UPDATE  (hold lock until commit)\nlow contention -> optimistic   high contention / costly retry -> pessimistic",
          takeaway: "Choose by how often conflicts happen and how expensive a retry is.",
        },
        example: {
          body: [
            "Two reviewers edit the same expense report in the UI. Optimistic locking with @Version fits: conflicts are rare, and the losing reviewer gets 'this report was changed, please reload' instead of silently overwriting.",
            "A job reserves the last units of a limited inventory under heavy contention. Pessimistic locking (or an atomic conditional UPDATE) fits better, because optimistic retries would thrash.",
          ],
          code: `@Entity
class ExpenseReport {
    @Id Long id;
    @Version Long version;   // checked and bumped on every update
    String status;
}

// Generated SQL on save:
// UPDATE expense_report SET status=?, version=8 WHERE id=? AND version=7
// 0 rows -> OptimisticLockException -> tell the user to reload

@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("select i from Inventory i where i.sku = :sku")
Inventory lockBySku(@Param("sku") String sku);   // SELECT ... FOR UPDATE`,
          takeaway: "@Version for user edits; row locks or atomic updates for hot counters.",
          task: {
            title: "Stop two editors overwriting each other",
            problem: "Two reviewers may save the same expense report at once, and a job reserves scarce inventory under heavy contention. Neither edit may silently overwrite the other, and the inventory row must be held while it is reserved.",
            result: "A save from an old version updates 0 rows and throws; lockBySku locks the row until commit.",
          },
        },
      },
      checks: [
        {
          id: 'fn-db-locking-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Under Postgres MVCC at READ COMMITTED, does a SELECT wait for an uncommitted UPDATE on the same row?',
          options: [
            { text: 'No: it reads the last committed version', correct: true, why: "Readers see a snapshot of committed versions and never take read locks." },
            { text: 'Yes: it waits for the writer to commit', why: "That is SQL Server's default locking behaviour without READ_COMMITTED_SNAPSHOT." },
            { text: 'It reads the uncommitted new value', why: "That would be a dirty read, which Postgres never allows." },
          ],
        },
        {
          id: 'fn-db-locking-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A SQL Server reporting query is slow because it waits on writers, and a teammate adds WITH (NOLOCK). What risk do you raise?',
          options: [
            { text: 'NOLOCK is READ UNCOMMITTED: it can return uncommitted data and even skip or double-count rows; consider READ_COMMITTED_SNAPSHOT or SNAPSHOT instead', correct: true, why: "Row versioning removes the blocking without giving up correctness." },
            { text: 'NOLOCK makes the query take a table lock', why: "The opposite: it takes no shared locks at all." },
            { text: 'None; NOLOCK is the recommended way to read in SQL Server', why: "It is common in legacy code but returns inconsistent results. It is not a safe default." },
          ],
        },
        {
          id: 'fn-db-locking-q3',
          kind: 'choice',
          level: 2,
          prompt: 'This update runs with version = 7 and reports 0 rows affected. What does that mean?',
          context: `UPDATE expense_report
SET status = 'APPROVED', version = version + 1
WHERE id = 991 AND version = 7;`,
          options: [
            { text: 'Another transaction updated the row first (or it was deleted), so this write lost the optimistic check', correct: true, why: "The version no longer matches. Reload and retry, or surface a conflict to the user." },
            { text: 'The update succeeded silently', why: "0 rows means the WHERE matched nothing, so nothing was written." },
            { text: 'A deadlock occurred', why: "A deadlock raises an error. Zero rows is the normal signal of an optimistic conflict." },
          ],
        },
        {
          id: 'fn-db-locking-q4',
          kind: 'choice',
          level: 3,
          prompt: 'A nightly job runs UPDATE orders SET archived = 1 WHERE created_at < ? on 2 million rows in SQL Server, and the whole app freezes for minutes. Why, and what do you change?',
          options: [
            { text: 'The statement escalates to a table lock and blocks every reader and writer; update in batches of a few thousand rows per transaction', correct: true, why: "Small batches stay below the lock escalation threshold (about 5,000 locks) and release locks between batches." },
            { text: 'MVCC version bloat; run VACUUM', why: "VACUUM is a Postgres concept. The freeze here is lock escalation." },
            { text: 'Switch the job to optimistic locking', why: "Optimistic locking is for concurrent edits to the same rows, not for a bulk update's lock footprint." },
          ],
        },
      ],
      minutes: 16,
    },
    {
      id: 'fn-db-mongo',
      title: 'Mongo modeling: embed vs reference',
      hook: "You will decide when to embed related data in a MongoDB document and when to reference it, based on how the data is read and how it grows.",
      explain: {
        story: {
          body: [
            "Embedding is stapling the receipts to the expense report: one grab gets everything, and it all moves together. Referencing is writing 'see customer file #123' on the report: the customer file is shared and kept up to date in one place, but you need a second lookup.",
            "In SQL you normalise first and join at read time. In Mongo you design around the queries: data read together should usually live together, as long as it stays bounded.",
          ],
          takeaway: "Embed what you read together and what stays small; reference what is shared or grows without limit.",
        },
        visual: {
          body: [
            "Draw an order document with embedded line items and an embedded shipping address snapshot, plus a storeId reference to a separate stores collection.",
          ],
          code: `orders
{
  _id: ObjectId(...),
  storeId: 4821,                     // reference: stores are shared
  placedAt: ISODate(...),
  items: [                           // embed: bounded, read with order
    { sku: "PZ-LG", qty: 2, price: 14.99 },
    { sku: "DR-2L", qty: 1, price: 3.49 }
  ],
  deliveryAddress: { ... }           // embed snapshot as of order time
}

stores  { _id: 4821, name: ..., region: ... }`,
          takeaway: "One document per thing you load as a unit.",
        },
        math: {
          body: [
            "Embed when the relationship is one-to-few, the child is owned by the parent, it is read with the parent, and it is bounded. Reference when it is one-to-many with unbounded growth, many-to-many, shared and updated independently, or the child is queried on its own.",
            "Limits and guarantees: a document is at most 16 MB. A write to a single document is atomic, including its embedded arrays, which is a strong reason to embed data that must change together. Multi-document transactions exist (replica sets since 4.0, sharded clusters since 4.2) but cost more. $lookup performs a left outer join at read time.",
            "Anti-patterns: unbounded arrays (comments or events pushed onto one document forever), and massive duplication of data that changes often, which forces many-document updates.",
          ],
          formula: "embed  : 1-to-few, owned, read together, bounded, changes together\nreference: unbounded, shared, many-to-many, queried independently\nmax document = 16 MB; single-document writes are atomic",
          takeaway: "Ask: how is it read, how big can it get, who else shares it?",
        },
        example: {
          body: [
            "A consumer app stores orders with embedded line items, because an order is always read whole and has a bounded number of items. Store details are referenced by id because thousands of orders share them and they change independently.",
            "A per-store activity log should not be an array embedded in the store document: it grows forever toward the 16 MB limit and every append rewrites a growing document. Put each event in its own collection with a storeId and an index on (storeId, at).",
          ],
          code: `// Embedded: one atomic update changes order and its items together
db.orders.updateOne(
  { _id: orderId, status: "OPEN" },
  { $push: { items: { sku: "WINGS-8", qty: 1, price: 8.99 } },
    $set:  { updatedAt: new Date() } })

// Referenced: separate, indexed collection for unbounded events
db.store_events.createIndex({ storeId: 1, at: -1 })
db.store_events.find({ storeId: 4821 }).sort({ at: -1 }).limit(50)`,
          takeaway: "Bounded children embed; unbounded streams get their own collection.",
          task: {
            title: "Model orders and store activity",
            problem: "Add an item to an open order so the order and its items change together, and keep each store's ever-growing activity where its 50 newest events can be read quickly.",
            result: "Only an OPEN order gets the item and updatedAt, atomically; the 50 newest events come newest first.",
          },
        },
      },
      checks: [
        {
          id: 'fn-db-mongo-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which relationship is the best candidate for embedding in MongoDB?',
          options: [
            { text: 'A user profile and its two or three saved addresses, always shown together', correct: true, why: "One-to-few, owned, read together and bounded: the textbook embed case." },
            { text: 'A product and every review ever written about it', why: "Reviews are unbounded and often paged separately. Reference them." },
            { text: 'Students and courses (many-to-many)', why: "Many-to-many relationships are usually modelled with references." },
          ],
        },
        {
          id: 'fn-db-mongo-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A design pushes every sensor reading into a readings array inside one device document. What breaks first as it scales?',
          options: [
            { text: 'The document grows without bound toward the 16 MB limit, and each write rewrites an ever-larger document', correct: true, why: "Unbounded arrays are the classic Mongo anti-pattern. Store readings as separate documents (or time-series collections or buckets)." },
            { text: 'Mongo cannot index arrays', why: "Mongo supports multikey indexes on arrays. Size and write cost are the problem." },
            { text: 'Reads get faster, so nothing breaks', why: "Loading a multi-megabyte document to read one value gets slower, not faster." },
          ],
        },
        {
          id: 'fn-db-mongo-q3',
          kind: 'choice',
          level: 3,
          prompt: "The interviewer asks why you might embed an order's delivery address instead of referencing the customer's address record.",
          options: [
            { text: 'The order needs the address as it was at order time, and it is read with the order; a later change to the customer address should not rewrite history', correct: true, why: "Embedding a snapshot captures point-in-time data, a deliberate use of duplication." },
            { text: 'References are not allowed in MongoDB', why: "References (storing another document's _id) are common in Mongo." },
            { text: 'Embedding always uses less storage', why: "Embedding duplicates data, so it often uses more storage. The reason here is correctness of history." },
          ],
        },
      ],
      minutes: 12,
    },
  ],
  boss: [
    {
      id: 'fn-db-q1',
      kind: 'choice',
      level: 3,
      prompt: 'An endpoint got slow as data grew. Logs show 1 query for the page plus 1 query per row, and each per-row query does an index seek. What is the highest-impact fix?',
      options: [
        { text: 'Eliminate the N+1 with a join or one batched IN query', correct: true, why: "Each per-row query is fast, but the count grows with data. Collapsing to one or two queries removes most of the round trips." },
        { text: 'Add more indexes to the per-row query', why: "It already seeks. The problem is how many times it runs." },
        { text: 'Raise the connection pool size', why: "More connections do not reduce the number of sequential round trips per request." },
      ],
    },
    {
      id: 'fn-db-q2',
      kind: 'multi',
      level: 3,
      prompt: 'Two users can double-book the same seat. Which approaches prevent it?',
      options: [
        { text: 'A unique constraint on (event_id, seat_no) in the bookings table', correct: true, why: "The database rejects the second insert regardless of timing. Constraints are the strongest guard." },
        { text: 'An atomic UPDATE seats SET held_by = ? WHERE id = ? AND held_by IS NULL, checking rows affected', correct: true, why: "Check and write happen in one statement; zero rows means someone else got it." },
        { text: 'Checking availability in Java first, then inserting', why: "Check-then-act across two statements is exactly the race that causes double booking." },
        { text: 'SELECT ... FOR UPDATE on the seat row before booking', correct: true, why: "Pessimistic locking serialises competing bookings for that seat." },
      ],
    },
    {
      id: 'fn-db-q3',
      kind: 'choice',
      level: 2,
      prompt: 'Given an index on (customer_id, created_at), which query benefits least?',
      options: [
        { text: "SELECT * FROM orders WHERE created_at > '2025-01-01'", correct: true, why: "It does not constrain the leading column, so a seek is not possible (barring a skip scan)." },
        { text: 'SELECT * FROM orders WHERE customer_id = 5 ORDER BY created_at', why: "Seeks on customer_id and reads rows already sorted by created_at." },
        { text: 'SELECT * FROM orders WHERE customer_id = 5', why: "Uses the leftmost prefix." },
      ],
    },
    {
      id: 'fn-db-q4',
      kind: 'choice',
      level: 3,
      prompt: 'A Postgres table keeps growing on disk even though row count is flat, and queries slow down. pg_stat_activity shows a session idle in transaction for 3 days. What is going on?',
      options: [
        { text: 'The open transaction holds back the MVCC horizon, so VACUUM cannot remove dead row versions and the table bloats', correct: true, why: "Terminate the session, fix the code path that leaves transactions open, and set idle_in_transaction_session_timeout." },
        { text: 'The session holds a table lock that blocks inserts', why: "An idle reader does not block inserts; the growth is from dead tuples that cannot be cleaned." },
        { text: 'Autovacuum is disabled by default', why: "Autovacuum is on by default. It is running but not allowed to remove versions an old snapshot might still need." },
      ],
    },
  ],
};

