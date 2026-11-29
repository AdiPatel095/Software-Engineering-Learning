import type { Unit } from '../../types.ts';

export const generalization: Unit = {
  id: 'generalization',
  title: 'Generalization',
  track: 'ml-ai',
  icon: 'GN',
  blurb: 'Why a model that aces its training data can still fail, and how to tell.',
  concepts: [
    {
      id: 'overfitting',
      title: 'Overfitting and underfitting',
      hook: 'A model that is too simple misses the pattern; a model that is too flexible memorises the noise.',
      predict: {
        prompt: 'You fit a curve to 15 noisy points. Which curve will predict new points best?',
        options: ['A straight line', 'A wiggly curve that passes through every point', 'Something in between'],
        reveal: 'Usually something in between. The line is too stiff to follow the trend, and the wiggly curve follows the noise. The lab below lets you find the sweet spot.',
      },
      explain: {
        story: {
          body: [
            'Two students prepare for an exam. One only learns "the answer is usually C". The other memorises every past paper word for word. Both fail when the questions change.',
            'The first is underfitting: too simple to capture what matters. The second is overfitting: so flexible it learned the quirks of the practice papers instead of the subject.',
          ],
          takeaway: 'The goal is not to fit the training data perfectly. It is to do well on data you have not seen.',
        },
        visual: {
          body: [
            'Plot the training error and the validation error against model complexity. Training error keeps falling as the model gets more flexible.',
            'Validation error falls at first, reaches a minimum, then climbs again. That U shape is the picture of generalization: the bottom of the U is the model you want.',
          ],
          takeaway: 'Watch validation error, not training error, to choose complexity.',
        },
        math: {
          body: [
            'Expected error on new data splits into three parts. Bias is error from wrong assumptions, such as fitting a line to a curve. Variance is error from being too sensitive to the particular sample you trained on. Noise is randomness no model can remove.',
            'More flexible models lower bias but raise variance. The best complexity balances the two.',
          ],
          formula: 'expected error = bias² + variance + noise\nsimple model:   high bias, low variance\nflexible model: low bias, high variance',
          takeaway: 'You trade bias against variance; noise is the floor.',
        },
        example: {
          body: [
            'Fit polynomials to 20 points sampled from a gentle curve plus noise. Degree 1: training error 0.30, validation error 0.32, both bad. Degree 3: training 0.08, validation 0.10.',
            'Degree 12: training 0.01, validation 0.90. The degree-12 curve threads every point, including the noisy ones, and swings wildly between them.',
          ],
          takeaway: 'A small gap between training and validation error is healthy; a big gap means overfitting.',
        },
      },
      lab: {
        kind: 'lab',
        lab: 'overfitting',
        title: 'Find the sweet spot',
        instructions: 'Slide the polynomial degree from 1 to 10 and watch both error bars. Training error always drops; validation error does not.',
        goal: 'Lock in the degree with the lowest validation error.',
        debrief: 'You picked complexity using data the model never trained on. That is exactly what a validation set is for, and it is the habit to demand from any agent that tunes a model.',
      },
      checks: [
        {
          id: 'gen1-define',
          kind: 'choice',
          level: 1,
          prompt: 'A model has very low training error and much higher validation error. What is happening?',
          options: [
            { text: 'Overfitting', correct: true, why: 'It fits the training set closely but fails to carry that over to new data.' },
            { text: 'Underfitting', why: 'An underfit model has high training error too. Here training error is low.' },
            { text: 'The model is well tuned', why: 'A large gap between training and validation error is the classic sign of overfitting.' },
          ],
        },
        {
          id: 'gen1-underfit',
          kind: 'choice',
          level: 2,
          prompt: 'Training error and validation error are both high and close together. What is the most useful next step?',
          options: [
            { text: 'Make the model more flexible or give it better features', correct: true, why: 'Both errors high means high bias: the model cannot express the pattern. It needs more capacity or more informative inputs.' },
            { text: 'Add regularization', why: 'Regularization fights overfitting. This model is already too constrained, so it would make things worse.' },
            { text: 'Collect more of the same data', why: 'More data mainly helps with variance. A model that is too simple stays too simple however much data it sees.' },
          ],
        },
        {
          id: 'gen1-curve',
          kind: 'choice',
          level: 2,
          prompt: 'As you increase model complexity, what usually happens to validation error?',
          options: [
            { text: 'It falls, reaches a minimum, then rises', correct: true, why: 'That U shape is the bias-variance trade-off made visible.' },
            { text: 'It keeps falling', why: 'That is what training error does. Validation error eventually rises as the model starts fitting noise.' },
            { text: 'It keeps rising', why: 'Very simple models underfit, so adding some complexity usually helps at first.' },
          ],
        },
        {
          id: 'gen1-noise',
          kind: 'choice',
          level: 3,
          prompt: 'Your labels are hand-entered and about 10% are wrong. How does that change the right model complexity?',
          options: [
            { text: 'Prefer a simpler or more regularized model, because a flexible one will learn the mistakes', correct: true, why: 'More noise means more for a flexible model to memorise. Simpler models are more robust to label noise.' },
            { text: 'Prefer a more flexible model to capture the extra detail', why: 'The "extra detail" is errors. A flexible model will faithfully learn them.' },
            { text: 'Noise does not affect the choice', why: 'Noise raises the error floor and increases the risk of overfitting, so it does matter.' },
          ],
        },
      ],
    },
    {
      id: 'data-splits',
      title: 'Train, validation, test',
      hook: 'Honest evaluation needs data the model, and you, never learned from.',
      explain: {
        story: {
          body: [
            'A teacher writes practice questions, a mock exam and a final exam. Students learn from the practice questions. The mock exam tells the teacher which teaching approach works. The final exam is opened once, at the end.',
            'If the teacher keeps tweaking lessons until the final exam scores look good, the final exam stops measuring anything. It has quietly become another mock exam.',
          ],
          takeaway: 'Train to learn, validate to choose, test once to report.',
        },
        visual: {
          body: [
            'Picture the dataset as a bar cut into three pieces, often about 70%, 15% and 15%. The model only ever sees the first piece while training.',
            'The middle piece judges your choices: model type, degree, learning rate. The last piece stays sealed until you are done, then gives one final number.',
          ],
          takeaway: 'Three pieces, three jobs, no overlap.',
        },
        example: {
          body: [
            'Leakage example 1: the same house appears twice, once in training and once in test. The model just recalls its price, and the test score looks better than it is.',
            'Leakage example 2: you rescale every feature using the mean of the whole dataset, then split. Test-set information has slipped into training. Split first, then compute any statistics on the training piece only.',
            'Leakage example 3: predicting next month\'s sales with a random split lets the model train on the future. With time-based data, train on the past and test on later dates.',
          ],
          takeaway: 'Leakage makes scores look great in testing and then fall apart in production.',
        },
        math: {
          body: [
            'The test score estimates performance on new data only if the test set played no part in any decision. Every time you look at the test score and change something, you fit to it a little.',
            'Try 50 configurations and keep the one with the best test score, and that score is biased upward: you picked the luckiest of 50 draws.',
          ],
          formula: 'choose θ on D_train\nchoose settings on D_val\nreport score on D_test   (once)',
        },
      },
      brief: {
        kind: 'brief',
        title: 'Brief the agent: house prices',
        scenario: 'You have 20,000 house sales from 2015 to 2024 with size, location, rooms and sale price. You want an agent to train a price model whose reported accuracy you can trust.',
        decisions: [
          {
            id: 'split',
            label: 'How should the data be split?',
            options: [
              { text: 'train on sales before 2023, validate on 2023, test on 2024', good: true, why: 'House prices drift over time. A time-based split tests whether the model works on future sales, which is how it will be used.' },
              { text: 'a random 70/15/15 split', good: false, why: 'Random splits let the model learn from 2024 prices to predict 2019 ones. Scores look better than real use.' },
              { text: 'train and test on all the data', good: false, why: 'Then the test score only measures memorisation.' },
            ],
          },
          {
            id: 'dupes',
            label: 'Some houses were sold more than once. What should happen?',
            options: [
              { text: 'keep every sale of the same house on the same side of the split', good: true, why: 'Otherwise the model can recognise the house and recall its earlier price, which is leakage.' },
              { text: 'ignore it', good: false, why: 'Repeat sales spread across splits inflate the test score.' },
            ],
          },
          {
            id: 'scaling',
            label: 'Where should feature scaling statistics come from?',
            options: [
              { text: 'compute means and scales on the training set only, then apply them to validation and test', good: true, why: 'Statistics from the full dataset leak test information into training.' },
              { text: 'compute them on the full dataset before splitting', good: false, why: 'This is a classic, subtle leak.' },
            ],
          },
          {
            id: 'testuse',
            label: 'How should the test set be used?',
            options: [
              { text: 'touch the test set once, after all tuning on validation is finished, and report that single score', good: true, why: 'Tuning against the test set turns it into a validation set and the score stops being honest.' },
              { text: 'report the best test score across all configurations tried', good: false, why: 'Picking the best of many test scores biases the number upward.' },
            ],
          },
        ],
        template:
          'Task: train a model that predicts house sale price from size, location and rooms.\n\nData splits: {split}.\nDuplicates: {dupes}.\nPreprocessing: {scaling}.\nEvaluation: tune model choice and settings on the validation set only; {testuse}.\n\nDeliver: the split sizes, the validation score of every configuration tried, the final test score (mean absolute error in currency units), and a comparison against a baseline that predicts the median training price.',
      },
      checks: [
        {
          id: 'gen2-roles',
          kind: 'choice',
          level: 1,
          prompt: 'What is the validation set for?',
          options: [
            { text: 'Choosing between models and settings', correct: true, why: 'It judges your design choices without touching the test set.' },
            { text: 'Fitting the model\'s parameters', why: 'That is the training set\'s job.' },
            { text: 'Reporting the final score', why: 'That is the test set\'s job, and it should be used once.' },
          ],
        },
        {
          id: 'gen2-scaling',
          kind: 'choice',
          level: 2,
          prompt: 'An agent normalised all features using the mean and spread of the full dataset, then split it. What is wrong?',
          options: [
            { text: 'Test-set statistics leaked into training', correct: true, why: 'The training data was shaped using information from the test set. Split first, then compute statistics on training data only.' },
            { text: 'Nothing. Normalisation does not involve labels', why: 'Leakage is not only about labels. Any information from the test set that influences training can inflate scores.' },
            { text: 'Normalisation should never be used', why: 'Normalisation is fine and often necessary. The problem is the order of operations.' },
          ],
        },
        {
          id: 'gen2-time',
          kind: 'choice',
          level: 2,
          prompt: 'You predict next week\'s demand from past demand. Which split is right?',
          options: [
            { text: 'Train on earlier weeks and test on later weeks', correct: true, why: 'In real use you only ever have the past. A time-based split mirrors that.' },
            { text: 'Shuffle all weeks, then split randomly', why: 'Random splits let the model peek at the future, so test scores come out too optimistic.' },
            { text: 'Test on the earliest weeks', why: 'That trains on the future to predict the past, which never happens in deployment.' },
          ],
        },
        {
          id: 'gen2-leaks',
          kind: 'multi',
          level: 3,
          prompt: 'Select every setup that leaks information into evaluation.',
          options: [
            { text: 'Several photos of the same patient, spread across train and test', correct: true, why: 'The model can learn the patient instead of the disease. Split by patient.' },
            { text: 'A feature "days until account closed" for predicting churn', correct: true, why: 'That feature is only known after the outcome. It encodes the answer.' },
            { text: 'Trying 40 models and reporting the best test score', correct: true, why: 'Selection on the test set biases the score upward.' },
            { text: 'Tuning the learning rate on the validation set', why: 'This is exactly what the validation set is for.' },
          ],
        },
      ],
    },
    {
      id: 'regularization',
      title: 'Regularization',
      hook: 'You can keep a flexible model and still stop it memorising by adding gentle pressure towards simplicity.',
      explain: {
        story: {
          body: [
            'Picture a tailor who may make any shape of suit but is charged for every extra seam. They will only add seams that really improve the fit.',
            'Regularization is that charge. The model may still be flexible, but complexity costs something, so it only uses complexity the data really supports.',
          ],
          takeaway: 'Regularization trades a little training fit for better behaviour on new data.',
        },
        math: {
          body: [
            'L2 regularization, also called weight decay, adds the sum of squared weights to the loss. Big weights make wild curves, so penalising them smooths the model. λ (lambda) sets how strong the penalty is.',
            'Other regularizers act differently. Dropout randomly switches off neurons during training so no single one can be relied on. Early stopping halts training when validation error starts to rise.',
          ],
          formula: 'loss_total = loss_data + λ · Σ wᵢ²\nλ = 0      → no penalty (may overfit)\nλ too big  → weights pushed to 0 (underfit)',
          takeaway: 'λ is a hyperparameter: choose it on the validation set.',
        },
        visual: {
          body: [
            'Picture the wiggly degree-10 curve from the lab. Turn up L2 and the wiggles flatten into a smooth curve that follows the trend.',
            'Picture the loss curves over training time: training loss keeps sliding down while validation loss bottoms out and turns up. Early stopping means stopping at that bottom.',
          ],
        },
        example: {
          body: [
            'Without regularization, a model gives one rare word a weight of 40 because it appeared in three spam emails. With weight decay, that weight shrinks to 2, and the model leans on patterns seen across thousands of emails.',
            'The most reliable regularizer of all is more varied data. Going from 500 examples to 50,000 often fixes overfitting better than any penalty.',
          ],
        },
      },
      checks: [
        {
          id: 'gen3-l2',
          kind: 'choice',
          level: 1,
          prompt: 'What does L2 regularization (weight decay) penalise?',
          options: [
            { text: 'Large weights', correct: true, why: 'It adds the sum of squared weights to the loss, pushing weights to stay small.' },
            { text: 'Large inputs', why: 'Inputs are data, not something the model can change.' },
            { text: 'Long training time', why: 'That would be early stopping, a different technique.' },
          ],
        },
        {
          id: 'gen3-early',
          kind: 'choice',
          level: 2,
          prompt: 'Validation loss bottoms out at epoch 12, then rises while training loss keeps falling. What does early stopping do?',
          options: [
            { text: 'Keeps the model from around epoch 12', correct: true, why: 'It stops (or rolls back) to the point where the model generalised best.' },
            { text: 'Trains until training loss reaches zero', why: 'That is the overfitting path early stopping is meant to avoid.' },
            { text: 'Restarts training with a smaller model', why: 'That is a different fix. Early stopping simply stops at the best validation point.' },
          ],
        },
        {
          id: 'gen3-lambda',
          kind: 'choice',
          level: 2,
          prompt: 'An agent sets λ very high. Training and validation error are now both high. Why?',
          options: [
            { text: 'The penalty is so strong the model underfits', correct: true, why: 'Weights are forced close to zero, so the model cannot express the pattern. Lower λ, and pick it on validation data.' },
            { text: 'The model is overfitting more', why: 'Overfitting shows low training error. Here training error is high too.' },
            { text: 'Regularization never affects training error', why: 'It does. It deliberately gives up some training fit.' },
          ],
        },
        {
          id: 'gen3-choose',
          kind: 'multi',
          level: 3,
          prompt: 'A neural network overfits badly. Which changes are likely to help?',
          options: [
            { text: 'Collect more varied training data', correct: true, why: 'More data is the most reliable cure for variance.' },
            { text: 'Add dropout or weight decay', correct: true, why: 'Both discourage the network from relying on fragile patterns.' },
            { text: 'Use early stopping on validation loss', correct: true, why: 'It stops before the model starts memorising.' },
            { text: 'Train for many more epochs', why: 'More epochs usually make overfitting worse.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'gen-boss-1',
      kind: 'multi',
      level: 3,
      prompt: 'A coding agent reports the results below. Select every claim you should push back on.',
      context:
        'Agent report:\n1. Shuffled all 5 years of sales data and split 80/20.\n2. Standardised features on the full dataset before splitting.\n3. Tried 60 configurations and picked the best by test score: 97% accuracy.\n4. Training and validation curves were close throughout training.',
      options: [
        { text: 'Claim 1: a random shuffle of time-ordered data', correct: true, why: 'With data that changes over time, a random split leaks the future. Ask for a time-based split.' },
        { text: 'Claim 2: standardising before splitting', correct: true, why: 'Test statistics leaked into training. Fit the scaler on training data only.' },
        { text: 'Claim 3: picking the best of 60 by test score', correct: true, why: 'The test set has become a validation set. The 97% is optimistic; you need a fresh held-out score.' },
        { text: 'Claim 4: close training and validation curves', why: 'That is a good sign: no obvious overfitting. Though with the leaks above, both numbers may be inflated.' },
      ],
    },
    {
      id: 'gen-boss-2',
      kind: 'choice',
      level: 3,
      prompt: 'Training error 2%, validation error 3%, test error 15%. What is the most likely explanation?',
      options: [
        { text: 'The validation set leaked or was over-used for tuning, or the test data differs from the training data', correct: true, why: 'Training and validation agree with each other but not with fresh data, so something made validation unrealistically easy, or the test data comes from a different population.' },
        { text: 'Classic overfitting to the training set', why: 'Overfitting shows up as a train-validation gap. Here train and validation agree.' },
        { text: 'The model underfits', why: 'Underfitting gives high training error. Training error here is 2%.' },
      ],
    },
    {
      id: 'gen-boss-3',
      kind: 'choice',
      level: 2,
      prompt: 'Which description of λ in weight decay is right?',
      options: [
        { text: 'A hyperparameter that sets how strongly complexity is penalised, chosen on validation data', correct: true, why: 'Too low lets the model overfit, too high makes it underfit. Validation picks the balance.' },
        { text: 'A parameter learned by gradient descent along with the weights', why: 'If training could choose λ it would just set it to zero, which minimises training loss.' },
        { text: 'The fraction of data used for testing', why: 'That is the split ratio, not a regularization strength.' },
      ],
    },
  ],
};
