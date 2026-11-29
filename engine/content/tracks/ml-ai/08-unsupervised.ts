import type { Unit } from '../../types.ts';

export const unsupervised: Unit = {
  id: 'unsupervised',
  title: 'Finding structure',
  track: 'ml-ai',
  icon: 'UL',
  blurb: 'Clusters, embeddings and compression: learning from data without labels.',
  concepts: [
    {
      id: 'clustering',
      title: 'Clustering with k-means',
      hook: 'K-means finds groups in unlabelled data by repeating two simple steps until nothing changes.',
      predict: {
        prompt: 'You drop 3 random "centre" pins on a scatter of points and repeat: colour each point by its nearest pin, then move each pin to the middle of its colour. What happens?',
        options: ['The pins wander forever', 'The pins settle into the middle of natural groups', 'All pins merge into one'],
        reveal: 'They settle. Each round can only lower the total distance from points to their pin, so the loop always stops, usually in the middle of real clumps.',
      },
      explain: {
        story: {
          body: [
            'Imagine planning where to put three coffee kiosks in a park. Every visitor walks to the nearest kiosk. Then you move each kiosk to the middle of the people who chose it, and they choose again.',
            'After a few rounds the kiosks stop moving. Each one now sits in the middle of a crowd. That is k-means: you picked the number of kiosks (k), and the data decided where they went.',
          ],
          takeaway: 'Assign to nearest centre, move centres to the middle, repeat until stable.',
        },
        visual: {
          body: [
            'Start with grey dots and k coloured crosses dropped at random. Colour every dot like its nearest cross: the plane splits into k regions.',
            'Slide each cross to the average position of its dots. The regions shift, a few dots change colour, and you repeat. When no dot changes colour, the algorithm has converged.',
          ],
          takeaway: 'Converged = no point changes cluster.',
        },
        math: {
          body: [
            'K-means looks for k centres μ₁…μₖ that minimise inertia: the sum of squared distances from each point to its assigned centre.',
            'The assign step picks the nearest centre for each point. The update step sets each centre to the mean of its points. Neither step can increase inertia, so the loop always converges, though possibly to a local minimum that depends on the random start.',
          ],
          formula: 'inertia = Σᵢ ‖xᵢ − μ_c(i)‖²\nassign:  c(i) = argminⱼ ‖xᵢ − μⱼ‖\nupdate:  μⱼ = mean of {xᵢ : c(i) = j}',
          takeaway: 'More clusters always means lower inertia, so inertia alone cannot pick k.',
        },
        example: {
          body: [
            'Points on a line: 1, 2, 3, 10, 11, 12, with k = 2 and starting centres at 1 and 2. Assign: 1 goes to centre 1, everything else to centre 2.',
            'Update: centre 1 stays at 1, centre 2 moves to (2+3+10+11+12)/5 = 7.6. Assign again: 1, 2, 3 are closer to 1, and 10, 11, 12 to 7.6. Update: centres become 2 and 11. Nothing changes after that, so the clusters are {1,2,3} and {10,11,12}.',
          ],
        },
      },
      lab: {
        kind: 'lab',
        lab: 'kmeans',
        title: 'Run k-means by hand',
        instructions: 'Set k, then alternate Assign and Move centroids. Watch inertia drop each round. Try a k that does not match the clumps and see what happens.',
        goal: 'Converge with k equal to the number of blobs (3): keep stepping until no point changes cluster.',
        options: { blobs: 3 },
        debrief: 'With the right k each centre lands in a real blob. With too many, real groups get split; with too few, separate groups get merged. Inertia always falls as k grows, so choosing k takes judgement (an "elbow" in the inertia curve, or what is useful for the task).',
      },
      checks: [
        {
          id: 'uns1-steps',
          kind: 'choice',
          level: 1,
          prompt: 'What are the two steps k-means repeats?',
          options: [
            { text: 'Assign each point to its nearest centre, then move each centre to the mean of its points', correct: true, why: 'Exactly. Those two steps repeat until assignments stop changing.' },
            { text: 'Label some points by hand, then train a classifier on them', why: 'That is supervised (or semi-supervised) learning. K-means uses no labels at all.' },
            { text: 'Merge the two closest points, then repeat', why: 'That describes hierarchical clustering, a different algorithm.' },
          ],
        },
        {
          id: 'uns1-k-inertia',
          kind: 'choice',
          level: 2,
          prompt: 'An agent reports: "k = 50 gives the lowest inertia, so 50 is the best number of customer segments." What is wrong?',
          options: [
            { text: 'Inertia always falls as k grows, so the lowest inertia just means the most clusters', correct: true, why: 'With k equal to the number of points, inertia is zero. Pick k by looking for diminishing returns (the elbow) and by what the business can use.' },
            { text: 'Nothing: lowest inertia is the definition of the best clustering', why: 'Only for a fixed k. Comparing across different k always favours more clusters.' },
            { text: 'Inertia should be maximised, not minimised', why: 'K-means minimises inertia. The problem is comparing it across different k.' },
          ],
        },
        {
          id: 'uns1-restart',
          kind: 'choice',
          level: 2,
          prompt: 'You run k-means twice on the same data with the same k and get different clusters. Why?',
          options: [
            { text: 'The random starting centres led to different local minima', correct: true, why: 'K-means only finds a local minimum. That is why libraries run several random starts and keep the one with the lowest inertia.' },
            { text: 'The data must have changed', why: 'Same data can still give different results, because the starting centres are random.' },
            { text: 'K-means is broken when k > 2', why: 'It works for any k. The variation comes from random initialisation.' },
          ],
        },
        {
          id: 'uns1-scale',
          kind: 'choice',
          level: 3,
          prompt: 'You cluster customers on "age" (20-80) and "yearly spend" (0-50,000). The clusters only split by spend. What is the likely cause?',
          options: [
            { text: 'Spend has a much larger numeric range, so it dominates the distances', correct: true, why: 'K-means uses distance, so features on bigger scales dominate. Standardise features first, for example to mean 0 and standard deviation 1.' },
            { text: 'Age is not a useful feature', why: 'It might be useful. It is just numerically drowned out by spend.' },
            { text: 'k was set too low', why: 'Changing k would not stop spend from dominating every distance calculation.' },
          ],
        },
      ],
    },
    {
      id: 'embeddings',
      title: 'Embeddings: meaning as location',
      hook: 'An embedding turns an item (a word, a document, a product) into a list of numbers, so that similar items land close together.',
      explain: {
        story: {
          body: [
            'Think of a huge library where books are shelved by meaning rather than by title. Cookbooks sit together, Italian cookbooks sit together within them, and a book on pasta history is shelved between Italian cooking and history.',
            'An embedding model gives every item its address in that library. "Find similar items" then becomes "look at the neighbouring shelves".',
          ],
          takeaway: 'Similar meaning becomes nearby position.',
        },
        visual: {
          body: [
            'Picture a 2D map where every word is a dot. "Cat", "kitten" and "dog" cluster together, far from "invoice" and "receipt". Real embeddings use hundreds or thousands of dimensions, but the picture is the same.',
            'Directions can carry meaning too. The arrow from "man" to "woman" points roughly the same way as the arrow from "king" to "queen".',
          ],
          takeaway: 'Neighbourhoods are topics. Directions can be relationships.',
        },
        math: {
          body: [
            'An embedding is a vector v ∈ ℝᵈ. Similarity is usually measured with cosine similarity: the cosine of the angle between two vectors. It ignores length and compares only direction.',
            'A value of 1 means the vectors point the same way, 0 means unrelated (perpendicular), and −1 means opposite. Embedding models are trained so that items that belong together (a question and its answer, an image and its caption) get high cosine similarity.',
          ],
          formula: 'cos(a, b) = (a · b) / (‖a‖ ‖b‖)\na · b = Σᵢ aᵢ bᵢ',
        },
        example: {
          body: [
            'Say "refund policy" embeds to (0.9, 0.1) and the documents are A "How to return an item" (0.8, 0.2) and B "Office opening hours" (0.1, 0.9).',
            'cos(query, A) = (0.72 + 0.02) / (0.906 · 0.825) ≈ 0.99. cos(query, B) = (0.09 + 0.09) / (0.906 · 0.906) ≈ 0.22. A is the match, even though it shares no words with the query. This is how semantic search works, and it is the retrieval step in RAG (retrieval-augmented generation), which finds relevant passages to give an LLM.',
          ],
          takeaway: 'Embeddings match meaning, not exact words.',
        },
      },
      checks: [
        {
          id: 'uns2-what',
          kind: 'choice',
          level: 1,
          prompt: 'What is an embedding?',
          options: [
            { text: 'A vector of numbers representing an item, placed so that similar items are close together', correct: true, why: 'Yes. Closeness in the vector space stands for similarity in meaning.' },
            { text: 'A compressed zip file of the original data', why: 'You cannot get the original back from an embedding. It keeps meaning, not the exact content.' },
            { text: 'A label assigned by a human annotator', why: 'Embeddings are produced by a model, not by people labelling things.' },
          ],
        },
        {
          id: 'uns2-cosine',
          kind: 'choice',
          level: 2,
          prompt: 'Two document embeddings point in exactly the same direction, but one vector is twice as long. What is their cosine similarity?',
          options: [
            { text: '1', correct: true, why: 'Cosine similarity only looks at direction, so length does not matter.' },
            { text: '0.5', why: 'Cosine similarity ignores length entirely. Same direction gives 1.' },
            { text: '2', why: 'Cosine similarity is always between −1 and 1.' },
          ],
        },
        {
          id: 'uns2-uses',
          kind: 'multi',
          level: 2,
          prompt: 'Which of these are natural uses of embeddings? Select all that apply.',
          options: [
            { text: 'Semantic search: find documents that mean the same as the query', correct: true, why: 'Embed the query and the documents, then return the nearest ones.' },
            { text: 'Recommendations: suggest products near ones a user liked', correct: true, why: 'Nearby products in embedding space tend to appeal to the same people.' },
            { text: 'Retrieval for RAG: fetch passages to put in an LLM prompt', correct: true, why: 'RAG usually retrieves passages by embedding similarity before the LLM writes its answer.' },
            { text: 'Exactly recovering the original text from the vector', why: 'Embeddings lose detail. They are built for comparison, not reconstruction.' },
          ],
        },
        {
          id: 'uns2-mismatch',
          kind: 'choice',
          level: 3,
          prompt: 'An agent built search by embedding documents with model A and queries with model B. The results look random. Why?',
          options: [
            { text: 'Each model has its own coordinate system, so distances between their vectors are meaningless', correct: true, why: 'Embeddings are only comparable when they come from the same model (or models trained to share a space). Re-embed everything with one model.' },
            { text: 'The vectors need to be longer', why: 'More dimensions will not help if the two vector spaces are not aligned.' },
            { text: 'Cosine similarity does not work on text', why: 'It works well. The vectors just have to live in the same space.' },
          ],
        },
      ],
    },
    {
      id: 'dimensionality-reduction',
      title: 'Compressing features',
      hook: 'Dimensionality reduction keeps the directions that carry the most information and drops the rest.',
      explain: {
        story: {
          body: [
            'A photo of a teapot\'s shadow can tell you a lot about the teapot, if you shine the light from the right side. From a bad angle the shadow is just a blob.',
            'PCA picks the best angle: the projection that keeps the most variation in the data. An autoencoder goes further. It learns to squeeze each item through a narrow bottleneck and rebuild it, so the bottleneck has to keep what matters.',
          ],
          takeaway: 'Keep the views that preserve the most information.',
        },
        visual: {
          body: [
            'Picture a cloud of points shaped like a tilted cigar in 2D. Most of the spread lies along the cigar\'s long axis.',
            'Rotate the axes to line up with the cigar and drop the short axis: each point becomes one number, and you lose very little. That long axis is the first principal component.',
          ],
        },
        math: {
          body: [
            'PCA finds orthogonal directions (principal components) ordered by how much variance the data has along each one. Projecting onto the top k components gives the best k-dimensional linear approximation, in squared error.',
            'An autoencoder is a network with an encoder z = e(x) into a small space and a decoder x̂ = d(z) back out. It is trained to minimise the reconstruction error ‖x − x̂‖². It can capture curved, nonlinear structure that PCA cannot.',
          ],
          formula: 'PCA:          z = Wᵀ(x − mean), keep the top-k directions\nautoencoder:  x → e → z (small) → d → x̂,   minimise ‖x − x̂‖²',
        },
        example: {
          body: [
            'A survey has 40 questions, but answers mostly move together in two patterns: "likes outdoor activities" and "price-sensitive". PCA might find that 2 components explain 80% of the variance.',
            'Now each respondent is 2 numbers instead of 40. You can plot them, cluster them, or feed them to a model that would struggle with 40 noisy, correlated inputs.',
          ],
          takeaway: 'Fewer, more informative features: easier to visualise, cluster and model.',
        },
      },
      checks: [
        {
          id: 'uns3-goal',
          kind: 'choice',
          level: 1,
          prompt: 'What does PCA\'s first principal component capture?',
          options: [
            { text: 'The direction along which the data varies the most', correct: true, why: 'Each later component captures the most remaining variance while staying perpendicular to the earlier ones.' },
            { text: 'The most important original feature', why: 'Components are usually mixtures of many original features, not one of them.' },
            { text: 'The direction that best separates the classes', why: 'PCA never looks at labels. The highest-variance direction is not necessarily the one that separates classes.' },
          ],
        },
        {
          id: 'uns3-autoenc',
          kind: 'choice',
          level: 2,
          prompt: 'Why does an autoencoder need a narrow bottleneck?',
          options: [
            { text: 'Otherwise it could just copy the input through without learning a compact representation', correct: true, why: 'The bottleneck forces it to keep only the most useful information to rebuild the input.' },
            { text: 'To make training faster', why: 'Speed is a side effect. The point is to force compression.' },
            { text: 'Because decoders cannot handle large inputs', why: 'Decoders can output large data. The bottleneck is there so the model has to learn structure.' },
          ],
        },
        {
          id: 'uns3-tradeoff',
          kind: 'choice',
          level: 3,
          prompt: 'You reduce 300 features to 10 with PCA before training a fraud classifier, and performance drops. What is a plausible reason?',
          options: [
            { text: 'The signal for rare fraud cases sat in low-variance directions that PCA dropped', correct: true, why: 'Variance is not the same as usefulness. A rare pattern can carry little variance but be exactly what you need.' },
            { text: 'PCA always hurts classifiers', why: 'It often helps by removing noise and correlated features. It depends on where the signal lives.' },
            { text: '10 components can never represent 300 features', why: 'They can approximate them well when features are correlated. The issue is which information was dropped.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'uns-boss-1',
      kind: 'choice',
      level: 3,
      prompt: 'Your RAG chatbot often answers with irrelevant passages. Which check gets to the root cause fastest?',
      options: [
        { text: 'For sample questions, inspect the top retrieved passages and their similarity scores', correct: true, why: 'Retrieval is the embedding step. If the right passages never come back, no LLM can answer well. Check retrieval before changing the prompt or the model.' },
        { text: 'Switch to a larger LLM', why: 'A bigger generator cannot fix passages that were retrieved wrongly.' },
        { text: 'Raise the LLM temperature', why: 'That makes generation more random. Retrieval is unchanged.' },
      ],
    },
    {
      id: 'uns-boss-2',
      kind: 'multi',
      level: 2,
      prompt: 'Select every true statement.',
      options: [
        { text: 'K-means needs you to choose k up front', correct: true, why: 'True. Choosing k is a judgement call that is part of the analysis.' },
        { text: 'Features should usually be put on a similar scale before k-means', correct: true, why: 'True. Distances are dominated by large-scale features otherwise.' },
        { text: 'Cosine similarity of 0 means two items are identical', why: 'False. 0 means unrelated (perpendicular); 1 means the same direction.' },
        { text: 'PCA uses labels to pick its components', why: 'False. PCA is unsupervised: it only looks at variance in x.' },
      ],
    },
    {
      id: 'uns-boss-3',
      kind: 'choice',
      level: 3,
      prompt: 'An agent clusters support tickets and names the clusters "billing", "bugs" and "login". How should you treat those names?',
      options: [
        { text: 'As a hypothesis: read samples from each cluster to confirm the names fit', correct: true, why: 'Clusters come with no meaning attached. Someone (here, the agent) interpreted them, and that interpretation needs checking against real examples.' },
        { text: 'As ground truth, since the algorithm found them', why: 'The algorithm found groups, not names. The labels are someone\'s interpretation.' },
        { text: 'As proof that there are exactly three ticket types', why: 'The agent chose k = 3. A different k would give a different number of groups.' },
      ],
    },
  ],
};
