import type { Unit } from '../../types.ts';

export const languageModels: Unit = {
  id: 'language-models',
  title: 'Language models',
  track: 'ml-ai',
  icon: 'LM',
  blurb: 'Tokens, sampling, attention and how LLMs are trained.',
  concepts: [
    {
      id: 'tokens-next-token',
      title: 'Tokens and the next-token loop',
      hook: 'An LLM does one thing: given the text so far, it scores every possible next token. Everything else is that step in a loop.',
      predict: {
        prompt: 'When an LLM writes a 300-word answer, how many times does the model run?',
        options: ['Once, producing the whole answer', 'Roughly once per token, around 400 times', 'Once per sentence'],
        reveal: 'About once per token. Each run predicts one next token, which is added to the text, and the model runs again on the longer text.',
      },
      explain: {
        story: {
          body: [
            'Think of the most well-read autocomplete imaginable. It has read a vast amount of text, and given any beginning it has a strong sense of what usually comes next.',
            'Writing an answer means taking its best guess for the next piece, adding it, and asking again. It is not drafting a whole plan and then typing it out. It commits to one piece at a time.',
          ],
          takeaway: 'Generation = predict one token, append, repeat.',
        },
        visual: {
          body: [
            'Text is first cut into tokens: common words are one token, rare words split into pieces ("un", "believ", "able"), and spaces and punctuation are included. Each token is an ID in a fixed vocabulary of tens of thousands of entries.',
            'Picture a conveyor belt: the tokens so far go into the model, and a bar chart comes out with one bar per vocabulary entry. One token is picked from that chart and placed at the end of the belt, and the belt moves again.',
          ],
          takeaway: 'Models see token IDs, not letters or words.',
        },
        math: {
          body: [
            'A language model assigns a probability to the next token given all previous tokens. The probability of a whole sequence is the product of those step-by-step probabilities.',
            'Training minimises cross-entropy: the negative log-probability the model gave to the real next token, averaged over huge amounts of text.',
          ],
          formula: 'P(t₁…tₙ) = Πᵢ P(tᵢ | t₁…tᵢ₋₁)\nloss = −(1/n) Σᵢ log P(tᵢ | t₁…tᵢ₋₁)',
        },
        example: {
          body: [
            'Prompt: "The capital of France is". The model outputs probabilities such as " Paris" 0.92, " a" 0.03, " located" 0.02, and so on.',
            'Pick " Paris", append it, and run again on "The capital of France is Paris". Now "." is likely. The loop stops when the model produces a special end-of-text token or hits a length limit.',
          ],
        },
      },
      checks: [
        {
          id: 'llm1-output',
          kind: 'choice',
          level: 1,
          prompt: 'What does one forward pass of an LLM output?',
          options: [
            { text: 'A probability for every token in the vocabulary, for the next position', correct: true, why: 'One pass gives one probability distribution. Sampling from it picks the next token.' },
            { text: 'A complete sentence', why: 'Sentences come from running the model many times, one token at a time.' },
            { text: 'A yes/no answer about whether the text is correct', why: 'The model scores possible continuations. It has no built-in truth check.' },
          ],
        },
        {
          id: 'llm1-tokens',
          kind: 'choice',
          level: 2,
          prompt: 'LLMs often struggle to count the letters in a word like "strawberry". Which explanation fits best?',
          options: [
            { text: 'The model sees tokens (chunks of characters), not individual letters', correct: true, why: 'If "strawberry" arrives as two or three tokens, the letters inside them are not directly visible. The model has to infer them from patterns it learned.' },
            { text: 'LLMs cannot do any arithmetic', why: 'They can do a fair amount of arithmetic. The specific problem here is that letters are hidden inside tokens.' },
            { text: 'The word is not in the vocabulary, so it is deleted', why: 'Unknown words are split into smaller tokens, never deleted.' },
          ],
        },
        {
          id: 'llm1-cost',
          kind: 'choice',
          level: 2,
          prompt: 'Why does a long answer take longer to generate than a short one, even with the same prompt?',
          options: [
            { text: 'Each output token needs another run of the model', correct: true, why: 'Generation is sequential: token n+1 depends on token n, so output tokens cannot all be produced at once.' },
            { text: 'Long answers use a bigger model', why: 'The same model runs. It just runs more times.' },
            { text: 'The model rereads the internet for each answer', why: 'The model does not access its training data at inference time. It only uses its learned weights (plus any tools you give it).' },
          ],
        },
        {
          id: 'llm1-loss',
          kind: 'choice',
          level: 3,
          prompt: 'During training, the real next token is " Paris" and the model gave it probability 0.5. Another time it gave 0.01. Which case produces the larger loss, and why?',
          options: [
            { text: '0.01, because −log(0.01) ≈ 4.6 is much larger than −log(0.5) ≈ 0.7', correct: true, why: 'Cross-entropy punishes confident mistakes hard. Being very surprised by the real token costs a lot.' },
            { text: '0.5, because the model was more uncertain', why: 'The loss only looks at the probability given to the real token. 0.5 is a much better score than 0.01.' },
            { text: 'They are equal, since both were wrong', why: 'There is no right/wrong cut-off. Loss falls smoothly as the probability of the real token rises.' },
          ],
        },
      ],
    },
    {
      id: 'sampling-temperature',
      title: 'Sampling and temperature',
      hook: 'The model gives probabilities. How you pick from them (greedy, temperature, top-p) shapes how creative or predictable the output is.',
      explain: {
        story: {
          body: [
            'Picture a jazz musician choosing the next note. Playing it safe every time is reliable but boring. Picking wildly unusual notes is surprising, and eventually it falls apart.',
            'Temperature is that dial. Low temperature means "almost always play the obvious note". High temperature means "give unusual notes a real chance".',
          ],
          takeaway: 'Low temperature: focused and repetitive. High temperature: varied and riskier.',
        },
        visual: {
          body: [
            'Look at the bar chart of next-token probabilities. Lowering the temperature sharpens it: the tallest bar grows and the rest shrink towards zero. Raising it flattens the chart until many tokens look about equally likely.',
            'Top-p (nucleus sampling) draws a line: keep the tallest bars until together they cover, say, 90% of the probability, and throw away the long tail of weird options.',
          ],
        },
        math: {
          body: [
            'The model actually outputs raw scores called logits, zᵢ. Softmax turns them into probabilities. Temperature T divides the logits first: T < 1 exaggerates differences, T > 1 shrinks them. As T approaches 0 this becomes greedy decoding: always pick the maximum.',
          ],
          formula: 'pᵢ = exp(zᵢ / T) / Σⱼ exp(zⱼ / T)\nT → 0: argmax (greedy)    T = 1: model as trained    T > 1: flatter',
        },
        example: {
          body: [
            'Logits for "The cat sat on the …": mat 3.0, sofa 2.0, moon 0.0. At T = 1 the probabilities are about mat 0.71, sofa 0.26, moon 0.04.',
            'At T = 0.5 (logits doubled to 6, 4, 0): mat 0.88, sofa 0.12, moon 0.002. At T = 2 (logits halved to 1.5, 1, 0): mat 0.55, sofa 0.33, moon 0.12. Same model, very different behaviour.',
          ],
        },
      },
      lab: {
        kind: 'lab',
        lab: 'temperature',
        title: 'Turn the temperature dial',
        instructions: 'Move the temperature slider and watch the probability bars sharpen or flatten. Press Sample several times at each setting.',
        goal: 'Sample at least once at a low temperature (T ≤ 0.3) and once at a high temperature (T ≥ 1.5).',
        debrief: 'At low T you got the same token nearly every time. At high T the odd options started to appear. The model never changed: only the way you pick from its probabilities did. For factual or structured output (code, JSON, extraction) use a low T. For brainstorming, a higher T.',
      },
      checks: [
        {
          id: 'llm2-low-t',
          kind: 'choice',
          level: 1,
          prompt: 'What does lowering the temperature do?',
          options: [
            { text: 'Makes the most likely tokens even more likely, so output becomes more predictable', correct: true, why: 'Low T sharpens the distribution towards the top choice.' },
            { text: 'Makes the model more accurate about facts', why: 'It makes output more consistent, not more knowledgeable. A confident wrong answer stays wrong.' },
            { text: 'Makes the model run faster', why: 'Temperature only changes the final pick. The compute per token is the same.' },
          ],
        },
        {
          id: 'llm2-topp',
          kind: 'choice',
          level: 2,
          prompt: 'With top-p = 0.9, what happens on each step?',
          options: [
            { text: 'Sample only from the smallest set of top tokens whose probabilities add up to at least 90%', correct: true, why: 'That cuts off the long tail of unlikely tokens while keeping variety among the plausible ones.' },
            { text: 'Always pick the top token 90% of the time', why: 'Top-p limits which tokens are eligible. It is not a fixed rate of picking the top one.' },
            { text: 'Keep the top 90 tokens', why: 'That would be top-k with k = 90. Top-p uses cumulative probability, not a count.' },
          ],
        },
        {
          id: 'llm2-determinism',
          kind: 'choice',
          level: 3,
          prompt: 'You ask a coding agent to make an LLM-based classifier reproducible for testing. Which setup gets closest?',
          options: [
            { text: 'Temperature 0 (greedy), a fixed prompt and model version, and logging every output', correct: true, why: 'Greedy decoding removes sampling randomness. Some hosted APIs can still vary slightly, so logging outputs matters too.' },
            { text: 'Temperature 1, run once', why: 'T = 1 samples randomly, so reruns will differ.' },
            { text: 'High temperature with a long prompt', why: 'High temperature adds randomness, which is the opposite of what you want.' },
          ],
        },
      ],
    },
    {
      id: 'attention',
      title: 'Attention: looking back at the right words',
      hook: 'Attention lets each token pull information from the earlier tokens most relevant to it, which is how "it" can know what it refers to.',
      explain: {
        story: {
          body: [
            'When you read "The animal didn\'t cross the street because it was tired", you glance back to work out what "it" is. Tired fits an animal, not a street.',
            'Attention gives every word that ability. Each word asks a question ("what am I referring to?"), every earlier word offers a label, and the best matches pass along the most information.',
          ],
          takeaway: 'Each token decides which other tokens to listen to.',
        },
        visual: {
          body: [
            'Draw the sentence as a row of words with lines from "it" back to every earlier word. Make the lines thicker where attention is stronger. In the "tired" sentence the thickest line goes to "animal".',
            'Change one word to "because it was too wide" and the thickest line swings to "street". Same structure, different weights, decided by meaning.',
          ],
        },
        math: {
          body: [
            'Each token produces three vectors: a query q (what I am looking for), a key k (what I contain) and a value v (what I pass on). Token i\'s attention weight for token j is the softmax of qᵢ·kⱼ over all j. Its output is the weighted sum of the values.',
            'Models run many attention "heads" in parallel and stack many layers. The context window is how many tokens can take part. Everything outside it is simply invisible to the model.',
          ],
          formula: 'weightᵢⱼ = softmaxⱼ( qᵢ · kⱼ / √d )\noutputᵢ = Σⱼ weightᵢⱼ · vⱼ',
          takeaway: 'Attention is a soft, learned lookup: match queries to keys, blend the values.',
        },
        example: {
          body: [
            'Suppose "it" has query scores of 4.0 against "animal", 1.0 against "street" and 0.0 against "the". Softmax turns these into weights of about 0.94, 0.05 and 0.02.',
            'So the new representation of "it" is about 94% "animal" information. Later layers can then treat "it" as the tired animal.',
          ],
        },
      },
      lab: {
        kind: 'lab',
        lab: 'attention',
        title: 'What does "it" look at?',
        instructions: 'Tap any word to see how strongly it attends to the others. Find out what "it" refers to.',
        goal: 'Tap the word "it" to see where its attention goes.',
        options: { sentence: 'tired' },
        debrief: '"It" attends mostly to "animal", because "tired" describes animals. In the variant "…because it was too wide", the attention swings to "street". The model learned to resolve references like this from patterns in text. Nobody wrote a grammar rule.',
      },
      checks: [
        {
          id: 'llm3-purpose',
          kind: 'choice',
          level: 1,
          prompt: 'What does attention let a token do?',
          options: [
            { text: 'Pull in information from the other tokens most relevant to it', correct: true, why: 'Each token builds a weighted mix of other tokens\' information, weighted by relevance.' },
            { text: 'Search the internet for context', why: 'Attention only works over the tokens in the context window.' },
            { text: 'Delete unimportant words from the prompt', why: 'Low-weight tokens still exist. They just contribute less.' },
          ],
        },
        {
          id: 'llm3-qkv',
          kind: 'choice',
          level: 2,
          prompt: 'In attention, what decides how much token i listens to token j?',
          options: [
            { text: 'How well i\'s query matches j\'s key', correct: true, why: 'A bigger q·k means a higher weight after softmax. The value vector then decides what actually gets passed along.' },
            { text: 'How close together i and j are in the sentence', why: 'Position information matters, but the main signal is the learned query-key match.' },
            { text: 'Whether j is a noun', why: 'Nothing in attention is hard-coded about grammar. Any such pattern is learned.' },
          ],
        },
        {
          id: 'llm3-context',
          kind: 'choice',
          level: 3,
          prompt: 'An agent pastes a 500-page manual into a prompt that is larger than the model\'s context window, then asks about chapter 1. The answer is wrong. Why?',
          options: [
            { text: 'Text beyond the context window was cut off, so chapter 1 may never have reached the model', correct: true, why: 'Tokens outside the window cannot be attended to. Retrieve the relevant sections (RAG) instead of pasting everything.' },
            { text: 'Attention only works on the last sentence', why: 'Attention spans the whole window. The problem is what did not fit.' },
            { text: 'Long prompts raise the temperature', why: 'Prompt length does not change the temperature.' },
          ],
        },
      ],
    },
    {
      id: 'training-llms',
      title: 'How LLMs are trained',
      hook: 'Pre-training teaches language and knowledge, fine-tuning teaches the assistant role, and preference tuning shapes what a good answer looks like.',
      explain: {
        story: {
          body: [
            'First the model reads an enormous library and learns to continue any text. That is pre-training. At this point it is a brilliant mimic with no sense of being an assistant: ask it a question and it might continue with more questions.',
            'Next it studies examples of good assistant conversations (fine-tuning). Then people, or other models, compare pairs of answers, and the model is nudged towards the preferred ones (preference tuning, for example RLHF).',
          ],
          takeaway: 'Pre-train for knowledge, fine-tune for format, preference-tune for judgement.',
        },
        visual: {
          body: [
            'Picture a funnel. At the wide top: trillions of tokens of mixed text, and huge compute. In the middle: a much smaller set of curated instruction and response examples. At the narrow bottom: comparisons of "answer A is better than answer B".',
            'Each stage moves the same weights. The later stages are small, but they change behaviour a lot.',
          ],
        },
        math: {
          body: [
            'Pre-training and supervised fine-tuning both minimise next-token cross-entropy, on different data. Preference tuning trains towards answers rated higher. In RLHF that means training a reward model on human comparisons and then optimising the LLM to score well while staying close to its earlier behaviour. Methods such as DPO optimise on the preference pairs directly.',
          ],
          formula: 'pre-train / SFT:  minimise −log P(next token)\npreference:       raise P(preferred answer) relative to P(rejected answer)',
        },
        example: {
          body: [
            'Ask "What is the boiling point of water?". A pre-trained-only model might continue "What is the freezing point of water? What is…", because that is what quiz pages look like. After fine-tuning it answers "100 °C at sea level."',
            'Hallucination comes straight from the objective: the model produces fluent, likely-looking text. Ask about an obscure paper and a citation-shaped string is highly likely, whether or not the paper exists. Grounding answers in retrieved documents and asking for sources reduces this.',
          ],
          takeaway: 'Fluent is not the same as true: the objective rewards likely text.',
        },
      },
      checks: [
        {
          id: 'llm4-stages',
          kind: 'choice',
          level: 1,
          prompt: 'Which stage gives an LLM most of its broad knowledge of language and the world?',
          options: [
            { text: 'Pre-training on large amounts of text', correct: true, why: 'Pre-training is by far the largest stage. Fine-tuning mostly shapes how existing knowledge is used.' },
            { text: 'Preference tuning', why: 'Preference tuning shapes behaviour and style on a much smaller dataset. It adds little new knowledge.' },
            { text: 'The system prompt', why: 'A prompt only steers a model at inference time. It does not train anything.' },
          ],
        },
        {
          id: 'llm4-hallucination',
          kind: 'choice',
          level: 2,
          prompt: 'Why do LLMs sometimes invent plausible but false facts?',
          options: [
            { text: 'They are trained to produce likely-looking text, and a confident fake can look very likely', correct: true, why: 'Nothing in next-token prediction checks facts. That is why grounding and verification matter.' },
            { text: 'They are deliberately programmed to lie', why: 'There is no lying rule. False statements come out of the objective and gaps in knowledge.' },
            { text: 'Their temperature is always too high', why: 'Lower temperature reduces randomness, but a model can confidently hallucinate even when decoding greedily.' },
          ],
        },
        {
          id: 'llm4-finetune',
          kind: 'choice',
          level: 3,
          prompt: 'A team wants their assistant to answer questions about internal documents that change every week. What is usually the better first approach?',
          options: [
            { text: 'Retrieve relevant documents at question time (RAG) rather than fine-tune', correct: true, why: 'Fine-tuning bakes in a snapshot that goes stale and is hard to verify. Retrieval stays current and can cite its sources.' },
            { text: 'Fine-tune the model on the documents every week', why: 'This is expensive, hard to check, and still weak at recalling exact facts. Fine-tuning is better for teaching format or style.' },
            { text: 'Increase the context window and paste all documents every time', why: 'This hits size and cost limits, and accuracy can drop with huge prompts. Retrieval is more targeted.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'llm-boss-1',
      kind: 'choice',
      level: 3,
      prompt: 'An agent builds an LLM pipeline that pulls invoice totals into JSON. About 1 in 20 runs, the totals differ between runs on the same invoice. What should change first?',
      options: [
        { text: 'Set temperature to 0 and validate the extracted numbers against the document', correct: true, why: 'Sampling randomness explains the run-to-run differences. Validation catches confident errors that remain even with greedy decoding.' },
        { text: 'Switch to a model with a bigger context window', why: 'Context size does not explain the randomness between runs.' },
        { text: 'Add "be accurate" to the prompt', why: 'This might help a little, but it leaves the sampling randomness and adds no verification.' },
      ],
    },
    {
      id: 'llm-boss-2',
      kind: 'multi',
      level: 2,
      prompt: 'Select every true statement.',
      options: [
        { text: 'An LLM generates text one token at a time, feeding each choice back in', correct: true, why: 'True. That is the generation loop.' },
        { text: 'Attention can only look at tokens inside the context window', correct: true, why: 'True. Anything outside the window is invisible.' },
        { text: 'Temperature changes the model\'s weights', why: 'False. It only changes how the next token is picked from the output probabilities.' },
        { text: 'Preference tuning usually uses far less data than pre-training', correct: true, why: 'True. It is a small stage with a big effect on behaviour.' },
      ],
    },
    {
      id: 'llm-boss-3',
      kind: 'choice',
      level: 3,
      prompt: 'A chatbot gives a convincing answer with a citation to a paper that does not exist. Which explanation fits best?',
      options: [
        { text: 'Citation-shaped text is very likely in that context, and nothing in generation checks whether the paper exists', correct: true, why: 'This is classic hallucination. The fix is retrieval from a real source plus verification, not trust.' },
        { text: 'The model was attacked', why: 'No attack is needed. This happens as a natural result of the training objective.' },
        { text: 'The tokenizer corrupted the citation', why: 'Tokenisation is lossless for text. The content itself was invented.' },
      ],
    },
  ],
};
