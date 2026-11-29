import type { Unit } from '../../types.ts';

export const ragEvals: Unit = {
  id: 'ai-rag-evals',
  track: 'ml-ai',
  title: 'Retrieval (RAG) and evals',
  icon: 'RAG',
  blurb: 'Ground model answers in your own data with retrieval, design the search system behind it, and prove quality with evals instead of vibes.',
  concepts: [
    {
      id: 'ai-rag-pipeline',
      title: 'The RAG pipeline: chunking, embeddings, freshness',
      hook: 'Retrieval-augmented generation finds the few passages that matter and puts them in the prompt, so the model answers from your documents instead of from memory.',
      predict: {
        prompt: 'A support bot answers from 50,000 help articles. Why not just paste all of them into the prompt?',
        options: ['They would not fit in the context window, and even if they did, cost and latency would be huge', 'Models refuse long prompts', 'It would work fine'],
        reveal: 'Even with very long context windows, sending millions of tokens per question is slow and expensive, and models use very long contexts less reliably. Retrieval sends a few thousand relevant tokens instead.',
      },
      explain: {
        story: {
          body: [
            "RAG is an open-book exam. Instead of hoping the model memorized your policies during training, you look up the relevant pages first and hand them over with the question. The model's job shrinks from \"know everything\" to \"read these pages and answer\".",
            "It has two pipelines. Offline, you ingest documents: parse, split into chunks, turn each chunk into an embedding vector and store it in an index. Online, you embed the question, find the nearest chunks, and build a prompt with them plus an instruction to answer only from the sources and cite them.",
            "Most RAG quality problems are retrieval problems, not model problems. If the right passage never reaches the prompt, no model can answer correctly, so a large part of the work is chunking and search quality.",
          ],
          takeaway: 'Look it up first, then answer from what you found.',
        },
        visual: {
          body: [
            "Draw two lanes. The top lane is ingestion, running on a schedule or on change events. The bottom lane is the query path, running per request in milliseconds.",
          ],
          code: `INGEST (offline / on change)
docs -> parse -> chunk -> embed -> upsert {id, vector, text, metadata, acl}
                                           |
                                      vector index + keyword index
QUERY (per request)                        |
question -> embed -> search top-k (+ACL filter) -> re-rank
         -> prompt: instructions + top chunks + question
         -> LLM -> answer with citations [doc 12, doc 40]`,
          takeaway: 'Ingest once, retrieve per question, cite what was used.',
        },
        math: {
          body: [
            "An embedding maps text to a vector, commonly a few hundred to a few thousand dimensions. Similarity is usually cosine similarity, or a dot product on normalized vectors. Chunks are often a few hundred tokens with some overlap between neighbors so a fact is not split across a boundary.",
            "Storage is easy to estimate and interviewers like to see it done.",
          ],
          formula: "cos(a, b) = (a · b) / (‖a‖ ‖b‖)\n\nvector storage = N × dims × bytes\n  100M chunks × 768 dims × 4 B (float32) ≈ 307 GB\n  float16 ≈ 154 GB;  product-quantized to 64 B/vector ≈ 6.4 GB\n\nchunks ≈ total_tokens / (chunk_size − overlap)",
          takeaway: 'Do the storage math; it decides RAM versus disk and how many shards.',
        },
        example: {
          body: [
            "Chunking choices for a policy manual: fixed 500-token windows with 50-token overlap are a fine baseline. Splitting on structure (headings, sections, table rows) usually works better, and prefixing each chunk with its document title and section path (\"Travel policy > Meals > International\") gives the chunk context it would otherwise lose.",
            "Too small a chunk loses context (\"it is capped at $75\", but what is \"it\"?). Too large a chunk dilutes the embedding and wastes prompt tokens. Treat chunk size as a parameter you tune against a retrieval eval, not a constant.",
            "Freshness: re-embed only changed documents using change events or content hashes, delete stale chunks by document id, and store access-control metadata with each chunk so filtering happens at query time. Changing the embedding model is the expensive case: vectors from different models are not comparable, so you re-embed everything into a new index and switch over once it is built and evaluated.",
          ],
          takeaway: 'Chunk by structure, add context, update incrementally, re-embed fully on model change.',
        },
      },
      checks: [
        {
          id: 'ai-rag-pipeline-q1',
          kind: 'choice',
          level: 1,
          prompt: 'A RAG answer is wrong. You check and find the correct passage was not in the retrieved top-k. Where do you focus?',
          options: [
            { text: 'Retrieval: chunking, embeddings, query handling, or index settings', correct: true, why: 'If the answer never reached the prompt, the generator could not have used it. Measure recall@k on a retrieval eval.' },
            { text: 'A larger generation model', why: 'A bigger model cannot read a passage it was never given.' },
            { text: 'Raising temperature', why: 'Sampling settings do not change which passages were retrieved.' },
          ],
        },
        {
          id: 'ai-rag-pipeline-q2',
          kind: 'choice',
          level: 2,
          prompt: 'You switch to a new embedding model. What must happen to the existing index?',
          options: [
            { text: 'Re-embed every chunk with the new model into a new index, evaluate it, then switch traffic', correct: true, why: 'Vectors from different models live in different spaces; mixing them makes distances meaningless.' },
            { text: 'Nothing; embeddings are interchangeable', why: 'They are not. Even models with the same dimension produce incompatible spaces.' },
            { text: 'Only re-embed documents added after the switch', why: 'Then old and new vectors would be compared with each other, which breaks search.' },
          ],
        },
        {
          id: 'ai-rag-pipeline-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Users only have permission to see some documents. Where should access control be enforced in a RAG system?',
          options: [
            { text: 'At retrieval time, by filtering on per-chunk access metadata before anything reaches the prompt', correct: true, why: 'Once a chunk is in the prompt, the model may repeat it. Instructions like "do not reveal restricted content" are not a security boundary.' },
            { text: 'In the system prompt, by telling the model which documents the user may see', why: 'Prompt instructions can be ignored or bypassed. Enforce permissions in code.' },
            { text: 'Only on the final answer, by scanning for sensitive words', why: 'Output scanning is a weak backstop; the restricted data should never be retrieved.' },
          ],
        },
        {
          id: 'ai-rag-pipeline-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Answers about table-heavy pricing documents are poor, while prose questions work well. What is the most likely cause and fix?',
          options: [
            { text: 'Fixed-size chunking splits tables from their headers, so chunks lose meaning; chunk tables by row or section and repeat the header and document title in each chunk', correct: true, why: 'Structure-aware chunking with added context is the standard fix for tables and forms.' },
            { text: 'The embedding model cannot read numbers at all', why: 'Embeddings handle numbers imperfectly but the bigger issue is chunks without their headers.' },
            { text: 'The vector index is too small', why: 'Index capacity does not explain a pattern that depends on document type.' },
          ],
        },
      ],
      minutes: 18,
    },
    {
      id: 'ai-vector-indexes',
      title: 'Vector indexes: brute force, HNSW and IVF',
      hook: 'Exact nearest-neighbor search over 100 million vectors is too slow per query, so approximate indexes trade a little recall for orders of magnitude less work.',
      explain: {
        story: {
          body: [
            "Brute force compares the query to every vector. That is fine for a hundred thousand vectors and hopeless for a hundred million at interactive latency. Approximate nearest neighbor (ANN) indexes accept that they will occasionally miss a true neighbor in exchange for touching only a small fraction of the data.",
            "HNSW (Hierarchical Navigable Small World) is like finding a house by asking neighbors for directions. Each vector links to a few close vectors; a few vectors also exist on sparser upper layers with long-range links. Search starts at the top, hops greedily closer, and drops down layers until it reaches the dense bottom layer.",
            "IVF (inverted file index) is like sorting a library into sections first. K-means picks a set of centroids; each vector is filed under its nearest one. A query checks only the few closest sections. Combined with product quantization (IVF-PQ), it compresses vectors so huge collections fit in memory.",
          ],
          takeaway: 'HNSW navigates a graph; IVF searches a few clusters; both trade recall for speed.',
        },
        visual: {
          body: [
            "Draw HNSW as three stacked layers: a few points with long links on top, more points in the middle, every point with short links at the bottom, and a search path zigzagging down. Next to it draw IVF as a 2D plane carved into regions around centroids, with the query probing the 3 closest regions.",
          ],
          code: `HNSW                        IVF (nlist cells, nprobe = 3)
L2:  o-----------o          +------+------+------+
L1:  o---o----o--o          |  c1  |  c2  | [c3] |
L0:  o-o-o-o-o-o-o-o        +------+------+------+
      greedy hops down      | [c4] | [c5]*|  c6  |
                            +------+------+------+
                             * query; search only [ ] cells`,
          takeaway: 'Graph hops versus cluster probes.',
        },
        math: {
          body: [
            "Brute force costs N × d multiply-adds per query. IVF costs about nlist centroid comparisons plus nprobe × (N / nlist) vector comparisons. HNSW search cost grows slowly with N in practice (often described as roughly logarithmic), controlled by ef_search; its graph adds memory per vector (about M to 2M neighbor ids).",
            "The tuning knobs move along a recall versus latency curve: higher ef_search or nprobe means better recall@k and slower queries. Recall@k here means the fraction of the true k nearest neighbors the index returns.",
          ],
          formula: "brute force: N × d  = 100M × 768 ≈ 7.7 × 10^10 ops per query\nIVF: nlist + nprobe × N / nlist\n  nlist 65,536, nprobe 32 → 65,536 + 32 × ~1,526 ≈ 114k vector comparisons\n  (~1,000x fewer vectors than brute force)\nHNSW graph memory ≈ N × (2M) × 4 B  (M = 16 → ~128 B/vector, ~13 GB at 100M)",
          takeaway: 'Turn a knob, watch recall and p99 move together.',
        },
        example: {
          body: [
            "Choosing an index for 100M chunks with frequent inserts and a p95 retrieval budget under 50 ms. HNSW gives high recall and low latency and supports incremental inserts, but it wants the vectors and graph in RAM (hundreds of GB at float32 across shards), and deletes are usually handled with tombstones plus periodic rebuilds.",
            "IVF-PQ needs a training step for centroids and codebooks and loses some precision from compression, but fits the same data in a fraction of the memory. A common pattern is compressed vectors for candidate search, then re-scoring the top few hundred with full-precision vectors.",
            "In an interview, say both options, state the memory math, and pick based on the constraint: \"if RAM budget is tight, IVF-PQ with re-scoring; if recall and update speed matter most and we can afford RAM, sharded HNSW\". Managed vector databases and libraries such as FAISS implement these; you are expected to know the trade-offs, not the code.",
          ],
          takeaway: 'HNSW for recall and updates if RAM allows; IVF-PQ when memory is the constraint.',
        },
      },
      checks: [
        {
          id: 'ai-vector-indexes-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What does "approximate" mean in approximate nearest neighbor search?',
          options: [
            { text: 'The index may occasionally miss some of the true nearest neighbors in exchange for much faster search', correct: true, why: 'Quality is measured as recall@k against exact search, and tuned with parameters like ef_search or nprobe.' },
            { text: 'The returned distances are rounded', why: 'Distances may be computed exactly; the approximation is in which vectors get compared.' },
            { text: 'Results are random', why: 'Results are deterministic for a given index and query; they are just not guaranteed exact.' },
          ],
        },
        {
          id: 'ai-vector-indexes-q2',
          kind: 'choice',
          level: 2,
          prompt: 'An IVF index has nlist = 10,000 over 50M vectors. With nprobe = 20, about how many vectors are compared per query (ignoring centroids)?',
          options: [
            { text: 'About 100,000', correct: true, why: '50M / 10,000 = 5,000 vectors per list on average; × 20 probed lists = 100,000.' },
            { text: 'About 5,000', why: 'That is one list. nprobe = 20 searches twenty of them.' },
            { text: 'About 50 million', why: 'That is brute force, which IVF exists to avoid.' },
          ],
        },
        {
          id: 'ai-vector-indexes-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Recall@10 of your HNSW index is 0.88 and product wants 0.95. What is the first knob to try?',
          options: [
            { text: 'Increase ef_search, and accept higher query latency', correct: true, why: 'A wider search frontier explores more of the graph and finds more true neighbors. Measure p99 as you raise it.' },
            { text: 'Lower the embedding dimension', why: 'That usually reduces quality and does not target index recall.' },
            { text: 'Reduce the number of shards to one', why: 'Sharding affects capacity and latency, not the per-shard search recall.' },
          ],
        },
        {
          id: 'ai-vector-indexes-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Memory is tight: 1B vectors, 1024 dimensions. The interviewer asks for an index plan. Best answer?',
          options: [
            { text: 'Float32 would be about 4 TB, so use IVF with product quantization across shards, then re-score the top candidates with full vectors stored on SSD', correct: true, why: '1B × 1024 × 4 B ≈ 4.1 TB. Compression for candidate search plus exact re-scoring is the standard way to fit this scale.' },
            { text: 'Brute force on one big machine', why: '10^12 operations per query cannot meet an interactive latency budget.' },
            { text: 'HNSW in RAM on a single node', why: 'Several terabytes of vectors plus the graph will not fit in one node\'s RAM.' },
          ],
        },
      ],
      minutes: 20,
    },
    {
      id: 'ai-hybrid-rerank',
      title: 'Hybrid search, re-ranking and latency budgets',
      hook: 'Vectors understand paraphrase, keywords catch exact terms, and a re-ranker sorts the shortlist carefully. Fitting all three into a p95 budget is the system-design part.',
      explain: {
        story: {
          body: [
            "Vector search is good at meaning (\"cancel my subscription\" matches \"how to end my plan\") and bad at exact strings: error code E1234, a part number, a person's name. BM25 keyword search is the opposite. Hybrid search runs both and merges the results, so each covers the other's blind spot.",
            "Retrieval is a funnel. Cheap methods pull a wide net of candidates, maybe 100 to 200. A re-ranker, usually a cross-encoder that reads the query and each candidate together, scores that shortlist much more accurately but too slowly to run on the whole corpus. Only the top handful go into the prompt.",
            "Every stage costs milliseconds, and in a sharded system the slowest shard decides the response time. Designing to a budget means assigning each stage a number and planning for the tail.",
          ],
          takeaway: 'Wide cheap recall, narrow expensive precision, all inside a budget.',
        },
        visual: {
          body: [
            "Draw the funnel with a millisecond budget under each stage, and the parallel BM25 and vector branches merging before the re-ranker.",
          ],
          code: `query --embed (15 ms)--> vector ANN, fan out to shards (40 ms) --+
     \\--------------------> BM25 keyword search (30 ms, parallel) --+
                                                                      v
                                       fuse (RRF) top 100 (2 ms)
                                       ACL / metadata filter
                                       cross-encoder re-rank (60 ms)
                                       top 5-8 chunks -> prompt
budget p95 200 ms: 15 + 40 + 2 + 60 + fetch 20 + network/slack ≈ 150-200`,
          takeaway: 'Parallel branches, one fusion point, a costed budget.',
        },
        math: {
          body: [
            "Reciprocal Rank Fusion (RRF) merges ranked lists without needing comparable scores. Each document scores the sum of 1/(k + rank) over the lists it appears in; k = 60 is a common default. Retrieval quality is measured with recall@k (did the relevant chunk make the top k) and MRR (mean of 1/rank of the first relevant result).",
            "Fan-out makes tails worse. If a query waits for S shards and each independently exceeds its own p99 1% of the time, the chance that at least one is slow is 1 − 0.99^S.",
          ],
          formula: "RRF(d) = Σ over lists  1 / (k + rank(d)),  k = 60\n  doc A: BM25 rank 1, vector rank 10 → 1/61 + 1/70 ≈ 0.0307\n  doc B: rank 3 in both            → 2/63       ≈ 0.0317  (B wins)\n\nMRR = mean(1 / rank of first relevant result)\nP(some shard slow) = 1 − 0.99^S;  S = 20 → ≈ 18%",
          takeaway: 'RRF rewards agreement; fan-out multiplies tail risk.',
        },
        example: {
          body: [
            "Prompt: \"Design search for 100M documents, p95 200 ms, documents update hourly.\" Start with the budget table above. Shard the ANN index (for example by hash of document id) with replicas per shard, query shards in parallel and merge the per-shard top-k.",
            "Tail control: set per-shard timeouts and return partial results rather than miss the budget, send a hedged request to a second replica if the first is slow, and cache embeddings of popular queries. Run the re-ranker on a GPU and cap its candidate count; it is often the biggest single stage.",
            "Freshness: an ingestion pipeline consumes change events, re-embeds changed chunks and upserts them, with deletes as tombstones. Hourly freshness is easy with incremental upserts; if the requirement were seconds, you would also need a small real-time index merged with the main one.",
          ],
          takeaway: 'Budget each stage, parallelize, hedge the tail, update incrementally.',
        },
      },
      checks: [
        {
          id: 'ai-hybrid-rerank-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Users search for "error ORA-01555" and vector-only search returns generic database articles. What fixes this most directly?',
          options: [
            { text: 'Add BM25 keyword search and fuse it with the vector results (hybrid search)', correct: true, why: 'Exact tokens like error codes are what keyword search is best at, and fusion keeps the semantic matches too.' },
            { text: 'Increase the embedding dimension', why: 'Larger embeddings still blur rare exact strings.' },
            { text: 'Lower the temperature of the generator', why: 'The problem is retrieval, which happens before generation.' },
          ],
        },
        {
          id: 'ai-hybrid-rerank-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Why is a cross-encoder re-ranker applied only to a shortlist rather than to the whole corpus?',
          options: [
            { text: 'It runs a model over each (query, document) pair at query time, which is far too slow for millions of documents but affordable for about 100', correct: true, why: 'Bi-encoder embeddings are precomputed, so search is cheap; cross-encoders cannot precompute because they need the query.' },
            { text: 'It only works on short documents', why: 'Length limits exist but are not the reason for the funnel.' },
            { text: 'It is less accurate than vector search', why: 'It is usually more accurate, which is why it is worth running on the shortlist.' },
          ],
        },
        {
          id: 'ai-hybrid-rerank-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Using RRF with k = 60, which document ranks higher: X (rank 2 in vector, absent from BM25) or Y (rank 5 in vector, rank 5 in BM25)?',
          options: [
            { text: 'Y, about 0.0308 versus about 0.0161', correct: true, why: 'X: 1/62 ≈ 0.0161. Y: 2 × 1/65 ≈ 0.0308. Appearing in both lists matters more than one high rank.' },
            { text: 'X, because rank 2 beats rank 5', why: 'RRF sums across lists, so agreement between retrievers wins here.' },
            { text: 'They tie', why: 'Compute both: 1/62 versus 2/65 are clearly different.' },
          ],
        },
        {
          id: 'ai-hybrid-rerank-q4',
          kind: 'multi',
          level: 3,
          prompt: 'Retrieval p95 is 180 ms but p99 is 900 ms across 32 shards. Which actions target the tail? Select all that apply.',
          options: [
            { text: 'Hedged requests to a second replica when a shard is slower than its p95', correct: true, why: 'Hedging cuts the impact of one slow replica at the cost of some extra load.' },
            { text: 'Per-shard timeouts with partial results', correct: true, why: 'Returning slightly less complete results is usually better than missing the budget.' },
            { text: 'Find and fix hot or overloaded shards (rebalancing)', correct: true, why: 'Skewed shards are a classic cause of fan-out tails.' },
            { text: 'Increase shards to 128 without other changes', why: 'More fan-out raises the chance that at least one shard is slow.' },
          ],
        },
      ],
      minutes: 20,
    },
    {
      id: 'ai-rag-vs-finetune',
      title: 'RAG, fine-tuning or a better prompt',
      hook: 'Interviewers love the decision question. Retrieval supplies knowledge that changes; fine-tuning shapes behavior and format; a good prompt and evals come first.',
      explain: {
        story: {
          body: [
            "Think of a new hire. RAG is giving them access to the company wiki: they look facts up, the wiki can change daily, and you can see which page they used. Fine-tuning is training them on a thousand examples of how your team writes reports: it changes habits and style, not their access to today's facts.",
            "Before either, try the cheap thing. A clear prompt with a few examples, on a strong model, measured on an eval set, solves more problems than people expect. Fine-tuning has real costs: data collection, training runs, a model to host or version, and a re-run every time the base model improves.",
            "Unit 9 described fine-tuning as teaching the assistant role. In product work its best uses are consistent output format or tone, narrow classification or extraction, and distilling a large model's behavior into a smaller, cheaper, faster one.",
          ],
          takeaway: 'Knowledge that changes: retrieve. Behavior that should be consistent: tune. Always: prompt and measure first.',
        },
        visual: {
          body: [
            "Draw a decision tree an interviewer can follow in ten seconds.",
          ],
          code: `Does a good prompt + strong model pass your evals?
 ├─ yes → ship it, keep the evals
 └─ no → what is missing?
      ├─ facts (private, changing, need citations / per-user ACLs) → RAG
      ├─ behavior (strict format, tone, narrow task, many examples)  → fine-tune
      ├─ cost / latency at scale with a working big-model prompt    → distill / fine-tune a smaller model
      └─ both → RAG for facts + fine-tuned model for behavior`,
          takeaway: 'Name what is missing, then pick the tool that supplies it.',
        },
        example: {
          body: [
            "Scenario A: an internal assistant must answer questions about policies that change weekly and must show the source. That is RAG. Fine-tuning would bake in last month's policy, could not cite, and would need retraining on every change.",
            "Scenario B: a classifier must output exactly one of 40 internal category codes for each transaction, at very high volume and low latency. A prompt on a large model works but is expensive. Fine-tuning a smaller model on labeled examples is a strong fit, gated on an eval comparing it with the large-model baseline.",
            "Scenario C: a model hallucinates a product's return policy. Fine-tuning the policy text in is unreliable for injecting specific facts and hard to update; retrieving the policy at answer time and requiring citations is the fix.",
          ],
          takeaway: 'Changing facts and citations point to RAG; fixed formats at scale point to fine-tuning.',
        },
        math: {
          body: [
            "Compare costs over a year, not per call. RAG adds retrieval infrastructure and extra prompt tokens per request. Fine-tuning adds training runs, labeled data and per-version hosting, but a smaller tuned model can cut per-request cost and latency.",
          ],
          formula: "RAG extra cost/request ≈ retrieval cost + retrieved_tokens × p_in\n  e.g. 3,000 extra tokens × $1/M = $0.003 per request\n  at 10M requests/month ≈ $30,000/month in input tokens\nfine-tune: one-time data + training, plus re-tuning per base-model upgrade\nbreak-even: compare monthly totals at your real volume",
          takeaway: 'Do the volume math; the answer flips with scale.',
        },
      },
      checks: [
        {
          id: 'ai-rag-vs-finetune-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Product data changes every hour and answers must cite sources. Which approach fits?',
          options: [
            { text: 'RAG', correct: true, why: 'Retrieval reads the current data at answer time and can return the sources it used.' },
            { text: 'Fine-tuning every hour', why: 'Retraining hourly is slow and costly, and tuned models still cannot cite.' },
            { text: 'A longer system prompt written once', why: 'A static prompt goes stale within the hour.' },
          ],
        },
        {
          id: 'ai-rag-vs-finetune-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which problem is fine-tuning best suited to?',
          options: [
            { text: 'Making a model consistently follow a strict, niche output format or style across thousands of examples', correct: true, why: 'Behavior and format are what tuning shapes reliably.' },
            { text: 'Teaching the model this week\'s new prices', why: 'Specific, changing facts are better retrieved; tuned facts go stale and are recalled unreliably.' },
            { text: 'Enforcing per-user document permissions', why: 'Permissions belong in retrieval filters and code, not model weights.' },
          ],
        },
        {
          id: 'ai-rag-vs-finetune-q3',
          kind: 'choice',
          level: 3,
          prompt: 'The interviewer asks: "You have a working prompt on a large model, but it costs too much at 50M requests a month. What now?"',
          options: [
            { text: 'Build an eval set from real traffic, then try a smaller model with the prompt, then fine-tune or distill a smaller model on the large model\'s good outputs, and switch only if evals hold', correct: true, why: 'It moves from cheapest change to most expensive and makes the eval the gate at each step.' },
            { text: 'Fine-tune the largest model available', why: 'That does not address cost and may raise it.' },
            { text: 'Switch to RAG', why: 'RAG adds knowledge; it does not reduce per-request model cost and may add tokens.' },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'ai-eval-sets',
      title: 'Evals: golden sets, offline and online',
      hook: 'An eval turns "it seems better" into a number you can trust, gate releases on and track over time. Build them like tests, read them like statistics.',
      explain: {
        story: {
          body: [
            "Unit 6 covered classic metrics like precision and recall. LLM features need the same discipline with messier outputs. An eval is a fixed set of inputs, a way to grade each output, and a summary number; it is to prompts and models what a test suite is to code.",
            "Offline evals run before release on a golden set: real or realistic inputs with reference answers or grading rubrics, including the hard and adversarial cases. Online evaluation watches real traffic after release: A/B tests, user feedback, escalation rates and sampled human review. You need both, because offline sets go stale and online signals arrive late and noisy.",
            "For RAG, grade the parts separately. Retrieval: did the right chunk make the top k? Generation: is every claim in the answer supported by the retrieved text (faithfulness), and does it actually answer the question?",
          ],
          takeaway: 'Offline to gate changes, online to confirm them, component metrics to debug them.',
        },
        visual: {
          body: [
            "Draw the eval loop as part of CI: a pull request changes a prompt, retriever setting or model version; CI runs the golden set; a report compares against the main branch; a regression beyond a threshold blocks the merge; after release, online metrics and new failure cases feed back into the golden set.",
          ],
          code: `PR (prompt / model / retriever change)
   -> CI: run golden set (N = 300) -> grade (rules, judge, refs)
   -> report vs main: pass rate, faithfulness, recall@5, cost, latency
   -> regression > threshold?  block merge : allow
release -> online: A/B, thumbs, escalations, sampled review
   -> new failures labeled -> added to golden set`,
          takeaway: 'Evals in CI, failures from production flow back in.',
        },
        math: {
          body: [
            "A pass rate from n examples has sampling error. The standard error of a proportion p is sqrt(p(1 − p)/n); a 95% interval is about ±2 standard errors. Small eval sets cannot detect small changes, so compare models on the same examples (paired) and look at which examples flipped.",
            "Claim-level faithfulness splits an answer into atomic claims and checks each one against the sources.",
          ],
          formula: "SE = sqrt(p(1 − p) / n)\n  p 0.80, n 200 → SE ≈ 0.028 → 95% CI ≈ ±5.5 points\n  p 0.80, n 2,000 → ±1.8 points\nfaithfulness = supported_claims / total_claims\nrecall@k = queries with a relevant chunk in top k / all queries",
          takeaway: 'A 2-point gain on 200 examples is usually noise.',
        },
        example: {
          body: [
            "Building a golden set for an internal policy assistant: sample 300 real questions from logs (with PII removed), stratified by topic, plus 50 hand-written edge cases: questions with no answer in the docs (the right answer is \"I don't know\"), conflicting policies, and prompt-injection attempts. Each has a reference answer or a short rubric and the ids of the source documents.",
            "Grading mixes methods: exact or rule checks where possible (correct citation id, valid JSON, refusal when appropriate), reference-based comparison, and an LLM judge for open-ended quality, calibrated as in the next lesson. Track cost and latency alongside quality, since a better answer at three times the price may not ship.",
            "Online, run an A/B test with a pre-registered primary metric (for example, rate of tickets resolved without escalation) and guardrail metrics (latency, complaint rate), so you do not go fishing for a metric that happened to improve.",
          ],
          takeaway: 'Stratified real cases plus edge cases, graded cheaply where possible.',
        },
      },
      checks: [
        {
          id: 'ai-eval-sets-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is the main difference between offline and online evaluation?',
          options: [
            { text: 'Offline runs a fixed dataset before release; online measures behavior on real traffic after release', correct: true, why: 'Offline is fast and repeatable for gating; online catches what the dataset did not anticipate.' },
            { text: 'Offline needs no internet connection', why: 'The terms refer to before versus during production use, not network access.' },
            { text: 'Online evaluation never uses human labels', why: 'Sampled human review of production traffic is a common online method.' },
          ],
        },
        {
          id: 'ai-eval-sets-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A prompt change moves pass rate from 78% to 81% on a 150-example eval. Your teammate wants to ship it as "a clear improvement". What do you say?',
          options: [
            { text: 'At n = 150 the 95% interval is about ±7 points, so this may be noise; look at which examples flipped, and grow the set or run a paired test before claiming a win', correct: true, why: 'SE ≈ sqrt(0.8 × 0.2 / 150) ≈ 0.033, so ±6.5 points. Paired analysis on the same examples is more sensitive than comparing two totals.' },
            { text: 'Any increase is an improvement', why: 'Random variation alone can move a small eval by several points.' },
            { text: 'Evals cannot measure prompt changes', why: 'They can; they just need enough examples to detect the effect size you care about.' },
          ],
        },
        {
          id: 'ai-eval-sets-q3',
          kind: 'multi',
          level: 2,
          prompt: 'Which belong in a golden set for a RAG assistant? Select all that apply.',
          options: [
            { text: 'Questions whose answer is not in the documents, expecting "I don\'t know"', correct: true, why: 'This tests the most common harmful failure: confident answers without support.' },
            { text: 'The ids of the source chunks that should be retrieved', correct: true, why: 'They let you score retrieval separately from generation.' },
            { text: 'Real user questions sampled across topics, with PII removed', correct: true, why: 'Real traffic keeps the set representative; stratification keeps rare topics covered.' },
            { text: 'Only the questions the current system already gets right', why: 'A set of easy wins hides regressions and weaknesses.' },
          ],
        },
        {
          id: 'ai-eval-sets-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Faithfulness is high (answers match the retrieved text) but users say answers are often wrong. What is the likeliest gap?',
          options: [
            { text: 'Retrieval is surfacing outdated or irrelevant documents, and the model faithfully repeats them; measure retrieval recall and source freshness', correct: true, why: 'Faithfulness only checks consistency with what was retrieved. Garbage in, faithful garbage out.' },
            { text: 'The judge model is too strict', why: 'A too-strict judge would lower faithfulness, not raise it.' },
            { text: 'Users are wrong', why: 'Possible occasionally, but a pattern of complaints is a signal to investigate the pipeline.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'ai-eval-sets-r1',
          prompt: 'How would you evaluate a RAG-based support assistant before and after launch?',
          seconds: 120,
          outline: [
            'Define what good means: correct, grounded with citations, says "I don\'t know" when unsupported, safe',
            'Golden set: stratified real questions plus edge cases (unanswerable, conflicting, injection), with reference answers and source ids',
            'Grade components separately: retrieval recall@k, then faithfulness and answer quality',
            'Graders: rules where possible, LLM judge calibrated against human labels',
            'Run in CI as a regression gate with enough examples for the change you need to detect',
            'After launch: A/B with a pre-chosen metric, guardrail metrics, sampled human review, failures added back to the set',
          ],
          model: "First I'd pin down what a good answer means for this assistant: it's correct, it's grounded in our docs with citations, it says it doesn't know when the docs don't cover the question, and it doesn't leak anything it shouldn't. Then I'd build a golden set: a few hundred real questions sampled from logs across topics with personal data stripped, plus edge cases like unanswerable questions, conflicting policies and injection attempts, each with a reference answer and the ids of the chunks that should come back.\n\nI'd grade retrieval and generation separately, because they fail differently. Retrieval gets recall at five against those chunk ids. Generation gets claim-level faithfulness against the retrieved text, and an answer-quality score. Wherever a rule works, like the right citation or a refusal on unanswerable questions, I'd use the rule. For open-ended quality I'd use an LLM judge, but only after checking its agreement with a few hundred human labels.\n\nThat suite runs in CI on every prompt, model or retriever change, and blocks a merge on a real regression, keeping in mind that with a couple hundred examples a two-point change is noise. After launch I'd run an A/B test with one primary metric chosen up front, like tickets resolved without escalation, plus guardrails on latency and complaints, and sample conversations for human review. Every failure we find goes back into the golden set.",
          pitfalls: [
            'Only describing a single overall "accuracy" number',
            'Trusting an LLM judge without calibrating it against human labels',
            'Ignoring sample size when reading small differences',
          ],
          followUps: [
            'How many examples do you need to detect a 3-point change?',
            'How do you keep the golden set from going stale?',
          ],
        },
      ],
      minutes: 20,
    },
    {
      id: 'ai-llm-judge',
      title: 'LLM-as-judge: biases and calibration',
      hook: 'Using a model to grade model outputs scales evaluation cheaply, but judges have systematic biases. Treat the judge as an instrument you must calibrate.',
      explain: {
        story: {
          body: [
            "An LLM judge is a fast, tireless grader that also has habits. Published studies of LLM judges (for example the 2023 MT-Bench work) found position bias (preferring the first or second answer shown), verbosity bias (preferring longer answers), and self-enhancement bias (preferring outputs from the same model family).",
            "None of that makes judges useless. It means you design around the biases and check the judge against people. A judge you have measured to agree with humans 90% of the time on your task is a useful instrument; an uncalibrated judge is just another opinion.",
          ],
          takeaway: 'Use judges, but measure them before you trust them.',
        },
        visual: {
          body: [
            "Draw a calibration table: 200 outputs labeled pass or fail by humans and by the judge, as a 2×2 confusion matrix. The off-diagonal cells tell you whether the judge is too lenient or too harsh.",
          ],
          code: `                 judge PASS   judge FAIL
human PASS          130           10      (140)
human FAIL           20           40      ( 60)
                    (150)        (50)     n = 200
agreement = (130 + 40) / 200 = 85%
judge too lenient: 20 human-fails it passed`,
          takeaway: 'The off-diagonals show which way the judge is wrong.',
        },
        math: {
          body: [
            "Raw agreement overstates quality when one label dominates. Cohen's kappa corrects for agreement expected by chance. Values near 1 mean strong agreement beyond chance; near 0 means no better than chance.",
          ],
          formula: "κ = (p_o − p_e) / (1 − p_e)\np_o = observed agreement\np_e = P(human pass) × P(judge pass) + P(human fail) × P(judge fail)\n\nfrom the table: p_o = 0.85\n  p_e = 0.70 × 0.75 + 0.30 × 0.25 = 0.60\n  κ = (0.85 − 0.60) / 0.40 = 0.625",
          takeaway: '85% agreement can be only moderate agreement beyond chance.',
        },
        example: {
          body: [
            "Mitigations to name: for pairwise comparisons, run both orders (A,B and B,A) and count a win only if it holds both ways; give the judge a specific rubric with a short, discrete scale rather than an open 1–10; provide a reference answer when one exists; instruct and check that length is not rewarded; and use a judge from a different model family than the one being graded when you can.",
            "Calibration workflow: humans label a few hundred outputs with the same rubric, you measure agreement and kappa, read the disagreements, refine the rubric or judge prompt, and re-measure. Re-check whenever you change the judge model or the rubric, and keep a small human-reviewed sample running in production to catch drift.",
          ],
          takeaway: 'Swap order, use rubrics and references, calibrate against humans, re-check on change.',
        },
      },
      checks: [
        {
          id: 'ai-llm-judge-q1',
          kind: 'choice',
          level: 1,
          prompt: 'In pairwise judging, the judge picks whichever answer is shown first 65% of the time on equal-quality pairs. What bias is this, and the standard fix?',
          options: [
            { text: 'Position bias; judge each pair in both orders and count only consistent wins', correct: true, why: 'Swapping order cancels the positional preference and flags unstable judgments as ties.' },
            { text: 'Verbosity bias; truncate answers', why: 'Verbosity bias is about length, not order.' },
            { text: 'Self-enhancement bias; use a bigger judge', why: 'Self-enhancement is about favoring its own outputs, not position.' },
          ],
        },
        {
          id: 'ai-llm-judge-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Humans pass 50% of outputs and the judge passes 50%. They agree on 70% of items. What is Cohen\'s kappa?',
          options: [
            { text: '0.4', correct: true, why: 'p_e = 0.5 × 0.5 + 0.5 × 0.5 = 0.5. κ = (0.7 − 0.5) / (1 − 0.5) = 0.4.' },
            { text: '0.7', why: 'That is raw agreement, before correcting for chance.' },
            { text: '0.2', why: 'That is p_o − p_e without dividing by (1 − p_e).' },
          ],
        },
        {
          id: 'ai-llm-judge-q3',
          kind: 'choice',
          level: 2,
          prompt: 'After a prompt change, answers get 40% longer and the judge score rises 6 points. Human reviewers see no improvement. What is the likely explanation?',
          options: [
            { text: 'Verbosity bias: the judge rewards length; add a rubric that penalizes padding and re-calibrate against human labels', correct: true, why: 'A judge-only gain that humans do not see, coinciding with longer outputs, is the classic signature.' },
            { text: 'The humans are biased against long answers', why: 'Possible, but the calibration data is the ground truth you chose; investigate the judge first.' },
            { text: 'The improvement is real and humans missed it', why: 'Without evidence, assuming the instrument over the reference is backwards.' },
          ],
        },
        {
          id: 'ai-llm-judge-q4',
          kind: 'multi',
          level: 3,
          prompt: 'You are comparing your company\'s model against a competitor\'s using a judge built on your own model. Which steps make the result more credible? Select all that apply.',
          options: [
            { text: 'Use a judge from a different model family, or several judges', correct: true, why: 'This reduces self-enhancement bias, which favors outputs that resemble the judge\'s own.' },
            { text: 'Report agreement with human labels on a sample of these exact comparisons', correct: true, why: 'Calibration on the task at hand is the strongest evidence the judge is fair.' },
            { text: 'Swap answer order and hide which model produced which answer', correct: true, why: 'Blind, order-balanced comparisons remove two obvious biases.' },
            { text: 'Let the judge see which model wrote each answer so it can account for style', why: 'Revealing identity invites bias rather than removing it.' },
          ],
        },
      ],
      minutes: 18,
    },
  ],
  boss: [
    {
      id: 'ai-rag-evals-q1',
      kind: 'choice',
      level: 3,
      prompt: 'A legal-search RAG system must cover 100M documents at p95 under 200 ms, with exact citation numbers like "§ 1983" mattering a lot. Which design fits best?',
      options: [
        { text: 'Hybrid BM25 plus sharded ANN in parallel, RRF fusion, a cross-encoder re-ranking about 100 candidates, ACL filtering, and a per-stage latency budget with shard timeouts', correct: true, why: 'Keywords catch citations, vectors catch paraphrase, the re-ranker sorts the shortlist, and the budget plus timeouts protect p95.' },
        { text: 'Vector search only, with a larger embedding model', why: 'Exact citation strings are where vector-only search is weakest.' },
        { text: 'Cross-encoder over all 100M documents per query', why: 'Far too slow; cross-encoders are for shortlists.' },
      ],
    },
    {
      id: 'ai-rag-evals-q2',
      kind: 'choice',
      level: 3,
      prompt: 'Your judge agrees with humans 92% of the time, but humans pass 95% of outputs. A teammate calls the judge excellent. What is the concern?',
      options: [
        { text: 'With a 95% base rate, a judge that passes nearly everything also gets high raw agreement; check kappa and, above all, how many human-failed outputs the judge catches', correct: true, why: 'When failures are rare, raw agreement is dominated by easy passes. The question is whether the judge detects the failures you care about.' },
        { text: 'There is no concern; 92% is high', why: 'Raw agreement is misleading with imbalanced labels, just like accuracy on rare-class classification.' },
        { text: 'The judge should agree 100% to be usable', why: 'Humans disagree with each other too; the bar is useful, measured agreement on failures.' },
      ],
    },
    {
      id: 'ai-rag-evals-q3',
      kind: 'multi',
      level: 3,
      prompt: 'You are asked to cut hallucinated answers in an internal HR assistant. Which steps are sound? Select all that apply.',
      options: [
        { text: 'Measure retrieval recall@k first to see whether the needed passages are reaching the prompt', correct: true, why: 'Many "hallucinations" are answers to missing context.' },
        { text: 'Require citations and add unanswerable questions to the eval so "I don\'t know" is rewarded', correct: true, why: 'This makes refusing to guess part of the definition of success.' },
        { text: 'Track claim-level faithfulness in CI so regressions block merges', correct: true, why: 'It turns the goal into a gate that future changes cannot silently break.' },
        { text: 'Fine-tune the HR policies into the model so it does not need retrieval', why: 'Tuned-in facts are hard to update and cannot be cited; it tends to make this worse.' },
      ],
    },
    {
      id: 'ai-rag-evals-q4',
      kind: 'choice',
      level: 2,
      prompt: 'Product data changes hourly, but the output must follow a strict 12-field format the base model often breaks. What combination fits?',
      options: [
        { text: 'RAG for the hourly data, plus schema-constrained output or a fine-tuned model for the format, with evals on both', correct: true, why: 'Each tool solves its own problem: retrieval for freshness, constraints or tuning for format.' },
        { text: 'Fine-tune hourly on new data', why: 'Expensive, slow, and still weak at fresh facts.' },
        { text: 'RAG alone', why: 'Retrieval does not fix the format problem.' },
      ],
    },
  ],
};
