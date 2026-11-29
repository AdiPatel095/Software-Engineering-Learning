import type { Unit } from '../../types.ts';

export const cdArrays: Unit = {
  id: 'cd-arrays',
  track: 'coding',
  title: 'Arrays & strings',
  icon: 'AS',
  blurb: 'The four patterns behind most array and string questions: hashing, two pointers, sliding window and prefix sums.',
  concepts: [
    {
      id: 'cd-hashing',
      title: 'Arrays and hashing',
      hook: 'A HashMap or HashSet turns "search the array again" into an O(1) lookup, which is the most common way to get from O(n²) to O(n).',
      minutes: 15,
      predict: {
        prompt: 'You need to know whether an unsorted array of a million numbers contains any duplicate. What is the fastest approach you can think of?',
        options: ['Compare every pair', 'Sort, then compare neighbors', 'Remember each number as you go and check if you have seen it'],
        reveal: 'Remembering what you have seen in a HashSet is O(n) time and O(n) space. Sorting is O(n log n) with little extra space, and comparing every pair is O(n²). Trading memory for speed like this is the core of the hashing pattern.',
      },
      explain: {
        story: {
          body: [
            'Imagine checking guests in at a party. Asking each new guest "have we met?" by walking past everyone already inside is slow. Writing names on a guest list and checking the list is instant.',
            'That guest list is a HashSet. When you need counts or positions, it becomes a HashMap: name to count, or value to index. Whenever the brute force contains an inner loop that is really a search, a hash structure can usually replace it.',
          ],
          takeaway: 'Inner loop that searches? Replace it with a hash lookup.',
        },
        visual: {
          body: [
            'Draw the array across the top and a two-column table (key, value) underneath. Move a pointer left to right; at each step, first look up something in the table, then write the current element into it.',
            'For Two Sum the lookup is "target − x", and the table maps value to index. The order (look up, then insert) is what prevents an element from matching itself.',
          ],
          code: `nums = [2, 7, 11, 15], target = 9

i=0  x=2  need 7  map {}         miss  -> put 2:0
i=1  x=7  need 2  map {2:0}      hit   -> return [0, 1]`,
          takeaway: 'Check the map, then update it.',
        },
        math: {
          body: [
            'HashMap and HashSet operations are O(1) on average, so one pass with lookups is O(n) time and O(n) space. The worst case per operation is worse when many keys collide, but in interviews you can state average O(1) and mention the caveat if asked.',
            'When keys are a small fixed alphabet (lowercase letters), an int[26] count array does the same job with less overhead. Keys must have value-based equals and hashCode: String and List<Integer> work, int[] does not (arrays use identity).',
            'Triggers: "find a pair or duplicate", "group by", "count occurrences", "first unique", and any request for O(n) on unsorted data.',
          ],
          formula: 'brute force pair search:  O(n²) time, O(1) space\nhash lookup per element:  O(n) time, O(n) space\nsort then scan:           O(n log n) time, O(1) to O(n) space',
          takeaway: 'Hashing trades O(n) memory for removing a factor of n in time.',
        },
        example: {
          body: [
            'Longest Consecutive Sequence: find the length of the longest run of consecutive integers in an unsorted array, in O(n). Put every number in a HashSet. Only start counting from x when x − 1 is not in the set, because then x begins a run.',
            'The inner while loop looks like it makes this O(n²), but each number is visited by an inner loop at most once (only from its run\'s start). Total work is O(n).',
            'Canonical problems for this pattern: Two Sum, Contains Duplicate, Valid Anagram, Group Anagrams, Longest Consecutive Sequence.',
          ],
          code: `int longestConsecutive(int[] nums) {
  Set<Integer> set = new HashSet<>();
  for (int x : nums) set.add(x);
  int best = 0;
  for (int x : set) {
    if (set.contains(x - 1)) continue;     // not the start of a run
    int len = 1;
    while (set.contains(x + len)) len++;
    best = Math.max(best, len);
  }
  return best;
}`,
          takeaway: 'Start work only at run starts, and a nested loop can still be O(n).',
          task: {
            title: 'Longest consecutive sequence',
            problem: 'Given an unsorted array of integers, return the length of the longest run of consecutive values, such as 1, 2, 3, 4, that are all present in it.',
            given: 'nums = [100, 4, 200, 1, 3, 2]',
            result: '4 (the run 1, 2, 3, 4)',
          },
        },
      },
      checks: [
        {
          id: 'cd-hashing-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which pattern fits: "Given an unsorted integer array, return true if any value appears at least twice." The interviewer wants O(n) time.',
          options: [
            { text: 'One pass with a HashSet, returning true when add() reports the value was already present', correct: true, why: 'Each lookup or insert is O(1) on average, so one pass is O(n) time with O(n) space.' },
            { text: 'Two pointers from both ends', why: 'Two pointers rely on sorted order. On unsorted data you would have to sort first, which is O(n log n).' },
            { text: 'Sort and compare neighbors', why: 'Correct, but O(n log n). It is the right answer if the interviewer asks for O(1) extra space instead.' },
          ],
        },
        {
          id: 'cd-hashing-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug. Try nums = [3, 2, 4], target = 6.',
          context: `Map<Integer, Integer> indexOf = new HashMap<>();
for (int i = 0; i < nums.length; i++) {
  indexOf.put(nums[i], i);
  int need = target - nums[i];
  if (indexOf.containsKey(need)) return new int[]{indexOf.get(need), i};
}`,
          options: [
            { text: 'It inserts before checking, so 3 matches itself and the code returns [0, 0]', correct: true, why: 'At i = 0, 3 is put in the map, then need = 3 is found immediately. Check first, then insert, so a number can only pair with an earlier one.' },
            { text: 'HashMap cannot store negative numbers', why: 'HashMap keys can be any Integer, including negatives.' },
            { text: 'It should iterate from the end', why: 'Direction does not matter. The bug is the order of the put and the lookup within each iteration.' },
          ],
        },
        {
          id: 'cd-hashing-q3',
          kind: 'choice',
          level: 2,
          prompt: 'For Group Anagrams, a teammate uses the 26-letter count array itself as the HashMap key: Map<int[], List<String>>. Why do anagrams end up in separate groups?',
          options: [
            { text: 'Arrays use identity equals and hashCode, so two arrays with the same counts are different keys; convert to a String or List first', correct: true, why: 'int[] does not override equals or hashCode. Arrays.toString(counts) or a List<Integer> gives a value-based key.' },
            { text: 'HashMap keys cannot be arrays at all', why: 'They can, and the code compiles. It just compares arrays by reference, which is the bug.' },
            { text: 'The count array must be sorted before use as a key', why: 'The count array is already canonical. The problem is how Java compares arrays, not their contents.' },
          ],
        },
        {
          id: 'cd-hashing-q4',
          kind: 'choice',
          level: 3,
          prompt: 'In the Longest Consecutive Sequence solution, there is a while loop inside a for loop. The interviewer asks why it is O(n) and not O(n²). What is the key reason?',
          options: [
            { text: 'The while loop only runs from the start of each run (when x − 1 is absent), so across all starts it visits each number once', correct: true, why: 'Without the start check, every element of a long run would re-walk it, giving O(n²). With it, the total inner-loop work is the sum of run lengths, which is n.' },
            { text: 'HashSet lookups are O(1)', why: 'That is necessary but not sufficient. Without the start check you would still make O(n²) O(1) lookups on a long run.' },
            { text: 'Sets have no duplicates', why: 'Deduplication helps a little but does not bound the nested loop by itself.' },
          ],
        },
        {
          id: 'cd-hashing-q5',
          kind: 'choice',
          level: 3,
          prompt: 'You solved Contains Duplicate with a HashSet in O(n) time. The interviewer says: "Now do it with O(1) extra space." What changes?',
          options: [
            { text: 'Sort the array in place and compare adjacent elements: O(n log n) time, O(1) extra space (aside from the sort\'s own stack)', correct: true, why: 'You trade time for space. Duplicates become neighbors after sorting. Mention that it mutates the input and ask whether that is allowed.' },
            { text: 'Use a smaller HashSet', why: 'Any set that remembers past values grows with n in the worst case, so it is not O(1) space.' },
            { text: 'Compare every pair', why: 'It is O(1) space, but O(n²) time. Sorting gives the same space with much better time.' },
          ],
        },
      ],
    },
    {
      id: 'cd-two-pointers',
      title: 'Two pointers',
      hook: 'Two indices moving through an array, either toward each other or in the same direction, can solve pair and in-place problems in O(n) time and O(1) space.',
      minutes: 15,
      explain: {
        story: {
          body: [
            'Picture two people at opposite ends of a sorted bookshelf looking for two books whose page counts add to a target. If the pair is too small, the left person moves right to a bigger book. If too big, the right person moves left. Each move rules out a book for good.',
            'The same-direction version is a reader and a writer walking down the array together. The reader looks at every element; the writer only advances when something is worth keeping. That is how you remove duplicates or zeros in place.',
          ],
          takeaway: 'Each pointer move must permanently rule something out.',
        },
        visual: {
          body: [
            'Draw the sorted array with an L arrow under the first cell and an R arrow under the last. Write the sum above them, and an arrow showing which one moves.',
          ],
          code: `target = 9
[1, 2, 4, 7, 11]
 L            R    1+11=12 > 9  -> R--
 L        R        1+7 = 8 < 9  -> L++
    L     R        2+7 = 9      -> found

same direction (remove duplicates from sorted):
[1, 1, 2, 2, 3]   read r scans all; write w keeps new values
 w  r`,
          takeaway: 'Too small, move left up; too big, move right down.',
        },
        math: {
          body: [
            'Why it is correct on sorted input: if nums[L] + nums[R] < target, then nums[L] plus any element at or left of R is also too small, so L can never be part of an answer and is discarded. The symmetric argument discards R when the sum is too big.',
            'Each step moves one pointer inward, so there are at most n steps: O(n) time, O(1) space. If the input is unsorted, sorting first adds O(n log n). 3Sum fixes one element and runs two pointers on the rest: O(n²).',
            'Triggers: sorted array, pairs or triplets with a target sum, palindromes, "in place" with O(1) extra space, and "container" or "trapping water" shapes.',
          ],
          formula: 'converging pointers on sorted input:  O(n) time, O(1) space\nsort first:                          + O(n log n)\n3Sum = sort + n × two-pointer scan:  O(n²)',
          takeaway: 'Sorted order is what makes discarding an element safe.',
        },
        example: {
          body: [
            'Two Sum II (sorted input) is the template. 3Sum reuses it: sort, then for each i run the template on the subarray to its right with target −nums[i], skipping equal values to avoid duplicate triplets.',
            'Container With Most Water uses the same skeleton with a different rule: always move the shorter line, because the area is limited by the shorter side and moving the taller one can only make it worse. Canonical problems: Valid Palindrome, Two Sum II, 3Sum, Container With Most Water.',
          ],
          code: `int[] twoSumSorted(int[] nums, int target) {
  int lo = 0, hi = nums.length - 1;
  while (lo < hi) {
    int sum = nums[lo] + nums[hi];
    if (sum == target) return new int[]{lo, hi};
    if (sum < target) lo++;    // nums[lo] is too small for any partner
    else hi--;                 // nums[hi] is too big for any partner
  }
  return new int[0];
}`,
          takeaway: 'Learn this loop once; 3Sum and Container are variations of the move rule.',
          task: {
            title: 'Two sum in a sorted array',
            problem: 'Given an array sorted in ascending order and a target, return the indices of two different entries that add up to the target, or an empty array if no pair does.',
            given: 'nums = [2, 7, 11, 15], target = 9',
            result: '[0, 1]',
          },
        },
      },
      checks: [
        {
          id: 'cd-two-pointers-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which pattern fits: "Given a sorted array, find two numbers that add up to a target using O(1) extra space."',
          options: [
            { text: 'Converging two pointers from both ends', correct: true, why: 'Sorted input plus a pair condition plus O(1) space is the textbook trigger for two pointers.' },
            { text: 'A HashMap of value to index', why: 'That works in O(n) time but uses O(n) space, which the prompt rules out. It also ignores the sorted order you were given.' },
            { text: 'Sliding window', why: 'Sliding windows are for contiguous subarrays with a property. Here the two numbers can be anywhere in the array.' },
          ],
        },
        {
          id: 'cd-two-pointers-q2',
          kind: 'choice',
          level: 2,
          prompt: 'In Container With Most Water, the area is min(height[L], height[R]) × (R − L). After computing the area, which pointer should move?',
          options: [
            { text: 'The one at the shorter line', correct: true, why: 'The shorter line caps the area. Moving the taller one shrinks the width while the cap stays the same or drops, so it can never help. Moving the shorter one is the only move that might find a larger area.' },
            { text: 'The one at the taller line', why: 'The area is still capped by the shorter line, and the width shrinks, so the area can only decrease.' },
            { text: 'Both pointers every step', why: 'Moving both can skip the optimal pair. Each step should discard exactly one line that provably cannot be part of a better answer.' },
          ],
        },
        {
          id: 'cd-two-pointers-q3',
          kind: 'choice',
          level: 2,
          prompt: 'What is the time complexity of 3Sum done as: sort the array, then for each index i run a two-pointer scan over the elements to its right?',
          options: [
            { text: 'O(n²)', correct: true, why: 'Sorting is O(n log n). Then n scans of O(n) each give O(n²), which dominates the sort.' },
            { text: 'O(n log n)', why: 'That is just the sort. The n two-pointer scans add O(n²) on top.' },
            { text: 'O(n³)', why: 'That is the brute force over all triplets. The two-pointer scan replaces the two inner loops with one linear pass.' },
          ],
        },
        {
          id: 'cd-two-pointers-q4',
          kind: 'choice',
          level: 3,
          prompt: 'For the original Two Sum (unsorted, return original indices), you propose sorting and then using two pointers. The interviewer says: "Can you do it in O(n) instead of O(n log n)?" What changes?',
          options: [
            { text: 'Drop the sort and use a HashMap from value to index in one pass, trading O(n) extra space for O(n) time', correct: true, why: 'Sorting is the O(n log n) bottleneck. Hashing removes the need for order. As a bonus, sorting would have scrambled the original indices unless you sorted (value, index) pairs.' },
            { text: 'Use a faster sorting algorithm', why: 'Comparison sorting cannot beat O(n log n), so the sort itself must go.' },
            { text: 'Start the pointers in the middle', why: 'Pointer placement does not change the need for sorted order, which is where the n log n comes from.' },
          ],
        },
        {
          id: 'cd-two-pointers-q5',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug in this Valid Palindrome check that ignores non-alphanumeric characters. Try s = "!!".',
          context: `int l = 0, r = s.length() - 1;
while (l < r) {
  while (!Character.isLetterOrDigit(s.charAt(l))) l++;
  while (!Character.isLetterOrDigit(s.charAt(r))) r--;
  if (Character.toLowerCase(s.charAt(l)) != Character.toLowerCase(s.charAt(r))) return false;
  l++; r--;
}
return true;`,
          options: [
            { text: 'The inner while loops do not check l < r, so on "!!" l runs off the end and throws StringIndexOutOfBoundsException', correct: true, why: 'Every inner loop that moves a pointer needs the same bound as the outer loop: while (l < r && !isLetterOrDigit(...)).' },
            { text: 'It should compare with equals instead of !=', why: 'charAt returns a primitive char, so != compares values correctly. equals is only needed for objects.' },
            { text: 'The outer condition should be l <= r', why: 'When l == r the middle character matches itself, so l < r is correct and slightly cheaper.' },
          ],
        },
      ],
    },
    {
      id: 'cd-sliding-window',
      title: 'Sliding window (fixed and variable)',
      hook: 'For "longest, shortest or count of contiguous subarrays with a property", grow a window on the right and shrink it on the left so every element enters and leaves once.',
      minutes: 20,
      explain: {
        story: {
          body: [
            'Think of a caterpillar crawling along the array. Its head moves forward one step at a time. When its body breaks the rule (say, it now contains a repeated letter), the tail pulls forward until the body is valid again.',
            'A fixed window is the same caterpillar with a rigid length k: each step the head adds one element and the tail drops one. A variable window stretches and shrinks to find the longest or shortest valid stretch.',
          ],
          takeaway: 'Head always advances; tail advances only to restore validity.',
        },
        visual: {
          body: [
            'Draw the string with brackets marking the window and a small table of character counts beside it. Each step, write what entered, whether the window is valid, and what left.',
          ],
          code: `s = "abcabcbb", longest without repeats
[a]bcabcbb          len 1
[abc]abcbb          len 3  best 3
a[bca]bcbb          'a' repeated -> drop left 'a'
ab[cab]cbb          'b' repeated -> drop left 'b'
...                 best stays 3

each index enters once (right++) and leaves once (left++)`,
          takeaway: 'Two indices that only move forward means O(n) total.',
        },
        math: {
          body: [
            'The right pointer moves n times and the left pointer moves at most n times in total, so the nested while loop is amortized: O(n) time overall, not O(n²). Space is the size of the window state, often O(k) for k distinct characters, or O(1) for a fixed alphabet.',
            'The pattern only works when validity is monotonic: shrinking a valid window keeps it valid (for "longest") or growing a valid window keeps it valid (for "shortest"). Sums with only positive numbers have this property. Sums with negative numbers do not, which is why those problems need prefix sums instead.',
            'Where you update the answer matters. For longest, update after the shrink loop, when the window is valid. For shortest (Minimum Window Substring), update inside the shrink loop, while it is still valid.',
          ],
          formula: 'time:  O(n)   right moves n times, left moves ≤ n times\nlongest:   expand; while invalid shrink; then best = max(best, len)\nshortest:  expand; while valid { best = min(best, len); shrink }',
          takeaway: 'Monotonic validity is the precondition. Check it before reaching for a window.',
        },
        example: {
          body: [
            'Longest Substring Without Repeating Characters, the canonical variable window. Counts live in a HashMap; when the newest character\'s count exceeds 1, shrink from the left until it is back to 1.',
            'Other canonical problems: Best Time to Buy and Sell Stock (track the minimum so far as the window\'s left edge), Longest Repeating Character Replacement, Permutation in String (fixed window of the pattern\'s length), and Minimum Window Substring (shortest variant).',
          ],
          code: `int lengthOfLongestSubstring(String s) {
  Map<Character, Integer> count = new HashMap<>();
  int left = 0, best = 0;
  for (int right = 0; right < s.length(); right++) {
    char c = s.charAt(right);
    count.merge(c, 1, Integer::sum);
    while (count.get(c) > 1) {               // invalid: shrink
      count.merge(s.charAt(left), -1, Integer::sum);
      left++;
    }
    best = Math.max(best, right - left + 1);  // valid here
  }
  return best;
}`,
          takeaway: 'Expand, repair, record: in that order.',
          task: {
            title: 'Longest substring without repeats',
            problem: 'Given a string, return the length of the longest stretch of consecutive characters in which no character appears twice.',
            given: 's = "abcabcbb"',
            result: '3 (for example "abc")',
          },
        },
      },
      checks: [
        {
          id: 'cd-sliding-window-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Which pattern fits: "Return the maximum sum of any 5 consecutive elements."',
          options: [
            { text: 'Fixed-size sliding window: keep a running sum, add the new element and subtract the one that falls out', correct: true, why: 'Each slide is O(1), so the whole scan is O(n) instead of recomputing each window in O(k).' },
            { text: 'Two pointers from both ends', why: 'Converging pointers are for pairs in sorted data. This asks about contiguous blocks of fixed length.' },
            { text: 'Sort and take the five largest', why: 'Sorting destroys contiguity. The five largest values are usually not next to each other.' },
          ],
        },
        {
          id: 'cd-sliding-window-q2',
          kind: 'choice',
          level: 2,
          prompt: 'The template for Longest Substring Without Repeating Characters has a while loop inside a for loop. What is its time complexity on a string of length n?',
          options: [
            { text: 'O(n)', correct: true, why: 'left only moves forward and never past right, so across the whole run the while loop executes at most n times in total. That is amortized O(1) per step.' },
            { text: 'O(n²)', why: 'Nested loops are O(n²) only if the inner loop can restart. Here left never moves backward, so its total movement is bounded by n.' },
            { text: 'O(n log n)', why: 'Nothing here sorts or halves. Each index is added once and removed at most once.' },
          ],
        },
        {
          id: 'cd-sliding-window-q3',
          kind: 'choice',
          level: 3,
          prompt: '"Find the shortest subarray with sum at least k." The array may contain negative numbers. Why does the standard variable sliding window fail?',
          options: [
            { text: 'With negatives, shrinking the window can increase its sum, so validity is no longer monotonic and the shrink rule can discard the answer', correct: true, why: 'The window logic assumes removing from the left only makes the sum smaller. Negative values break that. The known fix (LeetCode 862) uses prefix sums with a monotonic deque.' },
            { text: 'Sliding windows cannot handle sums', why: 'They handle sums well when every value is positive, for example Minimum Size Subarray Sum.' },
            { text: 'Negative numbers make the problem unsolvable in O(n)', why: 'An O(n) solution exists with prefix sums and a monotonic deque. It is the plain window that breaks.' },
          ],
        },
        {
          id: 'cd-sliding-window-q4',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug in this "longest substring with at most k distinct characters" solution.',
          context: `for (int right = 0; right < s.length(); right++) {
  count.merge(s.charAt(right), 1, Integer::sum);
  best = Math.max(best, right - left + 1);
  while (count.size() > k) {
    char d = s.charAt(left++);
    if (count.merge(d, -1, Integer::sum) == 0) count.remove(d);
  }
}`,
          options: [
            { text: 'best is updated before the shrink loop, so it can record an invalid window with k + 1 distinct characters', correct: true, why: 'For "longest", record the answer only after the window has been repaired. Move the best update below the while loop.' },
            { text: 'Removing zero-count keys is wrong', why: 'Removing them is required, because count.size() is used as the number of distinct characters.' },
            { text: 'left++ inside charAt skips a character', why: 'Post-increment reads s.charAt(left) and then increments, which is exactly what you want here.' },
          ],
        },
        {
          id: 'cd-sliding-window-q5',
          kind: 'choice',
          level: 2,
          prompt: 'In Minimum Window Substring (shortest window of s containing all characters of t), where should you update the best answer?',
          options: [
            { text: 'Inside the shrink loop, while the window is still valid, before removing the left character', correct: true, why: 'For "shortest", every valid window you pass through while shrinking is a candidate, and the smallest one appears just before the window becomes invalid.' },
            { text: 'After the shrink loop, like the longest-window template', why: 'After shrinking, the window has just become invalid, so recording it there gives a window that misses a required character.' },
            { text: 'Only once, after the for loop ends', why: 'The final window is not necessarily the shortest. You need to record candidates as you go.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'cd-sliding-window-r1',
          prompt: 'Talk me through how you would solve Longest Substring Without Repeating Characters before you write any code.',
          seconds: 150,
          outline: [
            'Clarify: character set (ASCII or Unicode), empty string, return length only',
            'Brute force: check every substring for repeats, O(n³) or O(n²) with a set',
            'Recognize the trigger: longest contiguous substring with a property means sliding window',
            'Explain the window: expand right, shrink left while the new character repeats, record length',
            'Complexity: O(n) time because each index enters and leaves once; O(k) space for distinct characters',
            'Edge cases and test: empty string, all same "bbbb", all unique, trace "abcabcbb"',
          ],
          model: 'First, a couple of questions. Is the input plain ASCII or could it be any Unicode? Should I return just the length? And for an empty string I will return 0. The brute force is to check every substring and test whether it has repeats, which is O(n³), or O(n²) if I extend each start with a set. The words "longest contiguous substring with a property" make me think sliding window. I keep a window from left to right and a count of each character in it. I move right forward one character at a time and add it. If that character now appears twice, the window is invalid, so I move left forward, decrementing counts, until it appears once again. Then the window is valid and I update the best length as right minus left plus one. Each index is added once and removed at most once, so it is O(n) time, and space is O(k) for the distinct characters, or a fixed 128-entry array for ASCII. For edge cases I will check the empty string, a string like "bbbb" where the answer is 1, and a string with all unique characters. Then I will trace "abcabcbb" to make sure I get 3.',
          pitfalls: [
            'Jumping to code without stating the brute force or the trigger that suggests a window',
            'Claiming the nested while loop makes it O(n²)',
            'Updating the best length before the window is repaired',
            'Forgetting to ask about the character set, which decides between a map and an array',
          ],
          followUps: [
            'Can you avoid the inner while loop by storing the last index of each character?',
            'What changes if the window may contain at most two distinct characters?',
            'What if the input is a stream and you cannot index into it?',
          ],
        },
      ],
    },
    {
      id: 'cd-prefix-sums',
      title: 'Prefix sums and prefix counts',
      hook: 'Precompute running totals so any range sum is one subtraction, and combine them with a HashMap to count subarrays with a target sum, even with negative numbers.',
      minutes: 18,
      explain: {
        story: {
          body: [
            'A car\'s odometer is a prefix sum. To know how far you drove between two stops, you do not re-add every mile; you subtract the two odometer readings.',
            'The HashMap trick goes one step further. As you drive, you remember how many times you have seen each odometer reading. To count stretches of exactly k miles ending now, you ask: how many times was the odometer at (current − k)?',
          ],
          takeaway: 'Range sum = difference of two running totals.',
        },
        visual: {
          body: [
            'Write the array, and below it a prefix array one cell longer that starts with 0. The sum of nums[l..r] is the gap between prefix[r + 1] and prefix[l].',
          ],
          code: `index:    0   1   2   3   4
nums:     3   1  -2   5   2
prefix: 0   3   4   2   7   9      (prefix[i] = sum of first i values)

sum(nums[1..3]) = prefix[4] - prefix[1] = 7 - 3 = 4    (1 - 2 + 5)`,
          takeaway: 'Lead with a 0 so ranges starting at index 0 work.',
        },
        math: {
          body: [
            'Define prefix[0] = 0 and prefix[i + 1] = prefix[i] + nums[i]. Building it is O(n); then sum(l..r) = prefix[r + 1] − prefix[l] is O(1). For q queries, that is O(n + q) instead of O(n · q).',
            'Counting subarrays with sum k: a subarray ending at j sums to k exactly when some earlier prefix equals prefix[j + 1] − k. Store counts of each prefix value in a HashMap, seeded with {0: 1} for the empty prefix. One pass, O(n) time and O(n) space, and negatives are fine because no window has to shrink.',
            'The same idea works with products (Product of Array Except Self: prefix products from the left times suffix products from the right) and with remainders (count prefix sums mod k for "divisible by k"; use Math.floorMod so negative sums map to 0..k−1).',
          ],
          formula: 'prefix[0] = 0,  prefix[i+1] = prefix[i] + nums[i]\nsum(l..r) = prefix[r+1] − prefix[l]\nsubarray (i..j] sums to k  ⇔  prefix[i] = prefix[j] − k',
          takeaway: 'Seed the map with {0: 1}, then check before you insert.',
        },
        example: {
          body: [
            'Subarray Sum Equals K is the canonical problem. Walk nums = [1, 2, 3], k = 3. Running sums are 1, 3, 6. At sum 3, looking up 3 − 3 = 0 finds the seed (subarray [1, 2]). At sum 6, looking up 3 finds one earlier prefix (subarray [3]). The answer is 2.',
            'Other canonical problems: Range Sum Query Immutable, Product of Array Except Self, Contiguous Array (map 0 to −1, then find equal prefix sums), and Subarray Sums Divisible by K.',
          ],
          code: `int subarraySum(int[] nums, int k) {
  Map<Integer, Integer> seen = new HashMap<>();
  seen.put(0, 1);                      // the empty prefix
  int sum = 0, count = 0;
  for (int x : nums) {
    sum += x;
    count += seen.getOrDefault(sum - k, 0);   // check first
    seen.merge(sum, 1, Integer::sum);          // then record
  }
  return count;
}`,
          takeaway: 'Prefix counts solve subarray-sum questions that sliding windows cannot.',
          task: {
            title: 'Subarray sum equals k',
            problem: 'Given an array of integers and a number k, return how many contiguous subarrays add up to exactly k.',
            given: 'nums = [1, 2, 3], k = 3',
            result: '2 (the subarrays [1, 2] and [3])',
          },
        },
      },
      checks: [
        {
          id: 'cd-prefix-sums-q1',
          kind: 'choice',
          level: 1,
          prompt: 'With prefix[0] = 0 and prefix[i + 1] = prefix[i] + nums[i], what is the sum of nums[l] through nums[r] inclusive?',
          options: [
            { text: 'prefix[r + 1] − prefix[l]', correct: true, why: 'prefix[r + 1] covers indices 0..r and prefix[l] covers 0..l−1. Subtracting leaves exactly l..r.' },
            { text: 'prefix[r] − prefix[l]', why: 'That covers l..r−1 and misses nums[r]. The off-by-one is the most common prefix-sum bug.' },
            { text: 'prefix[r] − prefix[l − 1]', why: 'That formula belongs to a prefix array without the leading 0, and it breaks when l = 0.' },
          ],
        },
        {
          id: 'cd-prefix-sums-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Which pattern fits: "Count the subarrays whose sum equals k. Values can be negative."',
          options: [
            { text: 'Prefix sums with a HashMap of prefix counts', correct: true, why: 'Each subarray sum is a difference of two prefixes, so counting matching earlier prefixes works regardless of sign, in O(n).' },
            { text: 'Variable sliding window', why: 'Negatives break the window\'s monotonic validity: shrinking can increase the sum, so the window can skip valid subarrays.' },
            { text: 'Sort, then two pointers', why: 'Sorting destroys which elements are contiguous, so subarrays no longer exist after the sort.' },
          ],
        },
        {
          id: 'cd-prefix-sums-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug. With nums = [3] and k = 3, it returns 0.',
          context: `Map<Integer, Integer> seen = new HashMap<>();
int sum = 0, count = 0;
for (int x : nums) {
  sum += x;
  count += seen.getOrDefault(sum - k, 0);
  seen.merge(sum, 1, Integer::sum);
}
return count;`,
          options: [
            { text: 'The map is not seeded with {0: 1}, so subarrays that start at index 0 are never counted', correct: true, why: 'A subarray starting at 0 corresponds to the empty prefix, whose sum is 0. Without the seed, the lookup for 3 − 3 = 0 finds nothing.' },
            { text: 'The lookup and the insert are in the wrong order', why: 'Check-then-insert is correct. Inserting first would wrongly count the empty subarray when k = 0.' },
            { text: 'sum should be reset to 0 each iteration', why: 'sum is a running prefix total and must accumulate across the whole array.' },
          ],
        },
        {
          id: 'cd-prefix-sums-q4',
          kind: 'choice',
          level: 3,
          prompt: 'The interviewer changes the problem: "Count subarrays whose sum is divisible by k." Values can be negative. What changes in your solution?',
          options: [
            { text: 'Key the map by Math.floorMod(sum, k) and count earlier prefixes with the same remainder, seeded with {0: 1}', correct: true, why: 'Two prefixes with equal remainders differ by a multiple of k. floorMod keeps negative sums in 0..k−1; plain % would give negative remainders that never match.' },
            { text: 'Look up sum − k as before, then multiply by k', why: 'Divisibility is about remainders, not one specific difference. You need to match all prefixes whose difference is any multiple of k.' },
            { text: 'Switch to a sliding window, since divisibility is monotonic', why: 'Divisibility is not monotonic: extending or shrinking a subarray can toggle it in any order.' },
          ],
        },
        {
          id: 'cd-prefix-sums-q5',
          kind: 'choice',
          level: 2,
          prompt: 'An array of n numbers gets q range-sum queries. What is the cost with a prefix array, compared with summing each range directly?',
          options: [
            { text: 'O(n + q) with prefix sums versus O(n · q) directly', correct: true, why: 'Building the prefix array is one O(n) pass; each query is then one subtraction. Summing directly can cost O(n) per query.' },
            { text: 'O(q log n) with prefix sums', why: 'There is no search involved. Each query is a direct array lookup and a subtraction, which is O(1).' },
            { text: 'They are the same', why: 'Precomputation is the whole point: it moves repeated work into one pass.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'cd-arrays-q1',
      kind: 'choice',
      level: 3,
      prompt: 'Which pattern fits: "Given an array of fruit types along a row of trees, find the longest contiguous stretch that contains at most 2 distinct types." (Fruit Into Baskets)',
      options: [
        { text: 'Variable sliding window with a count map; shrink while the map has more than 2 keys', correct: true, why: 'Longest contiguous stretch with a property, and the property (at most 2 distinct) is monotonic: shrinking a valid window keeps it valid.' },
        { text: 'Prefix sums with a HashMap', why: 'Prefix sums answer questions about sums. Distinct-count constraints are what windows handle well.' },
        { text: 'Sort and two pointers', why: 'Sorting destroys the order of the trees, and the stretch must be contiguous in the original row.' },
      ],
    },
    {
      id: 'cd-arrays-q2',
      kind: 'choice',
      level: 3,
      prompt: '"Count subarrays with sum exactly k, where all values are positive." Which statement is true?',
      options: [
        { text: 'Prefix sums with a HashMap work in O(n), and because all values are positive a sliding window also works', correct: true, why: 'Prefix counts work for any signs. With strictly positive values, the window sum is monotonic in its size, so a window also works (with O(1) extra space).' },
        { text: 'Only a sliding window works', why: 'Prefix sums with a HashMap work for any input, positive or not. It is the window that needs the positivity assumption.' },
        { text: 'Neither works; it needs O(n²)', why: 'Both approaches give O(n). O(n²) is the brute force over all start and end pairs.' },
      ],
    },
    {
      id: 'cd-arrays-q3',
      kind: 'choice',
      level: 3,
      prompt: 'What is the time complexity of this solution to Repeated DNA Sequences (find all 10-letter substrings that occur more than once)?',
      context: `Set<String> seen = new HashSet<>(), repeated = new HashSet<>();
for (int i = 0; i + 10 <= s.length(); i++) {
  String w = s.substring(i, i + 10);
  if (!seen.add(w)) repeated.add(w);
}
return new ArrayList<>(repeated);`,
      options: [
        { text: 'O(n), because each iteration copies and hashes a fixed 10 characters', correct: true, why: 'In general it is O(n · L) for window length L. Here L = 10 is a constant, so the total is O(10n) = O(n). Saying "O(n · L), and L is fixed" shows you saw the hidden cost.' },
        { text: 'O(n²), because substring is O(n)', why: 'substring copies only the length of the piece, which is 10 here, not n.' },
        { text: 'O(n log n), because of the HashSet', why: 'HashSet operations are O(1) average plus the cost of hashing the key, which is O(10) here.' },
      ],
    },
    {
      id: 'cd-arrays-q4',
      kind: 'multi',
      level: 3,
      prompt: 'An interviewer asks "Can you do better than O(n log n)?" for each of these. For which problems is O(n) achievable with a pattern from this unit? Select all that apply.',
      options: [
        { text: 'Two Sum on an unsorted array', correct: true, why: 'A HashMap of value to index gives one O(n) pass, replacing sort plus two pointers.' },
        { text: 'Longest Consecutive Sequence', correct: true, why: 'Sorting is the obvious O(n log n) route, but a HashSet plus counting only from run starts is O(n).' },
        { text: 'Product of Array Except Self, without division', correct: true, why: 'Prefix products from the left and suffix products from the right give O(n) with no sorting at all.' },
        { text: 'Return the array sorted in increasing order (arbitrary ints, comparisons only)', why: 'Comparison sorting has a proven Ω(n log n) lower bound. Beating it needs extra assumptions, such as a small value range for counting sort.' },
      ],
    },
  ],
};
