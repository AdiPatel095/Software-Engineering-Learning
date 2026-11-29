import type { Unit } from '../../types.ts';

export const cdLinear: Unit = {
  id: 'cd-linear',
  track: 'coding',
  title: 'Stacks, search, lists, heaps, intervals',
  icon: 'LS',
  blurb: 'Five workhorse patterns: monotonic stacks, binary search on the answer, linked-list surgery, top-K heaps and interval sweeps.',
  concepts: [
    {
      id: 'cd-stack',
      title: 'Stacks and monotonic stacks',
      hook: 'A stack answers "what is the most recent unmatched thing?", and a monotonic stack finds every element\'s next greater or smaller neighbor in O(n).',
      minutes: 18,
      explain: {
        story: {
          body: [
            'A stack is a pile of plates: you only touch the top. That fits anything nested or "most recent first": matching brackets, undo history, evaluating expressions.',
            'A monotonic stack is a line of people waiting to see over a crowd. When someone taller arrives, everyone shorter in front of them has found their answer ("the next taller person is this one") and leaves. The line that remains is always sorted from tall to short.',
          ],
          takeaway: 'Waiting elements sit on the stack until the element that answers them arrives.',
        },
        visual: {
          body: [
            'For Daily Temperatures, draw the temperatures and, beside them, the stack of indices still waiting for a warmer day. When a warmer day arrives, pop each colder index and write the gap as its answer.',
          ],
          code: `temps:  73 74 75 71 69 72 76 73
i=0 push 0              stack [0]
i=1 74>73 pop 0 ans=1   stack [1]
i=2 75>74 pop 1 ans=1   stack [2]
i=3 push, i=4 push      stack [2,3,4]   (75,71,69 decreasing)
i=5 72>69 pop 4 ans=1, 72>71 pop 3 ans=2   stack [2,5]
i=6 76 pops 5 (ans=1) and 2 (ans=4)        stack [6]`,
          takeaway: 'The stack stays decreasing; an arrival pops everything it beats.',
        },
        math: {
          body: [
            'Every index is pushed once and popped at most once, so the total work across all the while loops is O(n), even though the loop is nested. Space is O(n) for the stack in the worst case (a strictly decreasing input never pops).',
            'Direction rule: for "next greater", keep the stack decreasing and pop while the current value is greater than the top. For "next smaller", keep it increasing and pop while the current value is smaller. Store indices, not values, so you can compute distances and widths.',
            'Triggers: matching or nesting (brackets, tags, paths), "next greater/smaller", "how many days until", "span", and histogram or skyline areas. Canonical problems: Valid Parentheses, Min Stack, Daily Temperatures, Largest Rectangle in Histogram.',
          ],
          formula: 'pushes ≤ n, pops ≤ n  ->  O(n) total\nnext greater:  decreasing stack, pop while cur > top\nnext smaller:  increasing stack, pop while cur < top',
          takeaway: 'Nested loop, linear time: each index enters and leaves once.',
        },
        example: {
          body: [
            'Daily Temperatures: for each day, how many days until a warmer one (0 if never)? The answer for index j is decided the moment a warmer day i arrives, and it is i − j.',
            'Largest Rectangle in Histogram uses an increasing stack. When a bar is popped, the current index is its first shorter bar on the right and the new top is its first shorter bar on the left, so its widest rectangle spans between them. A final sentinel bar of height 0 flushes whatever is left.',
          ],
          code: `int[] dailyTemperatures(int[] t) {
  int[] ans = new int[t.length];
  Deque<Integer> stack = new ArrayDeque<>();  // indices, temps decreasing
  for (int i = 0; i < t.length; i++) {
    while (!stack.isEmpty() && t[stack.peek()] < t[i]) {
      int j = stack.pop();
      ans[j] = i - j;
    }
    stack.push(i);
  }
  return ans;   // indices left on the stack keep 0
}`,
          takeaway: 'Store indices so popped elements can compute their distance.',
          task: {
            title: 'Daily temperatures',
            problem: 'Given daily temperatures, return for each day how many days you must wait for a warmer one, or 0 if no warmer day comes.',
            given: 't = [73, 74, 75, 71, 69, 72, 76, 73]',
            result: '[1, 1, 4, 2, 1, 1, 0, 0]',
          },
        },
      },
      checks: [
        {
          id: 'cd-stack-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which pattern fits: "For each element, find the next element to its right that is larger."',
          options: [
            { text: 'Monotonic stack of indices, popping while the current value is larger than the top', correct: true, why: 'Each element waits on the stack until a larger one arrives, which pops it and becomes its answer. O(n) total.' },
            { text: 'Binary search', why: 'Binary search needs sorted data or a monotonic predicate. "Next larger to the right" depends on position, not order.' },
            { text: 'For each element, scan right until you find a larger one', why: 'Correct but O(n²) on a decreasing array. The monotonic stack is the optimization interviewers want.' },
          ],
        },
        {
          id: 'cd-stack-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug. Try s = "((".',
          context: `boolean isValid(String s) {
  Deque<Character> st = new ArrayDeque<>();
  for (char c : s.toCharArray()) {
    if (c == '(' || c == '[' || c == '{') st.push(c);
    else {
      if (st.isEmpty()) return false;
      char open = st.pop();
      if (!matches(open, c)) return false;
    }
  }
  return true;
}`,
          options: [
            { text: 'It returns true without checking that the stack is empty, so unclosed brackets like "((" pass', correct: true, why: 'A valid string must close every opener. The last line should be return st.isEmpty();' },
            { text: 'It should return false when it sees a closing bracket with an empty stack', why: 'It already does that. That check handles ")(" correctly; the missing check is at the end.' },
            { text: 'ArrayDeque cannot hold Character', why: 'It holds any object type, and chars autobox to Character.' },
          ],
        },
        {
          id: 'cd-stack-q3',
          kind: 'choice',
          level: 2,
          prompt: 'What is the time complexity of the Daily Temperatures solution with a while loop inside the for loop?',
          options: [
            { text: 'O(n), because each index is pushed once and popped at most once', correct: true, why: 'Count total pushes and pops instead of multiplying loop bounds. Both are at most n.' },
            { text: 'O(n²), because of the nested loop', why: 'The while loop cannot pop more than was pushed. Across the whole run it executes at most n times.' },
            { text: 'O(n log n)', why: 'There is no sorting or halving. Stack push and pop are O(1).' },
          ],
        },
        {
          id: 'cd-stack-q4',
          kind: 'choice',
          level: 3,
          prompt: 'You adapt the template to find the next smaller element to the right. What must change?',
          options: [
            { text: 'Keep the stack increasing: pop while the current value is smaller than the value at the top', correct: true, why: 'Each popped element has just met its first smaller value on the right. The elements left behind are all smaller than or equal to the newcomer, so the stack stays increasing.' },
            { text: 'Iterate from right to left with the same comparison', why: 'Iterating backward is a valid alternative design, but with the same comparison it still finds greater elements, not smaller ones.' },
            { text: 'Use a queue instead of a stack', why: 'The element that needs answering first is the most recent one, which is stack (LIFO) behavior.' },
          ],
        },
      ],
    },
    {
      id: 'cd-binary-search',
      title: 'Binary search, including on the answer',
      hook: 'Binary search finds the boundary of any monotonic yes/no predicate in O(log n) checks, whether over a sorted array or over a range of possible answers.',
      minutes: 20,
      predict: {
        prompt: 'Koko must eat all the bananas within 8 hours and wants the slowest speed that works. If speed 5 works, does speed 6 work?',
        options: ['Yes, always', 'Not necessarily', 'Only if 6 divides the pile sizes'],
        reveal: 'Yes. Eating faster never takes longer. That monotonic "fails, fails, ..., works, works" shape is all binary search needs, even though there is no sorted array anywhere in the problem.',
      },
      explain: {
        story: {
          body: [
            'Guessing a number between 1 and 1,000 with "higher" or "lower" hints takes at most 10 guesses, because each guess halves the range. That is binary search.',
            'The bigger idea is that you can binary search any question whose answers look like no, no, no, yes, yes. "Can Koko finish at speed k?" and "Can we ship everything in D days with capacity c?" have that shape. You search the range of possible answers, not an array.',
          ],
          takeaway: 'Sorted data is one case; a monotonic predicate is the general case.',
        },
        visual: {
          body: [
            'Draw the candidate answers on a line and mark each as F (fails) or T (works). The answer is the first T. lo and hi bracket it, and every check moves one of them to mid.',
          ],
          code: `speed k:   1  2  3  4  5  6  7  8 ... max(piles)
ok(k)?     F  F  F  T  T  T  T  T
           lo             mid               hi
ok(mid) true  -> hi = mid       (answer is mid or left)
ok(mid) false -> lo = mid + 1   (answer is right of mid)
stop when lo == hi: that is the first T`,
          takeaway: 'Find the first T. Keep it inside [lo, hi] at all times.',
        },
        math: {
          body: [
            'Invariant: the answer always lies in [lo, hi]. With mid = lo + (hi − lo) / 2 (rounds down, avoids overflow), "hi = mid" and "lo = mid + 1" each shrink the range, so the loop ends when lo == hi. Writing "lo = mid" with a rounded-down mid can loop forever when hi = lo + 1.',
            'Cost: O(log R) predicate checks for a range of size R. log₂(10⁹) ≈ 30, so even huge ranges need only about 30 checks. For Koko, each check sums ceil(pile / k) over n piles, giving O(n log M) where M is the largest pile.',
            'Rotated sorted array: at least one half around mid is always sorted. Check whether the target lies inside the sorted half; if yes go there, otherwise go to the other half. Still O(log n).',
          ],
          formula: 'mid = lo + (hi − lo) / 2\nfirst true:  ok(mid) ? hi = mid : lo = mid + 1;   loop while lo < hi\nceil(a / b) = (a + b − 1) / b   (positive ints)\nchecks ≈ log₂(range)',
          takeaway: 'Answer range + monotonic check + O(log range) = binary search on the answer.',
        },
        example: {
          body: [
            'Koko Eating Bananas: piles of bananas, h hours, one pile per hour at most k bananas. The answer lies in [1, max(piles)]. The check sums hours at speed k; use long because the sum can exceed int when there are many large piles.',
            'Capacity To Ship Packages Within D Days is the same shape with range [max(weights), sum(weights)] and a greedy day-counting check. Split Array Largest Sum is identical in disguise. Canonical classic problems: Binary Search, Search in Rotated Sorted Array, Find Minimum in Rotated Sorted Array.',
          ],
          code: `int minEatingSpeed(int[] piles, int h) {
  int lo = 1, hi = 0;
  for (int p : piles) hi = Math.max(hi, p);
  while (lo < hi) {
    int mid = lo + (hi - lo) / 2;
    if (hoursAt(piles, mid) <= h) hi = mid;   // mid works: go left
    else lo = mid + 1;                        // too slow: go right
  }
  return lo;
}

long hoursAt(int[] piles, int k) {
  long hours = 0;
  for (int p : piles) hours += (p + k - 1) / k;   // ceil(p / k)
  return hours;
}`,
          takeaway: 'Write ok(x), prove it is monotonic, pick [lo, hi], reuse the loop.',
          task: {
            title: 'Koko eating bananas',
            problem: 'Given piles of bananas and h hours, where each hour one pile is eaten at up to k bananas, return the smallest whole k that finishes every pile within h hours.',
            given: 'piles = [3, 6, 7, 11], h = 8',
            result: '4',
          },
        },
      },
      checks: [
        {
          id: 'cd-binary-search-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which pattern fits: "Find the minimum ship capacity that lets you ship all packages, in order, within D days."',
          options: [
            { text: 'Binary search on the capacity, with a greedy check of how many days a given capacity needs', correct: true, why: 'If capacity c works, every larger capacity works too. That monotonic predicate over [max weight, total weight] is the trigger for binary search on the answer.' },
            { text: 'Sort the packages and use two pointers', why: 'The packages must ship in order, so sorting changes the problem. The question asks for a minimum value that satisfies a condition.' },
            { text: 'Sliding window over the packages', why: 'The window idea is close to the check (filling one day greedily), but you still need to search over capacities to find the minimum.' },
          ],
        },
        {
          id: 'cd-binary-search-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug in this "first true" search.',
          context: `int lo = 0, hi = n - 1;
while (lo < hi) {
  int mid = lo + (hi - lo) / 2;
  if (ok(mid)) hi = mid;
  else lo = mid;
}
return lo;`,
          options: [
            { text: 'lo = mid can loop forever: when hi = lo + 1 and ok(lo) is false, mid equals lo and nothing changes', correct: true, why: 'If ok(mid) is false, mid is not the answer, so exclude it with lo = mid + 1. Every branch must shrink the range.' },
            { text: 'mid should be (lo + hi) / 2', why: 'lo + (hi − lo) / 2 is the same value without the risk of overflowing lo + hi. It is the safer form.' },
            { text: 'The loop condition should be lo <= hi', why: 'lo < hi fits the "converge to one index" style used here. lo <= hi belongs to the style that returns from inside the loop.' },
          ],
        },
        {
          id: 'cd-binary-search-q3',
          kind: 'choice',
          level: 2,
          prompt: 'What is the time complexity of the Koko Eating Bananas solution for n piles with the largest pile M?',
          options: [
            { text: 'O(n log M)', correct: true, why: 'Binary search over [1, M] takes about log₂M iterations, and each iteration runs the O(n) hours check.' },
            { text: 'O(log M)', why: 'That counts only the iterations. Each one must compute the hours over all n piles.' },
            { text: 'O(n · M)', why: 'That is trying every speed from 1 to M, which is the brute force that binary search replaces.' },
          ],
        },
        {
          id: 'cd-binary-search-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Searching for target 0 in the rotated sorted array [4, 5, 6, 7, 0, 1, 2]. lo = 0, hi = 6, mid = 3 (value 7). What should the next step be?',
          options: [
            { text: 'The left half [4..7] is sorted because nums[lo] ≤ nums[mid]; 0 is not in [4, 7], so search the right half: lo = mid + 1', correct: true, why: 'In a rotated array one side of mid is always sorted. Use that side\'s endpoints to decide whether the target can be there.' },
            { text: '0 < 7, so search the left half', why: 'That reasoning only holds in a fully sorted array. Here the small values sit to the right of the rotation point.' },
            { text: 'Fall back to linear search, since the array is not sorted', why: 'It is still O(log n) with distinct values. Linear search gives up the property the problem is testing.' },
          ],
        },
        {
          id: 'cd-binary-search-q5',
          kind: 'choice',
          level: 3,
          prompt: 'What property must a problem have for "binary search on the answer" to be correct?',
          options: [
            { text: 'The feasibility check is monotonic: once a candidate works, every larger (or every smaller) candidate also works', correct: true, why: 'Binary search finds the single boundary between fails and works. Without monotonicity there can be several boundaries, and halving can throw the answer away.' },
            { text: 'The input array must be sorted', why: 'Koko and Ship Within D Days have unsorted inputs. What must be ordered is the predicate over candidate answers.' },
            { text: 'The answer must be less than n', why: 'The answer range can be anything, such as speeds up to 10⁹. Only the predicate\'s shape matters.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'cd-binary-search-r1',
          prompt: 'Koko Eating Bananas: there are n piles of bananas and h hours. Each hour Koko picks one pile and eats up to k bananas from it. Find the minimum k that lets her finish within h hours. Walk me through your approach before you code.',
          seconds: 150,
          outline: [
            'Clarify: h ≥ number of piles, pile sizes up to 10⁹, one pile per hour',
            'Brute force: try every k from 1 upward, O(n · M)',
            'Spot the monotonic predicate: if k works, any larger k works',
            'Binary search on k over [1, max pile] with an hours check using ceiling division',
            'Complexity: O(n log M) time, O(1) space',
            'Edge cases and test: h equals number of piles (answer is max pile), long for the hours sum, one pile',
          ],
          model: 'Let me confirm a few things. Is h always at least the number of piles, so an answer exists? How large can the piles get? And within an hour she only eats from one pile, even if she finishes it early? Assuming yes, the brute force is to try k equals 1, 2, 3 and so on, and for each k add up the hours, which is the ceiling of pile over k for each pile. That is O(n times M), where M is the largest pile, which is too slow if piles go up to a billion. The key observation is that eating faster never takes longer, so if speed k works, every faster speed works too. That gives a fails-then-works shape, so I can binary search on k. The range is 1 to the largest pile, because at that speed every pile takes one hour. For each mid, I compute the hours. If it fits in h, mid might be the answer, so I move hi to mid; otherwise I move lo to mid plus one. When they meet, that is the minimum speed. Each check is O(n) and there are about log M checks, so O(n log M) time and constant space. I will sum hours in a long to avoid overflow, and test the case where h equals the number of piles, where the answer must be the largest pile.',
          pitfalls: [
            'Not explaining why the predicate is monotonic, which is what justifies binary search',
            'Using lo = mid and creating an infinite loop',
            'Using floating-point division or Math.ceil on ints instead of (p + k − 1) / k',
            'Summing hours in an int when there are many large piles',
          ],
          followUps: [
            'What would change if the answer could be a real number instead of an integer?',
            'How would you solve Capacity To Ship Packages Within D Days with the same idea?',
            'Can you tighten the lower bound of the search range?',
          ],
        },
      ],
    },
    {
      id: 'cd-linked-list',
      title: 'Linked lists: dummy node, fast/slow, reversal',
      hook: 'Three techniques (a dummy head, fast and slow pointers, and in-place reversal) cover almost every linked-list interview question in O(n) time and O(1) space.',
      minutes: 18,
      explain: {
        story: {
          body: [
            'A linked list is a scavenger hunt: each clue only tells you where the next one is. You cannot jump to the middle, and if you overwrite a clue before reading it, the rest of the hunt is lost.',
            'Fast and slow pointers are two runners on the same track. If the track loops, the fast runner eventually laps the slow one. If it does not, the fast runner reaches the end when the slow one is halfway.',
            'A dummy node is a placeholder before the real head, so "insert or delete at the head" is no longer a special case.',
          ],
          takeaway: 'Save next before you rewire; use a dummy so the head is not special.',
        },
        visual: {
          body: [
            'Draw boxes with arrows, and three labels: prev, cur, next. Reversal is four moves per node: save next, flip the arrow back to prev, step prev forward, step cur forward.',
          ],
          code: `before:  null   1 -> 2 -> 3 -> null
         prev  cur
step:    next = cur.next; cur.next = prev; prev = cur; cur = next
after 1: null <- 1    2 -> 3 -> null
                prev cur
done:    null <- 1 <- 2 <- 3     return prev (3)

dummy -> 1 -> 2 -> 3     remove head? dummy.next = dummy.next.next`,
          takeaway: 'Reversal returns prev, not cur (cur ends as null).',
        },
        math: {
          body: [
            'Floyd\'s cycle detection: slow moves 1 step, fast moves 2. Once both are inside a cycle of length L, the gap between them shrinks by 1 each step, so they meet within L steps. Total O(n) time, O(1) space. To find where the cycle starts, reset one pointer to head and move both 1 step at a time; they meet at the cycle entry.',
            'Middle of a list: when fast reaches the end, slow is at the middle (for even length, the second middle with while (fast != null && fast.next != null)). Kth from the end: move one pointer k steps ahead, then move both until the leader hits the end.',
            'Iterative reversal is O(n) time and O(1) space. The recursive version is also O(n) time but uses O(n) stack space, which matters for long lists.',
          ],
          formula: 'cycle check:  while (fast != null && fast.next != null) { slow = slow.next; fast = fast.next.next; if (slow == fast) ... }\nreverse:      O(n) time, O(1) space iterative, O(n) stack recursive',
          takeaway: 'Guard fast and fast.next before stepping twice.',
        },
        example: {
          body: [
            'Merge Two Sorted Lists shows the dummy node. Build the result behind a dummy, attach the smaller head each step, and return dummy.next. Without the dummy you would need special code to choose the first node.',
            'Canonical problems: Reverse Linked List, Linked List Cycle (and Cycle II for the start), Merge Two Sorted Lists, Remove Nth Node From End of List, Reorder List (find middle, reverse second half, merge), Palindrome Linked List.',
          ],
          code: `ListNode mergeTwoLists(ListNode a, ListNode b) {
  ListNode dummy = new ListNode(0), tail = dummy;
  while (a != null && b != null) {
    if (a.val <= b.val) { tail.next = a; a = a.next; }
    else { tail.next = b; b = b.next; }
    tail = tail.next;
  }
  tail.next = (a != null) ? a : b;   // attach the leftover
  return dummy.next;
}`,
          takeaway: 'Return dummy.next, never dummy.',
          task: {
            title: 'Merge two sorted lists',
            problem: 'Given the heads of two linked lists, each sorted in ascending order, join their nodes into one sorted list and return its head.',
            given: 'a = [1, 2, 4], b = [1, 3, 4] (as linked lists)',
            result: 'The list [1, 1, 2, 3, 4, 4]',
          },
        },
      },
      checks: [
        {
          id: 'cd-linked-list-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Why do so many linked-list solutions start with ListNode dummy = new ListNode(0); dummy.next = head;?',
          options: [
            { text: 'It gives the head a predecessor, so removing or inserting at the head works the same as anywhere else', correct: true, why: 'Without it, deleting the first node or building a new list needs special-case code. With it, you return dummy.next at the end.' },
            { text: 'It makes the list faster to traverse', why: 'It adds one node and changes nothing about traversal cost. Its value is simpler, less buggy code.' },
            { text: 'Java requires a sentinel node for linked lists', why: 'There is no such requirement. It is purely a technique to remove edge cases.' },
          ],
        },
        {
          id: 'cd-linked-list-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug in this reversal.',
          context: `ListNode prev = null, cur = head;
while (cur != null) {
  cur.next = prev;
  prev = cur;
  cur = cur.next;
}
return prev;`,
          options: [
            { text: 'cur.next is overwritten before it is saved, so cur = cur.next moves back to prev and the rest of the list is lost', correct: true, why: 'After the first iteration cur becomes null (the old prev), so only the head is "reversed". Save ListNode next = cur.next first, then advance with cur = next.' },
            { text: 'It should return cur', why: 'At the end cur is null. prev points at the new head, so returning prev is correct, once the save is fixed.' },
            { text: 'prev should start as head', why: 'The old head becomes the new tail, whose next must be null. Starting prev at null does that.' },
          ],
        },
        {
          id: 'cd-linked-list-q3',
          kind: 'choice',
          level: 2,
          prompt: 'In Floyd\'s cycle detection, fast moves two steps each iteration. Which loop condition is safe?',
          options: [
            { text: 'while (fast != null && fast.next != null)', correct: true, why: 'fast.next.next needs both fast and fast.next to be non-null. Checking both prevents a NullPointerException on lists with no cycle.' },
            { text: 'while (fast.next != null)', why: 'If fast itself becomes null (even-length list), reading fast.next throws a NullPointerException.' },
            { text: 'while (slow != fast)', why: 'Both start at head, so this never enters the loop, and on a list without a cycle it would also run into null.' },
          ],
        },
        {
          id: 'cd-linked-list-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Palindrome Linked List: your first solution copies values into an ArrayList and checks it with two pointers. The interviewer asks for O(1) extra space. What changes?',
          options: [
            { text: 'Find the middle with fast/slow, reverse the second half in place, compare the halves node by node, then optionally reverse it back', correct: true, why: 'Combines two templates in O(n) time and O(1) space. Restoring the list afterward is a nice touch to mention, since you mutated the input.' },
            { text: 'Use recursion to compare from both ends', why: 'The recursive approach works, but its call stack is O(n), so it does not meet O(1) space.' },
            { text: 'It is impossible without extra space', why: 'In-place reversal of half the list makes it possible.' },
          ],
        },
      ],
    },
    {
      id: 'cd-heap',
      title: 'Heaps, top-K and k-way merge',
      hook: 'A heap gives the current smallest (or largest) item in O(log n), which makes "top K", "merge K sorted" and "running median" problems efficient.',
      minutes: 18,
      explain: {
        story: {
          body: [
            'A heap is a hospital triage desk. People arrive in any order, but the desk always knows who is most urgent, and adding or removing a patient is quick.',
            'For "top K largest", keep a small waiting room of size K where the weakest member sits by the door (a min-heap). Each newcomer either beats the weakest, who leaves, or does not get in. At the end the room holds the K largest.',
          ],
          takeaway: 'K largest: min-heap of size K. K smallest: max-heap of size K.',
        },
        visual: {
          body: [
            'Draw a heap as a binary tree where every parent is no larger than its children (min-heap), stored level by level in an array. Only the root is guaranteed to be the minimum; siblings are in no particular order.',
            'For k-way merge, draw K sorted lists side by side with one arrow at the front of each. The heap holds those K front elements; pop the smallest, output it, and push the next element from the same list.',
          ],
          code: `min-heap as array: [1, 3, 2, 7, 4, 5]
          1
        3   2
       7 4 5
children of index i: 2i+1, 2i+2   parent: (i−1)/2

k-way merge, K = 3:
list A: 1 4 7     heap {1A, 2B, 3C} -> pop 1A, push 4A
list B: 2 5 8     heap {2B, 3C, 4A} -> pop 2B, push 5B
list C: 3 6 9     ...`,
          takeaway: 'The heap holds at most one candidate per list.',
        },
        math: {
          body: [
            'Binary heap costs: offer and poll O(log n), peek O(1), building from n items O(n). Top K with a size-K heap is O(n log K) time and O(K) space, which beats sorting (O(n log n)) when K is much smaller than n.',
            'Merging K sorted lists with N total elements is O(N log K): every element is pushed and popped once, and the heap never holds more than K items. Running median uses two heaps (a max-heap for the lower half, a min-heap for the upper half, sizes within 1): add is O(log n), median is O(1).',
            'For the single kth largest, Quickselect averages O(n) time but has an O(n²) worst case (randomized pivots make it very unlikely). For top K frequent elements, bucket sort by frequency is O(n).',
          ],
          formula: 'top K of n:        O(n log K) time, O(K) space\nmerge K lists:     O(N log K), N = total elements\nheapify:           O(n)\nquickselect:       O(n) average, O(n²) worst',
          takeaway: 'The heap size, not the input size, goes inside the log.',
        },
        example: {
          body: [
            'Kth Largest Element in an Array: push each number into a min-heap and pop whenever the size exceeds k. The heap then holds the k largest, and its root is the kth largest.',
            'Canonical problems: Kth Largest Element in an Array, Top K Frequent Elements, K Closest Points to Origin, Merge k Sorted Lists, Find Median from Data Stream, Task Scheduler.',
          ],
          code: `int findKthLargest(int[] nums, int k) {
  PriorityQueue<Integer> heap = new PriorityQueue<>();   // min-heap
  for (int x : nums) {
    heap.offer(x);
    if (heap.size() > k) heap.poll();   // evict the smallest
  }
  return heap.peek();                   // smallest of the k largest
}

// merge k sorted lists: heap ordered by node value
PriorityQueue<ListNode> pq = new PriorityQueue<>((a, b) -> Integer.compare(a.val, b.val));
for (ListNode head : lists) if (head != null) pq.offer(head);`,
          takeaway: 'Evict when size > k; the root is the kth best.',
          task: {
            title: 'Kth largest element',
            problem: 'Given an array of integers and k, return the kth largest value, counting repeated values separately. The last two lines begin a second task: merging k sorted lists.',
            given: 'nums = [3, 2, 1, 5, 6, 4], k = 2',
            result: '5',
          },
        },
      },
      checks: [
        {
          id: 'cd-heap-q1',
          kind: 'choice',
          level: 1,
          prompt: 'To keep the K largest elements seen so far in a stream, which heap should you use?',
          options: [
            { text: 'A min-heap capped at size K, evicting the root when it grows past K', correct: true, why: 'The root is the weakest of the current top K, which is exactly the one to compare against and evict. Memory stays O(K).' },
            { text: 'A max-heap holding every element', why: 'That works for a fixed array (pop K times), but it stores everything: O(n) space and O(n log n) for the inserts in a stream.' },
            { text: 'A max-heap capped at size K', why: 'A max-heap\'s root is the largest, so you would evict your best element instead of your weakest.' },
          ],
        },
        {
          id: 'cd-heap-q2',
          kind: 'choice',
          level: 2,
          prompt: 'What is the time complexity of findKthLargest with a min-heap capped at size k, over n numbers?',
          options: [
            { text: 'O(n log k)', correct: true, why: 'Each of the n numbers does an offer and at most one poll on a heap of size at most k + 1, each O(log k).' },
            { text: 'O(n log n)', why: 'That would be the case if the heap grew to n. Capping it at k is what puts k inside the log.' },
            { text: 'O(k log n)', why: 'You still have to look at all n numbers, so n must appear outside the log.' },
          ],
        },
        {
          id: 'cd-heap-q3',
          kind: 'choice',
          level: 3,
          prompt: 'You present the O(n log k) heap solution for Kth Largest Element. The interviewer asks: "Can you do O(n) on average?" What do you propose?',
          options: [
            { text: 'Quickselect: partition around a random pivot and recurse only into the side containing the kth position; O(n) average, O(n²) worst case', correct: true, why: 'Each partition is linear, and on average the remaining range halves, so the total is about n + n/2 + n/4 ... = O(n). Mention the worst case and the random pivot that makes it unlikely.' },
            { text: 'Sort the array and index into it', why: 'Sorting is O(n log n), which is slower than the heap when k is small.' },
            { text: 'Use a bigger heap', why: 'Heap size only changes the log factor. Getting to O(n) requires avoiding a full ordering altogether.' },
          ],
        },
        {
          id: 'cd-heap-q4',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug in this Merge k Sorted Lists setup. Some of the input lists are empty (null).',
          context: `PriorityQueue<ListNode> pq = new PriorityQueue<>((a, b) -> Integer.compare(a.val, b.val));
for (ListNode head : lists) pq.offer(head);
ListNode dummy = new ListNode(0), tail = dummy;
while (!pq.isEmpty()) {
  ListNode n = pq.poll();
  tail.next = n; tail = n;
  if (n.next != null) pq.offer(n.next);
}
return dummy.next;`,
          options: [
            { text: 'It offers null heads into the heap; PriorityQueue rejects null with a NullPointerException, so skip null heads', correct: true, why: 'PriorityQueue does not permit null elements. Guard with if (head != null) pq.offer(head).' },
            { text: 'The comparator should use subtraction', why: 'Integer.compare is the safe form. Subtraction risks overflow.' },
            { text: 'It never advances within a list', why: 'It does: after polling a node it pushes n.next, the next node from the same list.' },
          ],
        },
        {
          id: 'cd-heap-q5',
          kind: 'choice',
          level: 2,
          prompt: 'Merge k Sorted Lists has N nodes in total across k lists. What is the complexity of the heap solution?',
          options: [
            { text: 'O(N log k) time, O(k) extra space for the heap', correct: true, why: 'Each node is pushed and popped once, and the heap holds at most one node per list.' },
            { text: 'O(N log N) time', why: 'The heap never grows beyond k nodes, so log k, not log N.' },
            { text: 'O(N · k) time', why: 'That is the cost of scanning all k list heads for the minimum at every step. The heap replaces that scan with O(log k).' },
          ],
        },
      ],
    },
    {
      id: 'cd-intervals',
      title: 'Intervals',
      hook: 'Sort intervals by start, then sweep once while comparing each interval with the last one you kept; this solves merging, inserting and most scheduling questions.',
      minutes: 15,
      explain: {
        story: {
          body: [
            'Think of a shared calendar. Once meetings are sorted by start time, you only ever need to compare the next meeting with the most recent block you have: it either overlaps that block and extends it, or it starts a new block.',
            'Scheduling questions add one twist: "how many rooms do we need?" becomes "how many meetings are running at the same moment, at worst?", which a heap of end times or a sweep over sorted starts and ends answers.',
          ],
          takeaway: 'Sort by start, then each interval only needs to look at the last one kept.',
        },
        visual: {
          body: [
            'Draw each interval as a bar on a number line, stacked in start order. Merging is sliding bars together whenever the next bar starts before the current block ends.',
          ],
          code: `input sorted by start: [1,3] [2,6] [8,10] [9,12] [15,18]
1  3                      [1-------3]
2  6                         [2---------6]      overlaps -> [1,6]
8 10                                        [8----10]
9 12                                           [9-----12]  -> [8,12]
15 18                                                         [15--18]
result: [1,6] [8,12] [15,18]`,
          takeaway: 'Overlap with the last kept block: extend it. Otherwise: start a new block.',
        },
        math: {
          body: [
            'Two closed intervals [a, b] and [c, d] overlap exactly when a ≤ d and c ≤ b. After sorting by start, you only need cur.start ≤ last.end. Whether touching intervals like [1, 2] and [2, 3] overlap depends on the problem, so ask.',
            'Merge and Meeting Rooms II are O(n log n) for the sort plus O(n) for the sweep (or O(n log n) with a heap). Insert Interval on an already sorted list is O(n): copy intervals that end before the new one, merge the ones that overlap it, copy the rest.',
            'For "remove the fewest intervals so the rest do not overlap" (Non-overlapping Intervals), sort by end and greedily keep the interval that finishes earliest. That leaves the most room for the rest.',
          ],
          formula: 'overlap([a,b],[c,d])  ⇔  a ≤ d and c ≤ b\nmerge:            sort by start, O(n log n)\nrooms needed:     max number of intervals active at once\nfewest removals:  sort by end, greedy',
          takeaway: 'Sort by start to merge; sort by end to keep the most intervals.',
        },
        example: {
          body: [
            'Merge Intervals is the template. Meeting Rooms II reuses the sort: keep a min-heap of end times for rooms in use; for each meeting, if the earliest-ending room is free (heap.peek() ≤ start, when end times are exclusive), reuse it by polling; then push this meeting\'s end. The heap\'s final size is the number of rooms.',
            'Canonical problems: Merge Intervals, Insert Interval, Non-overlapping Intervals, Meeting Rooms, Meeting Rooms II.',
          ],
          code: `int[][] merge(int[][] intervals) {
  Arrays.sort(intervals, (a, b) -> Integer.compare(a[0], b[0]));
  List<int[]> out = new ArrayList<>();
  for (int[] cur : intervals) {
    if (out.isEmpty() || out.get(out.size() - 1)[1] < cur[0]) {
      out.add(cur);                              // gap: new block
    } else {
      int[] last = out.get(out.size() - 1);
      last[1] = Math.max(last[1], cur[1]);       // overlap: extend
    }
  }
  return out.toArray(new int[0][]);
}`,
          takeaway: 'Extend with Math.max, because a later interval can sit entirely inside the block.',
          task: {
            title: 'Merge intervals',
            problem: 'Given a list of [start, end] intervals in any order, merge every group that overlaps or touches and return the merged intervals sorted by start.',
            given: 'intervals = [[1, 3], [2, 6], [8, 10], [15, 18]]',
            result: '[[1, 6], [8, 10], [15, 18]]',
          },
        },
      },
      checks: [
        {
          id: 'cd-intervals-q1',
          kind: 'choice',
          level: 1,
          prompt: 'What is the usual first step for Merge Intervals?',
          options: [
            { text: 'Sort the intervals by start time', correct: true, why: 'Once sorted by start, any interval that overlaps the current block must come right after it, so one linear sweep suffices.' },
            { text: 'Sort the intervals by length', why: 'Length says nothing about position. Overlapping intervals could end up far apart in that order.' },
            { text: 'Build a HashMap from start to end', why: 'Hashing loses order, and order is what lets you compare each interval only with its neighbor.' },
          ],
        },
        {
          id: 'cd-intervals-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug. Input: [[1, 10], [2, 3]].',
          context: `for (int[] cur : intervals) {   // already sorted by start
  if (out.isEmpty() || out.get(out.size() - 1)[1] < cur[0]) out.add(cur);
  else out.get(out.size() - 1)[1] = cur[1];
}`,
          options: [
            { text: 'It sets the end to cur[1] instead of Math.max(last end, cur[1]), so [1, 10] shrinks to [1, 3]', correct: true, why: 'An interval nested inside the current block has a smaller end. Always keep the larger of the two ends.' },
            { text: 'The overlap test should use <= instead of <', why: 'That only changes whether touching intervals merge, which is a requirements question. The nested-interval bug happens either way.' },
            { text: 'It should sort by end time', why: 'Merging needs start order. Sorting by end is the right choice for the greedy "fewest removals" problem.' },
          ],
        },
        {
          id: 'cd-intervals-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Meeting Rooms II: given meeting intervals, return the minimum number of rooms. Which approach and complexity is right?',
          options: [
            { text: 'Sort by start, keep a min-heap of end times, free a room when the earliest end is at or before the next start: O(n log n)', correct: true, why: 'The heap size at any moment is the number of rooms in use, and its maximum (its final size with this method) is the answer. Sorting and n heap operations are each O(n log n).' },
            { text: 'Merge the intervals and count the merged blocks', why: 'Merging counts separate busy periods, not simultaneous meetings. Three overlapping meetings merge into one block but need three rooms.' },
            { text: 'Count pairs of overlapping meetings', why: 'Pairwise overlaps are O(n²) to compute and do not directly give the peak number running at once.' },
          ],
        },
        {
          id: 'cd-intervals-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Insert Interval: the list is already sorted and non-overlapping, and you must insert one new interval. Your plan is to append it and re-run Merge Intervals, which is O(n log n). The interviewer asks for O(n). What changes?',
          options: [
            { text: 'Skip the sort and do one linear pass: copy intervals ending before the new one, merge all that overlap it into it, then copy the rest', correct: true, why: 'The input order is already known, so sorting is wasted work (the U in BUD). Three phases of a single scan give O(n).' },
            { text: 'Binary search for the position, which makes it O(log n)', why: 'Binary search can find where to start, but building the output still copies up to n intervals, so the total stays O(n).' },
            { text: 'Use a faster sort', why: 'No comparison sort beats O(n log n). The improvement comes from not sorting at all.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'cd-linear-q1',
      kind: 'choice',
      level: 3,
      prompt: 'Which pattern fits: "Stock Spanner: for each new day\'s price, return how many consecutive days, ending today, had a price less than or equal to today\'s."',
      options: [
        { text: 'Monotonic decreasing stack of (price, span) pairs; pop and add spans while the top price is ≤ today', correct: true, why: 'Each day absorbs the spans of the smaller days it pops, so each day is pushed and popped once: amortized O(1) per call.' },
        { text: 'Binary search over the past prices', why: 'Past prices are not sorted, so there is no monotonic predicate to search.' },
        { text: 'A min-heap of past prices', why: 'A heap knows the smallest price but not which ones are contiguous with today. The question is about a consecutive run.' },
      ],
    },
    {
      id: 'cd-linear-q2',
      kind: 'choice',
      level: 3,
      prompt: 'Split Array Largest Sum: split an array of non-negative integers into m contiguous parts to minimize the largest part sum. Which approach is standard, and what is the search range?',
      options: [
        { text: 'Binary search on the answer over [max element, total sum], checking greedily whether m parts suffice: O(n log(sum))', correct: true, why: 'If a limit works, every larger limit works too. No part can be smaller than the max element, and one part holding everything gives the total sum.' },
        { text: 'Sort the array and use two pointers', why: 'Parts must be contiguous in the original order, so sorting changes the problem.' },
        { text: 'A max-heap of elements, assigning the largest first', why: 'That is a greedy for unordered bin packing. Contiguity rules it out here.' },
      ],
    },
    {
      id: 'cd-linear-q3',
      kind: 'choice',
      level: 3,
      prompt: 'What is the time complexity of this code for n intervals?',
      context: `Arrays.sort(iv, (a, b) -> Integer.compare(a[0], b[0]));
PriorityQueue<Integer> ends = new PriorityQueue<>();
for (int[] m : iv) {
  if (!ends.isEmpty() && ends.peek() <= m[0]) ends.poll();
  ends.offer(m[1]);
}
return ends.size();`,
      options: [
        { text: 'O(n log n)', correct: true, why: 'The sort is O(n log n), and each of the n iterations does O(1) peek plus O(log n) poll and offer. The total is O(n log n).' },
        { text: 'O(n)', why: 'Both the sort and the heap operations carry a log factor.' },
        { text: 'O(n²)', why: 'Each iteration does at most one poll and one offer; nothing scans the heap.' },
      ],
    },
    {
      id: 'cd-linear-q4',
      kind: 'choice',
      level: 2,
      prompt: 'Remove Nth Node From End of List in one pass. Which technique is standard?',
      options: [
        { text: 'A dummy node plus two pointers: move the leader n + 1 steps ahead of the follower, then advance both until the leader is null; the follower is just before the target', correct: true, why: 'The fixed gap puts the follower at the predecessor of the node to delete, and the dummy handles deleting the head.' },
        { text: 'Reverse the list, delete the nth node, reverse again', why: 'Correct but three passes, and the prompt asked for one.' },
        { text: 'Fast pointer at double speed until it reaches the end', why: 'Double speed finds the middle. Finding the nth from the end needs a fixed gap of n, not a speed ratio.' },
      ],
    },
    {
      id: 'cd-linear-q5',
      kind: 'multi',
      level: 3,
      prompt: 'For which of these is the stated complexity correct? Select all that apply.',
      options: [
        { text: 'K Closest Points to Origin with a max-heap of size k: O(n log k)', correct: true, why: 'Each point does O(log k) work against a heap that never exceeds k + 1 items.' },
        { text: 'Largest Rectangle in Histogram with a monotonic stack: O(n)', correct: true, why: 'Each bar is pushed and popped once, so the total is linear.' },
        { text: 'Search in Rotated Sorted Array (distinct values): O(log n)', correct: true, why: 'Each step identifies a sorted half and discards half the range.' },
        { text: 'Find Median from Data Stream with two heaps: O(1) per add', why: 'add is O(log n) because it pushes into a heap and may move one element across. Only the median query is O(1).' },
      ],
    },
  ],
};
