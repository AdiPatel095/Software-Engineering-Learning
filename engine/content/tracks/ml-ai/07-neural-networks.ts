import type { Unit } from '../../types.ts';

export const neuralNetworks: Unit = {
  id: 'neural-networks',
  title: 'Neural networks',
  track: 'ml-ai',
  icon: 'NN',
  blurb: 'Neurons, layers, backpropagation, and reading a training run.',
  concepts: [
    {
      id: 'neurons',
      title: 'The artificial neuron',
      hook: 'A neuron is a weighted sum followed by a squashing function, which is the same thing as logistic regression.',
      explain: {
        story: {
          body: [
            'Picture a committee member deciding whether to approve a loan. They weigh each piece of evidence, some more heavily than others, add a personal bias towards yes or no, and then give a verdict.',
            'An artificial neuron does exactly that: multiply each input by a weight, add them up, add a bias, then pass the total through an activation function that turns it into an output.',
          ],
          takeaway: 'Weigh, sum, shift, squash.',
        },
        math: {
          body: [
            'Inputs x₁…xₙ, weights w₁…wₙ, bias b. The neuron computes z = Σ wᵢxᵢ + b, then applies an activation function σ.',
            'With the sigmoid activation, a single neuron is exactly logistic regression, which you met in the classification unit. Other common activations are ReLU, max(0, z), and tanh.',
          ],
          formula: 'z = w₁x₁ + w₂x₂ + … + wₙxₙ + b\na = σ(z)\nsigmoid: σ(z) = 1 / (1 + e^(−z))\nReLU:    σ(z) = max(0, z)',
          takeaway: 'One neuron with a sigmoid = logistic regression.',
        },
        example: {
          body: [
            'Inputs: income 0.8, debt 0.3 (scaled). Weights: 2.0 and −3.0, bias 0.5. z = 2.0·0.8 − 3.0·0.3 + 0.5 = 1.6 − 0.9 + 0.5 = 1.2.',
            'Sigmoid(1.2) ≈ 0.77, so a 77% chance of "approve". The negative weight on debt is learned, not programmed: training found that debt lowers the odds.',
          ],
        },
        visual: {
          body: [
            'Draw circles for the inputs on the left and one circle on the right. Arrows join them, each with a thickness for its weight. The right-hand circle lights up more brightly the larger its weighted sum.',
            'In 2D, one neuron draws one straight line through the input space and shades confidence on either side of it.',
          ],
          takeaway: 'One neuron can only draw a straight boundary.',
        },
      },
      checks: [
        {
          id: 'nn1-compute',
          kind: 'choice',
          level: 1,
          prompt: 'What does a single neuron compute before its activation function?',
          options: [
            { text: 'A weighted sum of its inputs plus a bias', correct: true, why: 'z = Σ wᵢxᵢ + b. The activation is applied to z.' },
            { text: 'The average of its inputs', why: 'Each input has its own learned weight, so it is a weighted sum, not a plain average.' },
            { text: 'The largest input', why: 'That describes max pooling, not a neuron.' },
          ],
        },
        {
          id: 'nn1-logreg',
          kind: 'choice',
          level: 2,
          prompt: 'One neuron with a sigmoid activation, trained for yes/no classification, is the same model as…',
          options: [
            { text: 'Logistic regression', correct: true, why: 'Weighted sum, sigmoid, cross-entropy loss: identical.' },
            { text: 'k-means', why: 'k-means is unsupervised clustering, a different idea altogether.' },
            { text: 'A deep neural network', why: 'Depth needs several layers of neurons. One neuron is the simplest case.' },
          ],
        },
        {
          id: 'nn1-number',
          kind: 'choice',
          level: 2,
          prompt: 'Inputs (1, 2), weights (0.5, −1), bias 2, ReLU activation. What is the output?',
          options: [
            { text: '0.5', correct: true, why: 'z = 0.5·1 − 1·2 + 2 = 0.5. ReLU(0.5) = 0.5.' },
            { text: '0', why: 'ReLU outputs 0 only when z is negative. Here z = 0.5.' },
            { text: '2.5', why: 'Check the sign: the second weight is −1, so 2 is subtracted.' },
          ],
        },
        {
          id: 'nn1-limit',
          kind: 'choice',
          level: 3,
          prompt: 'Points of class A sit inside a circle and class B surrounds them. Can one neuron separate them?',
          options: [
            { text: 'No. One neuron can only draw a straight boundary', correct: true, why: 'A circle is not a line. You need hidden layers, which come next.' },
            { text: 'Yes, with enough training', why: 'More training cannot change the shape of a single neuron\'s boundary.' },
            { text: 'Yes, if you use ReLU instead of sigmoid', why: 'The activation changes the output curve, not the fact that one neuron splits space with a single line.' },
          ],
        },
      ],
    },
    {
      id: 'why-depth',
      title: 'Why layers and nonlinearity',
      hook: 'Hidden layers with nonlinear activations let a network bend its decision boundary into almost any shape.',
      predict: {
        prompt: 'You stack ten layers of neurons but use no activation functions. What can the network represent?',
        options: ['Anything, given ten layers', 'Only what a single linear layer can', 'Only circles'],
        reveal: 'Only what one linear layer can. A chain of linear functions collapses into a single linear function. Nonlinearity is what makes depth worth having.',
      },
      explain: {
        story: {
          body: [
            'Each hidden neuron draws one straight cut through the space. The next layer combines those cuts: "inside cut 1 and cut 2 and cut 3" makes a triangle, and enough cuts make a circle.',
            'Without a nonlinear activation in between, though, combining lines only ever gives another line. The bend in the activation is what lets the cuts combine into shapes.',
          ],
          takeaway: 'Hidden units draw pieces; nonlinearity lets the network glue them into curves.',
        },
        math: {
          body: [
            'Two linear layers: W₂(W₁x + b₁) + b₂ = (W₂W₁)x + (W₂b₁ + b₂), which is a single linear layer again. So depth without nonlinearity adds nothing.',
            'Insert σ between them, W₂·σ(W₁x + b₁) + b₂, and the network can approximate any continuous function given enough hidden units. That is the universal approximation theorem.',
          ],
          formula: 'linear∘linear = linear\nW₂(W₁x) = (W₂W₁)x\nwith σ: W₂·σ(W₁x + b₁) + b₂  →  curves',
        },
        visual: {
          body: [
            'XOR: class A in the top-left and bottom-right corners, class B in the other two. No single line separates them.',
            'With two hidden units the network draws two lines and keeps the band between them, which solves XOR. With eight it can trace a circle.',
          ],
          takeaway: 'More hidden units, more pieces of boundary.',
        },
        example: {
          body: [
            'In the lab, 0 hidden units leaves you near chance on the circle data: a straight line through a ring. A few hidden units with tanh or ReLU pass 90%. Switch the activation to linear and you drop back to a straight line, however many units you add.',
          ],
        },
      },
      lab: {
        kind: 'lab',
        lab: 'neural-net',
        title: 'Bend the boundary',
        instructions: 'Start with 0 hidden units and train. Then add hidden units and try each activation. Notice what "linear" does no matter how many units you add.',
        goal: 'Train a network that reaches at least 90% accuracy on the circle data.',
        options: { data: 'circle' },
        debrief: 'The circle needed hidden units and a nonlinear activation. Linear layers stacked on linear layers stay a straight line; the activation is what lets depth matter.',
      },
      checks: [
        {
          id: 'nn2-collapse',
          kind: 'choice',
          level: 1,
          prompt: 'Why do neural networks need nonlinear activation functions?',
          options: [
            { text: 'Without them, any number of layers collapses into one linear layer', correct: true, why: 'A composition of linear maps is linear. Nonlinearity is what gives depth its power.' },
            { text: 'They make training faster', why: 'Some activations train better than others, but the essential reason is expressiveness.' },
            { text: 'They keep outputs between 0 and 1', why: 'Only some do (sigmoid). ReLU is unbounded and is the most common choice.' },
          ],
        },
        {
          id: 'nn2-xor',
          kind: 'choice',
          level: 2,
          prompt: 'What is the smallest network that can solve XOR?',
          options: [
            { text: 'One hidden layer with two nonlinear units', correct: true, why: 'Two lines are enough to carve out the band XOR needs.' },
            { text: 'A single neuron', why: 'XOR is not linearly separable, so one neuron cannot do it.' },
            { text: 'Ten hidden layers with linear activations', why: 'Linear layers collapse into one line, which cannot solve XOR.' },
          ],
        },
        {
          id: 'nn2-units',
          kind: 'choice',
          level: 2,
          prompt: 'Adding hidden units to a network generally…',
          options: [
            { text: 'Lets it represent more complex boundaries, and raises the risk of overfitting', correct: true, why: 'More capacity lowers bias and raises variance, the trade-off from the Generalization unit.' },
            { text: 'Always improves test accuracy', why: 'Past a point, extra capacity can memorise noise.' },
            { text: 'Has no effect if the activation is ReLU', why: 'ReLU units add capacity like any other nonlinear unit.' },
          ],
        },
        {
          id: 'nn2-agent',
          kind: 'choice',
          level: 3,
          prompt: 'An agent says: "Accuracy is stuck at 50% on a ring-shaped dataset. I added 20 more layers and nothing changed." What is the first thing to check?',
          options: [
            { text: 'Whether the layers have a nonlinear activation', correct: true, why: 'Stuck at chance on a curved boundary however deep the network is, is the signature of missing nonlinearity.' },
            { text: 'Whether it needs 50 more layers', why: 'If depth changed nothing, more depth will not help either. Something more basic is wrong.' },
            { text: 'Whether the dataset is too large', why: 'Too much data does not cause chance-level accuracy.' },
          ],
        },
      ],
    },
    {
      id: 'backprop',
      title: 'Backpropagation',
      hook: 'Backprop uses the chain rule to work out how much each weight contributed to the error, then nudges every weight at once.',
      explain: {
        story: {
          body: [
            'A restaurant gets a bad review. The manager asks the waiter, who points partly at the kitchen; the head chef points partly at the line cooks, and so on. Each person gets a share of the blame proportional to how much they affected the result.',
            'Backpropagation does that blame assignment for every weight, from the output layer back to the input. Gradient descent then adjusts each weight by its share.',
          ],
          takeaway: 'Forward pass: compute the prediction. Backward pass: share out the blame.',
        },
        math: {
          body: [
            'The loss depends on the output, the output on the last layer, and so on back to the first weights. The chain rule multiplies the local derivatives along that path to get ∂loss/∂w for any weight w.',
            'Backprop does this efficiently by reusing each layer\'s result for the layer before it, so all gradients cost about as much as two forward passes.',
          ],
          formula: '∂L/∂w₁ = ∂L/∂a₂ · ∂a₂/∂a₁ · ∂a₁/∂w₁\nupdate: w ← w − η · ∂L/∂w',
          takeaway: 'Gradients flow backwards as products of local slopes.',
        },
        visual: {
          body: [
            'Picture the network as pipes. In the forward pass, data flows left to right. In the backward pass, an "error signal" flows right to left, splitting at each neuron according to the weights.',
            'If each layer shrinks the signal, say by multiplying by 0.25, then after ten layers almost nothing reaches the start. That is the vanishing gradient: early layers barely learn.',
          ],
          takeaway: 'Deep networks need signals that do not shrink to nothing on the way back.',
        },
        example: {
          body: [
            'The sigmoid\'s slope is at most 0.25. Through 10 sigmoid layers the gradient can shrink by up to 0.25¹⁰, about one in a million.',
            'ReLU has slope 1 for positive inputs, so signals pass through unshrunk. Together with residual connections and normalization, that is a big reason modern networks can be hundreds of layers deep.',
          ],
        },
      },
      checks: [
        {
          id: 'nn3-what',
          kind: 'choice',
          level: 1,
          prompt: 'What does backpropagation compute?',
          options: [
            { text: 'The gradient of the loss with respect to every weight', correct: true, why: 'Gradient descent then uses those gradients to update the weights.' },
            { text: 'The network\'s prediction', why: 'That is the forward pass.' },
            { text: 'The best learning rate', why: 'The learning rate is a hyperparameter you choose; backprop does not set it.' },
          ],
        },
        {
          id: 'nn3-chain',
          kind: 'choice',
          level: 2,
          prompt: 'Which mathematical idea makes backpropagation work?',
          options: [
            { text: 'The chain rule of derivatives', correct: true, why: 'The gradient through a stack of layers is the product of each layer\'s local derivative.' },
            { text: 'Matrix inversion', why: 'Backprop never inverts matrices; it multiplies local derivatives.' },
            { text: 'Random search over weights', why: 'That would be far slower. Backprop computes exact gradients.' },
          ],
        },
        {
          id: 'nn3-vanish',
          kind: 'choice',
          level: 2,
          prompt: 'In a very deep network, the first layers barely change during training. What is the likely cause?',
          options: [
            { text: 'Vanishing gradients: the error signal shrinks as it passes back through many layers', correct: true, why: 'Multiplying many small slopes gives an almost-zero gradient for the early layers.' },
            { text: 'The first layers are already perfect', why: 'Unlikely. Tiny updates are usually a symptom of gradient flow problems.' },
            { text: 'The learning rate is too high', why: 'A high learning rate tends to cause instability, not frozen layers.' },
          ],
        },
        {
          id: 'nn3-fix',
          kind: 'multi',
          level: 3,
          prompt: 'Which choices help gradients reach the early layers of a deep network?',
          options: [
            { text: 'ReLU-style activations instead of sigmoid', correct: true, why: 'ReLU has slope 1 for positive inputs, so the signal does not shrink at every layer.' },
            { text: 'Residual (skip) connections', correct: true, why: 'They give gradients a shortcut path back through the network.' },
            { text: 'Normalization layers', correct: true, why: 'They keep activations in a range where slopes are healthy.' },
            { text: 'Removing the bias terms', why: 'Biases have little to do with gradient flow through depth.' },
          ],
        },
      ],
    },
    {
      id: 'training-in-practice',
      title: 'Reading a training run',
      hook: 'Epochs, batches and loss curves tell you whether training is working, and they are what you will read in an agent\'s logs.',
      explain: {
        story: {
          body: [
            'Training is like studying a deck of flashcards. A batch is the handful you look at before adjusting your understanding. An epoch is one pass through the whole deck.',
            'The loss curve is your practice score over time. You also keep a separate quiz deck, the validation set, and watch that score too. The two curves together tell the story.',
          ],
          takeaway: 'Always read training and validation loss side by side.',
        },
        visual: {
          body: [
            'Healthy: both curves fall and flatten close together. Overfitting: training keeps falling while validation turns upward. Learning rate too high: the loss zig-zags or shoots up. Underfitting: both curves stay flat and high.',
            'A loss that drops to exactly zero very fast is suspicious. It often means leakage or a bug, not a brilliant model.',
          ],
          takeaway: 'The shape of the curves diagnoses the problem.',
        },
        math: {
          body: [
            'With N examples and batch size B, one epoch is N/B update steps. Small batches give noisy gradient estimates and many cheap steps; large batches give smoother estimates and fewer, costlier steps.',
            'Each step moves the weights by −η times the batch gradient. The loss you log per step is noisy; the per-epoch average is the trend to read.',
          ],
          formula: 'steps per epoch = N / B\nN = 50,000, B = 100  →  500 steps per epoch',
        },
        example: {
          body: [
            'An agent\'s log: epoch 1 train 0.69 / val 0.68; epoch 5 train 0.30 / val 0.33; epoch 20 train 0.05 / val 0.61. The best model was around epoch 5.',
            'If the agent ships the epoch-20 weights because "training loss is lowest", you should ask for early stopping on validation loss.',
          ],
        },
      },
      lab: {
        kind: 'lab',
        lab: 'neural-net',
        title: 'Train on XOR',
        instructions: 'XOR has no straight-line answer. Pick hidden units and an activation, train, and watch the loss fall as the boundary bends into shape.',
        goal: 'Train a network that reaches at least 90% accuracy on the XOR data.',
        options: { data: 'xor' },
        debrief: 'You watched loss fall step by step as backprop shared out the blame. Every training log an agent shows you is this same loop, just with more data and more weights.',
      },
      checks: [
        {
          id: 'nn4-epoch',
          kind: 'choice',
          level: 1,
          prompt: 'What is an epoch?',
          options: [
            { text: 'One full pass through the training data', correct: true, why: 'An epoch is made up of many batch-sized update steps.' },
            { text: 'One weight update', why: 'That is one step, computed on one batch.' },
            { text: 'One layer of the network', why: 'Layers are part of the architecture; epochs measure training time.' },
          ],
        },
        {
          id: 'nn4-steps',
          kind: 'choice',
          level: 2,
          prompt: '10,000 training examples, batch size 50. How many update steps is one epoch?',
          options: [
            { text: '200', correct: true, why: '10,000 / 50 = 200.' },
            { text: '50', why: '50 is the batch size, the number of examples per step.' },
            { text: '10,000', why: 'That would be a batch size of 1.' },
          ],
        },
        {
          id: 'nn4-curves',
          kind: 'choice',
          level: 2,
          prompt: 'The training loss jumps up and down wildly and sometimes becomes NaN (not a number). What is the most likely cause?',
          options: [
            { text: 'The learning rate is too high', correct: true, why: 'Steps overshoot the minimum and grow until the numbers blow up.' },
            { text: 'Overfitting', why: 'Overfitting shows a smooth, falling training loss with rising validation loss, not chaos.' },
            { text: 'Too much training data', why: 'More data does not make the loss explode.' },
          ],
        },
        {
          id: 'nn4-log',
          kind: 'choice',
          level: 3,
          prompt: 'Agent log: "Epoch 1: train loss 0.00, val loss 0.00. Done, perfect model." What is your reaction?',
          context: 'Task: predict whether a customer will upgrade, from 40 account features.',
          options: [
            { text: 'Suspect leakage or a bug, such as a feature that encodes the label', correct: true, why: 'Zero loss after one epoch on a real-world problem almost never happens honestly. Look for a feature like "upgrade_date".' },
            { text: 'Ship it. The problem was easy', why: 'Real customer behaviour is noisy. Perfection is a red flag, not a result.' },
            { text: 'Train for more epochs to be sure', why: 'More training cannot reveal a leak. You need to inspect the data and features.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'nn-boss-1',
      kind: 'multi',
      level: 3,
      prompt: 'Review this agent\'s training summary. Select every claim that should worry you.',
      context:
        'Agent report:\n1. Network: 6 hidden layers, no activation functions, to keep it fast.\n2. Final epoch 50: train loss 0.02, val loss 0.85 (val was lowest, 0.31, at epoch 9).\n3. Shipped the epoch-50 weights.\n4. Batch size 64, 300 steps per epoch on 19,200 examples.',
      options: [
        { text: 'Claim 1: hidden layers with no activations', correct: true, why: 'Without nonlinearity the six layers collapse into one linear model.' },
        { text: 'Claim 2: train 0.02 against val 0.85', correct: true, why: 'A huge gap: the model has overfitted since epoch 9.' },
        { text: 'Claim 3: shipping the last epoch', correct: true, why: 'The best generalising weights were at epoch 9. Use early stopping.' },
        { text: 'Claim 4: 300 steps per epoch', why: 'That is consistent: 19,200 / 64 = 300.' },
      ],
    },
    {
      id: 'nn-boss-2',
      kind: 'choice',
      level: 3,
      prompt: 'Why did switching from sigmoid to ReLU help deep networks train?',
      options: [
        { text: 'ReLU\'s slope is 1 for positive inputs, so gradients do not shrink at every layer', correct: true, why: 'Sigmoid slopes are at most 0.25, and multiplying many of them makes the gradients vanish.' },
        { text: 'ReLU outputs probabilities', why: 'ReLU is unbounded and is not a probability. Sigmoid is the one that outputs values between 0 and 1.' },
        { text: 'ReLU removes the need for backpropagation', why: 'Every activation still needs backprop to compute gradients.' },
      ],
    },
    {
      id: 'nn-boss-3',
      kind: 'choice',
      level: 2,
      prompt: 'How does a single neuron relate to a deep network?',
      options: [
        { text: 'A deep network is many neurons in layers, each a weighted sum and activation, trained together with backprop', correct: true, why: 'Same building block, stacked, with gradients flowing through all of it.' },
        { text: 'They are unrelated techniques', why: 'A neuron is the building block of a network.' },
        { text: 'A deep network is one very large neuron', why: 'Width and depth come from many neurons, not one big one.' },
      ],
    },
  ],
};
