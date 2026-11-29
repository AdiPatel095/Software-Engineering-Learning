import type { Unit } from '../../types.ts';

export const gradientDescent: Unit = {
  id: 'gradient-descent',
  title: 'Gradient descent',
  track: 'ml-ai',
  icon: 'GD',
  blurb: 'How models find good parameters: walk downhill on the loss, one step at a time.',
  concepts: [
    {
      id: 'gradients',
      title: 'Which way is downhill?',
      hook: 'The gradient tells you which direction makes the loss rise fastest. Step the opposite way and the loss falls.',
      predict: {
        prompt: 'A model has a billion parameters. How could training possibly find good values for all of them?',
        options: ['Try random values until one works', 'Measure, for every parameter at once, which small nudge lowers the loss, then nudge', 'Solve one giant equation exactly'],
        reveal: 'Random search is hopeless at that scale, and exact solutions rarely exist. The gradient gives a "lower the loss this way" direction for every parameter at once, and training just follows it in small steps.',
      },
      explain: {
        story: {
          body: [
            'You are on a foggy mountainside and want to reach the valley floor. You can\'t see the valley, but you can feel the slope under your feet.',
            'So you feel which way the ground tilts down most steeply, take a step that way, and repeat. That is gradient descent. The ground is the loss, your position is the parameters, and the tilt is the gradient.',
          ],
          takeaway: 'You don\'t need a map of the whole landscape, only the slope where you stand.',
        },
        visual: {
          body: [
            'Plot loss against one weight: a U-shaped curve. At any point, draw the tangent line. Its slope is the gradient.',
            'On the left side the slope is negative, so increasing the weight lowers the loss: move right. On the right side the slope is positive: move left. At the bottom the slope is zero and there is nowhere downhill left.',
          ],
          takeaway: 'Move against the slope. Flat slope = bottom (or a flat spot).',
        },
        math: {
          body: [
            'The gradient ∇L is the vector of partial derivatives: how much the loss changes for a tiny change in each parameter.',
            'Gradient descent updates every parameter by subtracting the gradient, scaled by a learning rate η. Repeat until the gradient is near zero.',
          ],
          formula: '∇L = (∂L/∂w₁, ∂L/∂w₂, …)\nupdate:  θ ← θ − η · ∇L(θ)',
          takeaway: 'Minus sign = downhill. η = how big a step.',
        },
        example: {
          body: [
            'Loss L(w) = (w − 3)². Its slope is 2(w − 3). Start at w = 0: slope = −6. With η = 0.1, the new w = 0 − 0.1·(−6) = 0.6.',
            'At w = 0.6 the slope is −4.8, so the next w is 1.08. Each step is smaller because the slope shrinks as you approach the bottom at w = 3.',
          ],
          takeaway: 'Steps naturally shrink near the minimum, where the slope flattens.',
        },
      },
      lab: {
        kind: 'lab',
        lab: 'gradient-descent',
        title: 'Walk down the bowl',
        instructions: 'Pick a starting point and a learning rate, then press Step and watch the ball follow the slope down.',
        goal: 'Reach within 0.05 of the minimum in 25 steps without diverging.',
        options: { surface: 'bowl', maxSteps: 25 },
        debrief: 'Every training run for every neural network is this loop: compute the slope, step downhill, repeat. The only difference is that the "bowl" has millions of dimensions.',
      },
      checks: [
        {
          id: 'gd1-direction',
          kind: 'choice',
          level: 1,
          prompt: 'The gradient of the loss with respect to a weight is positive. Which way should the weight move?',
          options: [
            { text: 'Decrease it', correct: true, why: 'A positive slope means the loss rises as the weight increases, so step the other way.' },
            { text: 'Increase it', why: 'That climbs uphill and makes the loss worse.' },
            { text: 'Leave it. A positive gradient means it is optimal', why: 'Optimal means a gradient near zero, not positive.' },
          ],
        },
        {
          id: 'gd1-zero',
          kind: 'choice',
          level: 2,
          prompt: 'Training stops changing the weights because the gradient is almost zero everywhere. What does that mean?',
          options: [
            { text: 'You are at a flat spot: possibly the minimum, possibly a plateau or a local dip', correct: true, why: 'Zero slope only says "no downhill direction right here". It doesn\'t guarantee you found the best possible point.' },
            { text: 'The model has definitely found the best possible parameters', why: 'Only for simple bowl-shaped losses. Complex models have many flat spots.' },
            { text: 'The learning rate is too large', why: 'A too-large rate makes the loss jump around or blow up, not settle at zero slope.' },
          ],
        },
        {
          id: 'gd1-step',
          kind: 'choice',
          level: 3,
          prompt: 'L(w) = (w − 5)², so the slope is 2(w − 5). Start at w = 1 with learning rate 0.25. What is w after one step?',
          options: [
            { text: '3', correct: true, why: 'Slope at w = 1 is 2·(−4) = −8. Update: 1 − 0.25·(−8) = 1 + 2 = 3.' },
            { text: '−1', why: 'That adds the gradient instead of subtracting it, which is a step uphill.' },
            { text: '5', why: 'That would need a learning rate of exactly 0.5. With 0.25 you get halfway there.' },
          ],
        },
      ],
    },
    {
      id: 'learning-rate',
      title: 'The learning rate',
      hook: 'Step size decides everything: too small crawls, too big overshoots, much too big explodes.',
      explain: {
        story: {
          body: [
            'Back on the foggy mountain: take baby steps and you will reach the valley, eventually, after days. Take giant leaps and you jump straight over the valley onto the opposite slope, maybe higher than where you started.',
            'The learning rate is your stride length. It is a hyperparameter: you choose it, and training doesn\'t learn it.',
          ],
          takeaway: 'Too small = slow. Too large = bouncing or diverging. Just right = fast and steady.',
        },
        visual: {
          body: [
            'On the U-shaped loss curve, small steps make a long row of tiny dots creeping down one side.',
            'Medium steps hop down quickly and settle. Large steps zig-zag across the bottom. Very large steps land higher on the far wall each time, climbing out of the bowl. That is divergence, and the loss shoots to infinity.',
          ],
          takeaway: 'Watch the path: creeping, settling, zig-zagging, or escaping.',
        },
        math: {
          body: [
            'For L(w) = a·(w − w*)², one step multiplies the distance to the minimum by (1 − 2aη).',
            'If 0 < 2aη < 1, you approach smoothly. Between 1 and 2 you overshoot but still shrink, so you zig-zag inward. Above 2 the distance grows every step and training diverges. Steeper losses (bigger a) need smaller η.',
          ],
          formula: '(w − w*) ← (1 − 2aη) · (w − w*)\nconverges when |1 − 2aη| < 1  ⇔  0 < η < 1/a',
          takeaway: 'The steeper the loss, the smaller the safe learning rate.',
        },
        example: {
          body: [
            'L(w) = w², minimum at 0, start at w = 10. With η = 0.1, each step multiplies w by 0.8: 10, 8, 6.4, … slow but steady.',
            'With η = 0.5, w jumps straight to 0 in one step. With η = 0.9, w multiplies by −0.8: 10, −8, 6.4 (zig-zag). With η = 1.1, it multiplies by −1.2: 10, −12, 14.4. Diverging.',
          ],
          takeaway: 'The same loss, four different behaviours, just from η.',
        },
      },
      lab: {
        kind: 'lab',
        lab: 'gradient-descent',
        title: 'Only 8 steps',
        instructions: 'You only get 8 steps. Too small a rate and you won\'t arrive; too big and you overshoot or blow up. Find a rate that works.',
        goal: 'Reach within 0.05 of the minimum in 8 steps without diverging.',
        options: { surface: 'bowl', maxSteps: 8 },
        debrief: 'In real projects people tune the learning rate first, because nothing else matters if it is wrong. Schedules that start larger and shrink over time get speed early and precision late.',
      },
      checks: [
        {
          id: 'gd2-diverge',
          kind: 'choice',
          level: 1,
          prompt: 'The training loss goes 2.1, 5.8, 40, 9000, NaN. What is the most likely cause?',
          options: [
            { text: 'The learning rate is too high', correct: true, why: 'Each step overshoots further than the last. That is classic divergence.' },
            { text: 'The learning rate is too low', why: 'A too-low rate makes the loss fall slowly. It doesn\'t make it explode.' },
            { text: 'The model has too few parameters', why: 'A small model plateaus at a mediocre loss. It doesn\'t blow up.' },
          ],
        },
        {
          id: 'gd2-slow',
          kind: 'choice',
          level: 2,
          prompt: 'The loss is still decreasing smoothly after 100 epochs, but very slowly, by about 0.1% per epoch. What would you try first?',
          options: [
            { text: 'Increase the learning rate somewhat', correct: true, why: 'A smooth, slow decline is the signature of steps that are too small.' },
            { text: 'Decrease the learning rate', why: 'That would make an already slow descent slower.' },
            { text: 'Stop. Slow decrease means the model is broken', why: 'It is working, just inefficiently. Tuning the rate is the usual fix.' },
          ],
        },
        {
          id: 'gd2-zigzag',
          kind: 'choice',
          level: 3,
          prompt: 'The loss drops fast at first, then bounces up and down around a level, never settling lower. What helps?',
          options: [
            { text: 'Lower the learning rate over time (a schedule)', correct: true, why: 'Big steps found the right region quickly but are too coarse to settle. Shrinking the step size lets it land.' },
            { text: 'Raise the learning rate to escape', why: 'Bigger steps make the bouncing worse.' },
            { text: 'Restart from new random weights with the same rate', why: 'You would end up bouncing in the same way.' },
          ],
        },
      ],
    },
    {
      id: 'local-minima-and-sgd',
      title: 'Bumpy landscapes & mini-batches',
      hook: 'Real losses have dips and noise. Mini-batch gradients are cheaper, noisier, and that noise can actually help.',
      explain: {
        story: {
          body: [
            'Real mountains have hollows: small dips that feel like the bottom from inside. A careful walker who only goes downhill can get stuck in one, far above the real valley.',
            'Now suppose instead of surveying the whole mountain before each step, you glance at a small patch. Your direction is a bit wrong each time, so you wobble. But you move far faster, and the wobble can bump you out of a shallow hollow.',
          ],
          takeaway: 'Noisy, cheap steps beat perfect, expensive ones in practice.',
        },
        visual: {
          body: [
            'Draw a wavy loss curve with a shallow dip on the left and a deeper valley on the right. A ball starting on the left rolls into the shallow dip and stops. That is a local minimum.',
            'Start the ball further right, or use bigger or noisier steps, and it can roll past the dip into the deeper valley. Where you start, and how you step, decide where you end up.',
          ],
          takeaway: 'Start point and step size decide which valley you land in.',
        },
        math: {
          body: [
            'The full gradient averages over all n examples, which is expensive when n is millions. Stochastic gradient descent (SGD) estimates it from a mini-batch B of, say, 32 to 1024 examples.',
            'The estimate is unbiased but noisy. One pass through all the data is an epoch, made of n/|B| steps. Smaller batches give more steps per epoch and more noise; larger batches give smoother but costlier steps.',
          ],
          formula: 'full:  ∇L = (1/n) Σᵢ ∇lossᵢ\nSGD:   ∇L ≈ (1/|B|) Σ_{i∈B} ∇lossᵢ\nsteps per epoch = n / |B|',
          takeaway: 'Mini-batch = cheap, noisy estimate of the true downhill direction.',
        },
        example: {
          body: [
            '1,000,000 images and a batch size of 100 means 10,000 steps per epoch. Full-batch descent would take 1 step per epoch, each costing as much as those 10,000 combined.',
            'Ten epochs of SGD give 100,000 updates. Ten epochs of full-batch give 10. Even though each SGD step is less accurate, the model usually ends up far better trained.',
          ],
          takeaway: 'More, rougher steps usually beat few perfect ones.',
        },
      },
      lab: {
        kind: 'lab',
        lab: 'gradient-descent',
        title: 'Escape the trap',
        instructions: 'This loss has a shallow dip next to the real minimum. Experiment with the starting point and learning rate so the ball ends in the deeper valley.',
        goal: 'Reach within 0.05 of the global minimum in 25 steps without diverging.',
        options: { surface: 'bumpy', maxSteps: 25 },
        debrief: 'Where you start and how boldly you step decide which minimum you find. In very high dimensions true traps are rarer than this 1D picture suggests, but plateaus and saddle points slow training in the same way.',
      },
      checks: [
        {
          id: 'gd3-epoch',
          kind: 'choice',
          level: 1,
          prompt: 'You have 50,000 examples and a batch size of 500. How many update steps are in one epoch?',
          options: [
            { text: '100', correct: true, why: '50,000 / 500 = 100 mini-batches, one step each.' },
            { text: '1', why: 'That is full-batch gradient descent, with one step per pass over the data.' },
            { text: '500', why: '500 is the batch size, the examples per step.' },
          ],
        },
        {
          id: 'gd3-local',
          kind: 'choice',
          level: 2,
          prompt: 'What is a local minimum?',
          options: [
            { text: 'A point lower than everything nearby, but not the lowest point overall', correct: true, why: 'Downhill-only steps can\'t leave it, even though a better solution exists elsewhere.' },
            { text: 'The minimum found on the local machine instead of the cloud', why: '"Local" refers to the shape of the loss surface, not where training ran.' },
            { text: 'The loss on a single mini-batch', why: 'That is a noisy estimate of the loss, not a minimum.' },
          ],
        },
        {
          id: 'gd3-noise',
          kind: 'multi',
          level: 3,
          prompt: 'Select every true statement about mini-batch SGD compared with full-batch gradient descent.',
          options: [
            { text: 'Each step is much cheaper to compute', correct: true, why: 'True. It looks at a small batch instead of the whole dataset.' },
            { text: 'Its gradient noise can help it jump out of shallow minima', correct: true, why: 'True. The wobble acts like a random nudge.' },
            { text: 'It always follows the exact steepest direction', why: 'False. It follows an estimate of that direction from a sample.' },
            { text: 'The training loss curve looks jagged rather than smooth', correct: true, why: 'True. Different batches give slightly different losses, so a jagged curve is normal.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'gd-boss-1',
      kind: 'multi',
      level: 3,
      prompt: 'An agent ran a training job and summarises it below. Select every conclusion that does not follow.',
      context:
        'Agent report:\n1. "Loss went 0.9 → 3.2 → 47 → NaN at lr=1.0, so the model architecture can\'t learn this task."\n2. "At lr=0.0001 the loss fell steadily but slowly. I\'ll try lr=0.001 next."\n3. "The mini-batch loss curve is jagged, so something is wrong with the data loader."\n4. "Gradient is ~0 after epoch 2, so we have found the best possible model."',
      options: [
        { text: 'Claim 1: blaming the architecture for divergence', correct: true, why: 'Exploding loss points first to a too-high learning rate. Retry with a smaller one before blaming the model.' },
        { text: 'Claim 2: raising a too-small learning rate', why: 'This is the sensible next step for a slow, steady decline.' },
        { text: 'Claim 3: a jagged mini-batch curve means a bug', correct: true, why: 'Jagged curves are normal with mini-batches. Judge the trend, or a smoothed curve.' },
        { text: 'Claim 4: zero gradient means the best possible model', correct: true, why: 'Zero gradient means a flat spot, which could be a plateau or a local minimum. Check the loss value and the validation results.' },
      ],
    },
    {
      id: 'gd-boss-2',
      kind: 'choice',
      level: 2,
      prompt: 'Why does training use gradient descent at all, instead of solving for the best parameters directly?',
      options: [
        { text: 'For most models no direct formula exists, and the gradient still says which way to improve', correct: true, why: 'Linear regression has a closed-form solution. Neural networks don\'t, but their gradients are cheap to compute, so stepping is the practical route.' },
        { text: 'Gradient descent always finds the global best answer', why: 'It doesn\'t. On bumpy losses it finds a good local answer.' },
        { text: 'Direct solving is only impossible because computers are slow', why: 'For nonlinear models there is usually no formula at all, however fast the computer.' },
      ],
    },
  ],
};
