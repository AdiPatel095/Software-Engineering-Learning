import type { Unit } from '../../types.ts';

export const evaluation: Unit = {
  id: 'evaluation',
  title: 'Measuring models',
  track: 'ml-ai',
  icon: 'EV',
  blurb: 'Accuracy, precision, recall, and choosing the number that matches what you care about.',
  concepts: [
    {
      id: 'accuracy-lies',
      title: 'When accuracy lies',
      hook: 'With rare events, a model that does nothing can score 99% accuracy.',
      predict: {
        prompt: '1 in 100 transactions is fraud. A model labels every transaction "not fraud". What is its accuracy?',
        options: ['1%', '50%', '99%'],
        reveal: '99%. It is right about every normal transaction and catches zero fraud. High accuracy, zero value.',
      },
      explain: {
        story: {
          body: [
            'A smoke alarm that never goes off is right almost every day of the year, because almost every day there is no fire. It is still useless.',
            'Accuracy counts all correct answers equally. When one outcome is rare, getting the common outcome right dominates the score and hides failure on the case you care about.',
          ],
          takeaway: 'Always ask: accurate compared with what?',
        },
        math: {
          body: [
            'Accuracy is correct predictions over all predictions. If a fraction p of cases is positive, the "always negative" model already scores 1 − p.',
            'So a model only adds value if it beats that baseline, and on rare events the baseline is very high.',
          ],
          formula: 'accuracy = correct / total\nbaseline (always majority) = 1 − p\np = 0.01  →  baseline = 99%',
          takeaway: 'Compare every score to the majority-class baseline.',
        },
        example: {
          body: [
            'A medical test dataset: 950 healthy, 50 sick. Model A predicts "healthy" for all: 95% accuracy, catches 0 of 50 sick patients.',
            'Model B flags 80 people, 45 of them sick: 960 correct out of 1000 is 96% accuracy and 45 of 50 sick patients caught. The accuracies look almost the same; the usefulness is completely different.',
          ],
        },
        visual: {
          body: [
            'Picture 100 dots, 99 grey and one red. A model that paints everything grey matches 99 dots. The one dot it missed is the only one that mattered.',
          ],
        },
      },
      checks: [
        {
          id: 'eval1-baseline',
          kind: 'choice',
          level: 1,
          prompt: 'What is the majority-class baseline?',
          options: [
            { text: 'The score of a model that always predicts the most common class', correct: true, why: 'It is the "do nothing clever" score your model must beat.' },
            { text: 'The best score any model can reach', why: 'It is closer to the opposite: the floor a useful model must rise above.' },
            { text: 'The accuracy on the training set', why: 'That measures fit, not a baseline.' },
          ],
        },
        {
          id: 'eval1-imbalance',
          kind: 'choice',
          level: 2,
          prompt: 'An agent reports 98% accuracy on detecting a defect that occurs in 3% of parts. What should you ask first?',
          options: [
            { text: 'How many of the defective parts did it actually catch?', correct: true, why: 'Always predicting "fine" already gives 97%. Only the defect-level numbers tell you if the model works.' },
            { text: 'Nothing. 98% is excellent', why: 'It is barely above the 97% baseline of doing nothing.' },
            { text: 'Can it reach 99% accuracy?', why: 'Accuracy is the wrong lens here. Ask about recall on defects.' },
          ],
        },
        {
          id: 'eval1-compute',
          kind: 'choice',
          level: 2,
          prompt: '2% of users churn. A model predicts "no churn" for everyone. Its accuracy is…',
          options: [
            { text: '98%', correct: true, why: 'It is right on the 98% who stay and wrong on the 2% who leave.' },
            { text: '2%', why: 'That is the share it gets wrong.' },
            { text: '50%', why: 'Accuracy depends on the class balance, which here is 98/2.' },
          ],
        },
      ],
    },
    {
      id: 'precision-recall',
      title: 'Precision and recall',
      hook: 'Split "correct" into two questions: of what you flagged, how much was right, and of what was there, how much did you find?',
      explain: {
        story: {
          body: [
            'A fishing net. Recall is the share of the fish in the lake that ended up in your net. Precision is the share of what is in your net that is actually fish, not boots and weeds.',
            'A huge net catches every fish (high recall) and a lot of boots (low precision). A tiny careful net catches only fish (high precision) but misses most of them (low recall).',
          ],
          takeaway: 'Recall: did you find them? Precision: were your flags right?',
        },
        visual: {
          body: [
            'A confusion matrix is a 2×2 grid. Rows are the truth, columns are the prediction. The four cells are true positives, false positives, false negatives and true negatives.',
            'Picture the model\'s scores as two overlapping hills, one for negatives and one for positives. A threshold line splits them. Slide it left and you catch more positives but sweep in more negatives.',
          ],
          takeaway: 'One threshold, two errors, always in tension.',
        },
        math: {
          body: [
            'With TP true positives, FP false positives and FN false negatives:',
          ],
          formula: 'precision = TP / (TP + FP)\nrecall    = TP / (TP + FN)\nlower threshold → recall ↑, precision ↓',
          takeaway: 'Most classifiers output a score; the threshold turns it into a decision.',
        },
        example: {
          body: [
            'A screening test runs on 1000 people, 50 of whom are sick. It flags 100. Of those, 45 are sick.',
            'TP = 45, FP = 55, FN = 5. Precision = 45/100 = 45%. Recall = 45/50 = 90%. Lower the threshold and recall might reach 98% while precision drops to 30%.',
          ],
        },
      },
      lab: {
        kind: 'lab',
        lab: 'threshold',
        title: 'Tune a screening test',
        instructions: 'Missing a sick patient is far worse than a false alarm, since a false alarm just means a follow-up test. Slide the threshold and watch the confusion matrix change.',
        goal: 'Reach recall of at least 95% while keeping precision at 50% or more.',
        options: { scenario: 'screening' },
        debrief: 'You traded precision for recall on purpose, because the costs of the two errors are very different. The model did not change; only the decision rule did.',
      },
      checks: [
        {
          id: 'eval2-precision',
          kind: 'choice',
          level: 1,
          prompt: 'Precision answers which question?',
          options: [
            { text: 'Of everything flagged positive, how much really was positive?', correct: true, why: 'TP / (TP + FP).' },
            { text: 'Of all real positives, how many were flagged?', why: 'That is recall.' },
            { text: 'What share of all predictions was correct?', why: 'That is accuracy.' },
          ],
        },
        {
          id: 'eval2-threshold',
          kind: 'choice',
          level: 2,
          prompt: 'You lower the decision threshold. What usually happens?',
          options: [
            { text: 'Recall rises and precision falls', correct: true, why: 'More cases get flagged, so you catch more real positives but also more false alarms.' },
            { text: 'Both rise', why: 'Moving the threshold trades one for the other. Improving both needs a better model.' },
            { text: 'Precision rises and recall falls', why: 'That happens when you raise the threshold.' },
          ],
        },
        {
          id: 'eval2-compute',
          kind: 'choice',
          level: 2,
          prompt: 'A model flags 40 emails as spam: 30 are spam and 10 are real. There were 60 spam emails in total. Precision and recall are…',
          options: [
            { text: 'Precision 75%, recall 50%', correct: true, why: 'Precision = 30/40. Recall = 30/60.' },
            { text: 'Precision 50%, recall 75%', why: 'Swapped. Precision divides by what was flagged (40); recall divides by what really was spam (60).' },
            { text: 'Precision 75%, recall 75%', why: 'Recall divides by all 60 spam emails, not by the 40 flagged.' },
          ],
        },
        {
          id: 'eval2-same-model',
          kind: 'choice',
          level: 3,
          prompt: 'Team A reports precision 90% / recall 40%. Team B, using the same trained model, reports 50% / 92%. How?',
          options: [
            { text: 'They used different thresholds on the same scores', correct: true, why: 'Precision and recall describe a model together with a threshold. Ask for the full trade-off curve, not a single point.' },
            { text: 'One team must have a bug', why: 'Both can be right. Different thresholds give different points on the same curve.' },
            { text: 'They used different test sets of the same size', why: 'Possible, but a swing this large in opposite directions is the signature of a threshold change.' },
          ],
        },
      ],
    },
    {
      id: 'choosing-metrics',
      title: 'Choosing the right metric',
      hook: 'The cost of each kind of mistake decides which number you should optimise.',
      explain: {
        story: {
          body: [
            'A spam filter that sends one real job offer to the spam folder does more harm than letting ten spam emails through. So for a spam filter you insist on high precision.',
            'There is a trap: once a number becomes the target, people and agents find ways to raise it that do not help. That is Goodhart\'s law. A model tuned only for recall can simply flag everything.',
          ],
          takeaway: 'Pick the metric from the costs, then check it cannot be gamed.',
        },
        math: {
          body: [
            'F1 combines precision and recall with a harmonic mean, which stays low if either one is low. ROC AUC measures how well the scores rank positives above negatives across all thresholds: 0.5 is random guessing, 1.0 is perfect ranking.',
            'AUC ignores the threshold, which is good for comparing models and bad for deciding how to act. On very rare events, the precision-recall curve is often more telling than ROC.',
          ],
          formula: 'F1 = 2 · P · R / (P + R)\nAUC = P(score(random positive) > score(random negative))',
          takeaway: 'F1 balances; AUC ranks; neither knows your costs.',
        },
        example: {
          body: [
            'Fraud: a missed fraud costs about $500, a false alarm costs about $5 in support time. One missed fraud costs as much as 100 false alarms, so favour recall and set the threshold by expected cost.',
            'Spam: a lost real email costs a lot of trust. Require precision ≥ 98% and get as much recall as possible under that limit.',
          ],
        },
        visual: {
          body: [
            'Picture the ROC curve: true positive rate against false positive rate as the threshold slides. A random model is the diagonal; a great model hugs the top-left corner. AUC is the area under that curve.',
          ],
        },
      },
      lab: {
        kind: 'lab',
        lab: 'threshold',
        title: 'Tune a spam filter',
        instructions: 'This time a false alarm, a real email sent to spam, is the expensive mistake. Find a threshold that protects real email.',
        goal: 'Reach precision of at least 98% while keeping recall at 60% or more.',
        options: { scenario: 'spam' },
        debrief: 'Same lab, opposite priority. The right threshold came from the cost of each mistake, not from the model.',
      },
      brief: {
        kind: 'brief',
        title: 'Brief the agent: fraud evaluation',
        scenario: 'An agent has trained a card-fraud model. About 0.2% of transactions are fraud. A missed fraud costs about $500; blocking a good transaction costs about $5 and annoys a customer. You want an evaluation you can act on.',
        decisions: [
          {
            id: 'metric',
            label: 'What should the headline metric be?',
            options: [
              { text: 'precision and recall at the chosen threshold, plus the precision-recall curve', good: true, why: 'With 0.2% fraud these show what the model catches and how many good customers it blocks.' },
              { text: 'accuracy', good: false, why: 'Always predicting "not fraud" scores 99.8%. Accuracy hides everything that matters here.' },
              { text: 'ROC AUC alone', good: false, why: 'AUC is useful for comparing models but says nothing about the threshold you will actually deploy, and it can look strong on very rare events even when precision is poor.' },
            ],
          },
          {
            id: 'threshold',
            label: 'How should the threshold be chosen?',
            options: [
              { text: 'pick the threshold that minimises expected cost on the validation set, using $500 per missed fraud and $5 per false alarm', good: true, why: 'This ties the decision to real costs instead of an arbitrary 0.5.' },
              { text: 'use 0.5', good: false, why: '0.5 is a default, not a decision. With rare events it usually flags almost nothing.' },
            ],
          },
          {
            id: 'baseline',
            label: 'What should the model be compared against?',
            options: [
              { text: 'the current rule-based system and an always-allow baseline, on the same test period', good: true, why: 'A model only matters if it beats what you already have.' },
              { text: 'nothing; report the model\'s numbers alone', good: false, why: 'Numbers without a baseline cannot tell you whether to ship.' },
            ],
          },
          {
            id: 'split',
            label: 'Which test data?',
            options: [
              { text: 'the most recent month of transactions, kept out of training and tuning', good: true, why: 'Fraud patterns change. Testing on the latest period is closest to deployment.' },
              { text: 'a random sample of all transactions', good: false, why: 'This mixes past and future and hides drift.' },
            ],
          },
        ],
        template:
          'Task: evaluate the trained card-fraud model before deployment. Fraud rate is about 0.2%.\n\nHeadline metric: {metric}.\nThreshold: {threshold}.\nBaselines: compare against {baseline}.\nTest data: {split}.\n\nDeliver: a confusion matrix at the chosen threshold, expected cost per 10,000 transactions for the model and each baseline, and the precision-recall curve. Do not change the model or threshold after looking at the test results.',
      },
      checks: [
        {
          id: 'eval3-cost',
          kind: 'choice',
          level: 2,
          prompt: 'For a cancer screening test, which mistake should the metric weigh more heavily?',
          options: [
            { text: 'Missed cancers (false negatives), so prioritise recall', correct: true, why: 'A false alarm leads to a follow-up test; a miss can be fatal.' },
            { text: 'False alarms, so prioritise precision', why: 'False alarms have costs, but far smaller ones than a missed cancer.' },
            { text: 'Both equally, so use accuracy', why: 'Accuracy treats both errors equally and is distorted by how rare the disease is.' },
          ],
        },
        {
          id: 'eval3-f1',
          kind: 'choice',
          level: 1,
          prompt: 'Why does F1 use the harmonic mean instead of the ordinary average?',
          options: [
            { text: 'So it stays low if either precision or recall is low', correct: true, why: 'Precision 100% with recall 2% gives an ordinary average of 51% but an F1 of about 4%.' },
            { text: 'Because it is faster to compute', why: 'Speed is not the point; the harmonic mean punishes imbalance.' },
            { text: 'So it equals accuracy', why: 'F1 and accuracy are different measures and usually differ.' },
          ],
        },
        {
          id: 'eval3-auc',
          kind: 'choice',
          level: 2,
          prompt: 'A model has ROC AUC 0.5. What does that mean?',
          options: [
            { text: 'Its scores rank positives above negatives no better than chance', correct: true, why: 'AUC is the probability a random positive scores above a random negative. 0.5 is a coin flip.' },
            { text: 'It is right half of the time at threshold 0.5', why: 'AUC does not depend on any single threshold.' },
            { text: 'It is a decent model', why: '0.5 is the score of random guessing.' },
          ],
        },
        {
          id: 'eval3-goodhart',
          kind: 'choice',
          level: 3,
          prompt: 'You tell an agent "maximise recall". It returns a model with 100% recall. What is the most likely catch?',
          options: [
            { text: 'It flags everything, so precision is terrible', correct: true, why: 'Flagging every case gives perfect recall. Always pair a target with a limit, such as "maximise recall with precision ≥ 50%".' },
            { text: 'Nothing. 100% recall is the goal', why: 'A target with no counterweight invites gaming. That is Goodhart\'s law.' },
            { text: 'Recall cannot reach 100%', why: 'It easily can, by predicting positive every time.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'eval-boss-1',
      kind: 'multi',
      level: 3,
      prompt: 'An agent evaluated a churn model (5% of customers churn). Select every problem in its report.',
      context:
        'Agent report:\n1. Accuracy 95.4% on the test set, so the model is ready.\n2. Threshold set to 0.5 (the default).\n3. Recall on churners: 12%.\n4. Evaluated on the most recent quarter, which was held out from training.',
      options: [
        { text: 'Claim 1: 95.4% accuracy as proof of readiness', correct: true, why: 'Always predicting "stays" scores 95%. The model barely beats doing nothing.' },
        { text: 'Claim 2: the default 0.5 threshold', correct: true, why: 'The threshold should come from the costs of each error, not a default.' },
        { text: 'Claim 3: 12% recall', correct: true, why: 'It misses 88% of churners. That alone contradicts "ready".' },
        { text: 'Claim 4: testing on the held-out recent quarter', why: 'That is good practice: it mimics deployment.' },
      ],
    },
    {
      id: 'eval-boss-2',
      kind: 'choice',
      level: 3,
      prompt: 'Two fraud models: A has AUC 0.92, B has AUC 0.89. At the threshold you would deploy, B catches more fraud for the same false-alarm rate. Which do you ship?',
      options: [
        { text: 'B, because it performs better at the operating point you will actually use', correct: true, why: 'AUC averages over all thresholds, including ones you will never use. The deployed operating point is what matters.' },
        { text: 'A, because higher AUC is always better', why: 'AUC summarises the whole curve; curves can cross, and you only live at one point on it.' },
        { text: 'Neither. AUC under 0.95 is unusable', why: 'There is no universal cut-off. Usefulness depends on costs and baselines.' },
      ],
    },
  ],
};
