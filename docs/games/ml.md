# Games: machine learning (track `ml-ai`)

Build these six. Rules for building are in `web/GAMES.md`. The math already exists and is tested:
`mobile/src/ml/` (linear, descent, logistic, metrics, kmeans, softmax, data, random): import it by relative
path, do not rewrite it. The old interactive labs in `mobile/src/labs/*.tsx` show what each idea needs on
screen; their look is not a starting point. Points on a plane are small beads; draw lines and curves in SVG
inside the well, in `--rod-2` and `--hue`.

Scoring here is "how far from the best": cost is a whole number of beads the result falls short by; par 0.

## `linefit` — "Fit the line" (concepts `fit-a-line`, `loss-functions`; unit `fitting`)
Points on a plane and a line with two handles the player drags (one sets the height, one the tilt). Each
point's miss is drawn as a short rod to the line. Readout: the loss, live. "Keep this line" scores it: cost is
round(10 x (loss / best loss - 1)), capped at 9. Levels: clean points; noisy points; one far outlier under
squared loss (the line is dragged toward it); the same points under absolute loss (it is not). The insight
names which loss the level used and what the outlier did.
Lesson: fitting is choosing the knobs that make one number, the loss, as small as possible; squared loss
punishes big misses hardest, so one outlier can own the line.

## `downhill` — "Downhill in fog" (concepts `gradients`, `learning-rate`, `local-minima-and-sgd`; unit `gradient-descent`)
The loss curve is hidden. A bead stands somewhere on it; all the player can read is the slope under it.
The player sets a step size (slide a bead on a rod) and presses "Step": the bead moves by step x slope
downhill; each step costs 1. The part of the curve the bead has visited is revealed. Solved when the bead
rests within a small distance of the lowest point. Readout: "slope here".
Par by search over step sizes for that curve; fair is 1.5 x par. Levels: a wide bowl (small steps crawl); a
narrow bowl (a big step overshoots and climbs: show it bouncing); a curve with a shallow dip before the deep
one (the bead settles in the wrong dip: the level is solved in the deep one, reached by starting again
elsewhere or a larger step); a noisy slope (each reading is off by a little: steps must shrink near the end).
Lesson: gradient descent only ever knows the slope where it stands; the learning rate decides whether it
crawls, converges or diverges; local minima and noisy gradients are what mini-batches and schedules manage.

## `boundary` — "Draw the line" (concepts `scores-to-probabilities`, `decision-boundaries`; unit `classification`)
Two colors of points. The player turns and shifts a boundary line (two handles). Points on the wrong side go
hot. A third control sets how sharply confidence rises away from the line; a band shows where the model is
unsure. Readout: "points on the wrong side". "Keep it" scores: cost is mistakes beyond the fewest possible.
Levels: cleanly separable; overlapping (some mistakes are unavoidable: par is not zero mistakes); a ring of
one color round the other (no line can do it: the level is solved by pressing "No line can": cost 0).
Lesson: a linear classifier is a line and a score is distance from it; the sigmoid turns distance into a
probability; overlap means even the best line is wrong sometimes, and some shapes need more than a line.

## `threshold` — "Where to cut" (concepts `precision-recall`, `choosing-metrics`, `accuracy-lies`; unit `evaluation`)
Cases on a rod in order of the model's score, colored by what they really are (fraud or not). The player
slides a cut: everything above is flagged. The four counts (caught, missed, false alarms, correctly left
alone) are beads on four short rods; precision, recall and accuracy read live.
Each level states a goal in its own terms: "catch at least 9 in 10 frauds with the fewest false alarms";
"never accuse an honest customer; catch what you can"; a rare disease screen; and a level where 95% of cases
are negative and "flag nothing" scores 95% accuracy: the goal is the best F1, and the insight is the
accuracy trap. Cost is how far the result is from the best cut for that goal, in cases. Par 0.
Lesson: a threshold trades misses for false alarms; precision and recall name the two sides; which matters
is a business decision; accuracy says little when one class is rare.

## `kmeans` — "Gather" (concept `clustering`; unit `unsupervised`)
Points and k center beads. Two presses, alternating: "Assign" colors every point by its nearest center;
"Move" slides every center to the middle of its points. Before starting, the player places the centers by
dragging. Each press costs 1. Solved when a round changes nothing. Readout: "total distance to centers".
Par is the fewest presses from the best starting placement, by search over a grid of placements; fair is
par + 4. Levels: three clear blobs; blobs of different sizes; a start that sticks in a bad arrangement (two
centers in one blob): the result shows the distance against the best possible, and the cost adds how far
short it is. Last level: k is the player's choice (2 to 5), with the distance shown for each: find the elbow.
Lesson: k-means alternates two cheap steps and always settles, but where it settles depends on where it
started, and k is yours to choose.

## `temperature` — "Next word" (concepts `sampling-temperature`, `tokens-next-token`; unit `language-models`)
A sentence being written one token at a time. The candidates for the next token are beads whose size is
their probability. A temperature rod reshapes them live (softmax with temperature, from `mobile/src/ml`).
"Draw" picks one by weight (seeded) and appends it; each draw costs 1.
Levels set a target: write the most likely sentence (turn temperature right down: the largest bead always
wins); get three different continuations in three draws (turn it up); a level where top-p or top-k is the
right tool because the tail holds nonsense tokens (a second control cuts the tail). Cost is draws beyond the
fewest plus 2 for each nonsense token drawn. Use a small fixed table of next-token probabilities.
Readout: "chance of the top word".
Lesson: a language model outputs a distribution over the next token; sampling picks from it; temperature
sharpens or flattens it; top-k and top-p cut the tail. Deterministic for extraction, warmer for writing.
