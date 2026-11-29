import type { Unit } from '../../types.ts';

export const cdFoundations: Unit = {
  id: 'cd-foundations',
  track: 'coding',
  title: 'Foundations: Big-O, process, Java',
  icon: 'BO',
  blurb: 'Measure how code scales, follow a repeatable process in the room, and write Java that does not trip on its own idioms.',
  concepts: [
    {
      id: 'cd-big-o',
      title: 'Big-O: how work grows',
      hook: 'Big-O describes how the work (time) and extra memory (space) of an algorithm grow as the input grows, ignoring constants and machine speed.',
      minutes: 15,
      predict: {
        prompt: 'A function loops over an array of n items, and for each item loops over the whole array again. If n doubles, roughly how much longer does it take?',
        options: ['About twice as long', 'About four times as long', 'About the same'],
        reveal: 'About four times. The inner loop runs n times for each of n outer steps, so the work is n × n = n². Doubling n gives (2n)² = 4n². That growth rate, not the seconds on your laptop, is what Big-O captures.',
      },
      explain: {
        story: {
          body: [
            'Think of a recipe you need to scale from 4 guests to 400. You do not care whether you chop fast or slow today. You care whether the work grows with the number of guests, or with the number of guests squared because every guest must shake hands with every other guest.',
            'Big-O is that question for code. It throws away constants (a loop that runs 2n times is still O(n)) and small terms, and keeps only the part that dominates once the input gets large.',
            'Interviewers ask for Big-O because it predicts whether a solution survives real input sizes. An O(n²) solution that is fine for 100 items is unusable for 10 million.',
          ],
          takeaway: 'Big-O answers "what happens when the input gets 10x bigger?"',
        },
        visual: {
          body: [
            'Draw a table with input sizes down the side and growth rates across the top. The jump from n log n to n² is the one that matters most often in interviews.',
            'For n = 1,000,000, an O(n log n) algorithm does about 20 million steps (well under a second), while O(n²) does a trillion (many minutes or worse).',
          ],
          code: `n          log₂n    n log₂n      n²          2ⁿ
10         ~3       ~33          100         1,024
1,000      ~10      ~10,000      10⁶         ~10³⁰¹
1,000,000  ~20      ~2×10⁷       10¹²        (never)

O(1) < O(log n) < O(n) < O(n log n) < O(n²) < O(2ⁿ) < O(n!)`,
          takeaway: 'Memorize the ladder: 1, log n, n, n log n, n², 2ⁿ, n!.',
        },
        math: {
          body: [
            'Formally, f(n) is O(g(n)) if there are constants c > 0 and n₀ such that f(n) ≤ c·g(n) for every n ≥ n₀. In interviews "Big-O" is used loosely to mean the tight bound (technically Θ), so give the tightest bound you can justify.',
            'Four rules cover most analysis. Drop constants. Drop non-dominant terms. Add the costs of steps done one after another. Multiply the costs of steps nested inside each other.',
            'Use a separate variable for each independent input. Looping over array A and, inside it, over array B is O(a·b), not O(n²). Space complexity counts the extra memory you allocate; say whether you count the output.',
          ],
          formula: 'O(3n² + 10n + 500) = O(n²)        drop constants and smaller terms\nsequential:  O(a) then O(b)    = O(a + b)\nnested:      O(a) inside O(b)   = O(a · b)\nhalving each step               = O(log n)',
          takeaway: 'Add for "then", multiply for "for each".',
        },
        example: {
          body: [
            'Analyze the function below line by line. Sorting costs O(n log n). The loop runs n times, and each HashSet operation is O(1) on average, so the loop is O(n).',
            'The steps are sequential, so the total is O(n log n + n) = O(n log n) time. The set can hold up to n items, so extra space is O(n).',
          ],
          code: `boolean hasCloseDuplicate(int[] nums) {
  Arrays.sort(nums);                    // O(n log n)
  Set<Integer> seen = new HashSet<>();  // up to n items: O(n) space
  for (int x : nums) {                  // n iterations
    if (!seen.add(x)) return true;      // O(1) average
  }
  return false;
}
// time O(n log n), extra space O(n)`,
          takeaway: 'Cost each line, then combine with add and multiply.',
          task: {
            title: 'Contains duplicate',
            problem: 'Given an array of integers, return true if any value appears more than once, and false if every value is different.',
            given: 'nums = [3, 1, 4, 1, 5]',
            result: 'true (and nums is left sorted as [1, 1, 3, 4, 5])',
          },
        },
      },
      checks: [
        {
          id: 'cd-big-o-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Simplify O(3n² + 10n + 500).',
          options: [
            { text: 'O(n²)', correct: true, why: 'Constants (3, 500) and the smaller term (10n) stop mattering as n grows. Only the dominant term n² remains.' },
            { text: 'O(3n²)', why: 'Big-O drops constant factors. O(3n²) and O(n²) describe the same growth rate.' },
            { text: 'O(n² + n)', why: 'The n term is dominated by n² for large n, so it is dropped as well.' },
            { text: 'O(n³)', why: 'O(n³) is a valid upper bound but not a tight one. Interviewers expect the tightest bound you can justify.' },
          ],
        },
        {
          id: 'cd-big-o-q2',
          kind: 'choice',
          level: 2,
          prompt: 'What is the time complexity of this code?',
          context: `int count = 0;
for (int i = 0; i < n; i++) {
  for (int j = i + 1; j < n; j++) {
    if (a[i] + a[j] == target) count++;
  }
}`,
          options: [
            { text: 'O(n²)', correct: true, why: 'The inner loop runs n−1, n−2, ..., 1, 0 times, which sums to n(n−1)/2. Dropping the constant 1/2 and the smaller term gives O(n²).' },
            { text: 'O(n log n)', why: 'Starting j at i + 1 halves the work but does not change the growth rate. Nothing here is halving the remaining problem each step.' },
            { text: 'O(n)', why: 'There are two nested loops that both depend on n. Each pair (i, j) is checked once, and there are about n²/2 pairs.' },
          ],
        },
        {
          id: 'cd-big-o-q3',
          kind: 'choice',
          level: 2,
          prompt: 'You loop over every user (u users) and, for each user, over every product (p products). The interviewer asks for the complexity. What is the best answer?',
          options: [
            { text: 'O(u · p)', correct: true, why: 'The inputs are independent, so give each its own variable. Nested loops multiply. If products are few and users are many, this says so; O(n²) hides it.' },
            { text: 'O(n²)', why: 'There is no single n here. Calling it O(n²) loses information and interviewers specifically listen for separate variables.' },
            { text: 'O(u + p)', why: 'Adding is for steps done one after another. Here the product loop runs once per user, so the costs multiply.' },
          ],
        },
        {
          id: 'cd-big-o-q4',
          kind: 'choice',
          level: 3,
          prompt: 'What is the time complexity of this code?',
          context: `for (int i = 1; i < n; i *= 2) {
  for (int j = 0; j < n; j++) {
    work(i, j);   // O(1)
  }
}`,
          options: [
            { text: 'O(n log n)', correct: true, why: 'The outer loop doubles i, so it runs about log₂n times. Each time the inner loop runs n times. log n × n = O(n log n).' },
            { text: 'O(n²)', why: 'The outer loop does not run n times. Doubling i each step reaches n after only about log₂n steps.' },
            { text: 'O(log n)', why: 'That counts only the outer loop. Each outer iteration also does n units of work in the inner loop.' },
            { text: 'O(n)', why: 'The inner loop alone is O(n), but it is repeated log n times.' },
          ],
        },
      ],
    },
    {
      id: 'cd-amortized-recursion',
      title: 'Amortized cost, recursion and hidden costs',
      hook: 'Some operations are cheap on average but occasionally expensive, recursion uses memory for every pending call, and some innocent-looking library calls are secretly O(n).',
      minutes: 18,
      explain: {
        story: {
          body: [
            'An ArrayList is like a moving company that rents a bigger truck whenever the current one is full. Most boxes go straight in. Occasionally you pay to move everything into a bigger truck. Because each new truck is much bigger, those moves are rare, and spread over all the boxes the cost per box stays constant. That is amortized O(1).',
            'Recursion is like a stack of sticky notes: every call that has not finished yet leaves a note saying where to resume. The memory used is the tallest the stack ever gets, which is the recursion depth.',
            'Library calls are not free just because they are one line. Copying a substring, searching a list, or rebuilding a string in a loop all hide a loop inside them.',
          ],
          takeaway: 'Count what the computer actually does, not how many lines you wrote.',
        },
        visual: {
          body: [
            'Draw a dynamic array that doubles: capacity 1, 2, 4, 8, 16. Mark each resize with the number of elements copied. The copies form 1 + 2 + 4 + 8, which is always less than twice the final size.',
            'For recursion, draw the call stack sideways. A recursive DFS on a balanced tree never gets taller than about log n frames; on a tree that is really a chain, it gets n frames tall.',
          ],
          code: `appends:   1  2  3  4  5  6  7  8  9 ...
capacity:  1  2  4  4  8  8  8  8  16
copied:    0  1  2  0  4  0  0  0  8
total copies after n appends < 2n  ->  O(1) amortized each

call stack for dfs(chain of 4 nodes):
dfs(a) -> dfs(b) -> dfs(c) -> dfs(d)    depth 4 = O(n) space`,
          takeaway: 'Geometric growth makes resizing cheap on average; stack depth is recursion space.',
        },
        math: {
          body: [
            'Amortized analysis averages the cost of a sequence of operations. With doubling, n appends cost n writes plus copies of 1 + 2 + 4 + ... + n/2 < n elements, so under 2n total: O(1) amortized per append. Java\'s ArrayList actually grows by about 1.5x; any constant growth factor above 1 still gives amortized O(1).',
            'Recursive time is roughly (number of calls) × (work per call). A function that calls itself twice on n − 1 makes about 2ⁿ calls. Recursive space is the maximum depth times the space per frame, even if total calls are huge.',
            'Java Strings are immutable, so s += c copies the whole string each time: 1 + 2 + ... + n = O(n²) characters copied. StringBuilder.append is amortized O(1), giving O(n) total. s.substring(i, j) copies j − i characters (since Java 7), and ArrayList.contains and ArrayList.remove(0) are O(n).',
          ],
          formula: '1 + 2 + 4 + ... + n < 2n            doubling: O(1) amortized append\n1 + 2 + 3 + ... + n = n(n+1)/2      string += in a loop: O(n²)\nrecursion time  ≈ calls × work per call\nrecursion space = max depth × frame size',
          takeaway: 'Amortized O(1) is a promise about the average over many operations, not each one.',
        },
        example: {
          body: [
            'The function below reverses a string. It looks like one O(n) loop, but each += builds a brand-new String by copying the old one, so iteration k copies k characters. Total: O(n²).',
            'Swap in a StringBuilder and the same loop is O(n). In an interview, say this out loud when you choose StringBuilder; it shows you know where the hidden cost lives.',
          ],
          code: `// O(n²): each += copies the whole result so far
String slow(String s) {
  String out = "";
  for (int i = s.length() - 1; i >= 0; i--) out += s.charAt(i);
  return out;
}

// O(n): amortized O(1) appends, one copy at the end
String fast(String s) {
  StringBuilder sb = new StringBuilder();
  for (int i = s.length() - 1; i >= 0; i--) sb.append(s.charAt(i));
  return sb.toString();
}`,
          takeaway: 'String concatenation in a loop is the classic hidden O(n²).',
          task: {
            title: 'Reverse a string',
            problem: 'Given a string, return a new string with its characters in reverse order. The slow and fast versions must return the same string.',
            given: 's = "abc"',
            result: '"cba" from both slow and fast',
          },
        },
      },
      checks: [
        {
          id: 'cd-amortized-recursion-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why is appending to a Java ArrayList described as amortized O(1)?',
          options: [
            { text: 'Resizes grow the capacity by a constant factor, so they are rare enough that the total copying over n appends is O(n)', correct: true, why: 'Geometric growth means the copy costs form a series bounded by a constant times n. Spread over n appends, each costs O(1) on average.' },
            { text: 'Every single append takes constant time', why: 'An append that triggers a resize copies every element, which is O(n). Amortized means averaged over a sequence, not a per-operation guarantee.' },
            { text: 'The JVM preallocates unlimited memory for lists', why: 'ArrayList starts small (default capacity 10 once something is added) and grows as needed.' },
          ],
        },
        {
          id: 'cd-amortized-recursion-q2',
          kind: 'choice',
          level: 2,
          prompt: 'What is the time and space complexity of this function?',
          context: `int f(int n) {
  if (n == 0) return 1;
  return f(n - 1) + f(n - 1);
}`,
          options: [
            { text: 'O(2ⁿ) time, O(n) space', correct: true, why: 'Each call makes two calls, n levels deep, so about 2ⁿ calls in total. But only one path of calls is on the stack at a time, so the stack is at most n frames deep.' },
            { text: 'O(2ⁿ) time, O(2ⁿ) space', why: 'Calls run one branch to completion before starting the other. Finished frames are popped, so space is the depth n, not the total number of calls.' },
            { text: 'O(n) time, O(n) space', why: 'That would be true if it called f(n − 1) once. Two calls per level double the work at every level.' },
            { text: 'O(n²) time, O(1) space', why: 'Neither part holds. The call tree doubles per level, and recursion always uses stack space proportional to depth.' },
          ],
        },
        {
          id: 'cd-amortized-recursion-q3',
          kind: 'choice',
          level: 2,
          prompt: 'You run a recursive DFS over a binary tree with n nodes. The interviewer asks for the worst-case space. What do you say?',
          options: [
            { text: 'O(n), because a skewed tree (every node has one child) makes the recursion n calls deep. A balanced tree would be O(log n).', correct: true, why: 'Recursion space is the maximum stack depth, which equals the tree height. Height ranges from about log n (balanced) to n (a chain). Naming both shows you understand where the bound comes from.' },
            { text: 'O(1), because the DFS does not allocate any data structures', why: 'Each pending recursive call holds a stack frame. That memory counts even if you never call new.' },
            { text: 'O(log n) always, because it is a binary tree', why: 'Only balanced trees have log n height. Nothing in a plain binary tree guarantees balance.' },
          ],
        },
        {
          id: 'cd-amortized-recursion-q4',
          kind: 'multi',
          level: 3,
          prompt: 'Which of these Java calls cost O(n) (or O(length)) rather than O(1)? Select all that apply.',
          options: [
            { text: 'list.contains(x) on an ArrayList', correct: true, why: 'ArrayList has no index by value, so contains scans the list. Use a HashSet when you need fast membership.' },
            { text: 's.substring(i, j)', correct: true, why: 'Since Java 7 update 6, substring copies the characters into a new String, so it costs O(j − i). Calling it inside a loop multiplies that cost.' },
            { text: 'list.remove(0) on an ArrayList', correct: true, why: 'Removing the first element shifts every remaining element left by one. Use an ArrayDeque for removals from the front.' },
            { text: 'deque.pollFirst() on an ArrayDeque', why: 'ArrayDeque is a circular buffer, so removing from either end is O(1).' },
            { text: 'map.get(key) on a HashMap', why: 'HashMap lookup is O(1) on average. Its worst case is worse, but it is not a linear scan in normal use.' },
          ],
        },
      ],
    },
    {
      id: 'cd-process',
      title: 'The interview problem-solving process',
      hook: 'A fixed sequence (clarify, examples, brute force, optimize, walk through, code, test) keeps you scoring points even before you find the best solution.',
      minutes: 20,
      explain: {
        story: {
          body: [
            'A coding interview is graded on more than the final code. Interviewers write down how you clarified the problem, how you reasoned toward a solution, how clean your code was, and whether you tested it. Silence gives them nothing to write down.',
            'The process below comes from Cracking the Coding Interview and its 2025 follow-up, Beyond Cracking the Coding Interview. It works like a pilot\'s checklist: when you are nervous, you do not have to decide what to do next.',
            'Because you prepare heavily with AI agents, practice this process with no assistant at all. The skill being tested is producing the reasoning yourself, out loud, under a clock.',
          ],
          takeaway: 'Think out loud, in a fixed order, and the interviewer can give you credit at every step.',
        },
        visual: {
          body: [
            'Picture the process as a pipeline with a rough time budget for a 45-minute round. Spend real time on the first three boxes; most failed interviews skipped them and coded the wrong thing.',
            'The arrow from "brute force" to "optimize" is where BUD lives: look for Bottlenecks, Unnecessary work and Duplicated work in the brute force.',
          ],
          code: `1 Clarify      inputs, sizes, edge cases, output format   ~3 min
2 Examples     one normal, one edge; solve by hand
3 Brute force  state it and its Big-O (do not code yet)    ~5 min
4 Optimize     BUD + "which pattern fits?" + target Big-O  ~5-10 min
5 Walk through trace the idea on your example
6 Code         narrate; clean names; helpers              ~15-20 min
7 Test         trace by hand, then edge cases, fix bugs    ~5 min`,
          takeaway: 'Do not start step 6 until steps 1-5 are agreed with the interviewer.',
        },
        math: {
          body: [
            'Use the input size to guess the target complexity. A typical judge or interviewer expects roughly 10⁸ simple operations per second, so the constraint tells you which Big-O will pass.',
            'Best conceivable runtime (BCR) is a lower bound on any solution. If you must look at every element, nothing beats O(n). If your solution already matches the BCR, stop optimizing time and look at space or code clarity instead.',
          ],
          formula: 'n ≤ 12        O(n!)        permutations\nn ≤ 25        O(2ⁿ)        subsets, backtracking\nn ≤ 500       O(n³)\nn ≤ 10⁴       O(n²)\nn ≤ 10⁶       O(n log n)   sort, heap, binary search\nlarger        O(n) or O(log n)',
          takeaway: 'Constraints are hints: n ≤ 20 invites exponential, n = 10⁵ forbids O(n²).',
        },
        example: {
          body: [
            'Two Sum: return the indices of two numbers that add up to a target. Clarify: is the array sorted, can values be negative, is there exactly one answer, can I use the same element twice? Example: [2, 7, 11, 15], target 9 gives [0, 1].',
            'Brute force: check every pair, O(n²) time, O(1) space. Bottleneck: for each x, the inner loop is just asking "have I seen target − x?". A HashMap from value to index answers that in O(1), so the whole thing becomes O(n) time and O(n) space.',
            'Test: trace [2, 7, 11, 15], then edge cases like [3, 3] with target 6 (duplicates) and negatives. The duplicate case is exactly where a bug like "insert before checking" shows up.',
          ],
          takeaway: 'Name the bottleneck in the brute force, then pick the data structure that removes it.',
        },
      },
      checks: [
        {
          id: 'cd-process-q1',
          kind: 'choice',
          level: 1,
          prompt: 'In the BUD optimization checklist, what do the letters stand for?',
          options: [
            { text: 'Bottlenecks, Unnecessary work, Duplicated work', correct: true, why: 'Look at your brute force for the slowest step (bottleneck), work that does not affect the answer, and work you repeat that could be cached.' },
            { text: 'Brute force, Understand, Debug', why: 'Those are steps of the process, but BUD specifically names three kinds of waste to look for when optimizing.' },
            { text: 'Big-O, Use cases, Data structures', why: 'Useful things to think about, but not what BUD stands for. BUD is about finding waste in an existing solution.' },
          ],
        },
        {
          id: 'cd-process-q2',
          kind: 'choice',
          level: 2,
          prompt: 'The problem says n can be up to 10⁵. Your idea is O(n²). What should you conclude?',
          options: [
            { text: 'O(n²) is about 10¹⁰ operations, which is too slow; aim for O(n log n) or O(n)', correct: true, why: 'At roughly 10⁸ simple operations per second, 10¹⁰ takes minutes. The constraint is telling you the intended solution is n log n or better.' },
            { text: 'O(n²) is fine because 10⁵ is a small number', why: 'Square it: 10¹⁰. The heuristic puts O(n²) at n up to about 10⁴.' },
            { text: 'You need O(log n), because n is large', why: 'Most problems need to read the input, so O(n) is usually the lower bound. O(n log n) passes comfortably at 10⁵.' },
          ],
        },
        {
          id: 'cd-process-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Fifteen minutes in, you have a correct brute force but no better idea yet. What is the strongest move?',
          options: [
            { text: 'State the brute force and its complexity, then ask whether to code it now or keep looking for an optimization', correct: true, why: 'A working solution scores far more than an unfinished optimal one. Asking lets the interviewer steer you, and many will give a hint or say "code it, then we will optimize."' },
            { text: 'Keep thinking silently until the optimal idea comes', why: 'Silence gives the interviewer nothing to grade and burns time. If the idea never comes, you end with no code at all.' },
            { text: 'Start coding the brute force without saying anything', why: 'Coding may be right, but do it after a quick check-in. The interviewer might have wanted you to optimize first, and narrating earns communication credit.' },
          ],
        },
        {
          id: 'cd-process-q4',
          kind: 'choice',
          level: 3,
          prompt: 'You recognize the problem immediately because you solved it last week. What should you do?',
          options: [
            { text: 'Still clarify briefly, explain the approach and its complexity, and get agreement before coding', correct: true, why: 'The interviewer grades reasoning, not recall. Walking through why the approach works also protects you if this version has a twist you have not noticed.' },
            { text: 'Code the memorized solution as fast as possible to save time', why: 'Fast silent code reads as memorization. If the problem differs slightly from the one you saw, you will also miss it.' },
            { text: 'Tell the interviewer you have seen it and ask for a different problem', why: 'Honesty is fine if asked, but you are not required to volunteer it, and it is usually better to demonstrate a clear process on the problem you were given.' },
          ],
        },
        {
          id: 'cd-process-q5',
          kind: 'choice',
          level: 2,
          prompt: 'You finish coding and there is no way to run the code. What is the best way to test?',
          options: [
            { text: 'Trace a small example through the code line by line, tracking variables, then check edge cases like empty input, one element, duplicates and negatives', correct: true, why: 'A line-by-line trace finds the off-by-one and wrong-variable bugs that reading never does. Edge cases are where most hidden test failures live.' },
            { text: 'Reread the code and say it looks correct', why: 'Reading confirms what you meant to write, not what you wrote. Interviewers want to see you find your own bugs.' },
            { text: 'Ask the interviewer whether it is correct', why: 'That hands the verification work to them. Test it yourself first, then invite feedback.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'cd-process-r1',
          prompt: 'Here is Two Sum: given an array of integers and a target, return the indices of the two numbers that add up to the target. Before you write any code, talk me through how you would approach it.',
          seconds: 120,
          outline: [
            'Clarify: sorted or not, negatives, exactly one answer, same element twice, return indices',
            'Work a small example by hand',
            'State the brute force (check all pairs) and its O(n²) time, O(1) space',
            'Name the bottleneck and optimize with a HashMap of value to index',
            'Give the optimized complexity: O(n) time, O(n) space',
            'Call out edge cases and how you will test (duplicates like [3, 3], negatives)',
          ],
          model: 'Before I start, a few questions. Is the array sorted? Can values be negative? Is there always exactly one answer, and can I use the same element twice? I will assume unsorted, negatives allowed, exactly one answer, and two different indices. For an example, with [2, 7, 11, 15] and a target of 9, the answer is indices 0 and 1. The brute force is to check every pair with two nested loops, which is O(n²) time and constant space. Looking at that, the inner loop is really just asking, have I already seen target minus the current number? That is a lookup, so I can replace it with a HashMap from value to index. I walk the array once; for each number I check whether its complement is in the map, and if so I return both indices. If not, I put the current number in the map. That is O(n) time and O(n) space. I check before I insert so a number cannot pair with itself, and I will test with [3, 3] and a target of 6 to confirm duplicates work, plus a case with negatives.',
          pitfalls: [
            'Jumping straight to the HashMap without stating the brute force',
            'Forgetting to give both time and space complexity',
            'Inserting before checking, which lets an element pair with itself',
            'Not asking whether the input is sorted (sorted input allows an O(1)-space two-pointer solution)',
          ],
          followUps: [
            'What if the array were sorted and I wanted O(1) extra space?',
            'What if there could be many valid pairs and I want all of them?',
            'What is the worst case for HashMap lookups, and does it matter here?',
          ],
        },
      ],
    },
    {
      id: 'cd-java-collections',
      title: 'Java collections for interviews',
      hook: 'Pick the Java collection by the operation you need to be fast, and know the exact methods so you never stall on syntax.',
      minutes: 15,
      explain: {
        story: {
          body: [
            'In an interview, the data structure is usually the idea. "Have I seen this?" means a HashSet. "Most recent unmatched thing" means a stack. "Always give me the smallest" means a heap.',
            'Your Spring Boot work used collections all the time, but interview code leans on a narrower set of classes and methods. Knowing them cold frees your attention for the algorithm.',
          ],
          takeaway: 'Name the operation you need, then reach for the class that makes it cheap.',
        },
        visual: {
          body: [
            'Keep this table in your head. Notice that ArrayDeque covers both stack and queue, and that PriorityQueue only promises fast access to one end.',
          ],
          code: `Need                        Class (methods)                      Cost
key -> value                HashMap  get/put/merge/getOrDefault  O(1) avg
seen / dedupe               HashSet  add/contains/remove         O(1) avg
stack (LIFO)                ArrayDeque push/pop/peek             O(1)
queue (FIFO)                ArrayDeque offer/poll/peek           O(1)
repeated min (or max)       PriorityQueue offer/poll  peek       O(log n) / O(1)
sorted keys, floor/ceiling  TreeMap  floorKey/ceilingKey         O(log n)
build strings               StringBuilder append/reverse         O(1) amortized`,
          takeaway: 'ArrayDeque for stacks and queues, PriorityQueue for heaps, TreeMap for order.',
        },
        math: {
          body: [
            'PriorityQueue is a binary min-heap by default. offer and poll are O(log n), peek is O(1), and building one from a collection with new PriorityQueue<>(list) is O(n). remove(Object) and contains are O(n), and iterating does not visit elements in sorted order.',
            'Arrays.sort on primitives uses a dual-pivot quicksort tuned to O(n log n) in practice. Sorting objects (Arrays.sort on Integer[] or int[][], Collections.sort, List.sort) uses TimSort: stable and O(n log n) worst case. Comparators must return negative, zero or positive; use Integer.compare rather than subtraction.',
            'HashMap and HashSet are O(1) on average. With very many collisions a bucket degrades, though since Java 8 large buckets become balanced trees for Comparable keys, which caps them at O(log n).',
          ],
          code: `Map<Character, Integer> freq = new HashMap<>();
for (char c : s.toCharArray()) freq.merge(c, 1, Integer::sum);
int a = freq.getOrDefault('a', 0);

Deque<Integer> stack = new ArrayDeque<>();
stack.push(1); stack.peek(); stack.pop();

Deque<int[]> queue = new ArrayDeque<>();
queue.offer(new int[]{0, 0}); int[] cell = queue.poll();

PriorityQueue<int[]> byDist = new PriorityQueue<>((x, y) -> Integer.compare(x[1], y[1]));
PriorityQueue<Integer> maxHeap = new PriorityQueue<>(Collections.reverseOrder());

Arrays.sort(intervals, (x, y) -> Integer.compare(x[0], y[0]));`,
          takeaway: 'Default PriorityQueue is a min-heap; comparators use Integer.compare.',
        },
        example: {
          body: [
            'Group Anagrams: group words that are rearrangements of each other. Two words are anagrams exactly when their sorted letters match, so the sorted string is a perfect HashMap key.',
            'computeIfAbsent creates the list the first time a key appears. With n words of length up to k, sorting each word costs O(k log k), so the total is O(n · k log k) time and O(n · k) space. A 26-count key would make it O(n · k).',
          ],
          code: `List<List<String>> groupAnagrams(String[] words) {
  Map<String, List<String>> groups = new HashMap<>();
  for (String w : words) {
    char[] cs = w.toCharArray();
    Arrays.sort(cs);
    String key = new String(cs);
    groups.computeIfAbsent(key, k -> new ArrayList<>()).add(w);
  }
  return new ArrayList<>(groups.values());
}`,
          takeaway: 'A canonical key (sorted letters) turns "group by equivalence" into a HashMap.',
          task: {
            title: 'Group anagrams',
            problem: 'Given a list of words, group the ones that are rearrangements of each other and return the groups.',
            given: 'words = ["eat", "tea", "tan", "ate", "nat", "bat"]',
            result: '[["eat", "tea", "ate"], ["tan", "nat"], ["bat"]] (groups in any order)',
          },
        },
      },
      checks: [
        {
          id: 'cd-java-collections-q1',
          kind: 'choice',
          level: 1,
          prompt: 'You need a stack in Java interview code. What should you use?',
          options: [
            { text: 'Deque<Integer> stack = new ArrayDeque<>() with push, pop and peek', correct: true, why: 'The Java docs recommend Deque implementations over the legacy Stack class. ArrayDeque is fast and unsynchronized, and push/pop/peek work at the head.' },
            { text: 'Stack<Integer> stack = new Stack<>()', why: 'It works, but Stack extends Vector, is synchronized, and is considered legacy. Interviewers at Java shops often notice the choice.' },
            { text: 'ArrayList with add and remove(0)', why: 'remove(0) shifts every element, so it is O(n). If you use a list as a stack, remove from the end, but ArrayDeque is the idiomatic choice.' },
          ],
        },
        {
          id: 'cd-java-collections-q2',
          kind: 'choice',
          level: 2,
          prompt: 'You create new PriorityQueue<Integer>(), add 5, 1, 8, and call poll(). What comes out?',
          options: [
            { text: '1', correct: true, why: 'Java\'s PriorityQueue is a min-heap by natural ordering, so poll returns the smallest element.' },
            { text: '8', why: 'That would be a max-heap. You need Collections.reverseOrder() or a reversed comparator for that.' },
            { text: '5', why: 'PriorityQueue is not a FIFO queue. It orders by priority, not insertion time.' },
          ],
        },
        {
          id: 'cd-java-collections-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug. The values can be any int, including very negative and very positive ones.',
          context: `PriorityQueue<Integer> maxHeap = new PriorityQueue<>((a, b) -> b - a);`,
          options: [
            { text: 'b − a can overflow for large magnitudes and return the wrong sign; use Integer.compare(b, a) or Collections.reverseOrder()', correct: true, why: 'For example a = −2,000,000,000 and b = 2,000,000,000 gives b − a = 4×10⁹, which overflows int and becomes negative. Integer.compare never overflows.' },
            { text: 'Nothing; b − a is the standard max-heap comparator', why: 'It is common and works for small values, which is exactly why it slips through. With arbitrary ints the subtraction can overflow.' },
            { text: 'The lambda should be (a, b) -> a − b for a max-heap', why: 'a − b gives a min-heap (natural order) and has the same overflow problem.' },
          ],
        },
        {
          id: 'cd-java-collections-q4',
          kind: 'choice',
          level: 3,
          prompt: 'You must support inserting numbers and, at any time, finding the smallest stored number that is at least x. Which structure fits best?',
          options: [
            { text: 'TreeMap or TreeSet, using ceilingKey(x) or ceiling(x) in O(log n)', correct: true, why: 'A balanced BST keeps keys in order, so both inserts and "smallest key ≥ x" queries are O(log n).' },
            { text: 'HashSet, checking x, x+1, x+2, ... until you find one', why: 'Hashing loses order. Probing upward can take time proportional to the gap between values, which is unbounded.' },
            { text: 'PriorityQueue', why: 'A heap only gives fast access to its minimum. Finding the smallest element ≥ x requires scanning, which is O(n).' },
            { text: 'A sorted ArrayList with binary search', why: 'The query is O(log n), but inserting into the middle shifts elements, which is O(n) per insert.' },
          ],
        },
      ],
    },
    {
      id: 'cd-java-pitfalls',
      title: 'Java pitfalls: overflow, == vs equals, and friends',
      hook: 'A handful of Java behaviors produce code that passes your example and fails the hidden test, and interviewers look for them.',
      minutes: 12,
      explain: {
        story: {
          body: [
            'These bugs are dangerous because they look correct. The small example you trace by hand works, and the failure only appears with large numbers, negative numbers, or values above 127.',
            'Learn the short list below and check for it during your test step. Catching your own overflow bug before the interviewer does is a strong signal.',
          ],
          takeaway: 'Big numbers, negative numbers and boxed Integers are where Java code quietly breaks.',
        },
        visual: {
          body: [
            'Draw the int range as a circle rather than a line. Going one past the maximum wraps around to the minimum, with no exception thrown.',
          ],
          code: `int:   −2,147,483,648 ... 0 ... 2,147,483,647   (about ±2.1 × 10⁹)
long:  about ±9.2 × 10¹⁸

Integer.MAX_VALUE + 1 == Integer.MIN_VALUE     // wraps silently
Math.abs(Integer.MIN_VALUE) == Integer.MIN_VALUE  // still negative
-7 % 3 == -1                                   // sign follows the dividend
Math.floorMod(-7, 3) == 2`,
          takeaway: 'int wraps silently at about 2.1 billion.',
        },
        math: {
          body: [
            'Overflow: if n = 10⁵ values each up to 10⁹, their sum can reach 10¹⁴, far beyond int. Use long for sums and products, and write (long) a * b so the multiplication happens in long. In binary search, mid = lo + (hi − lo) / 2 avoids overflowing lo + hi.',
            'Equality: == on objects compares references. Strings must use equals. Boxed Integers from Integer.valueOf (used by autoboxing) are cached only from −128 to 127, so map.get(a) == map.get(b) works for small counts and fails for larger ones. Compare with equals, or unbox to int first.',
            'Also watch: integer division truncates toward zero (7 / 2 == 3), char arithmetic (c − \'a\' gives an index 0-25), and modifying a collection inside a for-each over it, which throws ConcurrentModificationException.',
          ],
          formula: 'sum of n values ≤ V can reach n·V  -> use long when n·V > 2.1×10⁹\nmid = lo + (hi − lo) / 2\nInteger == Integer is reliable only in [−128, 127]',
          takeaway: 'Use long for big sums, equals for objects, floorMod for negative modulo.',
        },
        example: {
          body: [
            'This anagram check counts letters in two HashMaps and compares counts. It passes every test with short words, then fails when a letter appears 200 times in both strings.',
            'The fix is one method call: compare with equals (or Objects.equals to handle nulls). Better still, use int[26] arrays and avoid boxing entirely.',
          ],
          code: `// BUG: compares Integer references, not values
for (char c : countA.keySet()) {
  if (countA.get(c) != countB.get(c)) return false;  // fails when count > 127
}

// FIX
for (char c : countA.keySet()) {
  if (!countA.get(c).equals(countB.get(c))) return false;
}

// FIX (simplest for lowercase letters)
int[] counts = new int[26];
for (char c : a.toCharArray()) counts[c - 'a']++;
for (char c : b.toCharArray()) counts[c - 'a']--;`,
          takeaway: 'If a test only fails on large inputs, suspect overflow or Integer caching.',
          task: {
            title: 'Compare letter counts of two words',
            problem: 'Given the letter counts of two words, decide whether every letter appears the same number of times in both. The answer must stay right when a count is above 127.',
            result: 'Two words with equal counts are never rejected, even when a letter appears 200 times in each.',
          },
        },
      },
      checks: [
        {
          id: 'cd-java-pitfalls-q1',
          kind: 'choice',
          level: 1,
          prompt: 'How should you check whether two Java Strings s1 and s2 contain the same characters in the same order?',
          options: [
            { text: 's1.equals(s2)', correct: true, why: 'equals compares contents. It is the correct choice for any object, including String.' },
            { text: 's1 == s2', why: '== compares references. Two Strings with the same text can be different objects, especially when built at runtime, so this can return false for equal text.' },
            { text: 's1.compareTo(s2) == 1', why: 'compareTo returns 0 for equal strings, and its non-zero values are not limited to 1.' },
          ],
        },
        {
          id: 'cd-java-pitfalls-q2',
          kind: 'choice',
          level: 2,
          prompt: 'The array has up to 10⁵ elements, each up to 10⁹. You need the total sum. What type should the accumulator be?',
          options: [
            { text: 'long, because the sum can reach 10¹⁴, beyond int\'s limit of about 2.1 × 10⁹', correct: true, why: 'Estimate n × max value before choosing a type. long holds about ±9.2 × 10¹⁸.' },
            { text: 'int, because each element fits in an int', why: 'Each element fits, but the sum does not. Overflow wraps silently with no error.' },
            { text: 'double, to be safe', why: 'double can represent large values but loses exactness for integers above 2⁵³. For exact integer sums, long is correct.' },
          ],
        },
        {
          id: 'cd-java-pitfalls-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug. Two HashMap<Character, Integer> frequency maps are compared like this, and it fails only on long inputs.',
          context: `for (char c : countA.keySet()) {
  if (countA.get(c) != countB.get(c)) return false;
}
return countA.size() == countB.size();`,
          options: [
            { text: '!= compares Integer references; values above 127 are distinct objects, so equal counts look unequal', correct: true, why: 'Autoboxing caches Integers from −128 to 127, which is why short inputs pass. Use equals, or compare unboxed ints.' },
            { text: 'keySet() iteration order is random, so the comparison is unreliable', why: 'Iteration order does not matter here, since each key is looked up in both maps directly.' },
            { text: 'The final size check is wrong', why: 'The size check is fine: combined with the per-key check it ensures both maps have the same keys.' },
          ],
        },
        {
          id: 'cd-java-pitfalls-q4',
          kind: 'multi',
          level: 3,
          prompt: 'Which of these lines can silently produce a wrong result or crash? Select all that apply.',
          options: [
            { text: 'int mid = (lo + hi) / 2;   with lo and hi near 2 × 10⁹', correct: true, why: 'lo + hi overflows to a negative number. lo + (hi − lo) / 2 stays in range.' },
            { text: 'int idx = hash % buckets;   where hash can be negative', correct: true, why: 'In Java, % keeps the sign of the dividend, so a negative hash gives a negative index. Use Math.floorMod(hash, buckets).' },
            { text: 'for (Integer x : list) if (x < 0) list.remove(x);', correct: true, why: 'Structurally modifying a list inside its own for-each throws ConcurrentModificationException. Use list.removeIf(x -> x < 0) or an explicit Iterator.' },
            { text: 'long area = (long) width * height;', why: 'Casting one operand first makes the multiplication happen in long, so this is the correct way to avoid overflow.' },
            { text: 'int index = c - \'a\';   for a lowercase letter c', why: 'Char arithmetic gives 0 for a through 25 for z. This is the standard, safe idiom for letter counts.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'cd-foundations-q1',
      kind: 'choice',
      level: 3,
      prompt: 'What is the time complexity of this function?',
      context: `List<String> windows(String s, int k) {
  List<String> out = new ArrayList<>();
  for (int i = 0; i + k <= s.length(); i++) {
    out.add(s.substring(i, i + k));
  }
  return out;
}`,
      options: [
        { text: 'O(n · k), because each substring copies k characters', correct: true, why: 'There are about n − k + 1 iterations, and substring copies its characters in modern Java. That is O(n · k) time (and O(n · k) space for the output).' },
        { text: 'O(n), because there is one loop', why: 'One loop, but each iteration hides an O(k) copy inside substring.' },
        { text: 'O(n²), because substring is O(n)', why: 'substring costs the length of the piece it copies, which is k, not n. O(n · k) is the tighter answer, and it equals O(n²) only when k is proportional to n.' },
      ],
    },
    {
      id: 'cd-foundations-q2',
      kind: 'choice',
      level: 3,
      prompt: 'The constraints say 1 ≤ n ≤ 20. What does that suggest about the intended solution?',
      options: [
        { text: 'An exponential solution such as trying all 2ⁿ subsets (about a million) is acceptable', correct: true, why: '2²⁰ is about 10⁶, which runs quickly. Tiny limits like this usually signal backtracking or bitmask enumeration.' },
        { text: 'You must find an O(n) solution', why: 'With n this small, the constraint is telling you the opposite: brute-force enumeration is intended.' },
        { text: 'Nothing; constraints never hint at the approach', why: 'Constraints are one of the strongest hints available. The input-size heuristic maps them to target complexities.' },
      ],
    },
    {
      id: 'cd-foundations-q3',
      kind: 'choice',
      level: 2,
      prompt: 'Binary search can be written recursively or iteratively. What is the extra space of each?',
      options: [
        { text: 'Recursive O(log n) for the call stack; iterative O(1)', correct: true, why: 'Each recursive call halves the range and waits on the stack, giving log n frames. The loop version keeps just lo, hi and mid.' },
        { text: 'Both O(1), since neither allocates arrays', why: 'Recursive calls use stack frames even without new. Recursion space equals depth.' },
        { text: 'Recursive O(n); iterative O(1)', why: 'The recursion depth is the number of halvings, which is log n, not n.' },
      ],
    },
    {
      id: 'cd-foundations-q4',
      kind: 'multi',
      level: 3,
      prompt: 'Your solution builds a frequency HashMap<Integer, Integer>, sums some counts, and compares the counts of different values to find pairs with equal frequency. It passes small tests and fails a hidden large test. Which are plausible causes? Select all that apply.',
      options: [
        { text: 'Comparing two counts with == on boxed Integer values', correct: true, why: 'Counts above 127 are different Integer objects, so == fails exactly when inputs get large.' },
        { text: 'Summing counts or values into an int that overflows', correct: true, why: 'Large inputs are where int overflow appears. Estimate the maximum sum and use long if needed.' },
        { text: 'HashMap.get being O(n) on average', why: 'HashMap.get is O(1) on average. Even if slow, that would cause a timeout, not a wrong answer.' },
        { text: 'Using getOrDefault(key, 0) when incrementing', why: 'map.put(k, map.getOrDefault(k, 0) + 1) is a correct, standard counting idiom.' },
      ],
    },
  ],
};
