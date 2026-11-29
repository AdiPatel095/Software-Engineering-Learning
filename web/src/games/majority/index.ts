import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';

export type Setup = { /** Nodes in the cluster. */ n: number };

const INSIGHTS: Record<number, string> = {
  3: 'With 2 of 3, no cut leaves two groups of 2, and one node can fail. Ask for all 3 and a single failure stops the cluster.',
  5: 'Two groups of 3 would need six nodes, and there are five: they would have to share one. So 3 of 5 never elects a second leader, and two nodes can fail.',
  7: '4 of 7 survives three failures. That is the pattern: 2f + 1 nodes, a majority of f + 1, f failures survived.',
  4: 'Four nodes need 3, because 2 and 2 would each elect a leader. So four nodes survive one failure, the same as three: the fourth node bought nothing.',
  6: 'Six nodes need 4 and survive two failures, the same as five. That is why clusters come in threes, fives and sevens.',
};

const level = (n: number): Level<Setup> => ({
  id: `n${n}`,
  name: `${n} nodes`,
  par: 0,
  fair: 1,
  goal: `Leader election in a cluster of ${n} nodes: set the quorum, the nodes a group needs to elect a leader. Never allow two leaders, and survive the most failures.`,
  how: 'Pick a number under nodes a group needs to elect a leader, then press Lock in. The network cuts the cluster, then nodes fail.',
  hint: 'Two groups cannot both reach a number that is more than half. Past that, every extra node you ask for is a failure you can no longer afford.',
  insight: INSIGHTS[n],
  setup: { n },
});

const game: GameDef<Setup> = {
  id: 'majority',
  title: 'Majority',
  pitch: 'Say how many nodes it takes to elect a leader, then watch the network try to split you.',
  track: 'system-design',
  unit: 'sd-reliability',
  concepts: ['sd-consensus-quorums'],
  minutes: 5,
  counts: ['penalty', 'penalties'],
  aim: 'Two leaders at once costs 3; each failure short of the best safe rule costs 1. None is best.',
  levels: [3, 5, 7, 4, 6].map(level),
  lesson: {
    name: 'Majority quorums',
    principle:
      'Any two majorities of one cluster share at least one node, and a node votes once, so two groups can never both elect a leader. A cluster of 2f + 1 nodes survives f failures; an even node adds cost and no tolerance. That overlap is the heart of Raft and of every quorum.',
    interview:
      'Say it when you reach for etcd or ZooKeeper: 3 or 5 nodes, because a majority of 2f + 1 survives f failures. Expect the partition follow-up: the minority side cannot elect or commit, so it stalls instead of diverging, and the old leader steps down when it sees a higher term. In a leaderless store the same overlap is W + R > N.',
    code: `// More than half of the whole cluster, counted against its
// full size and never against the nodes that happen to answer.
static int majority(int n) { return n / 2 + 1; }

static int failuresSurvived(int n) { return (n - 1) / 2; }

boolean mayLead(int votes, int clusterSize) {
  return votes >= majority(clusterSize);
}

// n = 3: majority 2, survives 1
// n = 4: majority 3, survives 1   (the fourth node buys nothing)
// n = 5: majority 3, survives 2
// n = 7: majority 4, survives 3
//
// Two groups of majority(n) would need 2 * (n / 2 + 1) > n
// nodes, so they share one, and a node votes once per term.`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;
