import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { deal, type Goal, type Scored } from './logic.ts';

export type Setup = {
  cases: Scored[];
  goal: Goal;
  /** What a real case and the rest are called, and the four counts. */
  words: { real: string; rest: string; caught: string; missed: string; alarms: string; spared: string };
};

const FRAUD = { real: 'fraud', rest: 'honest', caught: 'caught', missed: 'missed', alarms: 'false alarms', spared: 'left alone' };
const SICK = { real: 'sick', rest: 'healthy', caught: 'called back, sick', missed: 'missed', alarms: 'called back, healthy', spared: 'sent home' };

// Read from the highest score down: 1 is a real case. Thirty payments with ten frauds; forty people with
// four sick; forty payments with two frauds.
const PAYMENTS = deal('111110110100100010000000000000');
const SCREEN = deal('1010010000100000000000000000000000000000');
const RARE = deal('0100100000000000000000000000000000000000');

const HOW = 'Low scores sit left, high right. Drag the cut, or tap - and +; cases right of it are flagged. Then press Cut here.';

const level = (id: string, name: string, setup: Setup, goal: string, how: string, hint: string, insight: string): Level<Setup> => ({ id, name, par: 0, fair: 2, goal, how, hint, insight, setup });

const game: GameDef<Setup> = {
  id: 'threshold',
  title: 'Where to cut',
  pitch: 'Slide the cut between flagged and not, for what each case needs.',
  track: 'ml-ai',
  unit: 'evaluation',
  concepts: ['precision-recall', 'choosing-metrics', 'accuracy-lies'],
  minutes: 6,
  counts: ['case from the best cut', 'cases from the best cut'],
  aim: 'Counts the cases between your cut and the nearest best cut. None is perfect.',
  levels: [
    level(
      'catch',
      'Nine in ten',
      { cases: PAYMENTS, goal: { kind: 'catch', share: 0.9 }, words: FRAUD },
      'Classification threshold: 30 payments ordered by a fraud model\'s score, 10 of them fraud. Cut for at least 90% recall, 9 of 10, with the fewest false alarms.',
      HOW,
      'Slide the cut down until the ninth fraud is flagged, and no further: every case past it is one more honest customer accused.',
      'Catching nine of the ten frauds meant accepting four false alarms: recall 90%, precision 69%. The tenth would have cost three more honest customers.',
    ),
    level(
      'spare',
      'Never accuse',
      { cases: PAYMENTS, goal: { kind: 'spare' }, words: FRAUD },
      'Classification threshold: 30 payments ordered by a fraud model\'s score, 10 of them fraud. Cut for 100% precision, no honest customer flagged, catching the most.',
      HOW,
      'Stop the cut just above the highest-scoring honest customer.',
      'The same model, a different cut: no honest customer flagged, and half the frauds walked. Both cuts are right on 25 of 30, so accuracy cannot tell them apart. Precision and recall can.',
    ),
    level(
      'screen',
      'A rare disease',
      { cases: SCREEN, goal: { kind: 'catch', share: 1 }, words: SICK },
      'Classification threshold for a disease screen: 40 people ordered by score, 4 sick. Cut for 100% recall, every sick person called back, with the fewest healthy.',
      HOW,
      'Find the sick person with the lowest score. The cut goes just below them.',
      'Missing no one meant calling back eleven people for four who were sick: precision 36%. For a screen that is the right trade: a false alarm costs one more test, a miss costs a patient.',
    ),
    level(
      'rare',
      'Flag nothing',
      { cases: RARE, goal: { kind: 'f1' }, words: FRAUD },
      'Classification threshold, rare class: 40 payments ordered by fraud score, 2 of them fraud, so flagging nothing is 95% accurate. Find the cut with the best F1.',
      HOW,
      'F1 is nothing until a fraud is caught. Watch it as each case is flagged, and stop where it peaks.',
      'Flagging nothing was right on 38 of 40 and caught no fraud at all. The best F1 flagged five, caught both, and was right on only 37. When one class is rare, accuracy rewards doing nothing.',
    ),
  ],
  lesson: {
    name: 'Precision, recall and the threshold',
    principle:
      'A classifier gives a score, and a threshold turns the score into a decision. Moving it trades misses for false alarms: recall is the share of real cases caught, precision the share of flags that were right. Which one matters is a business decision, and accuracy says little when one class is rare.',
    interview:
      'Ask what each mistake costs before you choose a metric: a screen wants recall, an accusation wants precision, and F1 balances the two when neither cost is known. Check any accuracy against the majority baseline first. Moving the threshold does not change the model, only the decision.',
    code: `// One pass over cases sorted by score, highest first:
// each step flags one more case and updates the counts.
// Returns how many to flag for the best F1.
int bestCut(boolean[] positive) {
  int total = 0;
  for (boolean p : positive) if (p) total++;
  int tp = 0, fp = 0, best = 0;
  double bestF1 = 0;
  for (int k = 0; k < positive.length; k++) {
    if (positive[k]) tp++; else fp++;
    double precision = (double) tp / (tp + fp);
    double recall = (double) tp / total;
    double f1 = tp == 0 ? 0
        : 2 * precision * recall / (precision + recall);
    if (f1 > bestF1) { bestF1 = f1; best = k + 1; }
  }
  return best;
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
