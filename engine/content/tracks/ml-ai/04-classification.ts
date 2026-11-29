import type { Unit } from '../../types.ts';

export const classification: Unit = {
  id: 'classification',
  title: 'Classification',
  track: 'ml-ai',
  icon: 'CL',
  blurb: 'Predicting categories: scores, probabilities, boundaries, and the loss that trains them.',
  concepts: [
    {
      id: 'scores-to-probabilities',
      title: 'From scores to probabilities',
      hook: 'A classifier computes a raw score, then squashes it into a probability between 0 and 1.',
      predict: {
        prompt: 'A linear model outputs w·x + b, which can be any number, such as −40 or 312. How do you turn that into "83% likely spam"?',
        options: ['Divide by the largest score seen', 'Pass it through an S-shaped function that maps any number into 0-1', 'Round it to 0 or 1'],
        reveal: 'The sigmoid squashes any score into (0, 1): big positive scores become close to 1, big negative ones close to 0, and 0 becomes exactly 0.5.',
      },
      explain: {
        story: {
          body: [
            'Think of a judge adding up evidence. Each clue adds or subtracts points: "free money" +3, "from a known contact" −2. The total is the score, called the logit.',
            'Then the judge converts points to confidence. A total of 0 means a coin flip. A large positive total means near certainty of spam, and a large negative total near certainty of not spam. That conversion is the sigmoid.',
          ],
          takeaway: 'Evidence adds up to a score, and the sigmoid turns the score into confidence.',
        },
        visual: {
          body: [
            'The sigmoid is an S-curve: flat near 0 on the far left, rising steeply through 0.5 in the middle, flat near 1 on the far right.',
            'On a 2D scatter of two classes, the line where the score is 0 is the 50% line. Points far on one side get deep colour (confident), and points near the line get pale colour (unsure).',
          ],
          takeaway: 'Distance from the boundary = confidence.',
        },
        math: {
          body: [
            'Logistic regression computes the logit z = w·x + b, then the probability p = σ(z). The sigmoid σ maps ℝ to (0, 1).',
            'Scaling all the weights up makes the S-curve sharper, so predictions become more confident without moving the 50% line. The prediction is class 1 when p ≥ 0.5, which is the same as z ≥ 0.',
          ],
          formula: 'z = w·x + b        (logit)\np = σ(z) = 1 / (1 + e^(−z))\nσ(0) = 0.5   σ(3) ≈ 0.95   σ(−3) ≈ 0.05',
          takeaway: 'Logit → sigmoid → probability.',
        },
        example: {
          body: [
            'An email scores z = 2·(links) + 3·(contains "winner") − 4. With 1 link and "winner": z = 2 + 3 − 4 = 1, so p = σ(1) ≈ 0.73, which is 73% spam.',
            'With 3 links and "winner": z = 6 + 3 − 4 = 5, so p ≈ 0.99. With no links and no "winner": z = −4, so p ≈ 0.02.',
          ],
        },
      },
      lab: {
        kind: 'lab',
        lab: 'decision-boundary',
        title: 'Draw the boundary',
        instructions: 'Rotate and shift the boundary to separate the blue and pink points. Raise the sharpness to see confidence change.',
        goal: 'Reach at least 95% accuracy.',
        options: { data: 'separable' },
        debrief: 'Training does this automatically. But notice that sharpness changed confidence without changing accuracy. A model can be right and badly overconfident at the same time, and the loss (later in this unit) is what notices.',
      },
      checks: [
        {
          id: 'cls1-sigmoid0',
          kind: 'choice',
          level: 1,
          prompt: 'A logistic model gives a logit of exactly 0 for an email. What probability of spam does it predict?',
          options: [
            { text: '50%', correct: true, why: 'σ(0) = 0.5. A logit of zero means the evidence is perfectly balanced.' },
            { text: '0%', why: 'A probability of 0 would need a logit of minus infinity.' },
            { text: 'It can\'t say. Logits are not probabilities', why: 'True that they differ, but the sigmoid converts any logit into a probability: here 0.5.' },
          ],
        },
        {
          id: 'cls1-scale',
          kind: 'choice',
          level: 2,
          prompt: 'You multiply every weight and the bias of a logistic model by 10. What changes?',
          options: [
            { text: 'Predictions get more extreme (closer to 0 or 1), but the 50% boundary stays put', correct: true, why: 'The boundary is where z = 0, and 10·0 is still 0. Away from it, logits are 10× bigger, so the sigmoid saturates.' },
            { text: 'The boundary moves', why: 'Scaling everything by the same factor keeps z = 0 at the same points.' },
            { text: 'Nothing at all', why: 'The probabilities change a lot, even though the yes/no decisions don\'t.' },
          ],
        },
        {
          id: 'cls1-why-prob',
          kind: 'choice',
          level: 3,
          prompt: 'Why is a probability more useful than just a yes/no label from a fraud model?',
          options: [
            { text: 'You can pick the action threshold to match costs, such as blocking at 90% and reviewing from 50%', correct: true, why: 'Probabilities let the business tune decisions without retraining. You will play with thresholds in the Evaluation unit.' },
            { text: 'Probabilities are always more accurate than labels', why: 'The label comes from the probability. What probabilities add is information about confidence.' },
            { text: 'Labels can\'t be computed from a logistic model', why: 'They can: threshold the probability. You just lose the confidence information.' },
          ],
        },
      ],
    },
    {
      id: 'decision-boundaries',
      title: 'Decision boundaries & overlap',
      hook: 'A linear classifier splits space with a straight boundary, and when classes overlap, no boundary gets everything right.',
      explain: {
        story: {
          body: [
            'Sorting apples from pears by weight and colour: most are easy, but a few green apples look exactly like pears. No rule based on weight and colour will ever sort those few correctly.',
            'That leftover confusion isn\'t the model\'s fault. The features simply don\'t contain the answer. Better features (say, shape) might help. A cleverer boundary on the same features can\'t.',
          ],
          takeaway: 'Some error is built into the features. Better features, not more training, fix it.',
        },
        visual: {
          body: [
            'On a scatter plot, the decision boundary is the line where the model switches its answer. Everything on one side gets class A, everything on the other class B.',
            'When the clouds of points overlap, some pink dots sit deep in blue territory. Any straight line leaves some of them on the wrong side. The best line minimises that, it doesn\'t eliminate it.',
          ],
          takeaway: 'Overlapping clouds mean a floor on error.',
        },
        math: {
          body: [
            'For a linear classifier the boundary is the set where w·x + b = 0: a line in 2D, a plane in 3D, a hyperplane in higher dimensions. w points perpendicular to it, toward class 1.',
            'If the class distributions overlap, the lowest achievable error (the Bayes error) is above zero. Training error near that floor is the best any model can do with these features.',
          ],
          formula: 'boundary:  w·x + b = 0\npredict 1 if w·x + b ≥ 0\nmin error ≥ Bayes error  (> 0 when classes overlap)',
        },
        example: {
          body: [
            'Classify tumours as benign or malignant from size alone. Benign ones are mostly under 2 cm and malignant mostly over, but 10% of each fall on the "wrong" side.',
            'The best cut-off is about 2 cm and still misclassifies about 10% of tumours. A model claiming 99% accuracy on size alone should make you suspect a bug or data leakage, not celebrate.',
          ],
          takeaway: 'Know the floor so you recognise results that are too good to be true.',
        },
      },
      lab: {
        kind: 'lab',
        lab: 'decision-boundary',
        title: 'When classes overlap',
        instructions: 'These classes overlap. Find the best boundary you can, and notice which points stay wrong whatever you do.',
        goal: 'Reach at least 85% accuracy.',
        options: { data: 'overlap' },
        debrief: 'You hit a ceiling no straight line can beat. In real projects this is where you ask "what information is missing?" rather than "how do I train harder?".',
      },
      checks: [
        {
          id: 'cls2-boundary',
          kind: 'choice',
          level: 1,
          prompt: 'What is a decision boundary?',
          options: [
            { text: 'The set of inputs where the model\'s prediction switches from one class to another', correct: true, why: 'On one side the model says A, on the other B. For a linear model it is a straight line or plane.' },
            { text: 'The maximum number of classes a model can handle', why: 'This is about where in input space the answer changes, not how many classes there are.' },
            { text: 'The range of valid input values', why: 'The boundary lives inside the input space and splits it into classes.' },
          ],
        },
        {
          id: 'cls2-overlap',
          kind: 'choice',
          level: 2,
          prompt: 'Two classes overlap heavily on your two features, and the best linear model gets 78%. What is most likely to improve it?',
          options: [
            { text: 'Adding a feature that actually distinguishes the overlapping cases', correct: true, why: 'Overlap means the current features lack the information. New information can separate them.' },
            { text: 'Training for many more epochs', why: 'If training has already converged, more epochs won\'t beat the overlap floor.' },
            { text: 'Increasing the learning rate', why: 'The learning rate affects how you reach the best boundary, not where the floor is.' },
          ],
        },
        {
          id: 'cls2-curved',
          kind: 'choice',
          level: 3,
          prompt: 'Class A forms a ring around class B. They don\'t overlap, yet a linear classifier gets only 55%. Why?',
          options: [
            { text: 'No straight line can separate a ring from its centre. The model\'s shape is the limit, not the data', correct: true, why: 'The data is separable, just not linearly. A curved boundary would work, and neural networks (unit 7) learn exactly that.' },
            { text: 'The classes must secretly overlap', why: 'They don\'t. A circle separates them perfectly, just not a line.' },
            { text: 'The learning rate is wrong', why: 'Even a perfectly trained linear model fails on a ring.' },
          ],
        },
      ],
    },
    {
      id: 'cross-entropy',
      title: 'Cross-entropy: punishing confident mistakes',
      hook: 'Classifiers are trained with log-loss, which barely charges for unsure mistakes but charges heavily for confident wrong ones.',
      explain: {
        story: {
          body: [
            'A weather forecaster says "10% chance of rain" and it rains: a bit embarrassing. Another says "0.01% chance, certain of sunshine" and it pours. That forecaster should lose their job.',
            'Cross-entropy grades probabilities like that. Being unsure and wrong costs a little. Being certain and wrong costs enormously. It rewards honest confidence: confident when right, humble when unsure.',
          ],
          takeaway: 'Log-loss rewards calibrated confidence and harshly punishes certainty that turns out wrong.',
        },
        math: {
          body: [
            'For a true label y ∈ {0, 1} and predicted probability p, the loss is −log of the probability the model gave to the correct answer.',
            'If the model gave the truth p = 0.9, the loss is about 0.1. If p = 0.01, the loss is about 4.6. As p → 0 the loss → ∞. For many classes, softmax turns a vector of logits into probabilities that sum to 1, and the loss is again −log(p_correct).',
          ],
          formula: 'binary:  L = −[y·log p + (1−y)·log(1−p)]\nsoftmax: pₖ = e^(zₖ) / Σⱼ e^(zⱼ)\nmulti:   L = −log p_correct',
          takeaway: 'Loss = −log(probability given to the truth).',
        },
        example: {
          body: [
            'True class: cat. Model A says cat 0.6, dog 0.4: loss −log 0.6 ≈ 0.51. Model B says cat 0.99: loss ≈ 0.01. Model C says cat 0.001: loss ≈ 6.9.',
            'Both A and B are "correct" in accuracy terms, but cross-entropy can tell that B is better. Model C is penalised roughly 14 times more than A for a single example.',
          ],
          takeaway: 'Cross-entropy sees confidence. Accuracy doesn\'t.',
        },
        visual: {
          body: [
            'Plot loss against the probability given to the true class. At p = 1 the loss is 0. As p falls the curve rises gently at first, then shoots up like a wall as p approaches 0.',
            'That wall is what makes training care so much about fixing confidently wrong predictions first: they have by far the steepest gradients.',
          ],
        },
      },
      checks: [
        {
          id: 'cls3-which-worse',
          kind: 'choice',
          level: 1,
          prompt: 'The true label is "spam". Which prediction gets the highest cross-entropy loss?',
          options: [
            { text: 'P(spam) = 0.02', correct: true, why: 'Very confident and wrong: −log(0.02) ≈ 3.9.' },
            { text: 'P(spam) = 0.45', why: 'Wrong, but unsure: −log(0.45) ≈ 0.8. Much cheaper.' },
            { text: 'P(spam) = 0.95', why: 'Correct and confident: loss ≈ 0.05.' },
          ],
        },
        {
          id: 'cls3-not-accuracy',
          kind: 'choice',
          level: 2,
          prompt: 'Why train with cross-entropy instead of directly maximising accuracy?',
          options: [
            { text: 'Accuracy doesn\'t change under small weight nudges, so it gives no gradient. Cross-entropy changes smoothly', correct: true, why: 'Accuracy only jumps when a point crosses the boundary, so it is flat almost everywhere. Gradient descent needs a slope to follow.' },
            { text: 'Cross-entropy always produces higher accuracy', why: 'Not guaranteed. The real reason is that it is smooth and so trainable.' },
            { text: 'Accuracy can\'t be computed during training', why: 'It can be computed. It just can\'t guide gradient steps.' },
          ],
        },
        {
          id: 'cls3-softmax',
          kind: 'choice',
          level: 2,
          prompt: 'A 3-class model outputs logits (2, 1, 0). Softmax turns them into probabilities. What is true?',
          options: [
            { text: 'They sum to 1, with the first class highest', correct: true, why: 'Softmax exponentiates and normalises: roughly 0.67, 0.24, 0.09.' },
            { text: 'They are exactly 2/3, 1/3 and 0', why: 'Softmax uses exponentials, and no class ever gets exactly 0.' },
            { text: 'Each one is between 0 and 1, but they don\'t need to sum to 1', why: 'Softmax always produces a proper distribution that sums to 1.' },
          ],
        },
        {
          id: 'cls3-agent',
          kind: 'choice',
          level: 3,
          prompt: 'An agent reports two models with the same validation accuracy (91%), but model X has log-loss 0.25 and model Y 0.60. Which do you ship for a risk-scoring product?',
          options: [
            { text: 'X. Its probabilities are more trustworthy, which matters when decisions depend on risk scores', correct: true, why: 'Same right/wrong count, but Y is either overconfident on its mistakes or unsure on its hits. For a product that uses the score itself, calibration matters.' },
            { text: 'Either. Equal accuracy means equal models', why: 'Accuracy ignores confidence. Log-loss shows they differ a lot.' },
            { text: 'Y. A higher loss means it learned more', why: 'A higher loss is worse: it gave less probability to the true answers.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'cls-boss-1',
      kind: 'multi',
      level: 3,
      prompt: 'A coding agent built a fraud classifier and wrote this summary. Select every point that should worry you.',
      context:
        'Agent report:\n1. "Trained logistic regression with MSE on the 0/1 labels."\n2. "Accuracy is 99.2% using only transaction amount, though amounts overlap heavily between fraud and normal."\n3. "Predicted probabilities are mostly 0.000 or 1.000."\n4. "I output a probability so ops can pick their own blocking threshold."',
      options: [
        { text: 'Point 1: MSE as the loss for a classifier', correct: true, why: 'Cross-entropy is the standard choice. With a sigmoid output, MSE gives weak gradients for confident wrong answers.' },
        { text: 'Point 2: near-perfect accuracy from a heavily overlapping feature', correct: true, why: 'Overlap means a floor on error. Results this good suggest leakage or a broken evaluation.' },
        { text: 'Point 3: almost every probability at exactly 0 or 1', correct: true, why: 'That signals extreme overconfidence. Expect huge log-loss on the inevitable mistakes, and scores ops can\'t meaningfully threshold.' },
        { text: 'Point 4: exposing probabilities so ops can choose the threshold', why: 'Good design. Thresholds should follow business costs.' },
      ],
    },
    {
      id: 'cls-boss-2',
      kind: 'choice',
      level: 3,
      prompt: 'A model gives P(true class) = 0.5 on every example of a balanced binary task. What is its cross-entropy, and what does that tell you?',
      options: [
        { text: 'About 0.69 (log 2). It is the "know nothing" baseline: any real model must beat it', correct: true, why: '−log(0.5) ≈ 0.693. If a trained model\'s log-loss isn\'t below this, it learned nothing useful.' },
        { text: '0, because it is never confidently wrong', why: 'Loss is 0 only when p = 1 for the truth. 0.5 every time costs log 2 per example.' },
        { text: 'Infinite, because it never commits', why: 'The loss is infinite only when the true class gets probability 0.' },
      ],
    },
  ],
};
