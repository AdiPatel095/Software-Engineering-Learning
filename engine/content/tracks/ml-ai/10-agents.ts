import type { Unit } from '../../types.ts';

export const agents: Unit = {
  id: 'agents',
  title: 'Building with agents',
  track: 'ml-ai',
  icon: 'AG',
  blurb: 'The agent writes the code. You frame the problem, write the spec and review the results.',
  concepts: [
    {
      id: 'writing-ml-briefs',
      title: 'Writing an ML brief',
      hook: 'A coding agent will build exactly what you specify, including your blind spots. A good brief settles the decisions that matter before any code is written.',
      predict: {
        prompt: 'You tell an agent: "Build a model that predicts customer churn." What is the most likely outcome?',
        options: ['A model that does exactly what the business needs', 'A model that runs, with a label, split and metric the agent chose quietly', 'The agent refuses because the task is too vague'],
        reveal: 'It will build something that runs. But "churn", the evaluation split and the success metric are now the agent\'s guesses, and those guesses decide whether the model is useful.',
      },
      explain: {
        story: {
          body: [
            'Handing an agent a vague ML task is like asking a contractor to "build a kitchen". You will get a kitchen, with the cupboards where they guessed you wanted them.',
            'An ML brief is the floor plan. It says what to predict and when, what data to use, how to test it fairly, what to beat, and what "good" means. The agent handles the carpentry.',
          ],
          takeaway: 'You own the decisions; the agent owns the implementation.',
        },
        visual: {
          body: [
            'Picture the brief as a checklist card. Problem: who uses the prediction, and when? Data: which tables, which time range? Label: the exact definition. Split: how test data is kept apart. Baseline: the simple thing to beat. Metric: the number that decides success. Constraints: latency, privacy, interpretability. Report: what comes back to you.',
            'Every blank box on that card is a decision the agent will make for you, silently.',
          ],
          takeaway: 'An empty field in the brief is a decision handed to the agent.',
        },
        example: {
          body: [
            'Weak: "Predict churn from our customer data and tell me the accuracy."',
            'Strong: "Predict on the 1st of each month which active subscribers will cancel within the next 30 days. Use only data available before the 1st. Train on 2023 to mid-2024, test on the last 6 months. Compare against the rule \'no login in 21 days\'. Report precision and recall at the top 10% of risk scores, the 5 most important features, and any feature that looks suspiciously predictive."',
          ],
          takeaway: 'Specific about when, what, how tested, against what, measured how.',
        },
      },
      brief: {
        kind: 'brief',
        title: 'Brief an agent: churn predictor',
        scenario: 'A subscription app wants a monthly list of customers likely to cancel, so the retention team can call the top 500. You have 3 years of usage logs, billing history and support tickets.',
        decisions: [
          {
            id: 'label',
            label: 'How is "churn" defined?',
            options: [
              { text: 'the subscriber cancels within 30 days after the prediction date', good: true, why: 'Precise and time-bound, and it matches when the retention team can act.' },
              { text: 'the customer has ever cancelled', good: false, why: 'This has no time window, so it mixes customers who left years ago with the risk you want to predict now.' },
              { text: 'the subscriber looks unhappy', good: false, why: 'Too vague to measure. The agent would have to invent a definition.' },
            ],
          },
          {
            id: 'split',
            label: 'How should the model be tested?',
            options: [
              { text: 'train on data before 2024-07-01 and test on the 6 months after, using only features available before each prediction date', good: true, why: 'A time-based split mimics real use (predicting the future) and stops future information leaking in.' },
              { text: 'a random 80/20 split of all rows', good: false, why: 'Random splits let the model learn from the future and test on the past. The score will look better than reality.' },
              { text: 'evaluate on the training data', good: false, why: 'That measures memorisation, not how well it predicts new customers.' },
            ],
          },
          {
            id: 'baseline',
            label: 'What must the model beat?',
            options: [
              { text: 'the simple rule "flag anyone with no login in the last 21 days"', good: true, why: 'A cheap, sensible baseline. If the model cannot beat it, use the rule.' },
              { text: 'nothing, any accuracy is progress', good: false, why: 'Without a baseline you cannot tell whether the model adds any value.' },
            ],
          },
          {
            id: 'metric',
            label: 'Which number decides success?',
            options: [
              { text: 'precision among the top 500 highest-risk customers each month, with recall reported alongside', good: true, why: 'This matches the real decision: the team calls 500 people, so what matters is how many of them were really at risk.' },
              { text: 'overall accuracy', good: false, why: 'If 3% churn, predicting "nobody churns" gets 97% accuracy and is useless.' },
              { text: 'training loss', good: false, why: 'Training loss says nothing about performance on future customers.' },
            ],
          },
        ],
        template:
          'Goal: build a monthly churn-risk model so the retention team can call the 500 highest-risk subscribers.\n\nLabel: churn = {label}.\nData: usage logs, billing history and support tickets. Use only information available before each prediction date.\nEvaluation: {split}.\nBaseline to beat: {baseline}.\nSuccess metric: {metric}.\n\nReport back: the metric for the model and the baseline on the test period; the top 10 features with a one-line explanation each; any feature that looks too predictive to be true (possible leakage); and the exact commands to reproduce the results. Do not tune anything on the test period.',
      },
      checks: [
        {
          id: 'agt1-label',
          kind: 'choice',
          level: 1,
          prompt: 'Which part of an ML brief most often causes a model that "works" but is useless?',
          options: [
            { text: 'A vague or wrong label definition', correct: true, why: 'If the label does not match the real decision, the model can be accurate at the wrong task.' },
            { text: 'The programming language used', why: 'The agent can handle that. It rarely decides whether the model is useful.' },
            { text: 'The number of files in the repository', why: 'That is irrelevant to whether the model solves the problem.' },
          ],
        },
        {
          id: 'agt1-fields',
          kind: 'multi',
          level: 2,
          prompt: 'Which of these belong in an ML brief to a coding agent? Select all that apply.',
          options: [
            { text: 'The exact label definition, including its time window', correct: true, why: 'This is the most important line in the brief.' },
            { text: 'How train and test data are separated', correct: true, why: 'This decides whether the reported score can be trusted.' },
            { text: 'A baseline to compare against', correct: true, why: 'Without one, a score has no meaning.' },
            { text: 'Which variable names to use', why: 'Leave implementation details to the agent. Spend the brief on decisions that change the result.' },
          ],
        },
        {
          id: 'agt1-report',
          kind: 'choice',
          level: 2,
          prompt: 'Why ask the agent to "report any feature that looks suspiciously predictive"?',
          options: [
            { text: 'An unrealistically strong feature is often leakage: information that would not be available at prediction time', correct: true, why: 'For example, a "cancellation_reason" field fills up only after a customer churns. It predicts perfectly in testing and is useless in production.' },
            { text: 'To make the model smaller', why: 'The point is catching leakage, not model size.' },
            { text: 'Strong features should always be removed', why: 'Strong, legitimate features are good. The aim is to check that they are legitimate.' },
          ],
        },
        {
          id: 'agt1-when',
          kind: 'choice',
          level: 3,
          prompt: 'The retention team can only act on the 1st of each month. How should that shape the brief?',
          options: [
            { text: 'Predictions are made as of the 1st, using only data available up to then, and the label looks forward from that date', correct: true, why: 'Framing the problem around when the decision happens defines the features, the label window and the evaluation.' },
            { text: 'It does not matter. Predict whenever data arrives', why: 'A prediction made on a different schedule, with data the team would not have, will not match how it is used.' },
            { text: 'Retrain the model every day', why: 'Retraining frequency is a separate question. Timing first decides what data the model may see.' },
          ],
        },
      ],
    },
    {
      id: 'reviewing-results',
      title: 'Reviewing an agent\'s results',
      hook: 'An agent\'s report can sound confident and still be wrong. Learn the red flags that mean "check this before you believe it".',
      explain: {
        story: {
          body: [
            'Treat an agent\'s results like a junior analyst\'s first report: probably hard-working, possibly wrong in ways they did not notice. Your job is not to reread every line of code. It is to ask the questions that expose the common failures.',
            'Did it beat a simple baseline? Was the test data truly untouched? Is the score too good to be true? Were the failed runs mentioned too?',
          ],
          takeaway: 'Trust, but verify the evaluation.',
        },
        visual: {
          body: [
            'Picture three warning lights on the report. Red: a score far above what similar problems get, such as 99% on a messy real-world task. Amber: no baseline, or one test set used to choose between many models. Yellow: only the best run shown, with no spread across seeds.',
            'Any light on means you ask a follow-up before acting on the numbers.',
          ],
        },
        example: {
          body: [
            'Report: "Fraud model AUC 0.995. Top feature: chargeback_filed." A chargeback is filed after the fraud is discovered, so this feature is leaking the answer.',
            'Report: "Tried 40 configurations and picked the best on the test set: 91%." The test set was used for model selection, so 91% is optimistic. A fresh hold-out set, or selection on a validation set, is needed for an honest number.',
          ],
          takeaway: 'Ask: could the model see the answer? Was the test set used for choices?',
        },
        math: {
          body: [
            'If you try N models and keep the best test score, that score is biased upwards: even with no real differences, the maximum of N noisy scores sits above the true mean. The bigger N is, the bigger the bias.',
            'With 1,000 test examples, accuracy has a standard error of about √(p(1−p)/n) ≈ 1.3 points at p = 0.8. A "0.5 point improvement" is well within the noise.',
          ],
          formula: 'SE(accuracy) ≈ √( p(1 − p) / n )\nn = 1000, p = 0.8  →  SE ≈ 0.013',
        },
      },
      checks: [
        {
          id: 'agt2-spot',
          kind: 'multi',
          level: 2,
          prompt: 'Which parts of this agent report are red flags? Select all that apply.',
          context:
            'Agent report — house price model\n• Final test R² = 0.998 (great!)\n• Features: size, rooms, postcode, sale_price_per_m2, year_built\n• Tuned 60 hyperparameter settings; picked the best by test R².\n• Didn\'t compare with a baseline as the score is already so high.',
          options: [
            { text: 'sale_price_per_m2 is a feature', correct: true, why: 'It is the price divided by size: the label in disguise. This is leakage.' },
            { text: 'The best of 60 settings was picked using the test set', correct: true, why: 'The test set was used for selection, so the reported score is optimistic.' },
            { text: 'There is no baseline', correct: true, why: 'A high score does not replace a baseline. Here a baseline would also have exposed how odd 0.998 is.' },
            { text: 'year_built is a feature', why: 'The build year is known before a sale and is a legitimate predictor.' },
          ],
        },
        {
          id: 'agt2-toogood',
          kind: 'choice',
          level: 1,
          prompt: 'An agent reports 99.7% accuracy on predicting next month\'s sales. What should you suspect first?',
          options: [
            { text: 'Leakage or a flawed test split', correct: true, why: 'Real-world forecasting is rarely that clean. Suspiciously high scores usually mean the model saw the answer somehow.' },
            { text: 'That the agent found a great model', why: 'Possible, but unlikely. Confirm the evaluation before celebrating.' },
            { text: 'That the dataset is too small', why: 'A small dataset makes scores noisy, but leakage is the usual cause of near-perfect ones.' },
          ],
        },
        {
          id: 'agt2-noise',
          kind: 'choice',
          level: 3,
          prompt: 'The agent says: "The new model is better: 84.3% vs 83.9% accuracy on 500 test examples, single run each." What is the right response?',
          options: [
            { text: 'Ask for several seeds and a confidence interval. The gap is well within noise for 500 examples', correct: true, why: 'With n = 500 the standard error is about 1.6 points. A 0.4-point gap from one run each proves nothing.' },
            { text: 'Ship the new model. Better is better', why: 'The difference may be pure chance. You would be switching for no real reason.' },
            { text: 'Ask for more hyperparameter tuning on the test set', why: 'That makes the test-set bias worse.' },
          ],
        },
        {
          id: 'agt2-cherry',
          kind: 'multi',
          level: 3,
          prompt: 'Which of these follow-up requests are useful after an agent reports a single impressive result? Select all that apply.',
          context: 'Agent report — image classifier\n• Best run: 94.1% validation accuracy.\n• Training took 3 attempts; earlier attempts "had issues" and were discarded.',
          options: [
            { text: 'Show all runs, including the discarded ones, and what went wrong', correct: true, why: 'Discarded runs can hide instability or cherry-picking.' },
            { text: 'Report mean and spread over at least 3 seeds with the final setup', correct: true, why: 'One good run can be luck. Spread tells you how reliable it is.' },
            { text: 'Evaluate once on the untouched test set', correct: true, why: 'So far only validation was used. The test set gives the honest final number.' },
            { text: 'Just increase the epochs until accuracy is higher', why: 'This chases the number without understanding it, and risks overfitting to validation.' },
          ],
        },
      ],
    },
    {
      id: 'experiment-design',
      title: 'Designing experiments',
      hook: 'Good ML progress comes from controlled experiments: a baseline, one change at a time, and enough repeats to tell signal from noise.',
      explain: {
        story: {
          body: [
            'A cook who changes the flour, the oven temperature and the recipe all at once and gets a better cake has learned nothing about why.',
            'Agents make it cheap to run many experiments, so it is tempting to change everything at once. Keep the discipline: one change at a time, compared against the same baseline, and every run written in a log.',
          ],
          takeaway: 'Cheap experiments still need controls.',
        },
        visual: {
          body: [
            'Picture an experiment table: one row per run, with columns for what changed, the seed, the validation score and a note. The baseline row is at the top.',
            'An ablation flips this around. Start from the full system and remove one component per row. The rows where the score drops most show which parts really matter.',
          ],
        },
        math: {
          body: [
            'Training has randomness: initialisation, data order, dropout. Run each configuration with several seeds and compare means with their spread. If the standard deviation across seeds is 0.8 points, a 0.5-point difference is not a finding.',
          ],
          formula: 'report: mean ± std over k seeds (e.g. k = 3-5)\nclaim an effect only if the gap is clearly larger than the spread',
        },
        example: {
          body: [
            'Full system: 88.0 ± 0.4. Without data augmentation: 85.1 ± 0.5. Without the pre-trained encoder: 79.2 ± 0.9. Without the learning-rate schedule: 87.8 ± 0.6.',
            'Reading the table: the pre-trained encoder matters most, augmentation helps, and the schedule makes no measurable difference, so it could be dropped for simplicity.',
          ],
        },
      },
      brief: {
        kind: 'brief',
        title: 'Brief an agent: ablation study',
        scenario: 'Your text classifier has three additions on top of a basic model: a pre-trained encoder, data augmentation and class weighting. You want to know which ones earn their keep.',
        decisions: [
          {
            id: 'design',
            label: 'How should runs be structured?',
            options: [
              { text: 'run the full system, then one run per component with only that component removed, everything else identical', good: true, why: 'Removing one thing at a time isolates each component\'s contribution.' },
              { text: 'try random combinations until the score is highest', good: false, why: 'That finds a good configuration but does not tell you why, and it overfits the validation set.' },
              { text: 'remove all three at once and compare', good: false, why: 'You would learn the total effect but nothing about each component.' },
            ],
          },
          {
            id: 'seeds',
            label: 'How many repeats per configuration?',
            options: [
              { text: '5 seeds per configuration, reporting mean ± standard deviation', good: true, why: 'Enough to separate real effects from run-to-run noise.' },
              { text: 'a single run each', good: false, why: 'Small differences could be pure luck.' },
            ],
          },
          {
            id: 'evaluation',
            label: 'What data are scores measured on?',
            options: [
              { text: 'the same fixed validation set for every run, with the test set held back for one final check', good: true, why: 'Comparisons are fair, and the test set stays an honest final measure.' },
              { text: 'the test set, since it is the most important', good: false, why: 'Using the test set for these decisions biases it. Then you have no honest final number.' },
              { text: 'a new random split for each run', good: false, why: 'Different splits add noise that gets mixed up with the effect of each component.' },
            ],
          },
          {
            id: 'log',
            label: 'What should be recorded?',
            options: [
              { text: 'a table with configuration, seed, validation score, training time and any errors for every run, including failed ones', good: true, why: 'A complete log makes the results auditable and stops failed runs from vanishing.' },
              { text: 'just the best result', good: false, why: 'This hides variance and failed runs, which are often the most informative.' },
            ],
          },
        ],
        template:
          'Goal: measure how much each of three components (pre-trained encoder, data augmentation, class weighting) contributes to our text classifier.\n\nDesign: {design}.\nRepeats: {seeds}.\nEvaluation: {evaluation}.\nLogging: {log}.\n\nKeep all other settings (data, hyperparameters, training budget) identical across runs. Report back: the results table; for each component, the change in mean score versus the full system and whether it is larger than the seed spread; a one-paragraph recommendation on which components to keep; and the exact commands to reproduce every run.',
      },
      checks: [
        {
          id: 'agt3-one',
          kind: 'choice',
          level: 1,
          prompt: 'What is an ablation study?',
          options: [
            { text: 'Removing one component at a time to measure how much each contributes', correct: true, why: 'Yes. It shows which parts of a system actually matter.' },
            { text: 'Training the model for as long as possible', why: 'That is about training length, not about isolating components.' },
            { text: 'Deleting the test set', why: 'Ablation removes model components, not data.' },
          ],
        },
        {
          id: 'agt3-seeds',
          kind: 'choice',
          level: 2,
          prompt: 'Why run several random seeds per configuration?',
          options: [
            { text: 'Training is random, so you need the spread to know whether a difference is real', correct: true, why: 'Seeds change initialisation and data order. Their spread is your noise floor.' },
            { text: 'Seeds make the model bigger', why: 'Seeds only control randomness. They do not change the model\'s size.' },
            { text: 'To use up spare compute', why: 'The purpose is statistical reliability.' },
          ],
        },
        {
          id: 'agt3-read',
          kind: 'choice',
          level: 3,
          prompt: 'Baseline: 81.0 ± 1.2 over 5 seeds. With the new loss: 81.6 ± 1.1. The agent wants to adopt the new loss. What do you conclude?',
          options: [
            { text: 'No clear evidence. The gap is smaller than the seed spread, so keep the simpler option unless there is another reason', correct: true, why: 'A 0.6-point gap with about ±1.2 spread is not a finding. You need more seeds or a bigger effect before claiming one.' },
            { text: 'Adopt it: 81.6 is higher', why: 'The difference is well within the noise.' },
            { text: 'The new loss is worse', why: 'There is no evidence of that either. The result is inconclusive.' },
          ],
        },
      ],
    },
    {
      id: 'when-not-to-use-ml',
      title: 'When not to use ML',
      hook: 'Sometimes the best model is a rule, a lookup table or a query. Knowing when saves months.',
      explain: {
        story: {
          body: [
            'If the rule is "orders over £50 ship free", nobody should train a model to learn it. ML is worth it when the pattern is real but too complex or fuzzy to write down, such as recognising a face or ranking search results.',
            'Agents will happily build an ML pipeline whenever you ask for one. It is your job to ask first whether a rule would do.',
          ],
          takeaway: 'If you can write the rule, write the rule.',
        },
        visual: {
          body: [
            'Picture a decision map with two axes: how complex the pattern is, and how much labelled data you have. Simple pattern: use rules. Complex pattern with plenty of data: ML shines. Complex pattern with little data: start with rules, collect data, or use an existing pre-trained model.',
            'Then add two filters: do you need to explain every decision (for example credit approvals), and can you afford ongoing monitoring and retraining?',
          ],
        },
        example: {
          body: [
            'Detecting invalid email formats: a validation rule, no ML. Flagging expense reports over policy limits: rules. Spotting unusual expense patterns that suggest fraud: ML can help, alongside the rules.',
            'Classifying support tickets into 5 categories with no labelled data: start by prompting an existing LLM, label a few hundred tickets to measure it, and only train a custom model if needed.',
          ],
          takeaway: 'Rules for known logic; ML for fuzzy patterns with data to learn from.',
        },
      },
      checks: [
        {
          id: 'agt4-rule',
          kind: 'choice',
          level: 1,
          prompt: 'Which task is the worst fit for a trained ML model?',
          options: [
            { text: 'Applying a fixed tax rate based on a country code', correct: true, why: 'This is a lookup table. A model would add cost and errors to a solved problem.' },
            { text: 'Recognising handwritten digits', why: 'A classic ML task: the pattern is real but hard to write down as rules.' },
            { text: 'Ranking products by how likely a user is to click them', why: 'A fuzzy, data-rich pattern: a good fit for ML.' },
          ],
        },
        {
          id: 'agt4-costs',
          kind: 'multi',
          level: 2,
          prompt: 'Which are real ongoing costs of putting an ML model into production? Select all that apply.',
          options: [
            { text: 'Monitoring for drift as the data changes over time', correct: true, why: 'Models degrade as the world shifts, so they need watching.' },
            { text: 'Retraining and re-validating periodically', correct: true, why: 'Keeping a model current is recurring work.' },
            { text: 'Explaining individual decisions when someone asks why', correct: true, why: 'Often needed in regulated areas, and harder for complex models.' },
            { text: 'Rewriting the model every time the code is formatted', why: 'Code formatting does not affect a trained model.' },
          ],
        },
        {
          id: 'agt4-nodata',
          kind: 'choice',
          level: 3,
          prompt: 'A team wants to auto-route support emails into 6 queues and has no labelled emails. What is the best first step to brief an agent on?',
          options: [
            { text: 'Prompt an existing LLM to classify, hand-label a few hundred emails to measure it, and train a custom model only if it falls short', correct: true, why: 'This gives a working system fast and builds the labelled set you need to judge it, or to train a custom model later.' },
            { text: 'Train a classifier from scratch on the unlabelled emails', why: 'Without labels there is nothing to train a supervised classifier on.' },
            { text: 'Give up: ML needs millions of labels', why: 'Pre-trained models and a small labelled evaluation set get you far.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'agt-boss-1',
      kind: 'multi',
      level: 3,
      prompt: 'Review this agent report. Which items need follow-up before you trust the result? Select all that apply.',
      context:
        'Agent report — loan default model\n• Random 80/20 split across 2019-2024 applications.\n• Test AUC 0.97; previous scorecard had AUC 0.71.\n• Top feature: days_past_due_at_month_3.\n• Ran 1 seed; tuned on the test split to save time.',
      options: [
        { text: 'Random split across years instead of a time-based split', correct: true, why: 'The model is used on future applicants, so it should be tested on later periods.' },
        { text: 'days_past_due_at_month_3 is only known after the loan is made', correct: true, why: 'That is leakage: the information does not exist when the decision is made.' },
        { text: 'Tuning on the test split', correct: true, why: 'The test score is then biased upwards, and there is no honest final number.' },
        { text: 'Comparing against the previous scorecard', why: 'Comparing against the existing system is good practice: it is the baseline.' },
      ],
    },
    {
      id: 'agt-boss-2',
      kind: 'choice',
      level: 3,
      prompt: 'You can add only one sentence to a vague brief: "Build a model to predict which leads will convert." Which sentence adds the most value?',
      options: [
        { text: '"Convert = signs a paid contract within 60 days of first contact; train on leads before 2024-01 and test on later leads."', correct: true, why: 'It pins down the label and an honest, time-based evaluation: the two decisions that most often go wrong.' },
        { text: '"Use the best possible algorithm."', why: 'The agent will try that anyway. It does not settle any decision that matters.' },
        { text: '"Make sure the code is clean."', why: 'Nice to have, but it does not affect whether the model solves the right problem.' },
      ],
    },
    {
      id: 'agt-boss-3',
      kind: 'choice',
      level: 2,
      prompt: 'An agent proposes training a neural network to decide whether an order qualifies for free shipping (rule: total over £50). What do you reply?',
      options: [
        { text: 'Use the rule. It is exact, free to run and fully explainable', correct: true, why: 'ML is for patterns you cannot write down. This one fits in a single line.' },
        { text: 'Approve it if it reaches 99% accuracy', why: 'The rule is 100% accurate and needs no training, monitoring or retraining.' },
        { text: 'Use a bigger network to reach 100%', why: 'Throwing a bigger model at a problem a rule already solves only adds cost.' },
      ],
    },
  ],
};
