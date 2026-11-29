import type { Unit } from '../../types.ts';

export const recursionDp: Unit = {
  id: 'cd-dp',
  track: 'coding',
  title: 'Recursion, DP & greedy',
  icon: 'DP',
  blurb: 'Backtracking, 1-D and 2-D dynamic programming, knapsack and subsequence families, and how to tell when greedy is enough.',
  concepts: [
    {
      id: 'cd-backtracking',
      title: 'Backtracking: subsets, permutations, combinations',
      hook: "When the problem says 'return all', you build answers one choice at a time: choose, explore, un-choose, and cut branches that cannot work.",
      minutes: 20,
      explain: {
        story: {
          body: [
            'Exploring a maze with a piece of chalk: at each fork you pick a path and mark it. At a dead end you walk back to the last fork, rub out the mark and try the next path. You never need a map of the whole maze.',
            'Backtracking is that walk over a tree of decisions. The current path is a list you add to before recursing and remove from right after. Every answer is one path from the root.',
            "Recognition cues: 'return all subsets, permutations, combinations, partitions or placements', small input (n around 10 to 20), and constraints you can check as you build. If the question asks only for a count or a minimum, suspect DP instead.",
          ],
          takeaway: 'Choose, explore, un-choose. Prune as early as you can.',
        },
        visual: {
          body: [
            'Draw the decision tree for Subsets of [1, 2, 3]. Each node is the current path, and children only use numbers after the last one chosen (the start index). That rule is what stops [2, 1] from appearing as well as [1, 2].',
            'Every node, not just every leaf, is a subset, which is why the template records the path at the top of each call.',
          ],
          code: `                 []
         /        |       \\
       [1]       [2]      [3]
      /   \\       |
  [1,2]  [1,3]  [2,3]
    |
 [1,2,3]          8 nodes = 2³ subsets`,
          takeaway: 'Start index = combinations. used[] array = permutations.',
        },
        math: {
          body: [
            'Output size drives the cost. Subsets: 2ⁿ results, each copied in O(n), so O(n·2ⁿ). Permutations: n! results, so O(n·n!). Combinations of size k: C(n, k) results, O(k·C(n, k)). Extra space is O(n) for the recursion and the current path, plus the output.',
            'Use the input-size heuristic: n ≤ 10 to 12 allows factorial, n ≤ 20 to 25 allows 2ⁿ. If n is 10⁵, it is not a backtracking problem.',
            'Pruning does not change the worst case, but it cuts real work. Sort candidates so you can break as soon as one exceeds the remaining budget, and skip duplicates with: if (i > start && nums[i] == nums[i - 1]) continue.',
          ],
          formula: 'subsets O(n·2ⁿ)  |  permutations O(n·n!)  |  k-combinations O(k·C(n,k))\nspace: O(n) recursion + output',
          code: `List<List<Integer>> subsets(int[] nums) {
  List<List<Integer>> out = new ArrayList<>();
  backtrack(nums, 0, new ArrayList<>(), out);
  return out;
}

void backtrack(int[] nums, int start, List<Integer> path, List<List<Integer>> out) {
  out.add(new ArrayList<>(path));         // copy: path keeps changing
  for (int i = start; i < nums.length; i++) {
    path.add(nums[i]);                    // choose
    backtrack(nums, i + 1, path, out);    // explore
    path.remove(path.size() - 1);         // un-choose
  }
}`,
        },
        example: {
          body: [
            'Canonical problems: Subsets (start index, record every node), Permutations (loop from 0 every time, skip numbers marked in a used[] array), Combination Sum (reuse allowed, so recurse with i, not i + 1), Word Search (mark the grid cell, recurse into neighbours, restore it).',
            'Combination Sum with candidates [2, 3, 6, 7] and target 7: sort, then at each level try candidates from start. When a candidate exceeds what remains, break, because every later one is bigger too. The answers are [2, 2, 3] and [7].',
            "Common bugs: adding path itself instead of a copy, forgetting to un-choose, passing i + 1 when reuse is allowed (or i when it is not), and skipping duplicates with i > 0 instead of i > start, which wrongly drops [2, 2] from Subsets II.",
          ],
          code: `void combo(int[] c, int start, int remain, List<Integer> path, List<List<Integer>> out) {
  if (remain == 0) { out.add(new ArrayList<>(path)); return; }
  for (int i = start; i < c.length; i++) {
    if (c[i] > remain) break;               // c is sorted: the rest are bigger
    path.add(c[i]);
    combo(c, i, remain - c[i], path, out);  // i, not i + 1: reuse allowed
    path.remove(path.size() - 1);
  }
}`,
          takeaway: 'Where you recurse from (start, i, i + 1) encodes the rules of the problem.',
          task: {
            title: 'Combination sum',
            problem: 'Given sorted, distinct candidate numbers and a target, collect every combination of candidates that adds up to the target. A candidate may be used any number of times.',
            given: 'c = [2, 3, 6, 7], start = 0, remain = 7, path = [], out = []',
            result: 'out holds [[2, 2, 3], [7]]',
          },
        },
      },
      checks: [
        {
          id: 'cd-backtracking-q1',
          kind: 'choice',
          level: 2,
          prompt: 'This subsets code returns a list of 8 lists, but they are all empty. Why?',
          context: `void backtrack(int[] nums, int start, List<Integer> path, List<List<Integer>> out) {
  out.add(path);
  for (int i = start; i < nums.length; i++) {
    path.add(nums[i]);
    backtrack(nums, i + 1, path, out);
    path.remove(path.size() - 1);
  }
}`,
          options: [
            { text: 'It adds a reference to the same path list 8 times, and that list is empty again once backtracking finishes. Add new ArrayList<>(path).', correct: true, why: 'Java collections are passed by reference. You need a snapshot of the path at the moment you record it.' },
            { text: 'The loop should start at 0', why: 'Starting at 0 would produce permutations with repeats, not fix empty results.' },
            { text: 'path.remove should come before the recursive call', why: 'Then the recursion would never see the chosen element. Choose, explore, un-choose is the right order.' },
            { text: 'It should recurse with start + 1', why: 'i + 1 is correct; start + 1 would allow out-of-order duplicates. The empty lists come from the missing copy.' },
          ],
        },
        {
          id: 'cd-backtracking-q2',
          kind: 'choice',
          level: 1,
          prompt: 'Return every way to place n queens on an n × n board so that none attack each other, with n ≤ 9. Which pattern fits?',
          options: [
            { text: 'Backtracking: place one queen per row, pruning columns and diagonals already under attack', correct: true, why: "'Return every placement' plus a small n is the backtracking trigger. Checking attacks as you place is the pruning." },
            { text: 'Dynamic programming', why: 'DP collapses overlapping subproblems into a number. Here you must list every board, and partial boards rarely repeat.' },
            { text: 'Greedy placement in the first safe column', why: 'Greedy commits to choices without undoing them, and the first safe column often leads to a dead end.' },
            { text: 'BFS over boards', why: 'BFS would hold huge numbers of partial boards in memory and gives no advantage, since you want all solutions, not the nearest one.' },
          ],
        },
        {
          id: 'cd-backtracking-q3',
          kind: 'choice',
          level: 2,
          prompt: 'What is the time complexity of the Subsets template for an input of n distinct numbers?',
          options: [
            { text: 'O(n·2ⁿ)', correct: true, why: 'There are 2ⁿ subsets, and copying each one into the output costs up to O(n).' },
            { text: 'O(2ⁿ)', why: 'Close, but it ignores the O(n) copy per subset. Interviewers usually want the copy counted.' },
            { text: 'O(n²)', why: 'The output alone has 2ⁿ entries, so no polynomial bound is possible.' },
            { text: 'O(n!)', why: 'That is permutations. Subsets do not care about order, so there are far fewer.' },
          ],
        },
        {
          id: 'cd-backtracking-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Subsets II: nums = [1, 2, 2] and your output contains [1, 2] twice. What is the standard fix interviewers expect?',
          options: [
            { text: 'Sort nums, then in the loop skip nums[i] when i > start and nums[i] == nums[i − 1]', correct: true, why: 'At one level of the tree, choosing the second 2 creates the same branch as choosing the first. Skipping it at the same level, but not deeper, removes duplicates without losing [2, 2].' },
            { text: 'Put the results in a HashSet of lists', why: 'It works, but you still generate every duplicate and pay to hash each list. Interviewers want duplicates avoided, not filtered.' },
            { text: 'Skip when i > 0 and nums[i] == nums[i − 1]', why: 'That also skips the second 2 when it is chosen deeper in the same path, so [2, 2] and [1, 2, 2] disappear.' },
            { text: 'Remove duplicates from nums first', why: 'Then [2, 2] can never be formed, which is a valid subset of the input.' },
          ],
        },
        {
          id: 'cd-backtracking-q5',
          kind: 'choice',
          level: 3,
          prompt: "Combination Sum is correct but slow on a large target. The interviewer asks: 'Can you prune?' Best answer?",
          options: [
            { text: 'Sort the candidates once, then break out of the loop as soon as a candidate exceeds the remaining target', correct: true, why: 'Sorted order means every later candidate is also too big, so the whole rest of that level is cut. One line, a large saving.' },
            { text: 'Memoize every (start, remain) pair', why: 'That helps if you only need a count. When you must list every combination, the output itself is the cost.' },
            { text: 'Switch to BFS', why: 'BFS explores the same tree and stores more of it at once. It does not prune anything.' },
            { text: "Use 'continue' instead of 'break' when a candidate is too big", why: 'continue still checks every later, larger candidate. break is the pruning.' },
          ],
        },
      ],
    },
    {
      id: 'cd-dp-1d',
      title: '1-D DP: recursion, then memo, then table',
      hook: 'Dynamic programming is recursion that writes down answers it has already computed; you find it by defining the state in words and the choice at each step.',
      minutes: 25,
      predict: {
        prompt: 'Climbing Stairs: you climb 1 or 2 steps at a time. How many distinct ways are there to climb 5 stairs?',
        options: ['5', '8', '10'],
        reveal: 'Eight. Your last move was either a 1-step or a 2-step, so ways(n) = ways(n − 1) + ways(n − 2): 1, 2, 3, 5, 8. Splitting on the last choice is the core DP move.',
      },
      explain: {
        story: {
          body: [
            'A plain recursive solution often solves the same small problem again and again, like a student who redoes 7 × 8 from scratch every time it appears. DP is keeping a notebook: solve each subproblem once, write it down, and look it up next time.',
            "The recipe is always the same. One: define the state in words ('dp[i] = the most money from houses i to the end'). Two: write the recurrence from the choice you make ('rob house i and jump to i + 2, or skip to i + 1'). Three: base cases. Four: an order that computes dependencies first.",
            "Recognition cues: 'number of ways', 'minimum or maximum cost', 'can you reach or form', where choices at one step affect what is possible later and the same subproblems recur.",
          ],
          takeaway: 'State in words, recurrence from the choice, base cases, then order.',
        },
        visual: {
          body: [
            'Draw the call tree of fib(5). fib(3) appears twice and fib(2) three times, and the tree roughly doubles at each level. That repeated work is what memoization removes.',
            'With a memo the tree collapses into a single chain, fib(5) → fib(4) → … → fib(1), because every repeat is a lookup. A bottom-up table is the same chain computed from the small end, left to right.',
          ],
          code: `fib(5)
├─ fib(4)
│  ├─ fib(3)
│  │  ├─ fib(2)
│  │  └─ fib(1)
│  └─ fib(2)          <- repeat
└─ fib(3)             <- whole subtree repeats
   ├─ fib(2)
   └─ fib(1)
table: dp[0..5] = 0 1 1 2 3 5   (each cell reads two to its left)`,
          takeaway: 'Repeated subtrees mean memoize. Then flip it into a table.',
        },
        math: {
          body: [
            'DP cost = number of states × cost per transition. Climbing Stairs: n states × O(1) = O(n). Coin Change: (amount + 1) states × (number of coins) = O(amount·coins). Word Break: n + 1 states × up to n split points, each with a substring lookup.',
            'Naive recursive Fibonacci is exponential, about O(1.618ⁿ), usually stated as O(2ⁿ). With a memo it is O(n) time and O(n) space. If each state only reads the previous two, keep two variables and the space drops to O(1).',
            'Top-down (memo) computes only the states you actually reach and is easy to derive from the recursion, but it can overflow the stack for large n. Bottom-up (table) has no recursion and makes space optimisation obvious.',
          ],
          formula: 'DP time = (# states) × (work per state)\nfib: naive O(2ⁿ) → memo O(n) → two variables O(1) space',
          code: `// Top-down: best(i) = most money from houses i..n-1
int rob(int[] a, int i, Integer[] memo) {
  if (i >= a.length) return 0;
  if (memo[i] != null) return memo[i];
  int take = a[i] + rob(a, i + 2, memo);    // rob i, skip its neighbour
  int skip = rob(a, i + 1, memo);
  return memo[i] = Math.max(take, skip);
}

// Bottom-up, O(1) space: only best(i+1) and best(i+2) are needed
int robIter(int[] a) {
  int next1 = 0, next2 = 0;
  for (int i = a.length - 1; i >= 0; i--) {
    int cur = Math.max(a[i] + next2, next1);
    next2 = next1;
    next1 = cur;
  }
  return next1;
}`,
        },
        example: {
          body: [
            'Canonical problems: Climbing Stairs, House Robber (take or skip), Coin Change (fewest coins), Word Break (can the string be split into dictionary words: dp[i] is true if some j < i has dp[j] true and s[j..i) in the dictionary).',
            'Coin Change with coins [1, 3, 4] and amount 6. State: dp[x] = fewest coins that make x. Recurrence: dp[x] = 1 + min over coins c ≤ x of dp[x − c]. The table is 0, 1, 2, 1, 1, 2, 2, so the answer is 2 (3 + 3). Greedy would take 4 + 1 + 1, which is 3 coins.',
            'Common bugs: filling with Integer.MAX_VALUE and then adding 1 (it overflows to a negative number), off-by-one table sizes (you need amount + 1 cells), and returning the sentinel instead of −1 when the amount is unreachable.',
          ],
          code: `int coinChange(int[] coins, int amount) {
  int[] dp = new int[amount + 1];         // dp[x] = fewest coins to make x
  Arrays.fill(dp, amount + 1);            // "infinity" that cannot overflow
  dp[0] = 0;
  for (int x = 1; x <= amount; x++)
    for (int c : coins)
      if (c <= x) dp[x] = Math.min(dp[x], dp[x - c] + 1);
  return dp[amount] > amount ? -1 : dp[amount];
}`,
          takeaway: 'Use amount + 1 as infinity: no coin count can exceed amount.',
          task: {
            title: 'Coin change',
            problem: 'Given coin values and an amount, return the fewest coins that add up to the amount, using each coin as often as needed, or -1 if the amount cannot be made.',
            given: 'coins = [1, 3, 4], amount = 6',
            result: '2 (3 + 3)',
          },
        },
      },
      checks: [
        {
          id: 'cd-dp-1d-q1',
          kind: 'choice',
          level: 1,
          prompt: "Decode Ways: '1' maps to A through '26' to Z. Count the ways to decode a digit string such as '226'. Which pattern fits?",
          options: [
            { text: "1-D DP: dp[i] = ways to decode the first i digits, adding dp[i − 1] for a valid single digit and dp[i − 2] for a valid pair", correct: true, why: "'Count the ways' with a choice at each step (take one digit or two) that reuses smaller answers is classic 1-D DP." },
            { text: 'Backtracking that lists every decoding', why: 'That works for tiny inputs, but the count grows exponentially. You only need the number, so DP collapses the repeats.' },
            { text: 'Greedy: always take two digits when possible', why: "Greedy picks one decoding. The question counts all of them." },
            { text: 'Sliding window', why: 'A window tracks one contiguous range with a property. Here you are combining answers to prefixes.' },
          ],
        },
        {
          id: 'cd-dp-1d-q2',
          kind: 'choice',
          level: 2,
          prompt: 'What is the time complexity of this function, and what changes with a memo?',
          context: `int fib(int n) {
  if (n < 2) return n;
  return fib(n - 1) + fib(n - 2);
}`,
          options: [
            { text: 'Exponential, about O(2ⁿ); with a memo it becomes O(n) time and O(n) space', correct: true, why: 'Each call branches twice and subproblems repeat massively. A memo makes each of the n states computed once.' },
            { text: 'O(n), because it only counts down to 0', why: "It counts down along many branches at once. The call tree, not a single path, is what costs." },
            { text: 'O(n²)', why: 'The number of calls roughly multiplies by 1.6 with each extra n. That is exponential, not polynomial.' },
            { text: 'O(log n)', why: 'Nothing is halved. O(log n) Fibonacci exists (matrix power), but not with this code.' },
          ],
        },
        {
          id: 'cd-dp-1d-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug. With coins = [2] and amount = 3, this returns a large negative number instead of −1.',
          context: `int[] dp = new int[amount + 1];
Arrays.fill(dp, Integer.MAX_VALUE);
dp[0] = 0;
for (int x = 1; x <= amount; x++)
  for (int c : coins)
    if (c <= x) dp[x] = Math.min(dp[x], dp[x - c] + 1);
return dp[amount] == Integer.MAX_VALUE ? -1 : dp[amount];`,
          options: [
            { text: 'dp[x − c] can be MAX_VALUE, and MAX_VALUE + 1 overflows to MIN_VALUE, which then wins the min', correct: true, why: 'dp[1] is unreachable (MAX_VALUE), so dp[3] = min(MAX, dp[1] + 1) overflows. Use amount + 1 as infinity, or skip unreachable dp[x − c].' },
            { text: 'The outer loop should start at 0', why: 'dp[0] is the base case and is already set. Starting at 0 changes nothing.' },
            { text: 'The loops must be swapped', why: 'For fewest coins, either loop order gives the same answer. The bug is the overflow.' },
            { text: 'The array should have size amount', why: 'You need indices 0 through amount, so amount + 1 cells is right.' },
          ],
        },
        {
          id: 'cd-dp-1d-q4',
          kind: 'choice',
          level: 3,
          prompt: "You propose DP for Coin Change. The interviewer pushes back: 'Why not just greedily take the largest coin each time?' Best reply?",
          options: [
            { text: 'Greedy fails for arbitrary coins: with [1, 3, 4] and amount 6 it takes 4 + 1 + 1 (3 coins), while 3 + 3 uses 2. A choice now changes what is optimal later, so I need DP.', correct: true, why: 'A concrete small counterexample is the strongest possible answer. It shows you tested the idea instead of just asserting DP.' },
            { text: 'Greedy is always wrong for optimisation problems', why: 'False. Greedy is optimal for many problems, such as interval scheduling, and for standard coin systems like US coins.' },
            { text: 'Greedy is too slow', why: 'Greedy is faster. The problem is that it gives wrong answers.' },
            { text: 'DP is what this problem is tagged as', why: "Tags are not an argument. The interviewer wants to hear why greedy breaks." },
          ],
        },
        {
          id: 'cd-dp-1d-q5',
          kind: 'multi',
          level: 3,
          prompt: 'Top-down memoization versus bottom-up tabulation. Select all that are true.',
          options: [
            { text: 'Top-down is usually the fastest to derive from a brute-force recursion', correct: true, why: 'Add a memo check at the top and a store at the return. That is why "recursion, then memo, then table" is the recommended path in interviews.' },
            { text: 'Top-down can overflow the Java stack when the recursion is very deep, such as n = 10⁵', correct: true, why: 'Each pending state is a frame. Bottom-up loops have no such limit.' },
            { text: 'Bottom-up makes it easier to see that only the last few rows or values are needed, enabling O(1) or O(n) space', correct: true, why: 'When you see the loop read only dp[i − 1] and dp[i − 2], you can keep two variables.' },
            { text: 'Bottom-up always has a better time complexity than top-down', why: 'Both compute each state once, so the complexity is the same. Constants differ, and top-down may skip unreachable states.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'cd-dp-1d-r1',
          prompt: 'Walk me through how you would solve Coin Change, from brute force to your final solution.',
          seconds: 150,
          outline: [
            'Clarify: fewest coins, unlimited supply, return −1 if impossible, amount 0 returns 0',
            'Brute force: try every coin as the last one and recurse on amount − coin; exponential',
            'Spot the overlap: the same remaining amount is reached many ways, so memoize on amount',
            'State and recurrence: dp[x] = 1 + min dp[x − c] over coins c ≤ x, dp[0] = 0',
            'Bottom-up table, amount + 1 as infinity, return −1 if unreachable',
            'Complexity O(amount × coins) time, O(amount) space; why greedy fails with a counterexample',
          ],
          model: "First I'd confirm: we want the fewest coins, each denomination can be used any number of times, and we return minus one if the amount can't be made. The brute force is: for the last coin I use, try every denomination, recurse on the amount minus that coin, and take the best plus one. That's correct but exponential, because the same remaining amount, say 5, gets reached through lots of different coin sequences. So I'd memoize on the remaining amount. That gives me the state directly: dp of x is the fewest coins that make x, with dp of 0 equal to 0, and dp of x equal to one plus the minimum of dp of x minus c over every coin c that fits. Then I'd flip it bottom-up: an array of size amount plus one, filled with amount plus one as infinity, because you can never need more coins than the amount itself, and that avoids overflow if I'd used Integer.MAX_VALUE. Fill x from 1 up to amount, and at the end return minus one if the cell is still infinity. That's O(amount times number of coins) time and O(amount) space. And just to address greedy up front: with coins 1, 3 and 4 and amount 6, greedy takes 4, 1, 1, three coins, but 3 plus 3 is two, so greedy doesn't work for arbitrary denominations.",
          pitfalls: [
            'Jumping straight to the table without saying what dp[x] means',
            'Using Integer.MAX_VALUE as infinity and overflowing on + 1',
            'Not stating complexity, or calling it O(amount) and forgetting the coins factor',
          ],
          followUps: [
            'Now count the number of ways instead (Coin Change II). Does loop order matter?',
            'Can you reconstruct which coins were used?',
            'What if each coin can be used at most once?',
          ],
        },
      ],
    },
    {
      id: 'cd-dp-2d',
      title: '2-D DP: strings and grids',
      hook: 'With two strings or a grid, the state is a pair (i, j), and each cell of the table answers the problem for two prefixes or one sub-grid.',
      minutes: 25,
      explain: {
        story: {
          body: [
            "Comparing two strings is like aligning two DNA strands. You decide, character by character, whether the current letters match, or which string should skip a letter. Each decision only depends on what you decided for shorter prefixes.",
            'So the state is (how much of string A, how much of string B), and the table has a row per prefix of A and a column per prefix of B. Grids work the same way, with (row, column) as the state.',
            "Recognition cues: two strings and 'longest common', 'minimum edits', 'is one a subsequence or interleaving of the other'; or a grid with 'number of paths' or 'minimum path sum' where you only move right or down.",
          ],
          takeaway: 'Two inputs, two indices: dp[i][j] answers the problem for prefixes of length i and j.',
        },
        visual: {
          body: [
            "Draw the LCS table for A = 'ace' (rows) and B = 'abcde' (columns), with an extra empty row and column of zeros for the empty prefixes.",
            'When the letters match, copy the diagonal and add one. When they differ, take the larger of the cell above and the cell to the left. The answer is the bottom-right cell.',
          ],
          code: `       ""  a  b  c  d  e
  ""    0  0  0  0  0  0
  a     0  1  1  1  1  1
  c     0  1  1  2  2  2
  e     0  1  1  2  2  3   <- LCS("ace", "abcde") = 3
match: dp[i-1][j-1] + 1      no match: max(up, left)`,
          takeaway: 'Diagonal on a match, best of up or left otherwise.',
        },
        math: {
          body: [
            'LCS: dp[i][j] = dp[i − 1][j − 1] + 1 if a[i − 1] == b[j − 1], else max(dp[i − 1][j], dp[i][j − 1]). Edit distance: on a match dp[i − 1][j − 1]; otherwise 1 + min(replace dp[i − 1][j − 1], delete dp[i − 1][j], insert dp[i][j − 1]), with dp[i][0] = i and dp[0][j] = j.',
            'Unique Paths: dp[r][c] = dp[r − 1][c] + dp[r][c − 1], with the first row and column set to 1. With obstacles, an obstacle cell is 0, and so is every cell in the first row or column past it.',
            'Time and space are O(m·n). Each row reads only the previous row, so you can keep two rows (or one row plus a saved diagonal value) and cut space to O(min(m, n)).',
          ],
          formula: 'LCS:  match → dp[i−1][j−1] + 1;  else max(dp[i−1][j], dp[i][j−1])\nEdit: match → dp[i−1][j−1];  else 1 + min(dp[i−1][j−1], dp[i−1][j], dp[i][j−1])\ntime O(m·n), space O(m·n) → O(min(m, n)) with rolling rows',
          code: `int lcs(String a, String b) {
  int m = a.length(), n = b.length();
  int[][] dp = new int[m + 1][n + 1];        // dp[i][j]: LCS of a[0..i), b[0..j)
  for (int i = 1; i <= m; i++) {
    for (int j = 1; j <= n; j++) {
      if (a.charAt(i - 1) == b.charAt(j - 1)) dp[i][j] = dp[i - 1][j - 1] + 1;
      else dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[m][n];
}`,
        },
        example: {
          body: [
            "Canonical problems: Unique Paths (grid, sum of up and left), Longest Common Subsequence, Edit Distance. Edit Distance from 'horse' to 'ros' is 3: replace h with r (rorse), delete r (rose), delete e (ros).",
            'The extra row and column are what make the code clean. Row 0 means "empty prefix of A", so dp[0][j] = j insertions and dp[i][0] = i deletions, and the loops can start at 1 with no special cases.',
            'Common bugs: indexing the strings with i and j instead of i − 1 and j − 1 (the table is shifted by one), forgetting the base row and column for edit distance, and overwriting a value you still need when rolling to one row.',
          ],
          code: `int minDistance(String a, String b) {
  int m = a.length(), n = b.length();
  int[][] dp = new int[m + 1][n + 1];        // dp[i][j]: edits a[0..i) -> b[0..j)
  for (int i = 0; i <= m; i++) dp[i][0] = i; // delete everything
  for (int j = 0; j <= n; j++) dp[0][j] = j; // insert everything
  for (int i = 1; i <= m; i++)
    for (int j = 1; j <= n; j++)
      if (a.charAt(i - 1) == b.charAt(j - 1)) dp[i][j] = dp[i - 1][j - 1];
      else dp[i][j] = 1 + Math.min(dp[i - 1][j - 1],             // replace
                          Math.min(dp[i - 1][j], dp[i][j - 1]));  // delete, insert
  return dp[m][n];
}`,
          takeaway: 'Pad the table by one so the empty prefix is a real row.',
          task: {
            title: 'Edit distance',
            problem: 'Given two strings, return the fewest single-character inserts, deletes and replacements that turn the first into the second.',
            given: 'a = "horse", b = "ros"',
            result: '3',
          },
        },
      },
      checks: [
        {
          id: 'cd-dp-2d-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Find the minimum number of single-character insertions, deletions and substitutions to turn one word into another. Which pattern fits?',
          options: [
            { text: '2-D DP over prefixes of both words (Edit Distance)', correct: true, why: 'Two strings plus "minimum edits" is the textbook 2-D string DP trigger.' },
            { text: 'Two pointers moving through both words', why: 'Two pointers commit to one alignment. Choosing between insert, delete and replace at each step needs every combination of prefixes.' },
            { text: 'Backtracking over every edit sequence', why: 'Correct but exponential. The same pair of prefixes is reached many times, which is what DP removes.' },
            { text: 'Sort both words and compare', why: 'Sorting destroys order, and edits depend on order.' },
          ],
        },
        {
          id: 'cd-dp-2d-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug in this LCS loop.',
          context: `int[][] dp = new int[m + 1][n + 1];
for (int i = 1; i <= m; i++)
  for (int j = 1; j <= n; j++)
    if (a.charAt(i) == b.charAt(j)) dp[i][j] = dp[i - 1][j - 1] + 1;
    else dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);`,
          options: [
            { text: 'The table is shifted by one, so it must compare a.charAt(i − 1) and b.charAt(j − 1); as written it skips the first letters and throws at i = m', correct: true, why: 'Row i means "the first i characters", whose last character is at index i − 1. This off-by-one is the most common 2-D DP bug.' },
            { text: 'The table should be m × n', why: 'The extra row and column hold the empty-prefix base case. Shrinking it forces special cases.' },
            { text: 'On a mismatch it should take min, not max', why: "LCS is the longest, so max is right. Min belongs to edit distance's mismatch case." },
            { text: 'The loops should run backwards', why: 'Each cell reads up, left and diagonal, all already filled when going forwards.' },
          ],
        },
        {
          id: 'cd-dp-2d-q3',
          kind: 'choice',
          level: 2,
          prompt: 'What are the time and space of the LCS table solution for strings of lengths m and n?',
          options: [
            { text: 'O(m·n) time and O(m·n) space, reducible to O(min(m, n)) space by keeping only the previous row', correct: true, why: 'There are (m + 1)(n + 1) cells, each O(1). Each row depends only on the row above, so two rows suffice.' },
            { text: 'O(m + n) time', why: 'That would mean touching each character a constant number of times, but every pair of prefixes is a state.' },
            { text: 'O(2^(m + n)) time', why: 'That is the brute force over subsequences. The table removes it.' },
            { text: 'O(m·n) time and O(1) space', why: 'You need at least one row of previous answers to compute the next.' },
          ],
        },
        {
          id: 'cd-dp-2d-q4',
          kind: 'choice',
          level: 3,
          prompt: "The interviewer says: 'Both strings are 20,000 characters.' What is the concern with your full m × n int table, and what do you do?",
          options: [
            { text: 'The table is 4 × 10⁸ ints, about 1.6 GB; keep only the previous row (plus the diagonal value) for O(n) space, while time stays O(m·n)', correct: true, why: 'Doing the arithmetic out loud is the signal. Space is the problem; rolling rows fixes it without changing the recurrence.' },
            { text: 'Nothing; DP is efficient', why: 'DP is efficient relative to brute force, but 1.6 GB will not fit in a typical heap.' },
            { text: 'Switch to recursion with memoization to save memory', why: 'A memo still stores every state, plus a deep call stack. It uses more memory, not less.' },
            { text: 'Use a HashMap instead of an array', why: 'A HashMap of 4 × 10⁸ entries is many times larger than the array.' },
          ],
        },
        {
          id: 'cd-dp-2d-q5',
          kind: 'multi',
          level: 3,
          prompt: 'Unique Paths II: some cells are obstacles. Select everything that is true of the correct DP.',
          options: [
            { text: 'An obstacle cell gets dp = 0', correct: true, why: 'No path can pass through it, so it contributes nothing to its neighbours.' },
            { text: 'In the first row, every cell after an obstacle is also 0', correct: true, why: 'In the first row you can only arrive from the left, so one obstacle blocks everything after it. The same holds for the first column.' },
            { text: 'If the start cell is an obstacle, the answer is 0', correct: true, why: 'A classic hidden test. dp[0][0] must be 0, not 1, in that case.' },
            { text: 'You need BFS because obstacles make it a graph problem', why: 'Moves are still only right and down, so the grid is acyclic and the DP order works.' },
          ],
        },
      ],
    },
    {
      id: 'cd-dp-knapsack',
      title: 'Knapsack and subsequence DP',
      hook: 'Pick items under a budget (knapsack) or build the best chain ending at each element (subsequence): two families that cover most medium DP problems.',
      minutes: 25,
      explain: {
        story: {
          body: [
            "Packing a carry-on with a weight limit: for each item you either take it or leave it, and the only thing that matters for the rest of the packing is how much room is left. So the state is 'items considered so far, capacity used'.",
            "Subsequence problems use a different state: 'the best answer that ends exactly at element i'. For Longest Increasing Subsequence, each element asks every earlier smaller element how long its chain is and extends the longest one.",
            "Recognition cues: 'choose a subset that sums to', 'partition into two equal halves', 'assign + or − to reach a target' (knapsack); 'longest increasing', 'longest chain', 'number of subsequences' (subsequence DP).",
          ],
          takeaway: 'Knapsack: state = budget left. Subsequence: state = best ending at i.',
        },
        visual: {
          body: [
            'For a 0/1 knapsack in one array, draw dp[0..target] as a row of booleans and sweep each item from right to left. Going right to left means dp[s − x] still holds the value from before this item, so each item is used at most once.',
            'Going left to right instead lets the same item feed itself: dp[x] becomes true, then dp[2x] reads it in the same pass. That is the unbounded knapsack, correct for Coin Change but wrong here.',
          ],
          code: `nums = [1, 2, 5], target 4, start dp = T F F F F
item 1, right to left:  T T F F F      (only dp[1])
item 1, left to right:  T T T T T      (1 reused: 1+1, 1+1+1, ...) WRONG
item 2, right to left:  T T T T F      (2, 1+2)
item 5: too big.  dp[4] = false: correct, no subset sums to 4`,
          takeaway: '0/1 = loop capacity backwards. Unbounded = forwards.',
        },
        math: {
          body: [
            '0/1 knapsack over n items and capacity W runs in O(n·W) time and O(W) space with a 1-D array. That is pseudo-polynomial: polynomial in the value W, but exponential in the number of bits needed to write W.',
            "Counting instead of deciding: replace dp[s] = dp[s] || dp[s − x] with dp[s] += dp[s − x]. Loop order then matters: items outside and sums inside counts combinations (Coin Change II); sums outside and items inside counts ordered sequences (Combination Sum IV).",
            'LIS: dp[i] = 1 + max dp[j] over j < i with a[j] < a[i], O(n²). The answer is the maximum over all i, not dp[n − 1]. An O(n log n) version keeps the smallest tail of an increasing run of each length and binary searches it.',
          ],
          formula: '0/1 knapsack: O(n·W) time, O(W) space (capacity loop backwards)\ncount ways: dp[s] += dp[s − x]\nLIS: O(n²) DP, O(n log n) with tails + binary search',
          code: `boolean canPartition(int[] nums) {
  int total = 0;
  for (int x : nums) total += x;
  if (total % 2 == 1) return false;
  int target = total / 2;
  boolean[] dp = new boolean[target + 1];   // dp[s]: some subset sums to s
  dp[0] = true;
  for (int x : nums)
    for (int s = target; s >= x; s--)       // backwards: each item once
      dp[s] = dp[s] || dp[s - x];
  return dp[target];
}`,
        },
        example: {
          body: [
            'Canonical problems: Partition Equal Subset Sum ([1, 5, 11, 5] is true: 11 = 1 + 5 + 5), Target Sum, Longest Increasing Subsequence ([10, 9, 2, 5, 3, 7, 101, 18] gives 4, for example 2, 3, 7, 18).',
            'Target Sum looks like backtracking over + and − signs, but it reduces to knapsack. If P is the sum of the plus group and N of the minus group, P − N = target and P + N = total, so P = (total + target) / 2. Count subsets that sum to P; if total + target is odd or |target| > total, the answer is 0.',
            'Common bugs: sweeping capacity forwards in a 0/1 problem, returning dp[n − 1] for LIS, and missing the parity and range checks in Target Sum.',
          ],
          code: `int lengthOfLIS(int[] a) {
  int[] dp = new int[a.length];         // dp[i] = LIS ending exactly at i
  int best = 0;
  for (int i = 0; i < a.length; i++) {
    dp[i] = 1;
    for (int j = 0; j < i; j++)
      if (a[j] < a[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
    best = Math.max(best, dp[i]);        // answer is the max, not dp[n-1]
  }
  return best;
}`,
          takeaway: 'Reduce sign or partition problems to "subset with sum S".',
          task: {
            title: 'Longest increasing subsequence',
            problem: 'Given an array of integers, return the length of the longest subsequence whose values strictly increase from left to right.',
            given: 'a = [10, 9, 2, 5, 3, 7, 101, 18]',
            result: '4 (for example 2, 3, 7, 18)',
          },
        },
      },
      checks: [
        {
          id: 'cd-dp-knapsack-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Can you pick a subset of these numbers, each used at most once, that sums to exactly T? Which family is this?',
          options: [
            { text: '0/1 knapsack (subset sum) DP', correct: true, why: 'Take-or-skip each item under a sum budget, each used once, is the definition of 0/1 knapsack.' },
            { text: 'Unbounded knapsack', why: 'Unbounded allows reusing an item, which "at most once" rules out.' },
            { text: 'Sliding window', why: 'A window needs a contiguous range. A subset can pick any elements.' },
            { text: 'Greedy: take the largest numbers that fit', why: 'Greedy fails easily: with [3, 3, 4] and T = 6 it takes 4 and gets stuck.' },
          ],
        },
        {
          id: 'cd-dp-knapsack-q2',
          kind: 'choice',
          level: 2,
          prompt: 'This returns true for nums = [1, 2, 5] (target 4), but no subset sums to 4. Why?',
          context: `for (int x : nums)
  for (int s = x; s <= target; s++)
    dp[s] = dp[s] || dp[s - x];`,
          options: [
            { text: 'The capacity loop runs forwards, so dp[s − x] may already include x from this same pass, letting an item be reused', correct: true, why: 'With x = 1, dp[1] becomes true, then dp[2] reads dp[1], and so on, reaching 4 with 1 + 1 + 1 + 1. Run s from target down to x.' },
            { text: 'dp[0] should be false', why: 'The empty subset sums to 0, so dp[0] = true is the right base case.' },
            { text: 'It should use && instead of ||', why: 'A sum is reachable if it was already reachable or becomes reachable with x. That is OR.' },
            { text: 'The outer loop should be over sums', why: 'Swapping loops changes counting order, but the reuse comes from sweeping forwards.' },
          ],
        },
        {
          id: 'cd-dp-knapsack-q3',
          kind: 'choice',
          level: 3,
          prompt: "You say Partition Equal Subset Sum is O(n·target). The interviewer asks: 'So it's polynomial time?' Best answer?",
          options: [
            { text: "Pseudo-polynomial: it is polynomial in the numeric value of target, but exponential in the number of bits used to write it, so huge values would make it slow", correct: true, why: 'This distinction is exactly what the follow-up probes. Subset sum is NP-complete; the DP is fast only when the values are small.' },
            { text: 'Yes, it is fully polynomial', why: 'Input size is measured in bits. Doubling the number of digits in target squares the work, which is not polynomial.' },
            { text: "No, it's exponential, so DP is the wrong approach", why: 'With the stated constraints (sums in the thousands) the DP is fast. It is the right approach here.' },
            { text: "It's O(n log n)", why: 'Nothing in the DP sorts or halves. The table has n·target cells of work.' },
          ],
        },
        {
          id: 'cd-dp-knapsack-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Both snippets count ways to reach amount with dp[0] = 1. Which counts combinations (order does not matter, as in Coin Change II)?',
          context: `// A
for (int c : coins)
  for (int s = c; s <= amount; s++) dp[s] += dp[s - c];

// B
for (int s = 1; s <= amount; s++)
  for (int c : coins) if (c <= s) dp[s] += dp[s - c];`,
          options: [
            { text: 'A: with coins outside, each combination is built in one fixed coin order, so 1 + 2 and 2 + 1 count once', correct: true, why: 'All uses of the first coin are added before the second coin is considered, which fixes an order. B counts ordered sequences, which is Combination Sum IV.' },
            { text: 'B', why: 'B lets the last coin be any coin at every amount, so 1 + 2 and 2 + 1 are counted separately. That counts permutations.' },
            { text: 'Both give the same count', why: 'For amount 3 with coins [1, 2], A gives 2 and B gives 3. Loop order is the whole difference.' },
            { text: 'Neither; counting needs backtracking', why: 'Counting is exactly where DP beats backtracking, since you never list the combinations.' },
          ],
        },
        {
          id: 'cd-dp-knapsack-q5',
          kind: 'choice',
          level: 2,
          prompt: 'An LIS solution fills dp[i] = LIS ending at i correctly but returns dp[n − 1]. Which input exposes it?',
          options: [
            { text: '[3, 4, 1]: dp = [1, 2, 1], so it returns 1 instead of 2', correct: true, why: 'The longest run need not end at the last element. Track the maximum over all i.' },
            { text: '[1, 2, 3]', why: 'Here the longest run does end at the last element, so the bug is hidden.' },
            { text: '[5]', why: 'One element: dp[0] = 1 is both the last value and the max.' },
            { text: '[1, 3, 2]', why: 'dp = [1, 2, 2], so dp[n − 1] happens to equal the max. A lucky pass.' },
          ],
        },
      ],
    },
    {
      id: 'cd-greedy',
      title: 'Greedy, and how to tell it from DP',
      hook: 'Greedy commits to the locally best choice and never looks back; it is right only when you can argue that choice is never worse, and the fastest test is hunting for a small counterexample.',
      minutes: 20,
      explain: {
        story: {
          body: [
            'Booking one meeting room for as many meetings as possible: always pick the meeting that ends earliest. Ending early leaves the most room for everything after, so that choice can never hurt you.',
            "That 'can never hurt' argument is what makes greedy correct. DP keeps every option open because a choice now might be regretted later; greedy is the special case where you can prove you will never regret it.",
            "Recognition cues: you can sort by one key and then make one pass; 'maximum number of non-overlapping', 'can you reach the end', 'minimum number of arrows or platforms'. Warning signs for DP: 'number of ways', or choices whose effects only show up much later.",
          ],
          takeaway: 'Greedy needs a reason the local choice is safe. No reason, no greedy.',
        },
        visual: {
          body: [
            'Draw intervals on a timeline sorted by end time. Keep the first, then keep the next one that starts at or after the last kept end, and drop the ones that overlap it.',
            'With [1, 10], [2, 3], [4, 5], sorting by end gives [2, 3], [4, 5], [1, 10]. You keep the two short ones and drop only [1, 10].',
          ],
          code: `time:    1  2  3  4  5  6  7  8  9  10
[2,3]       |--|                      keep (ends first)
[4,5]             |--|                keep (starts after 3)
[1,10]   |---------------------------|  drop (overlaps)
removed = 1`,
          takeaway: 'Earliest end first leaves the most room.',
        },
        math: {
          body: [
            'The usual proof is an exchange argument. Take any optimal solution; if its first choice differs from the greedy choice, swap in the greedy one and show the result is still valid and no worse. Repeating the swap turns the optimal solution into the greedy one.',
            'Greedy algorithms are usually O(n log n) for the sort plus O(n) for the pass. Jump Game greedy is O(n) time and O(1) space, against O(n²) for the DP version.',
            'Fast field test: try two or three tiny inputs designed to trap the greedy rule. Coin Change with [1, 3, 4] and amount 6 breaks largest-first in seconds. If you cannot break it and can sketch the exchange argument, go greedy and say why.',
          ],
          formula: 'exchange argument: swap optimal choice → greedy choice, still valid and no worse\ntypical cost: O(n log n) sort + O(n) pass',
          code: `int eraseOverlapIntervals(int[][] iv) {
  Arrays.sort(iv, (a, b) -> Integer.compare(a[1], b[1]));   // earliest end first
  int removed = 0;
  long end = Long.MIN_VALUE;
  for (int[] x : iv) {
    if (x[0] >= end) end = x[1];   // no overlap with the last kept: keep
    else removed++;                // overlaps: drop it
  }
  return removed;
}`,
        },
        example: {
          body: [
            'Canonical problems: Jump Game (track the farthest index reachable; if you ever stand past it, you are stuck), Gas Station (if total gas ≥ total cost a start exists; whenever the running tank goes negative, no start up to here works, so restart at the next index), Non-overlapping Intervals.',
            'Jump Game on [3, 2, 1, 0, 4]: reach goes 3, 3, 3, 3, then i = 4 is beyond reach 3, so return false. On [2, 3, 1, 1, 4], reach hits 4 at i = 1, so true.',
            'Common bugs: sorting intervals by start and keeping the first of each overlap (fails on [1, 10], [2, 3], [4, 5]), treating touching intervals as overlapping when the problem says they are not, and choosing greedy without testing a counterexample.',
          ],
          code: `boolean canJump(int[] nums) {
  int reach = 0;
  for (int i = 0; i < nums.length; i++) {
    if (i > reach) return false;            // cannot even stand here
    reach = Math.max(reach, i + nums[i]);
  }
  return true;
}

int canCompleteCircuit(int[] gas, int[] cost) {
  int total = 0, tank = 0, start = 0;
  for (int i = 0; i < gas.length; i++) {
    int diff = gas[i] - cost[i];
    total += diff;
    tank += diff;
    if (tank < 0) { start = i + 1; tank = 0; }   // no start in [start, i] works
  }
  return total >= 0 ? start : -1;
}`,
          takeaway: 'Greedy code is short. The argument for it is the real answer.',
          task: {
            title: 'Jump game and gas station',
            problem: 'canJump: each value is the longest jump from that index; return whether index 0 can reach the last index. canCompleteCircuit: return the station to start at to drive the full loop, or -1.',
            given: 'nums = [2, 3, 1, 1, 4]; gas = [1, 2, 3, 4, 5], cost = [3, 4, 5, 1, 2]',
            result: 'canJump gives true; canCompleteCircuit gives 3',
          },
        },
      },
      checks: [
        {
          id: 'cd-greedy-q1',
          kind: 'choice',
          level: 2,
          prompt: 'Non-overlapping Intervals: a candidate sorts by start time and, whenever two intervals overlap, keeps the earlier one. Which input breaks it?',
          options: [
            { text: '[1, 10], [2, 3], [4, 5]: it keeps [1, 10] and removes 2, but removing only [1, 10] is optimal', correct: true, why: 'One long interval blocks many short ones. Sort by end, or on overlap keep the one that ends sooner.' },
            { text: '[1, 2], [3, 4]', why: 'No overlaps, so any rule removes nothing.' },
            { text: '[1, 3], [2, 4]', why: 'Any rule removes exactly one here, so it cannot tell the rules apart.' },
            { text: 'No input; sorting by start is equivalent', why: 'Sorting by start can be fixed by keeping the smaller end on overlap, but "keep the earlier" as stated is wrong.' },
          ],
        },
        {
          id: 'cd-greedy-q2',
          kind: 'choice',
          level: 3,
          prompt: "Your largest-coin-first solution passes for US coins [1, 5, 10, 25]. The interviewer says: 'Denominations are arbitrary input.' What now?",
          options: [
            { text: 'Switch to DP: greedy is only safe for special (canonical) coin systems, and [1, 3, 4] with amount 6 breaks it', correct: true, why: 'Greedy happens to be optimal for US coins, but not in general. Naming the counterexample shows you know why.' },
            { text: 'Keep greedy; it worked on the tests', why: 'Passing a few cases is not a proof. A tiny counterexample exists.' },
            { text: 'Sort the coins ascending instead', why: 'Smallest-first is even worse: it always uses the most coins.' },
            { text: 'Try greedy from every starting coin and take the best', why: 'Still misses combinations like 3 + 3 in general. It is a patch, not a correct algorithm.' },
          ],
        },
        {
          id: 'cd-greedy-q3',
          kind: 'choice',
          level: 1,
          prompt: 'What are the time and space of the greedy Jump Game solution (track the farthest reachable index)?',
          options: [
            { text: 'O(n) time, O(1) space', correct: true, why: 'One pass and a single integer. The DP alternative, which checks every jump from every index, is O(n²).' },
            { text: 'O(n²) time, O(n) space', why: 'That is the DP version. Greedy avoids checking each jump individually.' },
            { text: 'O(n log n) time', why: 'There is no sort in Jump Game. Just one left-to-right pass.' },
            { text: 'O(2ⁿ) time', why: 'That is the brute-force recursion over every jump choice.' },
          ],
        },
        {
          id: 'cd-greedy-q4',
          kind: 'multi',
          level: 3,
          prompt: 'Which signals suggest greedy may be correct rather than DP? Select all that apply.',
          options: [
            { text: 'Sorting by one key and making a single pass gives a natural rule', correct: true, why: 'Most interview greedies are "sort, then sweep". It is a hint, not a proof.' },
            { text: 'You can sketch an exchange argument: swapping in the greedy choice never makes a solution worse', correct: true, why: 'That is the actual proof technique. Say it out loud.' },
            { text: 'You tried a few small adversarial inputs and could not break the rule', correct: true, why: 'Not proof either, but cheap evidence. A quick counterexample hunt is the best two minutes you can spend.' },
            { text: "The problem asks for the number of ways", why: 'Counting ways means summing over choices, which needs DP. Greedy only ever follows one choice.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'cd-greedy-r1',
          prompt: 'You chose greedy for Non-overlapping Intervals. The interviewer asks: "Why is that correct? Convince me."',
          seconds: 90,
          outline: [
            'State the rule: sort by end time, keep an interval if it starts at or after the last kept end',
            'Exchange argument: an optimal solution can swap its first interval for the earliest-ending one and stay valid',
            'Repeat the argument on the remaining intervals',
            'Name the trap you avoided: sorting by start fails on [1, 10], [2, 3], [4, 5]',
            'Complexity: O(n log n) for the sort, O(1) extra space',
          ],
          model: "The rule is: sort by end time, then sweep and keep an interval whenever it starts at or after the end of the last one I kept, otherwise remove it. Why that's safe: take any optimal set of kept intervals. Its first interval ends no earlier than the interval that ends first overall, because that one ends first by definition. So I can swap the optimal set's first interval for the earliest-ending one. It ends at the same time or sooner, so it can't overlap anything that came after, and the count doesn't change. Then the same argument applies to everything that starts after that end. So greedy keeps at least as many as any optimal solution, which means it removes the minimum. I picked end time on purpose: if I sorted by start and kept the earlier interval, an input like 1 to 10, 2 to 3, 4 to 5 would keep the long one and remove two, when removing just the long one is optimal. Cost is O(n log n) for the sort and constant extra space.",
          pitfalls: [
            "Saying 'it just works' or 'it's the standard approach' without an argument",
            'Hand-waving the swap instead of saying why the swapped-in interval cannot overlap later ones',
          ],
          followUps: [
            'What if intervals that touch at an endpoint count as overlapping?',
            'Now return the minimum number of meeting rooms instead (Meeting Rooms II).',
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'cd-dp-q1',
      kind: 'choice',
      level: 3,
      prompt: 'Palindrome Partitioning asks for all ways to split a string into palindromes. Palindrome Partitioning II asks for the minimum number of cuts. Which pairing of patterns is right?',
      options: [
        { text: 'Backtracking for the first (list every split), DP for the second (dp[i] = min cuts for the prefix ending at i)', correct: true, why: '"Return all" means you must build each answer, so backtrack. "Minimum" collapses overlapping prefixes into one number, so DP.' },
        { text: 'DP for both', why: 'DP can help precompute which substrings are palindromes, but listing every partition still requires building each one.' },
        { text: 'Backtracking for both', why: 'For minimum cuts, backtracking re-solves the same suffixes exponentially often. DP is expected.' },
        { text: 'Greedy for the second: cut at the longest palindrome prefix', why: "Greedy fails on 'aaba': taking the longest palindrome prefix 'aa' leaves 'b' and 'a', which is 2 cuts, while 'a' then 'aba' needs only 1. DP is needed." },
      ],
    },
    {
      id: 'cd-dp-q2',
      kind: 'choice',
      level: 2,
      prompt: 'What is the time complexity of this memoized function on an R × C grid?',
      context: `int paths(int r, int c, Integer[][] memo) {
  if (r == 0 || c == 0) return 1;
  if (memo[r][c] != null) return memo[r][c];
  return memo[r][c] = paths(r - 1, c, memo) + paths(r, c - 1, memo);
}`,
      options: [
        { text: 'O(R·C): each (r, c) state is computed once with O(1) work', correct: true, why: 'States × work per state. The memo turns the exponential call tree into one visit per cell.' },
        { text: 'O(2^(R + C))', why: 'That is the version without the memo. With it, repeats are lookups.' },
        { text: 'O(R + C)', why: 'There are R·C distinct states, and each must be computed at least once.' },
        { text: 'O((R·C)²)', why: 'Each state does constant work, not work proportional to the grid.' },
      ],
    },
    {
      id: 'cd-dp-q3',
      kind: 'choice',
      level: 3,
      prompt: "Word Break with s = 'aaaaaaaaaaaaaaaaaaaab' and dict = ['a', 'aa', 'aaa']. A plain recursive solution (try every dictionary prefix, recurse on the rest) times out. Why, and what is the fix?",
      options: [
        { text: 'The same suffix is re-solved through many different splits, exponentially often; memoize on the start index (or fill dp[i] bottom-up)', correct: true, why: "The answer is false only after exploring every split. With a memo, each start index is solved once, giving roughly O(n²) substring checks." },
        { text: 'Use a trie for the dictionary', why: 'A trie speeds up each prefix check but does not stop the exponential re-solving of suffixes.' },
        { text: 'Sort the dictionary by length', why: 'Order changes which split is tried first, not how many times each suffix is solved.' },
        { text: 'Switch to BFS over characters', why: 'BFS over start indices with a visited set would work, but only because the visited set acts as the memo. The memo is the fix.' },
      ],
    },
    {
      id: 'cd-dp-q4',
      kind: 'choice',
      level: 3,
      prompt: 'Best Time to Buy and Sell Stock II allows unlimited transactions (hold at most one share). A greedy "add every positive day-to-day increase" is correct. Then the interviewer adds a one-day cooldown after each sale. What changes?',
      options: [
        { text: 'Greedy breaks, because selling today now blocks buying tomorrow; use state-machine DP with states such as holding, just sold and resting', correct: true, why: 'The cooldown makes a choice affect later options, which is the signal for DP. Each day has a few states with O(1) transitions, so it stays O(n).' },
        { text: 'Nothing; still add every positive increase', why: 'Capturing two adjacent rises may require selling and buying on consecutive days, which the cooldown forbids.' },
        { text: 'Use backtracking over buy and sell days', why: 'Correct but exponential. The states repeat, so DP is expected.' },
        { text: 'Sort the prices first', why: 'Order of days is the whole problem. Sorting destroys it.' },
      ],
    },
    {
      id: 'cd-dp-q5',
      kind: 'choice',
      level: 3,
      prompt: 'House Robber II: the houses are in a circle, so the first and last are neighbours. What is the cleanest approach?',
      options: [
        { text: 'Run the linear House Robber twice, once on houses 0..n−2 and once on 1..n−1, and take the max (handle n = 1 separately)', correct: true, why: "The circle only forbids taking both ends. Excluding one end at a time covers every valid choice and reuses code you've already written." },
        { text: 'Run linear House Robber once on all houses', why: 'That may rob both the first and the last house, which are adjacent in a circle.' },
        { text: 'Greedily rob the richest house first', why: 'Robbing the richest house can block two neighbours whose sum is larger.' },
        { text: 'Use 2-D DP over (start house, end house)', why: 'Possible, but O(n²) and far more complex than two linear passes.' },
      ],
    },
  ],
};
