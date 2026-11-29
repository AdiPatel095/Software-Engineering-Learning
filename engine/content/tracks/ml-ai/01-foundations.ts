import type { Unit } from '../../types.ts';

export const foundations: Unit = {
  id: 'foundations',
  title: 'What is learning?',
  track: 'ml-ai',
  icon: 'ML',
  blurb: 'Models, data and the three ways machines learn.',
  concepts: [
    {
      id: 'models-are-functions',
      title: 'A model is a function with knobs',
      hook: 'Every ML model, from a line to an LLM, is a function whose behaviour is set by numbers called parameters.',
      predict: {
        prompt: 'A spam filter, a house-price predictor and ChatGPT. What do they have in common under the hood?',
        options: ['They all follow rules a programmer wrote', 'They all map inputs to outputs using learned numbers', 'They all search a database of answers'],
        reveal: 'All three are functions: input in, output out. The behaviour comes from millions (or billions) of learned numbers, not hand-written rules.',
      },
      explain: {
        story: {
          body: [
            'Picture a mixing desk with hundreds of sliders. Sound goes in, sound comes out, and the sliders decide what it sounds like.',
            'A model is that desk. The input might be an email, the output "spam" or "not spam". The sliders are the parameters. Training is the process of finding slider positions that make the output right.',
          ],
          takeaway: 'Model = fixed shape + adjustable numbers. Learning = adjusting the numbers.',
        },
        math: {
          body: [
            'A model is a function f that takes an input x and produces a prediction ŷ. Its behaviour depends on parameters θ (theta).',
            'For a straight line, θ is just two numbers: a slope w and an intercept b. For a large language model, θ is hundreds of billions of numbers, but the idea is the same.',
          ],
          formula: 'ŷ = f(x; θ)\nline:  ŷ = w·x + b     θ = (w, b)',
          takeaway: 'The architecture picks the shape of f. Training picks θ.',
        },
        example: {
          body: [
            'Predict a flat\'s rent from its size. Try ŷ = 20·size + 300. A 50 m² flat gives 20·50 + 300 = 1300.',
            'If real rents come out higher, change the knobs: w = 22, b = 350 gives 1450. Nobody wrote a rule about rent. We adjusted two numbers until predictions matched data.',
          ],
          takeaway: 'Two numbers, adjusted to fit data, already make a working model.',
        },
        visual: {
          body: [
            'Draw input on the horizontal axis and output on the vertical. A model is a curve through that space: every input lands on one output.',
            'Changing a parameter bends or shifts the curve. The slope parameter tilts the line, the intercept slides it up and down. Training is moving the curve until it runs through the data.',
          ],
          takeaway: 'Parameters change the shape and position of the curve.',
        },
      },
      checks: [
        {
          id: 'f1-params',
          kind: 'choice',
          level: 1,
          prompt: 'In ML, what are "parameters"?',
          options: [
            { text: 'The numbers inside the model that training adjusts', correct: true, why: 'Yes. Training searches for parameter values that make predictions match the data.' },
            { text: 'The inputs you give the model', why: 'Inputs are the data (x). Parameters stay fixed once training is done, whatever input you pass.' },
            { text: 'Settings the user picks before training, such as the learning rate', why: 'Those are hyperparameters. You set them; training does not learn them.' },
          ],
        },
        {
          id: 'f1-same-shape',
          kind: 'choice',
          level: 2,
          prompt: 'Two models have the same architecture but give different answers to the same input. Why?',
          options: [
            { text: 'Their parameters have different values', correct: true, why: 'Same shape of function, different knob settings, so different outputs. That is usually because they were trained on different data or with different settings.' },
            { text: 'One of them must have a bug', why: 'Not necessarily. Identical architectures produce different outputs whenever their learned parameters differ.' },
            { text: 'Architecture fully determines the output', why: 'Architecture fixes the shape of the function. The parameters decide its exact behaviour.' },
          ],
        },
        {
          id: 'f1-count',
          kind: 'choice',
          level: 3,
          prompt: 'A model ŷ = w₁·size + w₂·rooms + w₃·age + b predicts house prices. How many parameters does it have?',
          options: [
            { text: '4', correct: true, why: 'Three weights (one per input feature) plus one intercept b.' },
            { text: '3', why: 'Don\'t forget the intercept b. It is learned too.' },
            { text: 'It depends on how many houses are in the dataset', why: 'The number of parameters is set by the model\'s shape, not the amount of data.' },
          ],
        },
      ],
    },
    {
      id: 'learning-from-data',
      title: 'Learning from examples',
      hook: 'Training adjusts parameters using examples. Inference uses the finished model on new inputs.',
      explain: {
        story: {
          body: [
            'A trainee radiologist looks at thousands of labelled X-rays, and is corrected each time they get one wrong. Eventually they can read X-rays they have never seen.',
            'ML works the same way. Training is the practice with an answer key. Inference is doing the job on a new patient, with no answer key.',
          ],
          takeaway: 'Training: examples with answers, parameters change. Inference: new inputs, parameters frozen.',
        },
        visual: {
          body: [
            'Picture a table. Each row is one example. The columns are features (size, rooms, age) and the last column is the label (price).',
            'Training reads the whole table and nudges the parameters. At inference you hand the model a new row with the label column empty and it fills it in.',
          ],
          takeaway: 'Rows = examples, columns = features, last column = label.',
        },
        math: {
          body: [
            'A dataset is a set of pairs (xᵢ, yᵢ). Each xᵢ is a feature vector and yᵢ its label. Training looks for the θ that makes f(xᵢ; θ) close to yᵢ for all i.',
            'Inference evaluates f(x_new; θ*) with the learned θ*. It needs no labels and changes no parameters.',
          ],
          formula: 'data:      {(x₁,y₁), …, (xₙ,yₙ)}\ntraining:  θ* = argmin_θ Σ loss(f(xᵢ;θ), yᵢ)\ninference: ŷ = f(x_new; θ*)',
        },
        example: {
          body: [
            'Example rows: (50 m², 2 rooms) → 1300; (80 m², 3 rooms) → 1900; (30 m², 1 room) → 900.',
            'Training finds weights that reproduce these prices as closely as possible. Then for a new flat (60 m², 2 rooms) the model predicts maybe 1500, a price it never saw.',
          ],
        },
      },
      checks: [
        {
          id: 'f2-feature-label',
          kind: 'choice',
          level: 1,
          prompt: 'You predict whether a customer will cancel their subscription from their usage history. What is the label?',
          options: [
            { text: 'Whether they cancelled', correct: true, why: 'The label is the answer you want the model to predict.' },
            { text: 'Their usage history', why: 'Usage history is the input. Those are the features.' },
            { text: 'The model\'s accuracy', why: 'Accuracy measures how well the model does. It isn\'t part of the data.' },
          ],
        },
        {
          id: 'f2-inference',
          kind: 'choice',
          level: 2,
          prompt: 'During inference, what happens to the parameters?',
          options: [
            { text: 'Nothing. They are frozen and only used', correct: true, why: 'Inference just evaluates the function. Updating parameters is training.' },
            { text: 'They update slightly with every new input', why: 'That would be online learning, which is a special setup. Standard inference never changes the weights.' },
            { text: 'They are reset to random values', why: 'That would throw away everything training learned.' },
          ],
        },
        {
          id: 'f2-generalize',
          kind: 'choice',
          level: 3,
          prompt: 'A model scores 100% on its training examples but is poor on new inputs. What was it really doing?',
          options: [
            { text: 'Memorising the examples instead of learning a general pattern', correct: true, why: 'That is overfitting: the goal is to generalise to unseen data, not to recite the training set. You will play with this in the Generalization unit.' },
            { text: 'Working perfectly. Training score is what counts', why: 'Training score only shows how well it fits data it has already seen. Performance on new data is the real test.' },
            { text: 'Using too little compute at inference', why: 'Inference compute doesn\'t cause this. The model learned the wrong thing during training.' },
          ],
        },
      ],
    },
    {
      id: 'kinds-of-learning',
      title: 'Three ways to learn',
      hook: 'Supervised, unsupervised and reinforcement learning differ in what feedback the model gets.',
      explain: {
        story: {
          body: [
            'Supervised: a teacher marks every answer. Unsupervised: you get a pile of photos and sort them into groups yourself, with no labels. Reinforcement: you learn a game from the score alone, never told which move was right.',
            'LLMs mix them. Pre-training is self-supervised: the "label" is just the next word of real text. Then come supervised fine-tuning and reinforcement learning from feedback.',
          ],
          takeaway: 'What feedback is available decides the kind of learning.',
        },
        visual: {
          body: [
            'Supervised: dots coloured by class, and you draw the line between colours. Unsupervised: grey dots, and you find the clumps. Reinforcement: a path through a maze, rewarded only at the exit.',
          ],
        },
        math: {
          body: [
            'Supervised: learn f(x) ≈ y from labelled pairs (x, y). Unsupervised: learn structure in p(x) from x alone, such as clusters or compressed representations. Reinforcement: learn a policy π(action | state) that maximises expected future reward.',
          ],
          formula: 'supervised:    (x, y)  → f(x) ≈ y\nunsupervised:  x       → structure of x\nreinforcement: (s, a, r) → maximise Σ reward',
        },
        example: {
          body: [
            'Supervised: emails labelled spam / not spam, predict the label. Unsupervised: group customers by purchase behaviour with no predefined groups. Reinforcement: a robot arm gets +1 when it grasps the cup.',
          ],
        },
      },
      checks: [
        {
          id: 'f3-which',
          kind: 'choice',
          level: 1,
          prompt: 'You have 1 million product reviews and no labels, and want to discover common topics. Which kind of learning is that?',
          options: [
            { text: 'Unsupervised', correct: true, why: 'No labels, and the goal is to discover structure (topics).' },
            { text: 'Supervised', why: 'Supervised learning needs a label for each example, and there are none here.' },
            { text: 'Reinforcement', why: 'There is no agent taking actions and receiving rewards here.' },
          ],
        },
        {
          id: 'f3-llm',
          kind: 'choice',
          level: 2,
          prompt: 'LLM pre-training predicts the next word of internet text. Why is that called "self-supervised"?',
          options: [
            { text: 'The labels (next words) come from the data itself, so no human labelling is needed', correct: true, why: 'Every piece of text gives you free (input, label) pairs: the words so far, and the word that comes next.' },
            { text: 'The model supervises itself by grading its own answers', why: 'The grading comes from the real next word in the text, not from the model\'s own judgement.' },
            { text: 'Because no loss function is used', why: 'There is a loss: how surprised the model was by the real next word.' },
          ],
        },
        {
          id: 'f3-rl',
          kind: 'choice',
          level: 3,
          prompt: 'Why is reinforcement learning usually harder than supervised learning?',
          options: [
            { text: 'Feedback is sparse and delayed, so it is unclear which earlier action earned the reward', correct: true, why: 'This is the credit-assignment problem: a win at move 60 has to be traced back to good decisions made much earlier.' },
            { text: 'RL models have more parameters', why: 'Model size isn\'t the defining difficulty. The weak, delayed feedback is.' },
            { text: 'RL cannot use neural networks', why: 'It can and usually does (deep RL).' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'f-boss-1',
      kind: 'choice',
      level: 3,
      prompt: 'A coding agent says: "I trained the model and then updated its weights on each user request so it keeps improving." What changed compared with standard inference?',
      options: [
        { text: 'It turned inference into ongoing training, which can drift and needs labels', correct: true, why: 'Updating weights at inference is online learning. It needs correct labels for each request and can silently degrade the model. Agree to this design explicitly rather than let it slip in.' },
        { text: 'Nothing. That is how inference normally works', why: 'Standard inference never changes the weights.' },
        { text: 'It reduced the number of parameters', why: 'The parameter count is unchanged; only their values change.' },
      ],
    },
    {
      id: 'f-boss-2',
      kind: 'multi',
      level: 2,
      prompt: 'Select every statement that is true.',
      options: [
        { text: 'An LLM is a function from text to a probability for each possible next token', correct: true, why: 'True. Generating text is just calling that function over and over.' },
        { text: 'Unsupervised learning needs labels', why: 'False. Not needing labels is what makes it unsupervised.' },
        { text: 'The same architecture with different parameters can behave completely differently', correct: true, why: 'True. Behaviour lives in the parameters.' },
        { text: 'Training and inference both update parameters', why: 'False. Only training does.' },
      ],
    },
  ],
};
