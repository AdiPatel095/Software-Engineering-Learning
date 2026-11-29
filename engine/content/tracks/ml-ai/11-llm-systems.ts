import type { Unit } from '../../types.ts';

export const llmSystems: Unit = {
  id: 'ai-llm-systems',
  track: 'ml-ai',
  title: 'LLM systems and inference serving',
  icon: 'LLM',
  blurb: "What an engineer at an AI lab must know about calling, serving and scaling LLMs: tokens, the KV cache, batching, caching, latency metrics and a full inference API design.",
  concepts: [
    {
      id: 'ai-llm-api-basics',
      title: 'LLM APIs for engineers',
      hook: "Treat an LLM call like any other remote dependency: you pay per token, the context window is a hard budget, outputs need validation, and the model never runs your tools itself.",
      predict: {
        prompt: "A chat app sends each new user message to the model API. On turn 20 of a conversation, what does the request contain?",
        options: ['Only the new message; the API remembers the rest', 'The whole conversation so far, resent every turn', 'A compressed summary the model made automatically'],
        reveal: "Typically the whole conversation. Most chat APIs are stateless: every request resends the system prompt and the full message history, so input tokens (and cost) grow with every turn. That fact drives prompt caching, history truncation and summarization.",
      },
      explain: {
        story: {
          body: [
            "Unit 9 showed the model as a next-token loop. From the outside, an LLM API is a stateless function: messages in, tokens out. It has no memory between calls unless you send the history again, and it bills you for every token it reads and writes.",
            "The context window is the size of the desk the model works on. The system prompt, the history, retrieved documents, tool definitions and the answer it is about to write all have to fit on that desk at once. When it overflows, something must be cut, summarized or retrieved more selectively.",
            "Tool calling sounds like the model running code, but it does not. The model writes a structured request (\"call get_weather with city=Boston\"), your code decides whether to run it, runs it, and sends the result back as another message. You stay in control of every side effect.",
          ],
          takeaway: 'Stateless call, token budget, untrusted output, your code executes the tools.',
        },
        visual: {
          body: [
            "Draw one request as a stack of token blocks: tools and system prompt at the bottom (stable), then conversation history, then retrieved context, then the new user message. On top sits the reserved space for output (max output tokens). The whole stack must fit under the context-window line.",
            "Next to it, draw the tool loop as a cycle between two boxes: the model and your application.",
          ],
          code: `+--------------------------------+  <- context window limit
| reserved: max output tokens    |
| new user message               |
| retrieved docs / tool results  |
| conversation history           |
| system prompt + tool schemas   |  <- stable prefix (cacheable)
+--------------------------------+

 app --(messages + tool schemas)--> model
 app <--(tool_call: name, JSON args)-- model
 app: validate args, check permission, execute
 app --(tool_result)--> model  ... until final answer`,
          takeaway: 'Stable content at the bottom, volatile content on top, output space reserved.',
        },
        math: {
          body: [
            "A common rule of thumb for English is about 4 characters or 0.75 words per token; code, other languages and unusual strings tokenize less efficiently, so always count with the provider's tokenizer or token-counting endpoint for real budgets.",
            "Because history is resent, the input tokens of a long chat grow roughly quadratically with the number of turns. Cost is priced separately for input and output, and output tokens usually cost several times more per token than input.",
          ],
          formula: "tokens ≈ characters / 4   (English prose, rough)\ninput_tokens + max_output_tokens ≤ context_window\ncost = input_tokens × p_in + output_tokens × p_out\nchat of n turns, s tokens added per turn:\n  total input ≈ s × (1 + 2 + … + n) = s × n(n+1)/2",
          takeaway: 'Resending history makes long conversations quadratic in input tokens.',
        },
        example: {
          body: [
            "Task: extract {vendor, amount, date} from expense receipts. A weak version asks for \"JSON please\" and calls JSON.parse on whatever comes back.",
            "A strong version uses the provider's structured-output feature (a JSON schema the decoder is constrained to follow, where available), then still validates in code: amount is positive, date parses, vendor is non-empty. On validation failure it retries once with the error message, then routes to a human queue.",
            "Two more details interviewers like: set temperature low or use defaults for extraction (where the API still exposes it; some newer models no longer accept sampling parameters), and know that even temperature 0 is not guaranteed bit-for-bit deterministic because batching and floating-point order on the server can change results.",
          ],
          takeaway: 'Constrain the format, then validate the content anyway.',
        },
      },
      checks: [
        {
          id: 'ai-llm-api-basics-q1',
          kind: 'choice',
          level: 1,
          prompt: 'When a model "calls a tool" through a tool-calling API, who actually executes the tool?',
          options: [
            { text: 'Your application, after it receives a structured tool-call request from the model', correct: true, why: 'The model only emits the name and JSON arguments. Your code validates, authorizes, executes and returns the result. That is also where you enforce permissions.' },
            { text: 'The model, inside its own forward pass', why: 'A forward pass only produces token probabilities. It cannot open sockets or touch databases.' },
            { text: 'The provider always runs every tool on its servers', why: "Some providers offer hosted server-side tools, but for tools you define, execution happens in your code." },
          ],
        },
        {
          id: 'ai-llm-api-basics-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A model has a 128k-token context window. Your prompt is 126k tokens and you set max output tokens to 4k. What happens?',
          options: [
            { text: 'The request is rejected or the output is cut short, because input plus output must fit in the window', correct: true, why: 'Input and generated tokens share the same window. Behavior depends on the provider (an error or truncated output), but 126k + 4k does not fit in 128k.' },
            { text: 'The model silently forgets the oldest 2k tokens and continues', why: 'APIs do not usually drop your input silently. Trimming history is your application\'s job.' },
            { text: 'Nothing; output tokens do not count toward the window', why: 'They do. Each generated token is appended to the sequence the model attends over.' },
          ],
        },
        {
          id: 'ai-llm-api-basics-q3',
          kind: 'multi',
          level: 2,
          prompt: 'You use schema-constrained structured output for invoice extraction. Which risks remain? Select all that apply.',
          options: [
            { text: 'Values that are valid JSON but wrong (a total copied from the wrong line)', correct: true, why: 'A schema guarantees shape, not truth. You still need business-rule validation and evals.' },
            { text: 'Hallucinated fields filled in when the document lacks them', correct: true, why: 'If the schema makes a field required, the model may invent a value. Allow null or "not found" explicitly.' },
            { text: 'Output truncated by the max output token limit', correct: true, why: 'A length cut-off can still leave incomplete output, so check the stop reason.' },
            { text: 'The response not being parseable at all in the normal case', why: 'This is the problem constrained decoding largely solves; malformed JSON becomes rare rather than routine.' },
          ],
        },
        {
          id: 'ai-llm-api-basics-q4',
          kind: 'choice',
          level: 3,
          prompt: 'The interviewer asks: "Why do LLMs hallucinate, in one sentence an engineer would accept?"',
          options: [
            { text: 'They are trained to produce likely-sounding next tokens, and nothing in that objective forces a check against a source of truth, so fluent but unsupported text is a natural failure mode', correct: true, why: 'It links the training objective to the failure and points to the fix: ground answers in retrieved sources and verify them.' },
            { text: 'Because temperature is set too high', why: 'High temperature adds randomness, but models also hallucinate with greedy decoding.' },
            { text: 'Because the context window is too small', why: 'Missing context can contribute, but hallucination happens even when the answer is in the prompt.' },
          ],
        },
      ],
      minutes: 15,
    },
    {
      id: 'ai-prefill-decode',
      title: 'Prefill, decode and the KV cache',
      hook: 'Serving an LLM has two very different phases: prefill reads the prompt in parallel and is compute-bound; decode writes one token at a time and is memory-bound. The KV cache connects them and decides how many users fit on a GPU.',
      predict: {
        prompt: 'For a typical chat request (1,000-token prompt, 500-token answer), which takes longer on the GPU?',
        options: ['Processing the 1,000 prompt tokens', 'Generating the 500 answer tokens', 'About the same'],
        reveal: 'Usually generating the answer. The prompt is processed in one big parallel pass, while each output token needs its own sequential step, and each step must read all the model weights from GPU memory.',
      },
      explain: {
        story: {
          body: [
            "Prefill is like a reader skimming a whole page at once: every prompt token is processed in parallel, which keeps the GPU's math units busy. Decode is like writing one word, rereading your notes, writing the next word. Each step does little math but must haul the entire model's weights out of memory again.",
            "The KV cache is the reader's notes. During attention every token produces a key and a value vector in every layer. Keeping them means each new token only computes its own keys and values and attends over the stored ones, instead of reprocessing the whole sequence each step.",
            "The catch is size. Those notes grow with every token of every active request, and they live in the same scarce GPU memory as the weights. In practice the KV cache, not compute, usually limits how many requests a GPU can serve at once.",
          ],
          takeaway: 'Prefill is compute-bound, decode is bandwidth-bound, and KV memory caps concurrency.',
        },
        visual: {
          body: [
            "Draw a timeline for one request. A tall, short block for prefill (all prompt tokens at once), then a long row of thin blocks for decode, one per output token. Mark TTFT at the end of prefill and TPOT as the width of one thin block.",
            "Below it, draw GPU memory as a bar: model weights as a fixed chunk, then KV cache slots that fill up as requests and tokens accumulate.",
          ],
          code: `time ->
[queue][#### prefill ####][d][d][d][d][d] ... [d]
                          ^ TTFT       |-| = TPOT

GPU memory (80 GB)
[ weights 16 GB ][ KV: req1 | req2 | req3 | ... free ][ misc ]
 fixed            grows by (bytes per token) each step`,
          takeaway: 'One fat prefill block, then a long tail of thin decode steps.',
        },
        math: {
          body: [
            "KV cache size per token is 2 (one key and one value) times layers times KV heads times head dimension times bytes per element. Models with grouped-query attention (GQA) share each KV head across several query heads, which shrinks this number several-fold.",
            "Decode is bounded by memory bandwidth: at batch size 1 each step reads roughly all weights once. Batching B sequences reuses the same weight read for B tokens, so throughput rises almost linearly until the step becomes compute-bound, which on modern GPUs takes a batch on the order of hundreds (ignoring KV reads).",
          ],
          formula: "KV bytes/token = 2 × layers × kv_heads × head_dim × bytes_per_elem\n\nLlama-2-7B (32 layers, 32 KV heads, dim 128, fp16):\n  2 × 32 × 32 × 128 × 2 = 524,288 B = 512 KiB/token\n  4,096-token sequence → 2 GiB\nLlama-3-8B (GQA: 8 KV heads):\n  2 × 32 × 8 × 128 × 2 = 128 KiB/token (4x less)\n\ndecode step floor (batch 1) ≈ weight_bytes / memory_bandwidth\n  16 GB / ~3.3 TB/s ≈ 5 ms per token",
          takeaway: 'Memorize the KV formula; it turns "how many users per GPU" into arithmetic.',
        },
        example: {
          body: [
            "Interview prompt: how many concurrent 8k-token conversations fit on one 80 GB GPU serving an 8B model in fp16? Weights: 8B parameters × 2 bytes ≈ 16 GB. Reserve some memory for activations and runtime overhead, leaving roughly 55 GB for KV cache.",
            "Per token, with GQA, the KV cache is 128 KiB, so an 8,192-token sequence needs 8,192 × 128 KiB = 1 GiB. That gives roughly 55 concurrent full-length sequences. Without GQA it would be about 14.",
            "State the levers out loud: shorter max context, GQA models, KV-cache quantization (fp8 halves it), paging to avoid waste, or more GPUs with tensor parallelism. That reasoning is what the interviewer is scoring, not the exact number.",
          ],
          takeaway: 'Weights fixed, KV per sequence, divide the remainder.',
        },
      },
      checks: [
        {
          id: 'ai-prefill-decode-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why is the decode phase usually memory-bandwidth-bound rather than compute-bound?',
          options: [
            { text: 'Each step generates one token per sequence but must read the full weights (and the KV cache) from GPU memory', correct: true, why: 'Little arithmetic per byte moved means the memory bus, not the math units, sets the speed.' },
            { text: 'Decode uses more FLOPs per token than prefill', why: 'FLOPs per token are similar. The difference is that prefill processes many tokens per weight read.' },
            { text: 'The KV cache is stored on disk', why: 'It lives in GPU memory (HBM). Offloading to CPU or disk exists but is not the usual reason.' },
          ],
        },
        {
          id: 'ai-prefill-decode-q2',
          kind: 'choice',
          level: 2,
          prompt: 'A model has 40 layers, 8 KV heads, head dimension 128, stored in fp16. What is its KV cache per token?',
          context: 'KV bytes/token = 2 × layers × kv_heads × head_dim × bytes_per_elem',
          options: [
            { text: '163,840 bytes (160 KiB)', correct: true, why: '2 × 40 × 8 × 128 × 2 = 163,840 bytes.' },
            { text: '81,920 bytes (80 KiB)', why: 'This forgets the factor of 2 for keys and values (or for 2-byte fp16 elements).' },
            { text: '20,480 bytes (20 KiB)', why: 'This drops both factors of 2 and the bytes per element; check each term in the formula.' },
          ],
        },
        {
          id: 'ai-prefill-decode-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Users complain the first word takes 4 seconds to appear for long documents, but then text streams quickly. Which phase do you look at first?',
          options: [
            { text: 'Queueing plus prefill, since time to first token covers waiting and processing the long prompt', correct: true, why: 'Fast streaming means decode is fine. Long TTFT points to queue wait or a long prefill (consider prefix caching or chunked prefill).' },
            { text: 'Decode speed per token', why: 'That would show up as slow streaming after the first token, which users do not report.' },
            { text: 'The tokenizer', why: 'Tokenization is microseconds to milliseconds; it is not a 4-second problem.' },
          ],
        },
        {
          id: 'ai-prefill-decode-q4',
          kind: 'choice',
          level: 3,
          prompt: 'The interviewer says: "Just double the batch size to double throughput." What is the most precise response?',
          options: [
            { text: 'It helps while decode is bandwidth-bound and KV memory has room, but each step gets slower as batch grows, so TPOT and tail latency rise; and KV capacity caps the batch long before compute does at long contexts', correct: true, why: 'It names both limits (memory capacity and the latency trade-off) and the regime where the claim is true.' },
            { text: 'Yes, throughput always scales linearly with batch size', why: 'It stops when the GPU becomes compute-bound or runs out of KV memory, and latency per user gets worse along the way.' },
            { text: 'No, batching never helps LLM inference', why: 'Batching is the main reason serving LLMs is economical at all.' },
          ],
        },
      ],
      minutes: 20,
    },
    {
      id: 'ai-batching-caching',
      title: 'Continuous batching, PagedAttention and prefix caching',
      hook: 'Three ideas from modern serving engines (Orca-style continuous batching, vLLM\'s PagedAttention, and prefix caching such as SGLang\'s RadixAttention) keep GPUs busy without wasting KV memory or recomputing shared prompts.',
      explain: {
        story: {
          body: [
            "Static batching is a tour bus that waits until every passenger is back before anyone new can board. If one passenger writes a 2,000-token essay and the others want one sentence, the GPU idles on empty seats. Continuous batching lets riders board and leave at every stop: after each decode step, finished sequences leave and waiting ones join.",
            "PagedAttention is virtual memory for the KV cache. Instead of reserving one contiguous slab sized for the maximum length, the engine hands out small fixed-size blocks as a sequence grows and tracks them in a block table, the way an operating system maps pages. Little memory is reserved but unused, so more requests fit.",
            "Prefix caching notices that many requests start the same way: the same system prompt, the same tool definitions, the same document, or the earlier turns of the same chat. If the KV cache for that prefix is already on the GPU, the engine skips recomputing it, which cuts both prefill time and cost.",
          ],
          takeaway: 'Schedule per step, allocate per block, reuse per prefix.',
        },
        visual: {
          body: [
            "Draw two batch timelines side by side. Static: four rows that all end at the longest row, with idle gaps. Continuous: rows of different lengths with new requests slotting into freed rows immediately.",
            "Then draw PagedAttention as a block table mapping each sequence's logical blocks to scattered physical blocks, with two sequences sharing the physical blocks of a common prefix.",
          ],
          code: `static:      A ######......   (waits for D)
             B ###.........
             D ##############
continuous:  A ######|E #####|G ##
             B ###|F ########|H ###
             D ##############

block table (16 tokens/block)
seq1: [7][2][9]      physical: [2][7][9] shared prefix [7][2]
seq2: [7][2][4]      seq2 only owns [4]`,
          takeaway: 'Freed slots refill immediately; shared prefixes share physical blocks.',
        },
        math: {
          body: [
            "Without paging, a server that reserves max_len KV slots per request wastes (max_len − actual_len) per request, plus fragmentation. The vLLM paper (2023) reported that earlier systems used only a fraction of reserved KV memory for real tokens, and that paging cut waste to a few percent, which translated into substantially higher throughput.",
            "Prefix caching saves prefill compute proportional to the shared prefix length, and it only works for an exact token-for-token prefix match. A changing timestamp at the top of the system prompt breaks every hit after it.",
          ],
          formula: "reserved-slab waste per request = max_len − actual_len\n  e.g. max_len 8,192, average actual 1,500 → ~82% of reserved KV unused\n\nprefill saved by a cache hit ≈ shared_prefix_tokens / prompt_tokens\n  10k-token system+docs prefix, 200-token question → ~98% of prefill skipped",
          takeaway: 'Exact prefix match: stable content first, variable content last.',
        },
        example: {
          body: [
            "You run a coding assistant whose system prompt plus tool definitions is 6,000 tokens, followed by the user's files and question. Moving the date and user name out of the system prompt and into the final message makes the 6,000-token prefix identical for everyone, so most requests hit the cache.",
            "At the API level, providers expose this as prompt caching: cached input tokens are billed at a steep discount (at Anthropic, cache reads cost a small fraction of normal input price, and writing the cache costs somewhat more; there is a minimum cacheable length and a time-to-live). Exact multipliers change, so quote them as \"check current pricing\".",
            "Across a cluster, a cache only helps if the request lands on the replica that holds the prefix. That is why prefix-aware or session-sticky routing appears in inference designs: route by a hash of the prefix or the conversation id, and fall back to least-loaded when that replica is hot.",
          ],
          takeaway: 'Make prefixes identical, then route requests to where the prefix already lives.',
        },
      },
      checks: [
        {
          id: 'ai-batching-caching-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What does continuous (iteration-level) batching change compared with static batching?',
          options: [
            { text: 'The scheduler can add and remove sequences after every decode step instead of waiting for the whole batch to finish', correct: true, why: 'Finished requests free their slot immediately, so short requests are not stuck behind long ones and the GPU stays busy.' },
            { text: 'It processes requests strictly one at a time', why: 'That is no batching at all, and throughput would collapse.' },
            { text: 'It batches requests across multiple GPUs only', why: 'Multi-GPU parallelism is a separate concept from when sequences join a batch.' },
          ],
        },
        {
          id: 'ai-batching-caching-q2',
          kind: 'choice',
          level: 2,
          prompt: 'PagedAttention is most directly analogous to which operating-systems idea?',
          options: [
            { text: 'Virtual memory paging: fixed-size blocks mapped through a table, allocated on demand', correct: true, why: 'Blocks avoid reserving max length per request and avoid fragmentation, and shared blocks can be copy-on-write.' },
            { text: 'Process scheduling with round-robin time slices', why: 'That is closer to continuous batching\'s scheduling, not to how KV memory is laid out.' },
            { text: 'Disk RAID striping', why: 'RAID is about redundancy and throughput across disks, not on-demand allocation.' },
          ],
        },
        {
          id: 'ai-batching-caching-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug: your prompt cache hit rate is near zero even though every request uses the same long system prompt.',
          context: `system = "You are SupportBot. Current time: " + Instant.now()
       + "\\n" + POLICY_TEXT_12K_TOKENS
       + "\\n" + TOOL_DEFINITIONS;`,
          options: [
            { text: 'The timestamp at the start makes every prefix different, so nothing after it can match', correct: true, why: 'Caches match exact prefixes. Move volatile values to the end of the prompt (or into the user message).' },
            { text: 'The policy text is too long to cache', why: 'Long stable prefixes are exactly what caching is for.' },
            { text: 'Tool definitions can never be cached', why: 'They are usually part of the cacheable prefix as long as they do not change.' },
          ],
        },
        {
          id: 'ai-batching-caching-q4',
          kind: 'multi',
          level: 3,
          prompt: 'Your engine uses continuous batching. Users see decode stutter (TPOT spikes) whenever a 50k-token document arrives. Which mitigations make sense? Select all that apply.',
          options: [
            { text: 'Chunked prefill: split the long prefill into pieces interleaved with decode steps', correct: true, why: 'This bounds how long any one step takes, so ongoing streams keep a steady pace.' },
            { text: 'Disaggregate prefill and decode onto separate GPU pools', correct: true, why: 'Some production systems and research (for example DistServe, Splitwise) separate the phases so each can be sized and scheduled for its bottleneck, at the cost of moving KV cache between pools.' },
            { text: 'Prefix-cache repeated documents', correct: true, why: 'If the same document recurs, its prefill is skipped entirely on a hit.' },
            { text: 'Switch back to static batching', why: 'That makes utilization worse and does not stop a long prefill from blocking a batch.' },
          ],
        },
      ],
      minutes: 20,
    },
    {
      id: 'ai-spec-decode-quant',
      title: 'Speculative decoding and quantization',
      hook: 'Because decode is memory-bound, two tricks pay off: let a cheap draft guess several tokens for the big model to verify in one pass, and store weights in fewer bits so each step moves fewer bytes.',
      explain: {
        story: {
          body: [
            "Speculative decoding is a junior writer drafting the next few words and a senior editor approving them in one glance. Checking five words costs the editor about the same as checking one, because the expensive part (reading the model weights) happens once per pass either way. Every accepted word is a decode step the big model did not have to take.",
            "With the standard acceptance rule from the original papers, the output follows the big model's distribution exactly; you only gain speed. When the draft guesses wrong, the big model's own token is used and drafting restarts from there.",
            "Quantization is packing the same suitcase with lighter materials. Weights stored in 8 or 4 bits instead of 16 take less memory, so a model fits on fewer GPUs and each decode step reads fewer bytes. The cost is some accuracy loss, usually small at 8 bits and more variable at 4 bits, which you must measure on your own evals.",
          ],
          takeaway: 'Both trade spare compute or a little precision for fewer expensive memory reads.',
        },
        visual: {
          body: [
            "Draw a draft model producing k = 4 tokens, then one target-model pass scoring all 4 in parallel. Accepted tokens get check marks until the first rejection, where the target substitutes its own token.",
          ],
          code: `draft:   the  cat  sat  on        (4 cheap steps)
target:  ok   ok   ok   x->"in"   (1 parallel pass)
emit:    the  cat  sat  in        4 tokens, 1 big pass

weights for a 70B model
fp16 [##############] 140 GB
int8 [#######]         70 GB
int4 [###1/2]          35 GB  (+ small overhead for scales)`,
          takeaway: 'One verification pass can emit several tokens.',
        },
        math: {
          body: [
            "If each drafted token is accepted with probability α (assumed independent) and the draft proposes k tokens, the expected tokens emitted per target pass is a geometric sum. Real speedup is lower because the draft costs time too.",
            "Quantization memory is parameters times bits divided by 8. Because decode time is roughly proportional to bytes read, halving weight bytes can approach halving per-token time at small batch, although real kernels rarely reach the ideal.",
          ],
          formula: "expected tokens per target pass = (1 − α^(k+1)) / (1 − α)\n  α = 0.8, k = 4 → (1 − 0.328) / 0.2 ≈ 3.4\n  α = 0.5, k = 4 → (1 − 0.031) / 0.5 ≈ 1.9\n\nweight memory = params × bits / 8\n  70B × 16/8 = 140 GB   70B × 4/8 = 35 GB",
          takeaway: 'High acceptance rate is what makes speculation worth it.',
        },
        example: {
          body: [
            "Your chat product is latency-sensitive at modest load. Speculative decoding with a small draft from the same model family (or a lightweight method such as extra prediction heads or n-gram lookup from the prompt) can cut TPOT noticeably, especially on predictable text like code edits that copy from the prompt.",
            "Under heavy load the GPU becomes compute-bound at large batch, spare compute disappears, and speculation helps less or can hurt. A good answer says: enable it when the batch is small, measure acceptance rate, and turn it down when the server is saturated.",
            "For quantization, a sensible plan: try fp8 or int8 weights first (modern GPUs have hardware support for fp8), quantize the KV cache to fit more concurrent requests, and gate any 4-bit rollout on your regression evals, especially for math and code.",
          ],
          takeaway: 'Speculation for latency at low load; quantization for capacity and cost, gated by evals.',
        },
      },
      checks: [
        {
          id: 'ai-spec-decode-quant-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why can the target model verify k drafted tokens for about the cost of generating one?',
          options: [
            { text: 'Verification is a parallel pass over k tokens, like a small prefill, and decode cost is dominated by reading the weights once', correct: true, why: 'The weight read is shared across the k positions, and the math for k tokens fits in the spare compute.' },
            { text: 'The target model skips its attention layers during verification', why: 'It runs the full model; it just does so for several positions at once.' },
            { text: 'The draft model shares its KV cache with the target', why: 'They are different models with different caches.' },
          ],
        },
        {
          id: 'ai-spec-decode-quant-q2',
          kind: 'choice',
          level: 2,
          prompt: 'With the standard rejection-sampling acceptance rule, how does speculative decoding change the output distribution?',
          options: [
            { text: 'It does not change it; outputs follow the target model\'s distribution', correct: true, why: 'This is the key property from the original work: it is a speed optimization, not an approximation, when implemented with the standard rule.' },
            { text: 'It makes outputs follow the draft model', why: 'Rejected draft tokens are replaced with the target\'s choice, so the target stays in control.' },
            { text: 'It always makes outputs greedy', why: 'It works with sampling, not only greedy decoding.' },
          ],
        },
        {
          id: 'ai-spec-decode-quant-q3',
          kind: 'choice',
          level: 2,
          prompt: 'How much memory do the weights of a 13B-parameter model need at 8-bit precision, roughly?',
          options: [
            { text: 'About 13 GB', correct: true, why: '13B parameters × 1 byte each = 13 GB, plus small overhead for scaling factors.' },
            { text: 'About 26 GB', why: 'That is fp16 or bf16 at 2 bytes per parameter.' },
            { text: 'About 104 GB', why: 'That confuses bits with bytes (13B × 8).' },
          ],
        },
        {
          id: 'ai-spec-decode-quant-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Your cluster runs at high batch sizes and is now compute-bound. A teammate proposes speculative decoding to cut costs. Best response?',
          options: [
            { text: 'Gains shrink when there is no spare compute, and draft plus rejected work adds load, so measure first; it fits low-latency, lower-load tiers better', correct: true, why: 'Speculation spends spare compute to save memory-bound steps. At saturation that spare compute is gone.' },
            { text: 'Speculative decoding always reduces cost', why: 'It can increase total work. Whether it pays depends on the regime and the acceptance rate.' },
            { text: 'It is incompatible with batching', why: 'Engines support it with batching; the benefit just depends on load.' },
          ],
        },
      ],
      minutes: 18,
    },
    {
      id: 'ai-serving-slos',
      title: 'Latency, utilization, cost and rate limits',
      hook: 'Inference serving is a balancing act: push GPUs harder and cost per token drops, but tail latency climbs. Know the metrics, the queueing curve and how to meter and limit tokens per tenant.',
      explain: {
        story: {
          body: [
            "A GPU is an expensive taxi you want full all the time. But a taxi that is always full means riders wait at the curb. The business wants high utilization for cost; users want low time to first token and smooth streaming; the SLO is where you write down the compromise.",
            "LLM traffic is also lumpy in a way web traffic is not. One request may cost 50 tokens and the next 100,000. That is why rate limits for LLM APIs count tokens, not just requests, and why admission control looks at KV memory, not only request counts.",
            "Scaling up is slow. A new replica must get a GPU, pull tens or hundreds of gigabytes of weights and load them, which can take minutes. So you protect the service with headroom, queues and load shedding while capacity arrives, instead of relying on autoscaling alone.",
          ],
          takeaway: 'Cheap and fast pull in opposite directions; make the trade explicit in the SLO.',
        },
        visual: {
          body: [
            "Draw a hockey-stick curve: x-axis utilization from 0 to 100%, y-axis latency. It stays flat to about 60–70%, then bends sharply upward near saturation. Mark an operating point with headroom below the bend.",
          ],
          code: `latency
  |                              *
  |                            *
  |                         *
  |                    *
  |  *  *  *  *  *  *         <- operate around here
  +-------------------------------- utilization
  0%            60%     80%   95%`,
          takeaway: 'Latency explodes near full utilization; leave headroom.',
        },
        math: {
          body: [
            "TTFT is queue wait plus prefill. TPOT (also called inter-token latency) is the average time between streamed tokens. End-to-end latency for N output tokens follows from both. Report p50 and p99, because averages hide the users who wait.",
            "A simple queueing model (M/M/1) shows why headroom matters: the time a request spends in the system grows as 1/(1 − ρ) relative to its service time, where ρ is utilization. Cost per token falls as throughput per GPU rises.",
          ],
          formula: "latency(N) ≈ TTFT + (N − 1) × TPOT\n  TTFT 300 ms, TPOT 25 ms, N 500 → 0.3 + 499 × 0.025 ≈ 12.8 s\n\ntime in system / service time ≈ 1 / (1 − ρ)\n  ρ 0.5 → 2x   ρ 0.8 → 5x   ρ 0.9 → 10x   ρ 0.95 → 20x\n\ncost per 1M tokens = GPU $/hour / (tokens/s × 3600) × 1e6\n  assume $3/GPU-hour: 200 tok/s → ~$4.17/M; 2,500 tok/s → ~$0.33/M",
          takeaway: 'Batching is what makes tokens cheap; queueing is what makes the tail slow.',
        },
        example: {
          body: [
            "Multi-tenant rate limiting: give each org a token bucket for requests per minute and one for tokens per minute. At admission, reserve input tokens plus max output tokens (you do not know the real output yet), then refund the unused part when the stream ends. Reject with HTTP 429 and a Retry-After header when a bucket is empty.",
            "Example: an org has 1,000,000 tokens per minute. A request with 3,000 input tokens and max_tokens 4,000 reserves 7,000. It actually generates 500, so 3,500 are refunded. Usage-based billing uses the final counts, emitted as idempotent usage events (keyed by request id) to a queue and aggregated asynchronously, so a retry never double-bills.",
            "Capacity protection: autoscale on signals that lead load, such as queue depth, KV-cache utilization and TTFT, not CPU. Keep warm spare replicas, cache weights on local NVMe or a nearby store to shorten cold starts, and when overloaded, shed or queue low-priority traffic (free tier, batch jobs) before paid interactive traffic.",
          ],
          takeaway: 'Limit by tokens, reserve then reconcile, scale on queue and KV signals.',
        },
      },
      checks: [
        {
          id: 'ai-serving-slos-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What does TPOT measure?',
          options: [
            { text: 'The average time between output tokens after the first one', correct: true, why: 'It is what users feel as streaming speed. TTFT covers the wait before the first token.' },
            { text: 'Total tokens processed per GPU per hour', why: 'That is throughput, a capacity metric, not a per-user latency metric.' },
            { text: 'Time to process the prompt', why: 'That is prefill, which (with queueing) makes up TTFT.' },
          ],
        },
        {
          id: 'ai-serving-slos-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Why do LLM API rate limits usually include a tokens-per-minute limit, not only requests per minute?',
          options: [
            { text: 'Request cost varies by orders of magnitude with input and output length, so request counts alone do not protect GPU capacity', correct: true, why: 'One 100k-token request can cost as much as thousands of short ones. Token limits track the real resource.' },
            { text: 'Because tokens are easier to count than requests', why: 'Requests are trivially easy to count; the point is fairness and capacity.' },
            { text: 'So that clients send fewer, longer requests', why: 'The goal is to bound load per tenant, not to change request shape.' },
          ],
        },
        {
          id: 'ai-serving-slos-q3',
          kind: 'choice',
          level: 2,
          prompt: 'A product manager wants to run GPUs at 95% utilization to save money. Using the queueing curve, what do you tell them?',
          options: [
            { text: 'Near saturation, wait time grows like 1/(1 − ρ), so p99 latency will balloon and small bursts will cause timeouts; pick a utilization target that meets the latency SLO, and fill spare capacity with low-priority batch work', correct: true, why: 'It quantifies the trade-off and offers a way to recover the cost: preemptible batch traffic in the headroom.' },
            { text: 'Utilization has no effect on latency', why: 'Queueing makes latency very sensitive to utilization near 100%.' },
            { text: 'Agree; latency only depends on model size', why: 'Model size sets service time, but queueing multiplies it as load approaches capacity.' },
          ],
        },
        {
          id: 'ai-serving-slos-q4',
          kind: 'multi',
          level: 3,
          prompt: 'Traffic doubles in five minutes and new GPU replicas take about ten minutes to become ready. Which actions protect the service? Select all that apply.',
          options: [
            { text: 'Admission control based on KV-cache and queue capacity, returning 429 with Retry-After when full', correct: true, why: 'Rejecting early and cleanly is better than accepting work that will time out.' },
            { text: 'Prioritize paid interactive traffic and defer free-tier and batch requests', correct: true, why: 'Priority classes decide who absorbs the shortage.' },
            { text: 'Temporarily lower max output tokens or route some traffic to a smaller model', correct: true, why: 'Graceful degradation trades some quality for availability, if the product allows it.' },
            { text: 'Scale on average CPU utilization of the API servers', why: 'CPU is a lagging, wrong signal for GPU-bound inference. Use queue depth, KV utilization and TTFT.' },
          ],
        },
      ],
      minutes: 20,
    },
    {
      id: 'ai-design-inference-api',
      title: 'Design walkthrough: an LLM inference API',
      hook: 'Put the pieces together into the design question most often reported for AI-lab SWE loops: build the backend that serves a chat product or a public model API.',
      explain: {
        story: {
          body: [
            "The design is a normal high-scale API with an unusual compute layer. The edges look familiar: auth, rate limits, routing, storage, billing, observability. The center is a fleet of GPU replicas that are expensive, slow to add, and stateful (their KV caches).",
            "Strong candidates lead with requirements and numbers, sketch the boring parts quickly, and spend their deep-dive time where LLMs differ: streaming, scheduling and batching, KV memory, prefix-aware routing, overload and per-tenant fairness.",
          ],
          takeaway: 'Familiar edges, unusual core; spend your time on the core.',
        },
        visual: {
          body: [
            "Draw left to right: clients, an API gateway, a router/scheduler, GPU replica pools, and the stores beside them. Streaming responses flow back over Server-Sent Events (SSE) through the same path.",
          ],
          code: `client --HTTPS/SSE--> API gateway
                      (auth, TPM/RPM buckets, input safety check)
                           |
                      router / scheduler
                      (model pick, prefix-aware routing,
                       priority queues, admission by KV capacity)
                     /           |            \\
             pool: model A   pool: model B   batch pool
             (engine: continuous batching, paged KV,
              prefix cache, streaming tokens)
                           |
  conversation store   usage events -> queue -> billing
  (chat history)       traces/metrics: TTFT, TPOT, KV util`,
          takeaway: 'Gateway, scheduler, GPU pools, plus history, metering and metrics on the side.',
        },
        math: {
          body: [
            "Do the capacity estimate out loud with stated assumptions. Peak 2,000 requests per second, 400 output tokens average, so 800,000 output tokens per second. If one replica sustains 4,000 output tokens per second within the latency SLO (an assumption you would measure with a load test), you need 200 replicas, plus 20–30% headroom for bursts and failures.",
            "KV capacity checks the same number from another side: concurrent sequences ≈ arrival rate × average request duration (Little's law). 2,000 per second × 12 s average ≈ 24,000 in-flight sequences, which must fit in the fleet's KV memory.",
          ],
          formula: "output tokens/s = RPS × avg_output_tokens\nreplicas ≈ output tokens/s ÷ per-replica tokens/s at SLO × (1 + headroom)\nin-flight sequences L = λ × W   (Little's law)\n  2,000/s × 12 s = 24,000 concurrent streams",
          takeaway: 'Two estimates (throughput and KV concurrency) should roughly agree.',
        },
        example: {
          body: [
            "Deep dive 1, streaming and cancellation: tokens stream over SSE. If the client disconnects, the gateway must propagate cancellation to the engine so the sequence is evicted and its KV blocks freed; otherwise abandoned generations keep burning GPU time.",
            "Deep dive 2, routing: hash the conversation id (or prefix) to prefer the replica holding its cached prefix, but cap per-replica load and fall back to the least-loaded replica. Deep dive 3, fairness: per-org token buckets at the gateway plus weighted priority queues in the scheduler, so one tenant's batch job cannot starve another tenant's chat.",
            "Close with failure modes and observability: a replica crash loses in-flight generations (the client retries with an idempotency key), multi-region pools for capacity and outages, and dashboards for TTFT p99, TPOT p99, queue depth, KV utilization, error rate and cost per million tokens.",
          ],
          takeaway: 'Name the LLM-specific deep dives: streaming, routing, fairness, failure.',
        },
      },
      checks: [
        {
          id: 'ai-design-inference-api-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which transport is the usual choice for streaming tokens from a chat API to a browser?',
          options: [
            { text: 'Server-Sent Events (or a similar chunked HTTP stream)', correct: true, why: 'Tokens flow one way, server to client, over plain HTTP, which works well with proxies and load balancers. WebSockets also work but add complexity you rarely need.' },
            { text: 'Client polling every 100 ms', why: 'Polling adds latency and load for no benefit.' },
            { text: 'Email', why: 'Not a real-time transport.' },
          ],
        },
        {
          id: 'ai-design-inference-api-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Why should a client disconnect be propagated all the way to the inference engine?',
          options: [
            { text: 'So the engine stops generating and frees the sequence\'s batch slot and KV blocks', correct: true, why: 'Abandoned generations otherwise consume GPU time and memory that other users are waiting for.' },
            { text: 'So the conversation history is deleted', why: 'History may still be kept; the issue is wasted compute.' },
            { text: 'Because SSE requires it by protocol', why: 'The protocol does not do this for you. Your services must wire cancellation through.' },
          ],
        },
        {
          id: 'ai-design-inference-api-q3',
          kind: 'choice',
          level: 2,
          prompt: 'The interviewer asks why plain round-robin load balancing is a poor fit for the GPU pool. Best answer?',
          options: [
            { text: 'Requests vary hugely in cost and replicas hold different cached prefixes, so routing should consider load (queue, KV usage) and prefix affinity', correct: true, why: 'Round-robin assumes uniform requests and stateless servers; neither holds for LLM serving.' },
            { text: 'Round-robin cannot work with HTTPS', why: 'It works fine with HTTPS; the problem is efficiency.' },
            { text: 'GPUs require sticky sessions by hardware design', why: 'There is no such hardware requirement. Affinity is an optimization for cache reuse.' },
          ],
        },
        {
          id: 'ai-design-inference-api-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Peak is 1,000 requests per second, average output 300 tokens, and load tests show a replica sustains 3,000 output tokens per second at the SLO. Roughly how many replicas, with 25% headroom?',
          options: [
            { text: 'About 125', correct: true, why: '1,000 × 300 = 300,000 tokens/s; ÷ 3,000 = 100 replicas; × 1.25 = 125.' },
            { text: 'About 10', why: 'This divides requests by tokens per replica and drops the 300 tokens per request.' },
            { text: 'About 1,250', why: 'This is off by a factor of ten; recheck 300,000 ÷ 3,000.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'ai-design-inference-api-r1',
          prompt: 'Design the backend for a ChatGPT-style chat product. Walk me through it.',
          seconds: 240,
          outline: [
            'Clarify requirements: chat with streaming, conversation history, multiple models, paid and free tiers; latency SLOs on TTFT and TPOT',
            'Estimate: RPS, tokens per request, output tokens per second, replicas, and concurrent sequences via Little\'s law',
            'High-level path: gateway (auth, token-based rate limits) to scheduler to GPU pools with continuous batching and paged KV cache, SSE back to the client',
            'Deep dive: prefix caching plus prefix-aware routing, and cancellation on disconnect',
            'Deep dive: overload and fairness: admission by KV capacity, priority queues, 429 with Retry-After, slow GPU cold starts',
            'Storage, metering and observability: conversation store, idempotent usage events for billing, TTFT/TPOT p99 and KV utilization dashboards',
          ],
          model: "Let me start with requirements. Users chat with a model and see the answer stream in, they can come back to old conversations, and we have free and paid tiers and more than one model. For non-functional goals I'd target something like a time to first token under a second at p99 for normal prompts, and smooth streaming, say under 50 milliseconds per token. I'll assume 2,000 requests per second at peak with about 400 output tokens each, so around 800,000 output tokens per second. If load tests showed one replica sustains 4,000 tokens per second within the SLO, that's about 200 replicas plus maybe 25% headroom, and Little's law says roughly 24,000 streams in flight, which tells me KV-cache memory is the real constraint.\n\nThe request path is a gateway that handles auth and per-org rate limits counted in tokens, not just requests: I reserve input plus max output tokens up front and refund the difference at the end. Then a scheduler picks the model pool and a replica. Each replica runs an engine with continuous batching and a paged KV cache, and streams tokens back over server-sent events.\n\nThe two places I'd go deep are caching and overload. Every request starts with the same system prompt and the earlier turns of the conversation, so prefix caching saves most of the prefill. That only works if the request lands where the prefix lives, so I route by conversation id with a load cap and fall back to the least-loaded replica. For overload, GPUs take minutes to add, so autoscaling isn't enough: I admit work based on queue depth and free KV memory, put paid interactive traffic ahead of free and batch traffic, and return 429 with Retry-After instead of accepting requests that will time out. I'd also wire client disconnects through to the engine so abandoned generations free their memory.\n\nAround that: conversations go in a sharded store keyed by user, usage events with a request id go to a queue for billing so retries don't double-charge, and dashboards track TTFT and TPOT at p99, queue depth, KV utilization and cost per million tokens.",
          pitfalls: [
            'Spending ten minutes on the login service and database schema and never reaching GPUs, batching or KV memory',
            'Rate limiting only by requests per second',
            'Assuming autoscaling solves overload without mentioning cold-start time',
            'Quoting numbers without stating they are assumptions to validate with load tests',
          ],
          followUps: [
            'How would you handle a single customer sending 100k-token prompts?',
            'What changes if you need to serve a model too large for one GPU?',
            'How do you roll out a new model version safely?',
          ],
        },
      ],
      minutes: 25,
    },
  ],
  boss: [
    {
      id: 'ai-llm-systems-q1',
      kind: 'choice',
      level: 3,
      prompt: 'A 70B model with 80 layers, 8 KV heads and head dimension 128 serves 32k-token contexts in fp16. Roughly how much KV cache does one full-length sequence need?',
      context: 'KV bytes/token = 2 × layers × kv_heads × head_dim × bytes_per_elem',
      options: [
        { text: 'About 10 GiB', correct: true, why: 'Per token: 2 × 80 × 8 × 128 × 2 = 327,680 bytes = 320 KiB. × 32,768 tokens = 10 GiB. Long contexts consume KV memory fast.' },
        { text: 'About 1.25 GiB', why: 'That is the size for a 4k-token sequence, not 32k.' },
        { text: 'About 80 GiB', why: 'That would require 64 KV heads (no grouped-query attention). With 8 KV heads it is 8 times smaller.' },
      ],
    },
    {
      id: 'ai-llm-systems-q2',
      kind: 'multi',
      level: 3,
      prompt: 'An internal coding assistant has p99 TTFT of 6 seconds. Every request includes the same 20k-token repository summary followed by the user\'s question. Which changes most directly attack TTFT? Select all that apply.',
      options: [
        { text: 'Keep the repository summary byte-identical at the start of the prompt and enable prefix or prompt caching', correct: true, why: 'Most of the prefill is shared and can be skipped on a cache hit.' },
        { text: 'Route requests with the same prefix to the replica that already holds it', correct: true, why: 'A cache helps only where it lives; affinity raises the hit rate.' },
        { text: 'Add capacity or admission control if queue wait is a large part of TTFT', correct: true, why: 'TTFT includes queueing; measure the split between wait and prefill.' },
        { text: 'Enable speculative decoding', why: 'Speculation speeds up decode (TPOT), not the time before the first token.' },
      ],
    },
    {
      id: 'ai-llm-systems-q3',
      kind: 'choice',
      level: 3,
      prompt: 'Your finance team asks why cost per million tokens doubled after you lowered the p99 TPOT target from 60 ms to 30 ms. Best explanation?',
      options: [
        { text: 'A tighter per-token latency target forces smaller batches per replica, so each GPU produces fewer tokens per second and you need more GPUs for the same traffic', correct: true, why: 'Batch size trades per-user speed for aggregate throughput, and cost per token is GPU cost divided by throughput.' },
        { text: 'Faster tokens use more electricity per token', why: 'Power is not the main driver; reduced batching and throughput are.' },
        { text: 'Lower latency requires a bigger model', why: 'Model choice did not change; the operating point did.' },
      ],
    },
    {
      id: 'ai-llm-systems-q4',
      kind: 'choice',
      level: 2,
      prompt: 'Which statement about quantizing a model from fp16 to int4 weights is most accurate?',
      options: [
        { text: 'Weight memory drops about 4x and memory-bound decode can speed up, but quality can drop on some tasks, so it should be gated on evals', correct: true, why: 'It states the benefit, the mechanism, and the risk with the right level of caution.' },
        { text: 'It has no effect on quality, ever', why: 'Effects vary by model, method and task; 4-bit in particular needs measurement.' },
        { text: 'It mainly speeds up prefill, not decode', why: 'The biggest win from weight-only quantization is in memory-bound decode, where bytes read per step dominate.' },
      ],
    },
  ],
};
