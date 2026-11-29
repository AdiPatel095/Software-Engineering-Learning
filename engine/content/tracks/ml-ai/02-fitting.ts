import type { Unit } from '../../types.ts';

export const fitting: Unit = {
  id: 'fitting',
  title: 'Fitting & loss',
  track: 'ml-ai',
  icon: 'FL',
  blurb: 'Fit a line to data, score how wrong it is, and see why the score you pick matters.',
  concepts: [
    {
      id: 'fit-a-line',
      title: 'Fitting a line',
      hook: 'Fitting means choosing parameters so the model\'s predictions sit as close to the data as possible.',
      predict: {
        prompt: 'You have a cloud of points that roughly trend upward. What makes one straight line "better" than another?',
        options: ['It passes through the most points exactly', 'Its predictions are, overall, closest to the real values', 'It is the steepest line that still touches the cloud'],
        reveal: 'A line rarely passes through any point exactly. "Better" means the gaps between predictions and real values are smaller overall. Those gaps are called residuals.',
      },
      explain: {
        story: {
          body: [
            'Imagine pinning a stiff rod over a scatter of nails, with a rubber band from each nail to the rod. The bands pull, and the rod settles where the total pull is smallest.',
            'That resting position is the fitted line. Each rubber band is a residual: how far one real value sits from the prediction. Fitting is finding the rod position the bands agree on.',
          ],
          takeaway: 'Fitting = placing the model where the leftover errors are smallest overall.',
        },
        visual: {
          body: [
            'Draw each data point, then draw a vertical line from the point to the model\'s line. That vertical gap is the residual.',
            'Tilt the line (slope) and slide it (intercept) and watch the gaps grow and shrink. A good fit has short gaps scattered evenly above and below the line, not all on one side.',
          ],
          takeaway: 'Residuals are vertical gaps. Good fits leave them small and balanced.',
        },
        math: {
          body: [
            'For each example the model predicts ŷᵢ = w·xᵢ + b. The residual is the difference between the real value and the prediction.',
            'Fitting means choosing w and b to make the residuals small overall. We need one number that summarises "small overall". That number is the loss, covered in the next concept.',
          ],
          formula: 'ŷᵢ = w·xᵢ + b\nresidual  rᵢ = yᵢ − ŷᵢ\nfit: choose (w, b) so all rᵢ are small',
        },
        example: {
          body: [
            'Points: (1, 3), (2, 5), (3, 7.5). Try w = 2, b = 1: predictions are 3, 5, 7, so residuals are 0, 0, 0.5.',
            'Try w = 1, b = 3 instead: predictions 4, 5, 6, residuals −1, 0, 1.5. The first line leaves smaller gaps, so it fits better.',
          ],
          takeaway: 'Compare candidate lines by their residuals.',
        },
      },
      lab: {
        kind: 'lab',
        lab: 'line-fit',
        title: 'Fit the line by hand',
        instructions: 'Drag the slope and intercept sliders. The red bars are residuals, and the readout is the mean squared error.',
        goal: 'Get the loss within 15% of the best possible line.',
        options: { loss: 'mse', residuals: true },
        debrief: 'You just did by hand what training does automatically: adjust parameters until the loss stops improving. A computer does the same search, just with a smarter way to pick each next move.',
      },
      checks: [
        {
          id: 'fit1-residual',
          kind: 'choice',
          level: 1,
          prompt: 'What is a residual?',
          options: [
            { text: 'The gap between a real value and the model\'s prediction for it', correct: true, why: 'Yes. One residual per example: real minus predicted.' },
            { text: 'The slope of the fitted line', why: 'The slope is a parameter. Residuals are what is left over after the model predicts.' },
            { text: 'Data points that were removed before training', why: 'Nothing is removed. Every example has a residual.' },
          ],
        },
        {
          id: 'fit1-one-side',
          kind: 'choice',
          level: 2,
          prompt: 'All your residuals are positive: every real value sits above the line. What is the simplest fix?',
          options: [
            { text: 'Raise the intercept b', correct: true, why: 'The line is systematically too low. Sliding it up shrinks every residual at once.' },
            { text: 'Collect more data', why: 'More data won\'t move the line. The line is biased low and needs adjusting.' },
            { text: 'Nothing. Positive residuals mean the model is accurate', why: 'Residuals all on one side mean the model is consistently wrong in the same direction.' },
          ],
        },
        {
          id: 'fit1-curve',
          kind: 'choice',
          level: 3,
          prompt: 'The residuals form a clear U-shape: positive at both ends, negative in the middle. What does that tell you?',
          options: [
            { text: 'The data is curved, and no straight line can capture it', correct: true, why: 'A pattern in the residuals means the model\'s shape is wrong. A good fit leaves residuals that look like random noise.' },
            { text: 'The learning rate was too high', why: 'Even the best straight line would leave this pattern. The problem is the model\'s shape, not how it was trained.' },
            { text: 'The fit is perfect', why: 'Structured residuals are a warning sign, not a success.' },
          ],
        },
      ],
    },
    {
      id: 'loss-functions',
      title: 'Loss: one number for "how wrong"',
      hook: 'A loss function turns all the residuals into one score, and the score you choose changes which model counts as best.',
      explain: {
        story: {
          body: [
            'A teacher has to give one grade for a whole exam. Do they average the mistakes, or punish big blunders much more than small slips? Both are fair, and they reward different students.',
            'A loss function is that grading policy. Squared error (MSE) treats a mistake twice as big as four times as bad, so it hates big misses. Absolute error (MAE) treats a mistake twice as big as twice as bad, so it stays calm about one wild outlier.',
          ],
          takeaway: 'The loss is your definition of "wrong". Pick it on purpose.',
        },
        visual: {
          body: [
            'With MSE, draw each residual as a square whose side is the residual. The loss is the average area. A single far-away point makes a huge square, and the line swings toward it.',
            'With MAE, each residual is just a stick of its length. A far point adds one long stick, not an enormous square, so the line mostly ignores it.',
          ],
          takeaway: 'MSE = average square area. MAE = average stick length.',
        },
        math: {
          body: [
            'Mean squared error averages the squared residuals. Mean absolute error averages their absolute values.',
            'Squaring makes MSE smooth and easy to optimise, but very sensitive to outliers. MAE is robust to outliers but has a sharp corner at zero. Training searches for the parameters that minimise whichever loss you chose.',
          ],
          formula: 'MSE = (1/n) Σ (yᵢ − ŷᵢ)²\nMAE = (1/n) Σ |yᵢ − ŷᵢ|',
          takeaway: 'Same residuals, different loss, different best model.',
        },
        example: {
          body: [
            'Residuals 1, 1, 1, 10. MAE = (1+1+1+10)/4 = 3.25. MSE = (1+1+1+100)/4 = 25.75.',
            'Under MSE, the single 10 contributes 100 of the 103 total. The fitted line would bend hard to shrink that one error, even if that makes the other three worse.',
          ],
          takeaway: 'Squaring lets one outlier dominate the loss.',
        },
      },
      lab: {
        kind: 'lab',
        lab: 'line-fit',
        title: 'Outlier vs absolute error',
        instructions: 'One point is a wild outlier. Fit the line using mean absolute error and notice where the best line sits.',
        goal: 'Get the loss within 15% of the best possible line.',
        options: { loss: 'mae', outlier: true, residuals: true },
        debrief: 'Under MAE the best line follows the main trend and mostly ignores the outlier. Under MSE it would tilt toward that one point. Neither is "correct". It depends on whether the outlier is a measurement error or something you must not miss.',
      },
      checks: [
        {
          id: 'fit2-purpose',
          kind: 'choice',
          level: 1,
          prompt: 'Why do we need a loss function at all?',
          options: [
            { text: 'To turn many errors into one number that training can minimise', correct: true, why: 'Optimisation needs a single target to push down. The loss is that target.' },
            { text: 'To remove bad data points', why: 'A loss scores predictions. It doesn\'t delete data.' },
            { text: 'To make the model run faster', why: 'The loss affects what is learned, not inference speed.' },
          ],
        },
        {
          id: 'fit2-outlier',
          kind: 'choice',
          level: 2,
          prompt: 'Your sensor data has a few readings that are obviously glitches (huge spikes). Which loss is less distorted by them?',
          options: [
            { text: 'MAE (mean absolute error)', correct: true, why: 'MAE grows linearly with error, so a spike doesn\'t dominate the total the way it does when squared.' },
            { text: 'MSE (mean squared error)', why: 'Squaring makes the spikes dominate, which pulls the fit toward the glitches.' },
            { text: 'They are always equally affected', why: 'They react very differently to large errors. That is the main difference between them.' },
          ],
        },
        {
          id: 'fit2-choose',
          kind: 'choice',
          level: 3,
          prompt: 'You predict delivery times. Being 2 hours late is far worse for customers than being 20 minutes late twice. Which loss matches that?',
          options: [
            { text: 'MSE, because it punishes large errors disproportionately', correct: true, why: 'Your real cost grows faster than linearly with the error, and that is exactly what squaring does.' },
            { text: 'MAE, because it treats all errors fairly', why: 'MAE would rate one 2-hour miss the same as six 20-minute misses, which doesn\'t match your customers.' },
            { text: 'It doesn\'t matter. The loss is just a technical detail', why: 'The loss decides which model counts as best. It should mirror the real cost of mistakes.' },
          ],
        },
        {
          id: 'fit2-agent',
          kind: 'choice',
          level: 3,
          prompt: 'An agent reports: "I switched from MSE to MAE and the MSE got worse, so I reverted." What is the flaw?',
          options: [
            { text: 'It judged an MAE-trained model by MSE, the score it was not trained to minimise', correct: true, why: 'A model trained on MAE will usually do worse on MSE by design. Compare on the metric that reflects the real goal, chosen before the experiment.' },
            { text: 'Nothing. A lower MSE is always better', why: 'MSE is only "better" if MSE is the cost you actually care about.' },
            { text: 'It should have used both losses at once', why: 'Combining losses is possible, but the real issue is evaluating with an inconsistent yardstick.' },
          ],
        },
      ],
    },
    {
      id: 'features-and-weights',
      title: 'Many features, many weights',
      hook: 'With several inputs, each feature gets its own weight. Weights only compare fairly when features are on similar scales.',
      explain: {
        story: {
          body: [
            'A recipe combines ingredients in amounts. A model combines features in amounts too: a bit of size, a bit of location, a bit of age. The weights are the amounts.',
            'But if one ingredient is measured in grams and another in tonnes, the numbers in the recipe mislead you. Features work the same way. Square metres and number of rooms live on very different scales, so their raw weights aren\'t comparable until you put them on a common scale.',
          ],
          takeaway: 'Weights say how much each feature matters, but only in the units the feature was measured in.',
        },
        math: {
          body: [
            'With d features, the prediction is a weighted sum plus an intercept. Each weight wⱼ is how much ŷ changes when feature xⱼ increases by one unit, holding the others fixed.',
            'Normalising (for example subtracting the mean and dividing by the standard deviation) puts all features in "standard deviation units". Then weights become comparable, and gradient descent behaves much better because no single direction is wildly steeper than the others.',
          ],
          formula: 'ŷ = w₁x₁ + w₂x₂ + … + w_d·x_d + b\nnormalise:  x\' = (x − mean) / std',
          takeaway: 'Normalise features before comparing weights or training with gradients.',
        },
        example: {
          body: [
            'Rent model: ŷ = 15·size_m² + 50·rooms + 200. A weight of 50 per room looks more important than 15 per m². But a flat varies by maybe 40 m² and only 2 rooms, so size swings rent by 600 while rooms swing it by 100.',
            'After normalising, size might get weight 240 and rooms 40, which matches how much each actually moves the price.',
          ],
          takeaway: 'Raw weight size reflects units, not just importance.',
        },
        visual: {
          body: [
            'Picture the loss as a valley over two weights. If one feature is in the thousands and the other is in single digits, the valley is a long thin canyon: steep one way, almost flat the other.',
            'Normalising turns the canyon into a round bowl. Every downhill step then points roughly at the bottom, and training gets there in far fewer steps.',
          ],
        },
      },
      checks: [
        {
          id: 'fit3-weight-meaning',
          kind: 'choice',
          level: 1,
          prompt: 'In ŷ = w₁·size + w₂·age + b, what does w₂ represent?',
          options: [
            { text: 'How much the prediction changes per unit of age, with size held fixed', correct: true, why: 'Each weight is the effect of its own feature, holding the others still.' },
            { text: 'The average age in the dataset', why: 'That is a statistic of the data, not a learned weight.' },
            { text: 'The probability that age matters', why: 'In a linear model, weights are rates of change, not probabilities.' },
          ],
        },
        {
          id: 'fit3-compare',
          kind: 'choice',
          level: 2,
          prompt: 'A model has weight 0.002 for "income in dollars" and 3.0 for "number of children". Can you conclude children matter more?',
          options: [
            { text: 'No. The features are on very different scales, so raw weights can\'t be compared', correct: true, why: 'Income spans tens of thousands, so a tiny weight can still have a big effect. Normalise first, then compare.' },
            { text: 'Yes. The bigger weight always means the more important feature', why: 'Only when features share a scale. Here they don\'t.' },
            { text: 'Yes, as long as the model is accurate', why: 'Accuracy doesn\'t fix the unit problem in comparing weights.' },
          ],
        },
        {
          id: 'fit3-normalise',
          kind: 'multi',
          level: 3,
          prompt: 'Select every benefit of normalising features before training a linear model with gradient descent.',
          options: [
            { text: 'Training usually converges in fewer steps', correct: true, why: 'True. The loss surface becomes rounder, so each step points closer to the minimum.' },
            { text: 'Weights become comparable as importance', correct: true, why: 'True. Every weight is then measured per standard deviation of its feature.' },
            { text: 'The model can now fit curved patterns', why: 'False. Normalising rescales the inputs but doesn\'t change the model\'s shape. It is still linear.' },
            { text: 'One learning rate can work for all weights', correct: true, why: 'True. Without normalisation, a rate that suits one feature can blow up another.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'fit-boss-1',
      kind: 'multi',
      level: 3,
      prompt: 'A coding agent fit a price model and reports the results below. Select every claim you should push back on.',
      context:
        'Agent report:\n1. "Residuals show a clear curve, but MSE is low, so the linear model is fine."\n2. "Square footage has weight 0.05 and bedrooms weight 12, so bedrooms matter 240× more."\n3. "I used MSE because large pricing errors are the costly ones."\n4. "I removed the 3 highest-error houses to reduce the loss."',
      options: [
        { text: 'Claim 1: curved residuals with a "fine" linear model', correct: true, why: 'Structured residuals mean the model\'s shape is wrong, however low the loss looks.' },
        { text: 'Claim 2: comparing raw weights across different units', correct: true, why: 'Square footage spans thousands and bedrooms single digits. Normalise before comparing.' },
        { text: 'Claim 3: using MSE because big errors are costly', why: 'This one is sound. MSE fits when large errors hurt disproportionately.' },
        { text: 'Claim 4: dropping the highest-error examples', correct: true, why: 'Deleting the data the model finds hard makes the loss look better without making the model better. Only remove points with a real reason, such as a confirmed data error.' },
      ],
    },
    {
      id: 'fit-boss-2',
      kind: 'choice',
      level: 2,
      prompt: 'Two lines fit the same data. Line A has MSE 4.0 and MAE 1.5. Line B has MSE 3.0 and MAE 1.8. Which is better?',
      options: [
        { text: 'It depends on which loss reflects the real cost of mistakes', correct: true, why: 'B has fewer big misses and A has smaller typical misses. "Better" is defined by the loss you commit to.' },
        { text: 'B, because a lower MSE always wins', why: 'Only if large errors are what you care about most.' },
        { text: 'A, because a lower MAE always wins', why: 'Only if all errors cost the same per unit.' },
      ],
    },
  ],
};
