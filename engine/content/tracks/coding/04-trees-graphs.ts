import type { Unit } from '../../types.ts';

export const treesGraphs: Unit = {
  id: 'cd-trees-graphs',
  track: 'coding',
  title: 'Trees & graphs',
  icon: 'TG',
  blurb: 'Tree recursion and level order, tries, graph BFS/DFS on grids and adjacency lists, topological sort, union-find and Dijkstra.',
  concepts: [
    {
      id: 'cd-tree-traversal',
      title: 'Tree DFS and BFS',
      hook: "Almost every tree problem is either 'ask both children, combine their answers' (DFS) or 'process one level at a time' (BFS), and you should know which within a minute.",
      minutes: 20,
      predict: {
        prompt: 'Maximum Depth of Binary Tree: what is the smallest piece of information a node needs from its children to compute its own answer?',
        options: ["Each child's depth", 'The full list of nodes below it', "Its parent's depth"],
        reveal: "Just each child's depth: depth(node) = 1 + max(depth(left), depth(right)). Most tree recursions have this shape. Trust the recursive call to answer for a subtree, then combine.",
      },
      explain: {
        story: {
          body: [
            "Picture a company org chart. To find how many levels deep it goes, the CEO asks each direct report 'how deep is your part?', takes the bigger answer and adds one. Nobody sees the whole chart; each person answers for their own subtree. That is DFS by recursion.",
            "BFS is a fire drill that clears the building floor by floor: everyone on floor 1 leaves before anyone on floor 2. When a problem says 'level', 'row', 'closest to the root' or 'right side view', think floors, which means a queue.",
            'The skill being tested is the leap of faith. Say exactly what your function returns for a subtree, handle null, and assume the recursive calls already work.',
          ],
          takeaway: 'DFS: define what a call returns for a subtree, then combine the children. BFS: a queue, one level at a time.',
        },
        visual: {
          body: [
            'For DFS, annotate each node with the value its call returns, bottom-up. Null returns 0 for depth, a leaf returns 1, and each parent writes 1 + the larger number beneath it.',
            'For BFS, draw the queue under the tree. Before each level, write down the queue size and pop exactly that many, pushing their children to the back. That size snapshot is what separates one level from the next.',
            "For a BST, write each node's allowed range beside it. The root gets (−∞, +∞), a left child inherits (low, parent) and a right child inherits (parent, high). Validate BST means every node sits inside its range, not just 'bigger than my parent'.",
          ],
          code: `        5          range (-inf, +inf)
       / \\
      3   8        3: (-inf, 5)   8: (5, +inf)
         / \\
        4   9      4: (5, 8)  -> fails: 4 < 5
                   (4 < 8 passes a parent-only check)
level order: [5] -> [3, 8] -> [4, 9]`,
          takeaway: 'Draw return values for DFS, the queue for BFS, and ranges for BSTs.',
        },
        math: {
          body: [
            'Both traversals visit each node once, so time is O(n). Recursive DFS keeps one stack frame per node on the current path, O(h) space where h is the height. BFS holds up to one full level, O(w) where w is the maximum width.',
            "Height ranges from about log₂ n (balanced) to n (skewed, shaped like a linked list). Say 'O(h) space: O(log n) if balanced, O(n) worst case', not just O(log n).",
            'BST property: every key in the left subtree is smaller than the node and every key in the right subtree is larger. In-order traversal (left, node, right) yields the keys sorted, and search, insert and delete cost O(h).',
            'Lowest common ancestor in a BST: walk down from the root. If both p and q are smaller go left, if both are larger go right; otherwise the current node is the split point and therefore the LCA. That is O(h) time and O(1) extra space.',
          ],
          formula: 'time O(n)  |  DFS space O(h)  |  BFS space O(w)\nbalanced h ≈ log₂ n, skewed h = n\nBST: left subtree < node < right subtree; in-order = sorted',
          code: `boolean valid(TreeNode n, long lo, long hi) {
  if (n == null) return true;
  if (n.val <= lo || n.val >= hi) return false;
  return valid(n.left, lo, n.val) && valid(n.right, n.val, hi);
}
// call: valid(root, Long.MIN_VALUE, Long.MAX_VALUE)  (long avoids int-edge bugs)`,
        },
        example: {
          body: [
            'Canonical problems: Maximum Depth of Binary Tree (DFS, combine with max), Binary Tree Level Order Traversal (BFS with a size snapshot), Validate BST (DFS passing bounds down), Lowest Common Ancestor of a Binary Tree (DFS returning "found something" up).',
            'LCA in a general binary tree: a call returns the node if it is null, p or q. Otherwise it asks both sides. If both sides return non-null, p and q are on different sides, so this node is the LCA; if only one side is non-null, pass it up.',
            'Common bugs: comparing a node only with its children in Validate BST, forgetting the null base case, using int bounds when node values can equal Integer.MIN_VALUE, and reading q.size() inside the loop condition so the level boundary moves while you push children.',
          ],
          code: `List<List<Integer>> levelOrder(TreeNode root) {
  List<List<Integer>> out = new ArrayList<>();
  if (root == null) return out;
  Deque<TreeNode> q = new ArrayDeque<>();
  q.offer(root);
  while (!q.isEmpty()) {
    int size = q.size();                 // freeze this level
    List<Integer> level = new ArrayList<>();
    for (int i = 0; i < size; i++) {
      TreeNode n = q.poll();
      level.add(n.val);
      if (n.left != null) q.offer(n.left);
      if (n.right != null) q.offer(n.right);
    }
    out.add(level);
  }
  return out;
}

TreeNode lca(TreeNode root, TreeNode p, TreeNode q) {
  if (root == null || root == p || root == q) return root;
  TreeNode l = lca(root.left, p, q), r = lca(root.right, p, q);
  return (l != null && r != null) ? root : (l != null ? l : r);
}`,
          takeaway: 'Level order = queue + size snapshot. LCA = the first node where both sides report a find.',
          task: {
            title: 'Level order and lowest common ancestor',
            problem: 'Given a binary tree, return its values level by level, left to right. Also, given two of its nodes p and q, return the deepest node that has both of them in its subtree.',
            given: 'root = [3, 9, 20, null, null, 15, 7], p = 15, q = 7',
            result: 'levelOrder gives [[3], [9, 20], [15, 7]]; lca gives the node 20',
          },
        },
      },
      checks: [
        {
          id: 'cd-tree-traversal-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Binary Tree Right Side View: return the last node you would see on each level, top to bottom. Which approach fits most directly?',
          options: [
            { text: 'BFS with a level-size snapshot, recording the last node popped on each level', correct: true, why: "The problem is literally 'per level', and BFS hands you levels one at a time. The last node of each level is the one visible from the right." },
            { text: 'In-order traversal', why: 'In-order visits left, node, right. It does not group nodes by level, and in a BST it just gives sorted order.' },
            { text: 'DFS that only ever follows right children', why: 'If the right subtree is shorter, a deeper left node is visible from the right. Following only right children misses it.' },
            { text: 'Sort all values and take the largest per depth', why: 'Visibility depends on position within a level, not on value. Sorting throws away the position.' },
          ],
        },
        {
          id: 'cd-tree-traversal-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug in this Validate BST solution.',
          context: `boolean isValidBST(TreeNode n) {
  if (n == null) return true;
  if (n.left != null && n.left.val >= n.val) return false;
  if (n.right != null && n.right.val <= n.val) return false;
  return isValidBST(n.left) && isValidBST(n.right);
}`,
          options: [
            { text: "It only compares a node with its direct children, so a deeper node can violate an ancestor's bound (4 in the right subtree of 5 passes)", correct: true, why: 'The BST rule covers whole subtrees. Pass a (low, high) range down, or check that an in-order traversal is strictly increasing.' },
            { text: 'It should use BFS instead of DFS', why: 'Traversal order is not the problem. A BFS that also only compares parent and child has the same bug.' },
            { text: 'Null children should return false', why: 'An empty subtree is a valid BST. Returning false would reject every leaf.' },
            { text: 'Nothing is wrong', why: 'Try root 5, right child 8, and 8 has left child 4. Every parent-child pair passes, but 4 sits on the right of 5.' },
          ],
        },
        {
          id: 'cd-tree-traversal-q3',
          kind: 'choice',
          level: 2,
          prompt: 'What are the time and extra space of this function on a tree with n nodes and height h?',
          context: `int maxDepth(TreeNode root) {
  if (root == null) return 0;
  return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
}`,
          options: [
            { text: 'O(n) time, O(h) space for the call stack', correct: true, why: 'Each node is visited once. The stack holds one frame per node on the current root-to-node path, at most h deep.' },
            { text: 'O(n log n) time, O(log n) space', why: 'There is no sorting or repeated halving. Each node costs O(1) work, so O(n) total.' },
            { text: 'O(n) time, O(1) space', why: 'Recursion is not free. Every pending call is a stack frame, and interviewers expect you to count it.' },
            { text: 'O(n) time, O(log n) space in all cases', why: 'Only for balanced trees. A skewed tree has h = n, so the stack reaches n frames.' },
          ],
        },
        {
          id: 'cd-tree-traversal-q4',
          kind: 'choice',
          level: 3,
          prompt: "Your recursive solution is correct. The interviewer pushes back: 'The tree can be 100,000 nodes deep. What happens?'",
          options: [
            { text: 'Java recursion that deep will likely throw StackOverflowError, so I would switch to an iterative traversal with an explicit Deque, same O(n) time', correct: true, why: 'Default JVM stacks handle thousands of frames, not reliably a hundred thousand. An explicit stack moves that memory to the heap. Naming the failure and the fix is the signal.' },
            { text: "It's fine because the time complexity is O(n)", why: 'Time is fine. The problem is memory on the call stack, which is much smaller than the heap.' },
            { text: 'Add memoization', why: 'Each node is already visited once. Memoization removes repeated work, not stack depth.' },
            { text: 'Convert the tree to a TreeMap first', why: "That doesn't address recursion depth and changes the problem's structure for no benefit." },
          ],
        },
        {
          id: 'cd-tree-traversal-q5',
          kind: 'multi',
          level: 3,
          prompt: 'Lowest Common Ancestor of two nodes p and q in a binary search tree. Select all that are true.',
          options: [
            { text: 'Walk from the root: if both are smaller go left, if both are larger go right, otherwise the current node is the LCA', correct: true, why: 'The first node whose value lies between p and q (inclusive) is where their paths split.' },
            { text: 'Done iteratively, this is O(h) time and O(1) extra space', correct: true, why: 'You follow one path down without recursion, so only a pointer is stored.' },
            { text: 'If p is an ancestor of q, the answer is p', correct: true, why: "A node counts as its own ancestor in this problem. The walk stops at p because q lies on p's side and p equals the current node." },
            { text: 'You must visit every node, so it is O(n) even in a balanced BST', why: 'That is the general binary tree solution. The BST ordering lets you discard a whole subtree at each step.' },
          ],
        },
      ],
    },
    {
      id: 'cd-trie',
      title: 'Tries (prefix trees)',
      hook: "A trie stores words as shared paths of characters, so 'does any word start with this?' costs only the length of the prefix.",
      minutes: 15,
      explain: {
        story: {
          body: [
            "Think of a phone's contact search narrowing as you type: c, ca, car. Each letter you type moves you one step down a path, and everything below that point is a possible completion.",
            "A trie is that path structure made explicit. Words that share a prefix share a path, so 'car', 'cart' and 'care' store c→a→r once and then branch. A flag on a node says 'a word ends here'.",
            "Recognition cues: 'prefix', 'starts with', 'autocomplete', wildcard search, or searching for many words at once in a grid or stream.",
          ],
          takeaway: 'Shared prefixes, shared paths. Prefix questions are what a trie is for.',
        },
        visual: {
          body: [
            'Draw the root as an empty node. Each edge is a letter, and an asterisk marks nodes where a word ends.',
            "Notice that 'car' ends at an interior node, because 'cart' and 'care' continue past it. That is why you need an end flag: reaching a node is not the same as finding a word.",
          ],
          code: `root
 └─ c
     └─ a
         ├─ r*        "car"
         │   ├─ t*    "cart"
         │   └─ e*    "care"
         └─ t*        "cat"`,
          takeaway: 'A word is a path that ends on a flagged node.',
        },
        math: {
          body: [
            'insert, search and startsWith each cost O(L) for a string of length L, no matter how many words are stored. Space is O(total characters stored) nodes; with a 26-slot array per node, each node also costs 26 references.',
            'A HashSet also gives O(L) exact lookups (hashing reads the whole string), but it cannot answer prefix questions without scanning every word. Use array children for a small fixed alphabet and a HashMap for large ones such as Unicode.',
          ],
          formula: 'insert / search / startsWith: O(L)\nspace: O(total characters × alphabet) worst case with arrays',
          code: `class Trie {
  private static class Node { Node[] next = new Node[26]; boolean end; }
  private final Node root = new Node();

  void insert(String w) {
    Node cur = root;
    for (char c : w.toCharArray()) {
      int i = c - 'a';
      if (cur.next[i] == null) cur.next[i] = new Node();
      cur = cur.next[i];
    }
    cur.end = true;
  }
  boolean search(String w) { Node n = walk(w); return n != null && n.end; }
  boolean startsWith(String p) { return walk(p) != null; }

  private Node walk(String s) {
    Node cur = root;
    for (char c : s.toCharArray()) {
      cur = cur.next[c - 'a'];
      if (cur == null) return null;
    }
    return cur;
  }
}`,
          task: {
            title: 'Implement a trie',
            problem: 'Build a store of lowercase words with insert(word); search(word), true only for a word that was inserted; and startsWith(prefix), true when some inserted word begins with prefix.',
            given: 'insert("apple"); search("apple"); search("app"); startsWith("app")',
            result: 'true, false, true',
          },
        },
        example: {
          body: [
            'Canonical problems: Implement Trie (the template), Design Add and Search Words (a dot matches any letter, so at a dot you DFS into every non-null child), and Word Search II.',
            'Word Search II: a letter grid and up to tens of thousands of words. Put every word in a trie, then DFS from each cell while walking the trie alongside. The moment the trie has no child for the next letter, abandon that path, which prunes most of the search.',
            "Two details make Word Search II pass: store the whole word at its end node and null it out once found (no duplicates), and mark the cell visited during the DFS and restore it on the way back. Common bugs elsewhere: forgetting the end flag, and c - 'a' on input that contains uppercase letters or digits.",
          ],
          takeaway: 'Build the trie once, walk it during the search, and prune when the path dies.',
        },
      },
      checks: [
        {
          id: 'cd-trie-q1',
          kind: 'choice',
          level: 1,
          prompt: 'As a user types each character into a search box, you must return every product name that starts with what they have typed so far. Which structure fits best?',
          options: [
            { text: 'A trie of the product names', correct: true, why: 'Each keystroke moves one node down, and the subtree below holds every completion. This is the textbook trie use case.' },
            { text: 'A HashSet of the product names', why: 'A HashSet answers exact membership only. Finding everything with a given prefix means scanning all names.' },
            { text: 'A min-heap of the product names', why: 'A heap gives the smallest element quickly but has no notion of prefixes.' },
            { text: 'Union-find over the product names', why: 'Union-find tracks connected groups. Nothing here is being merged.' },
          ],
        },
        {
          id: 'cd-trie-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug in this trie search.',
          context: `boolean search(String w) {
  Node cur = root;
  for (char c : w.toCharArray()) {
    cur = cur.next[c - 'a'];
    if (cur == null) return false;
  }
  return true;
}`,
          options: [
            { text: "It never checks the end flag, so after inserting 'apple', search('app') returns true", correct: true, why: "Reaching a node proves only that some word has this prefix. Return cur.end so 'app' counts only if it was inserted." },
            { text: "It should start from root.next instead of root", why: 'Starting at root is right. The first character chooses which child of the root to follow.' },
            { text: "c - 'a' is always wrong in Java", why: "For lowercase a to z it maps to 0 to 25 correctly. It only breaks if the input has other characters." },
            { text: 'It should return false on an empty string', why: 'That is a separate edge case. The real bug affects every proper prefix of an inserted word.' },
          ],
        },
        {
          id: 'cd-trie-q3',
          kind: 'choice',
          level: 2,
          prompt: 'You insert n words of average length L, then call startsWith(p) where p has length k. What does that call cost?',
          options: [
            { text: 'O(k)', correct: true, why: 'You follow at most k edges from the root. The number of stored words does not matter.' },
            { text: 'O(n·k)', why: 'That is the cost of checking every word with a list scan. The trie avoids exactly that.' },
            { text: 'O(log n)', why: 'There is no binary search here. The trie is indexed by characters, not by sorted position.' },
            { text: 'O(n·L)', why: 'That is the cost of building the trie, paid once, not the cost of each query.' },
          ],
        },
        {
          id: 'cd-trie-q4',
          kind: 'choice',
          level: 3,
          prompt: "Word Search II. The interviewer asks: 'Why not just run your Word Search function once for each word?'",
          options: [
            { text: 'With W words that repeats the whole grid search W times; a trie lets one DFS from each cell explore all words together and stop as soon as no word has that prefix', correct: true, why: 'Shared prefixes are searched once, and dead paths are cut early. That is the reason the trie exists in this problem.' },
            { text: 'Running it once per word gives wrong answers', why: 'It gives correct answers. The issue is time: it is far too slow with many words.' },
            { text: 'The trie makes the total cost O(R·C) regardless of words', why: 'Overclaiming. The DFS from each cell can still branch, so the cost depends on word lengths. Say it is much faster in practice and explain why, not that it is linear.' },
            { text: 'Word Search cannot handle repeated letters', why: 'Word Search handles repeated letters fine as long as it marks cells visited.' },
          ],
        },
      ],
    },
    {
      id: 'cd-graph-traversal',
      title: 'Graph BFS and DFS (grids and adjacency lists)',
      hook: 'Graphs are trees that can loop back, so the same BFS and DFS work as long as you remember where you have been.',
      minutes: 25,
      explain: {
        story: {
          body: [
            "A graph is things plus connections: people and friendships, courses and prerequisites, cells and their neighbours. A grid is a graph in disguise: each cell is a node, and up, down, left, right are its edges.",
            'The one new rule compared with trees: graphs have cycles, so you must remember where you have been. Forget the visited set and DFS walks in circles forever.',
            'BFS spreads like a ripple in a pond, reaching everything one step away before anything two steps away. That is why BFS gives shortest paths when every edge costs the same, and plain DFS does not.',
          ],
          takeaway: 'Visited set always. BFS for fewest steps, DFS for reach and components.',
        },
        visual: {
          body: [
            'Rotting Oranges: 2 is rotten, 1 is fresh, 0 is empty. Each minute, rot spreads to adjacent fresh oranges. Draw the BFS distance of each cell from the nearest rotten orange.',
            'Put every rotten orange in the queue before the loop starts. That multi-source BFS is the trick: all sources ripple outward at the same time, and the answer is the largest distance. Any fresh orange never reached means the answer is −1.',
          ],
          code: `grid        minute each cell rots (BFS distance)
2 1 1       0 1 2
1 1 0  ->   1 2 .
0 1 1       . 3 4
answer = 4 (largest distance); unreached fresh -> -1`,
          takeaway: 'Multi-source BFS: seed the queue with every source.',
        },
        math: {
          body: [
            'With an adjacency list, BFS and DFS cost O(V + E) time and O(V) space for the visited set plus the queue or stack. A grid with R rows and C columns has R·C nodes and at most 4 edges each, so O(R·C).',
            'Build the adjacency list from an edge list in O(V + E). For undirected graphs add both directions; forgetting one is a classic silent bug.',
            'In BFS, mark a node visited when you enqueue it, not when you dequeue it. Otherwise several neighbours can enqueue the same node before it is processed, which wastes work and double-counts anything you tally per pop.',
          ],
          formula: 'adjacency list: O(V + E) time, O(V) space\ngrid R × C: O(R·C) time and space\nBFS on unit weights = shortest path in edges',
          code: `int[] bfs(List<List<Integer>> adj, int src) {
  int[] dist = new int[adj.size()];
  Arrays.fill(dist, -1);
  Deque<Integer> q = new ArrayDeque<>();
  q.offer(src);
  dist[src] = 0;                          // mark on enqueue
  while (!q.isEmpty()) {
    int u = q.poll();
    for (int v : adj.get(u)) {
      if (dist[v] == -1) { dist[v] = dist[u] + 1; q.offer(v); }
    }
  }
  return dist;                            // -1 = unreachable
}`,
        },
        example: {
          body: [
            "Canonical problems: Number of Islands (count DFS launches over a grid), Rotting Oranges (multi-source BFS), Clone Graph (a HashMap from original to copy doubles as the visited set).",
            'Number of Islands: scan every cell. Each time you hit land, count one island and sink the whole island with DFS so it is never counted again. Each cell is sunk once, so the double loop plus DFS is still O(R·C).',
            'Common bugs: no visited marking, bounds checks after indexing (ArrayIndexOutOfBounds), marking visited too late in BFS, one-directional edges for an undirected graph, and recursive DFS on a huge grid overflowing the Java stack.',
          ],
          code: `static final int[][] DIRS = {{1,0},{-1,0},{0,1},{0,-1}};

int numIslands(char[][] g) {
  int count = 0;
  for (int r = 0; r < g.length; r++)
    for (int c = 0; c < g[0].length; c++)
      if (g[r][c] == '1') { count++; sink(g, r, c); }
  return count;
}

void sink(char[][] g, int r, int c) {
  if (r < 0 || c < 0 || r >= g.length || c >= g[0].length || g[r][c] != '1') return;
  g[r][c] = '0';                         // mark before recursing
  for (int[] d : DIRS) sink(g, r + d[0], c + d[1]);
}`,
          takeaway: 'Count launches for components; BFS layers for distances.',
          task: {
            title: 'Number of islands',
            problem: 'Given a grid of \'1\' (land) and \'0\' (water), return how many islands it has, where an island is land cells joined up, down, left or right.',
            given: 'g = [[\'1\',\'1\',\'0\'], [\'0\',\'1\',\'0\'], [\'0\',\'0\',\'1\']]',
            result: '2 (and every \'1\' in g is changed to \'0\')',
          },
        },
      },
      checks: [
        {
          id: 'cd-graph-traversal-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Find the minimum number of moves for a knight to get from one square to another on a chessboard. What is the simplest correct choice?',
          options: [
            { text: 'BFS from the start square', correct: true, why: 'Every move costs 1, so BFS reaches each square first by a shortest path.' },
            { text: 'DFS from the start square', why: 'DFS finds a path, not necessarily the shortest. Making it shortest means exploring everything, which is slower and messier.' },
            { text: 'Dijkstra', why: 'Correct but overkill. With equal weights BFS gives the same answer without the heap and its log factor.' },
            { text: 'Topological sort', why: 'The knight graph has cycles (moves can be undone), and topological order is about dependencies, not distance.' },
          ],
        },
        {
          id: 'cd-graph-traversal-q2',
          kind: 'choice',
          level: 2,
          prompt: 'This BFS counts the cells in an island. On a 2 × 2 block of land it returns 5. Why?',
          context: `q.offer(start);
int count = 0;
while (!q.isEmpty()) {
  int[] cell = q.poll();
  int r = cell[0], c = cell[1];
  seen[r][c] = true;
  count++;
  for (int[] d : DIRS) {
    int nr = r + d[0], nc = c + d[1];
    if (inBounds(nr, nc) && !seen[nr][nc] && grid[nr][nc] == 1)
      q.offer(new int[]{nr, nc});
  }
}`,
          options: [
            { text: 'Cells are marked when dequeued, so the bottom-right cell is enqueued by both of its neighbours before it is processed. Mark seen when you offer.', correct: true, why: 'Between being enqueued and being polled, a cell still looks unseen. Marking at offer time guarantees each cell enters the queue once.' },
            { text: 'It should use a stack instead of a queue', why: 'A stack-based DFS with the same late marking has the same double-counting problem.' },
            { text: 'DIRS should include diagonals', why: 'Diagonals would change what counts as connected; they would not fix a duplicate count.' },
            { text: 'count++ should come before poll()', why: 'Moving the increment does not change how many times a cell is polled.' },
          ],
        },
        {
          id: 'cd-graph-traversal-q3',
          kind: 'choice',
          level: 2,
          prompt: 'What is the time complexity of numIslands (scan every cell, launch sink on land) on an R × C grid?',
          options: [
            { text: 'O(R·C)', correct: true, why: 'Each cell is visited by the scan once and sunk at most once; after sinking it is water, so later DFS calls return immediately.' },
            { text: 'O((R·C)²), because DFS can be launched from every cell', why: 'Launches only happen on unsunk land, and each sink permanently removes cells. The total DFS work across all launches is O(R·C).' },
            { text: 'O(R·C·4^(R·C))', why: 'That would be backtracking, where cells are unmarked on the way back. Here marks are permanent.' },
            { text: 'O(R + C)', why: 'You must at least look at every cell once, which is R·C.' },
          ],
        },
        {
          id: 'cd-graph-traversal-q4',
          kind: 'choice',
          level: 3,
          prompt: "Your recursive DFS for Number of Islands passes the examples. The interviewer says: 'The grid can be 2000 × 2000 and entirely land.' What is the concern?",
          options: [
            { text: 'One island means recursion up to about 4 million frames deep, which will overflow the Java stack; use BFS with a queue or an explicit stack', correct: true, why: 'The time, O(R·C) = 4 million, is fine. The depth is the problem. Iterative traversal keeps the same complexity with heap memory.' },
            { text: '4 million cells is too slow for O(R·C)', why: 'A few million simple steps run in well under a second. The risk is the stack, not the time.' },
            { text: 'Add memoization so cells are not revisited', why: 'Sinking already prevents revisits. The depth of the call chain is what breaks.' },
            { text: 'Switch to Dijkstra', why: 'There are no weights and no shortest path here. Dijkstra adds cost and solves a different problem.' },
          ],
        },
        {
          id: 'cd-graph-traversal-q5',
          kind: 'multi',
          level: 3,
          prompt: 'Clone Graph (an undirected, possibly cyclic graph). Select everything your solution needs.',
          options: [
            { text: 'A map from each original node to its copy', correct: true, why: 'It lets you reuse copies when a neighbour is reached again, and it doubles as the visited set.' },
            { text: "Put the copy in the map before visiting the node's neighbours", correct: true, why: 'With a cycle, a neighbour leads back to this node. If the copy is not registered yet, you recurse forever or create duplicates.' },
            { text: 'Sort each adjacency list first', why: 'Neighbour order is irrelevant to correctness and sorting adds cost.' },
            { text: 'A topological order of the nodes', why: 'Undirected graphs with cycles have no topological order. Any BFS or DFS order works.' },
          ],
        },
      ],
    },
    {
      id: 'cd-topo-sort',
      title: "Topological sort (Kahn's algorithm)",
      hook: "When tasks depend on other tasks, repeatedly take whatever has no unfinished prerequisites; if you get stuck early, there is a cycle.",
      minutes: 20,
      explain: {
        story: {
          body: [
            'Getting dressed: socks before shoes, shirt before jacket. You do not need a master plan. At every moment you pick something whose prerequisites are already done, and that unlocks more things.',
            "Kahn's algorithm is exactly that. Count each node's unfinished prerequisites (its in-degree), start with everything at zero, and each time you finish a node, decrement its dependents. When a dependent hits zero, it is ready.",
            "If you run out of ready nodes while some remain, those nodes wait on each other in a circle. That is how the same algorithm answers both 'give me an order' and 'is this possible at all?'.",
          ],
          takeaway: 'In-degree zero means ready. Stuck before the end means a cycle.',
        },
        visual: {
          body: [
            'Draw arrows from prerequisite to dependent and write each in-degree next to the node. Keep a queue of zero-in-degree nodes beside the diagram.',
            'Trace it: pop a node, append it to the order, cross out its outgoing arrows, and enqueue any node whose count drops to zero.',
          ],
          code: `edges: 0->1, 0->2, 1->3, 2->3
indegree: 0:0  1:1  2:1  3:2
queue [0]    take 0 -> indeg 1:0 2:0 -> queue [1, 2]
take 1 -> indeg 3:1      take 2 -> indeg 3:0 -> queue [3]
take 3. order: 0 1 2 3   (4 taken == 4 nodes, no cycle)`,
          takeaway: 'Arrows from prerequisite to dependent; the queue holds what is ready.',
        },
        math: {
          body: [
            'A topological order exists if and only if the directed graph has no cycle (it is a DAG). Kahn processes every node and edge once: O(V + E) time and O(V + E) space for the adjacency list.',
            'Many valid orders usually exist. If the interviewer wants a specific one, such as lexicographically smallest, replace the queue with a PriorityQueue, which costs O((V + E) log V).',
            'The DFS alternative: color nodes unvisited, visiting, done. An edge into a visiting node is a cycle. Appending each node when it finishes and reversing the list gives a topological order.',
          ],
          formula: 'order exists ⇔ graph is a DAG\nKahn: O(V + E) time, O(V + E) space\ntaken < V at the end ⇒ cycle',
          code: `boolean canFinish(int n, int[][] prereqs) {
  List<List<Integer>> adj = new ArrayList<>();
  for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
  int[] indeg = new int[n];
  for (int[] p : prereqs) {          // p = [course, prereq]: prereq -> course
    adj.get(p[1]).add(p[0]);
    indeg[p[0]]++;
  }
  Deque<Integer> q = new ArrayDeque<>();
  for (int i = 0; i < n; i++) if (indeg[i] == 0) q.offer(i);
  int taken = 0;
  while (!q.isEmpty()) {
    int u = q.poll();
    taken++;                         // Course Schedule II: append u to the order
    for (int v : adj.get(u)) if (--indeg[v] == 0) q.offer(v);
  }
  return taken == n;                 // fewer means a cycle
}`,
          task: {
            title: 'Course schedule',
            problem: 'Given n courses numbered 0 to n − 1 and pairs [course, prerequisite], return true if every course can be taken, and false if the prerequisites go round in a circle.',
            given: 'n = 3, prereqs = [[1, 0], [2, 1]]',
            result: 'true',
          },
        },
        example: {
          body: [
            "Canonical problems: Course Schedule (can you finish? count taken), Course Schedule II (return the order), Alien Dictionary (derive letter order from a sorted list of words).",
            "Alien Dictionary: compare each pair of adjacent words. The first position where they differ gives one edge, earlier letter → later letter; nothing after that position tells you anything. If a longer word comes before its own prefix ('abc' before 'ab'), the input is invalid.",
            'Common bugs: edges pointing the wrong way, adding an edge from every differing position instead of only the first, deduplicating edges with a Set but still incrementing in-degree for the duplicate, and forgetting letters or nodes that appear in no edge.',
          ],
          takeaway: 'Get the edge direction right, then the algorithm is mechanical.',
        },
      },
      checks: [
        {
          id: 'cd-topo-sort-q1',
          kind: 'choice',
          level: 1,
          prompt: "You are given build targets and pairs 'A depends on B'. Output a valid build order, or report that none exists. Which pattern fits?",
          options: [
            { text: 'Topological sort', correct: true, why: 'Dependencies plus an order plus "maybe impossible" is the exact trigger for topological sort with cycle detection.' },
            { text: 'Dijkstra', why: 'There are no weights or distances. The question is ordering, not cost.' },
            { text: 'Union-find', why: 'Union-find ignores edge direction, so it cannot produce a dependency order or find directed cycles.' },
            { text: 'Binary search', why: 'Nothing here is sorted or monotonic.' },
          ],
        },
        {
          id: 'cd-topo-sort-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Course Schedule II. What does this edge construction do to the result?',
          context: `// prerequisites[i] = [course, prereq]: take prereq first
for (int[] p : prerequisites) {
  adj.get(p[0]).add(p[1]);
  indeg[p[1]]++;
}
// ... standard Kahn loop appends each polled node to order`,
          options: [
            { text: 'The edges point course → prereq, so the order comes out reversed: courses before their prerequisites', correct: true, why: 'Kahn emits nodes with no incoming edges first; here those are the courses nothing depends on. Course Schedule I would still pass, because reversing every edge keeps cycles, which makes this bug easy to miss.' },
            { text: 'It detects cycles incorrectly', why: 'A reversed graph has a cycle exactly when the original does, so the yes/no answer is unaffected.' },
            { text: 'It crashes on courses with no prerequisites', why: 'Those courses just have no edges. They are enqueued or reached normally.' },
            { text: 'Nothing; edge direction does not matter for topological sort', why: 'Direction is the whole meaning of a dependency. Flip it and the order flips.' },
          ],
        },
        {
          id: 'cd-topo-sort-q3',
          kind: 'choice',
          level: 2,
          prompt: "Kahn's loop finishes with taken = 4, but n = 6. What does that tell you?",
          options: [
            { text: 'There is a cycle; the 2 untaken courses are on it or depend on it, so not all courses can be finished', correct: true, why: 'Nodes on a cycle never reach in-degree zero, and neither does anything downstream of them.' },
            { text: 'Two courses have no prerequisites', why: 'Courses with no prerequisites start at in-degree zero and are taken first.' },
            { text: 'The graph is disconnected', why: 'Kahn handles disconnected graphs because every zero-in-degree node is seeded at the start, whatever component it is in.' },
            { text: 'The queue was too small', why: 'An ArrayDeque grows as needed. The count reflects the graph, not the container.' },
          ],
        },
        {
          id: 'cd-topo-sort-q4',
          kind: 'choice',
          level: 3,
          prompt: "Alien Dictionary. The interviewer gives words = ['abc', 'ab'] and asks what your code should return.",
          options: [
            { text: "An empty string: a longer word cannot come before its own prefix in a sorted dictionary, so the input is invalid", correct: true, why: 'No letter difference exists to create an edge, but the order itself is impossible. This edge case is a frequent hidden test.' },
            { text: "'abc', because those letters appear in that order", why: 'Letter order inside one word says nothing about the alphabet. Only the first difference between adjacent words does.' },
            { text: 'Any order of a, b, c, because no edges were found', why: 'That ignores the prefix rule. With no edges you would normally return any order, but here the input breaks sorting.' },
            { text: "'cba'", why: 'There is no information that puts c first. The real answer is that the input is invalid.' },
          ],
        },
        {
          id: 'cd-topo-sort-q5',
          kind: 'choice',
          level: 1,
          prompt: "What is the time complexity of Kahn's algorithm on V courses and E prerequisite pairs, using adjacency lists?",
          options: [
            { text: 'O(V + E)', correct: true, why: 'Each node is enqueued once and each edge is relaxed once when its source is popped.' },
            { text: 'O(V·E)', why: 'You never rescan all edges for each node. Each edge is touched exactly once.' },
            { text: 'O(E log V)', why: 'That needs a priority queue, used only if you want a specific order such as lexicographically smallest.' },
            { text: 'O(V²)', why: 'That is the cost with an adjacency matrix. Lists keep it proportional to the edges that exist.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'cd-topo-sort-r1',
          prompt: 'Walk me through your approach for Course Schedule before you write any code.',
          seconds: 120,
          outline: [
            'Restate it as a graph: courses are nodes, an edge goes from prerequisite to course',
            'Name the real question: can all courses be finished, which means is the graph acyclic',
            "Kahn's algorithm: in-degrees, queue of zero in-degree, decrement neighbours, count taken",
            'Cycle check: taken == n means yes, fewer means a cycle',
            'Complexity: O(V + E) time and space',
            'Edge cases: no prerequisites, a self-loop, duplicate pairs, disconnected courses; mention the DFS three-color alternative',
          ],
          model: "So I'd model this as a directed graph: each course is a node, and for a pair [course, prereq] I add an edge from the prereq to the course, because the prereq has to come first. The question 'can I finish every course' is really 'does this graph have a cycle', since a cycle means a set of courses that all wait on each other. I'll use Kahn's algorithm. I build an adjacency list and an in-degree count for every course, put every course with in-degree zero in a queue, and then repeatedly pop one, count it as taken, and decrement the in-degree of everything it unlocks, enqueuing anything that drops to zero. At the end, if taken equals the number of courses, there's no cycle and I return true; if it's less, the leftover courses are stuck in or behind a cycle. That's O(V plus E) time and space, since each course and each pair is handled once. Edge cases I'd check: no prerequisites at all, which just returns true, a course that lists itself, which is a cycle of one, duplicate pairs, which are fine as long as I count in-degree consistently with the edges I add, and courses that never appear in a pair, which start at zero. I could also do DFS with three colors, but Kahn's gives me the order for free if you want Course Schedule II next. Let me trace a small example and then code it.",
          pitfalls: [
            'Jumping into code without saying which way the edges point',
            'Forgetting to state complexity, or saying O(V·E)',
            'Not explaining why a leftover count means a cycle',
          ],
          followUps: [
            'Now return an actual order (Course Schedule II).',
            'How would you return the lexicographically smallest order?',
            'How would you do this with DFS instead?',
          ],
        },
      ],
    },
    {
      id: 'cd-union-find',
      title: 'Union-find (disjoint set union)',
      hook: "Union-find answers 'are these two in the same group?' and 'merge these groups' in near-constant time, which makes it ideal when connections arrive one at a time.",
      minutes: 15,
      explain: {
        story: {
          body: [
            "Picture clubs that keep merging. Every club has a president, and each member knows one person to ask, who knows someone else, up to the president. Two people are in the same club if their chains end at the same president.",
            'Merging two clubs is cheap: one president agrees to report to the other. Path compression is the habit of remembering the president directly after you have asked once, so the next lookup is one step.',
            "Recognition cues: 'connected components' when edges come in over time, 'would this edge create a cycle' in an undirected graph, or 'group things that share any attribute'.",
          ],
          takeaway: 'Find the representative; merge by linking representatives.',
        },
        visual: {
          body: [
            'Draw the parent array as arrows. Each set is a little tree, and its root points to itself.',
            'union(1, 3) finds both roots and links the shorter tree under the taller one. After find(3) with path compression, 3 points straight at the root.',
          ],
          code: `parent: [0, 0, 1, 3]       trees: 0 <- 1 <- 2     3
union(2, 3): find(2) = 0, find(3) = 3 -> link 3 under 0
find(2) with compression: 2 now points directly to 0
parent: [0, 0, 0, 0]`,
          takeaway: 'Sets are trees of parent pointers; keep them flat.',
        },
        math: {
          body: [
            'With path compression and union by rank (or size), any sequence of m operations on n elements costs O(m·α(n)), where α is the inverse Ackermann function, at most 4 for any realistic n. Treat it as constant, but say α(n) if asked precisely.',
            'Without either optimisation a find can be O(n), because the trees can become long chains. Union by rank alone gives O(log n) per operation.',
            'union returns false when both elements already share a root: in an undirected graph, that edge closes a cycle. The number of components is n minus the number of successful unions. Union-find cannot split sets, so it does not support deleting edges.',
          ],
          formula: 'both optimisations: O(α(n)) amortized per op\ncomponents = n − successful unions\nunion(a, b) == false ⇒ edge a–b closes a cycle',
          code: `int[] parent, rank;
int find(int x) {
  if (parent[x] != x) parent[x] = find(parent[x]);   // path compression
  return parent[x];
}
boolean union(int a, int b) {
  int ra = find(a), rb = find(b);
  if (ra == rb) return false;                        // already connected
  if (rank[ra] < rank[rb]) { int t = ra; ra = rb; rb = t; }
  parent[rb] = ra;                                   // shorter under taller
  if (rank[ra] == rank[rb]) rank[ra]++;
  return true;
}`,
          task: {
            title: 'Union-find',
            problem: 'Track which of n elements are connected. find(x) returns the representative of x\'s group; union(a, b) joins the groups of a and b, and returns false when they were already one group.',
            given: 'parent = [0, 1, 2], rank = [0, 0, 0]; union(0, 1); union(1, 2); union(0, 2)',
            result: 'true, true, false',
          },
        },
        example: {
          body: [
            'Canonical problems: Number of Connected Components in an Undirected Graph (start at n, subtract one per successful union), Redundant Connection (the first edge whose union returns false is the answer), Accounts Merge (union accounts that share an email, then group emails by root).',
            'Redundant Connection walk-through: edges [1,2], [1,3], [2,3]. Union 1–2 succeeds, union 1–3 succeeds, then 2 and 3 already share root 1, so union returns false and [2,3] is the redundant edge.',
            'Common bugs: setting parent[a] = b instead of linking the roots, comparing a == b instead of find(a) == find(b), and forgetting to initialise parent[i] = i.',
          ],
          takeaway: 'A failed union is a cycle. A successful one removes a component.',
        },
      },
      checks: [
        {
          id: 'cd-union-find-q1',
          kind: 'choice',
          level: 1,
          prompt: 'Edges arrive one at a time. After each one, report whether the whole graph is now a single connected component. Which fits best?',
          options: [
            { text: 'Union-find, tracking a component count', correct: true, why: 'Each edge is one near-O(1) union, and the count drops by one per successful union. The answer is count == 1.' },
            { text: 'Run BFS over the whole graph after every edge', why: 'Correct but O(E·(V + E)) overall. The incremental structure is what the question is fishing for.' },
            { text: 'Topological sort', why: 'The graph is undirected and the question is about connectivity, not ordering.' },
            { text: 'Dijkstra', why: 'There are no weights or distances in this question.' },
          ],
        },
        {
          id: 'cd-union-find-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug.',
          context: `void union(int a, int b) {
  parent[a] = b;
}`,
          options: [
            { text: "It overwrites a's own link instead of linking roots, so the rest of a's old set is cut off from b's set", correct: true, why: 'If a was a child in a bigger tree, that tree stays where it was and only a moves. Link find(a)\'s root under find(b)\'s root.' },
            { text: 'It should be parent[b] = a', why: 'Swapping the direction has the same problem: it moves one node, not the set.' },
            { text: 'It should return a boolean', why: 'Returning whether a merge happened is useful, but it does not fix the broken merge.' },
            { text: 'Nothing; this is the standard union', why: 'Standard union always works on representatives: parent[find(a)] = find(b), ideally by rank.' },
          ],
        },
        {
          id: 'cd-union-find-q3',
          kind: 'choice',
          level: 2,
          prompt: 'With path compression and union by rank, what is the tightest standard bound for m operations on n elements?',
          options: [
            { text: 'O(m·α(n)), effectively linear', correct: true, why: 'α(n) is the inverse Ackermann function and is at most 4 for any n you will meet. Saying "nearly O(1) per operation" is fine; α(n) is the precise answer.' },
            { text: 'O(m·n)', why: 'That is the unoptimised worst case, where trees become chains.' },
            { text: 'O(1) total', why: 'Every operation does at least some work, so the total grows with m.' },
            { text: 'O(n²)', why: 'Not related to how union-find behaves with these optimisations.' },
          ],
        },
        {
          id: 'cd-union-find-q4',
          kind: 'choice',
          level: 3,
          prompt: "The interviewer adds a twist: 'Edges can now also be removed. Does your union-find still work?'",
          options: [
            { text: "No. Union-find can't split sets; I'd recompute connectivity with BFS or DFS after removals, or, if all operations are known up front, process them in reverse so removals become unions", correct: true, why: 'Admitting the limit and offering two workable alternatives, including the offline reverse trick, is the strong answer.' },
            { text: 'Yes, set parent[x] = x for the removed edge', why: 'Other nodes may route through x, and the removed edge might not even be a parent link, so this corrupts the structure.' },
            { text: 'Yes, call union again to undo it', why: 'Union only merges. There is no inverse operation.' },
            { text: 'Yes, path compression handles it', why: 'Path compression flattens trees; it has nothing to do with splitting them.' },
          ],
        },
      ],
    },
    {
      id: 'cd-dijkstra',
      title: 'Dijkstra (when weights appear)',
      hook: 'When edges have different non-negative costs, BFS no longer gives shortest paths; Dijkstra does, by always settling the closest unsettled node next.',
      minutes: 20,
      explain: {
        story: {
          body: [
            'A GPS with travel times. Of all the places you can reach, settle the one that is currently cheapest to get to. Because no road has negative time, nothing discovered later can make that place cheaper.',
            "That 'closest first' order needs a priority queue instead of BFS's plain queue. If a cheaper route to a node turns up, you push it again; the old, more expensive entry is stale and gets skipped when it is popped.",
            "Recognition cues: 'minimum cost', 'minimum time', 'cheapest', with edges that carry different weights. If all weights are equal, use plain BFS.",
          ],
          takeaway: 'Weighted, non-negative, shortest: Dijkstra with a min-heap.',
        },
        visual: {
          body: [
            'Keep a table of best-known distances beside the graph and a heap of (distance, node) pairs. Pop the smallest, skip it if stale, and relax its edges.',
            'In this graph, B first gets 10 via the direct edge, then improves to 2 via C. The (10, B) entry stays in the heap and is ignored when it surfaces.',
          ],
          code: `A -10-> B,  A -1-> C,  C -1-> B,  B -2-> D
pop (0,A): dist B=10, C=1         heap: (1,C) (10,B)
pop (1,C): dist B=2               heap: (2,B) (10,B)
pop (2,B): dist D=4               heap: (4,D) (10,B)
pop (4,D); pop (10,B) -> stale (10 > 2), skip`,
          takeaway: 'Settle on pop, skip stale entries.',
        },
        math: {
          body: [
            "With a binary heap and lazy deletion (push duplicates, skip stale ones), Dijkstra runs in O((V + E) log V) time and O(V + E) space. Strictly the heap can hold E entries, so it is O(E log E), which is the same order because log E ≤ 2 log V.",
            'It requires non-negative weights. With a negative edge, a node can be settled and then improved later, which the algorithm never revisits. Use Bellman-Ford, O(V·E), when negatives are possible.',
            'Special cases worth naming: all weights equal means BFS in O(V + E). Weights of only 0 and 1 means 0-1 BFS with a deque (push 0-edges to the front, 1-edges to the back), also O(V + E).',
          ],
          formula: 'Dijkstra (binary heap): O((V + E) log V)\nrequires w ≥ 0; negatives → Bellman-Ford O(V·E)\nunit weights → BFS; 0/1 weights → 0-1 BFS',
          code: `int[] dijkstra(List<List<int[]>> adj, int src) {    // adj[u] = {v, w}
  int[] dist = new int[adj.size()];
  Arrays.fill(dist, Integer.MAX_VALUE);
  dist[src] = 0;
  PriorityQueue<int[]> pq = new PriorityQueue<>((a, b) -> Integer.compare(a[1], b[1]));
  pq.offer(new int[]{src, 0});
  while (!pq.isEmpty()) {
    int[] top = pq.poll();
    int u = top[0], d = top[1];
    if (d > dist[u]) continue;                         // stale entry
    for (int[] e : adj.get(u)) {
      int nd = d + e[1];
      if (nd < dist[e[0]]) { dist[e[0]] = nd; pq.offer(new int[]{e[0], nd}); }
    }
  }
  return dist;
}`,
          task: {
            title: 'Shortest paths from one node',
            problem: 'Given a directed graph whose edges have non-negative weights and a start node, return the shortest distance from the start to every node, or Integer.MAX_VALUE where a node cannot be reached.',
            given: 'adj = [[[1, 4], [2, 1]], [], [[1, 2]]], src = 0',
            result: '[0, 3, 1]',
          },
        },
        example: {
          body: [
            'Canonical problems: Network Delay Time (Dijkstra from k; the answer is the largest distance, or −1 if any node is unreachable), Path With Minimum Effort (path cost is the largest step, not the sum; Dijkstra still works because that cost never decreases along a path), Cheapest Flights Within K Stops.',
            'Cheapest Flights is the trap. The cheapest route may use too many stops, so tracking only the best cost per city is wrong. Either run Bellman-Ford for exactly K + 1 rounds, copying the distance array each round, or search over the state (city, stops used).',
            'Common bugs: marking a node visited when it is pushed instead of when it is popped, comparing with a[1] - b[1] (can overflow on large values; use Integer.compare), and relaxing from a node whose distance is still MAX_VALUE.',
          ],
          takeaway: 'If the problem adds a constraint like stops, put it in the state.',
        },
      },
      checks: [
        {
          id: 'cd-dijkstra-q1',
          kind: 'choice',
          level: 1,
          prompt: 'When is plain BFS enough for a shortest path, so you do not need Dijkstra?',
          options: [
            { text: 'When every edge has the same weight', correct: true, why: 'Then distance is proportional to the number of edges, and BFS layers are exactly distance order.' },
            { text: 'When the graph is undirected', why: 'Direction does not matter here. An undirected graph with different weights still needs Dijkstra.' },
            { text: 'When the graph has fewer than 1,000 nodes', why: 'Size changes speed, not correctness. BFS gives wrong answers with unequal weights at any size.' },
            { text: 'When weights are positive', why: 'Positive but unequal weights are exactly the case where BFS fails and Dijkstra is needed.' },
          ],
        },
        {
          id: 'cd-dijkstra-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug in this Dijkstra.',
          context: `pq.offer(new int[]{src, 0});
visited[src] = true;
while (!pq.isEmpty()) {
  int[] top = pq.poll();
  int u = top[0], d = top[1];
  for (int[] e : adj.get(u)) {
    int v = e[0];
    if (!visited[v]) {
      visited[v] = true;
      dist[v] = d + e[1];
      pq.offer(new int[]{v, dist[v]});
    }
  }
}`,
          options: [
            { text: 'A node is locked in the first time it is discovered, not when it is cheapest; with A→B 10, A→C 1, C→B 1, B stays at 10 instead of 2', correct: true, why: 'Dijkstra settles a node when it is popped (or relaxes whenever nd < dist[v]). Locking at push time turns it into a BFS that ignores weights.' },
            { text: 'The heap should be a max-heap', why: 'Dijkstra always expands the smallest tentative distance, so a min-heap is right.' },
            { text: 'dist[src] should start at 1', why: 'The source is distance 0 from itself.' },
            { text: 'Nothing is wrong; marking early is an optimisation', why: 'It is an optimisation only for BFS on unit weights. With weights it gives wrong answers.' },
          ],
        },
        {
          id: 'cd-dijkstra-q3',
          kind: 'choice',
          level: 3,
          prompt: "The interviewer changes the problem: 'Some edges are refunds with negative cost, but there are no negative cycles.' What do you say?",
          options: [
            { text: 'Dijkstra can settle a node too early when a negative edge later makes it cheaper, so I would switch to Bellman-Ford, O(V·E)', correct: true, why: "Dijkstra's correctness argument is that nothing found later can be cheaper; negative edges break exactly that. Bellman-Ford relaxes all edges V − 1 times and handles them." },
            { text: 'Dijkstra still works as long as there is no negative cycle', why: 'That condition is for Bellman-Ford. Dijkstra can be wrong with even one negative edge.' },
            { text: 'Add a constant to every weight to make them positive', why: 'Tempting, but it penalises paths with more edges, so the shortest path can change.' },
            { text: 'Use BFS', why: 'BFS ignores weights entirely, so it is wrong with or without negatives.' },
          ],
        },
        {
          id: 'cd-dijkstra-q4',
          kind: 'choice',
          level: 3,
          prompt: 'Cheapest Flights Within K Stops. Your plain Dijkstra on cost returns a cheaper price than expected. What happened, and what is the fix?',
          options: [
            { text: 'It found a cheaper route that uses more than K stops; include stops in the state, (city, stops), or run Bellman-Ford for K + 1 rounds', correct: true, why: 'Keeping only the best cost per city discards a costlier route with fewer stops that might be the only valid one. The constraint has to live in the state.' },
            { text: 'The heap comparator is reversed', why: 'A reversed comparator would tend to give more expensive answers, not cheaper ones.' },
            { text: 'Dijkstra cannot handle directed graphs', why: 'It handles directed graphs fine. The issue is the extra constraint.' },
            { text: 'Prices should be summed as longs', why: 'Overflow could matter for huge prices, but it would not consistently undercut the expected answer.' },
          ],
        },
        {
          id: 'cd-dijkstra-q5',
          kind: 'choice',
          level: 1,
          prompt: "What is the time complexity of Dijkstra with a binary heap, adjacency lists and lazy deletion?",
          options: [
            { text: 'O((V + E) log V)', correct: true, why: 'Each edge can push one heap entry, and each push or pop costs O(log V) (log E is the same order).' },
            { text: 'O(V + E)', why: 'That is BFS. The heap adds a log factor to each push and pop.' },
            { text: 'O(V·E)', why: 'That is Bellman-Ford.' },
            { text: 'O(V³)', why: 'That is Floyd-Warshall, which computes all pairs.' },
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'cd-trees-graphs-q1',
      kind: 'multi',
      level: 3,
      prompt: 'Accounts Merge: each account is a name plus a list of emails, and two accounts belong to the same person if they share any email. Select every approach that works.',
      options: [
        { text: 'Union-find: union each account\'s emails together, then group emails by root', correct: true, why: 'Shared emails link accounts transitively, which is exactly set merging.' },
        { text: 'Build an undirected graph of emails and collect components with DFS or BFS', correct: true, why: 'The same connectivity question answered with traversal. Both are O(total emails) up to log factors from sorting the output.' },
        { text: 'Topological sort of the emails', why: 'There is no direction or dependency, only "connected or not".' },
        { text: 'Dijkstra from the first email', why: 'No weights and no single source; the question is grouping, not distance.' },
      ],
    },
    {
      id: 'cd-trees-graphs-q2',
      kind: 'choice',
      level: 2,
      prompt: 'Level order traversal of a perfect binary tree with n nodes. What is the peak size of the BFS queue?',
      options: [
        { text: 'About n/2, so O(n)', correct: true, why: 'The last level of a perfect tree holds about half of all nodes, and BFS holds a whole level at once. BFS space is O(width), which can be O(n).' },
        { text: 'O(log n), the height', why: 'That is the recursion depth of DFS on a balanced tree. BFS stores a level, not a path.' },
        { text: 'O(1)', why: 'The queue holds many nodes at once while a level is being processed.' },
        { text: 'Exactly n', why: 'Earlier levels have been removed by the time the last level is fully in the queue.' },
      ],
    },
    {
      id: 'cd-trees-graphs-q3',
      kind: 'choice',
      level: 3,
      prompt: 'A grid of 10⁵ cells where moving onto a road cell costs 0 and onto a grass cell costs 1. Find the minimum total cost from corner to corner. Which is the best fit?',
      options: [
        { text: '0-1 BFS with a deque: push 0-cost moves to the front and 1-cost moves to the back', correct: true, why: 'With only 0 and 1 weights the deque keeps nodes in distance order without a heap, O(V + E). Dijkstra would also be correct, just with an extra log factor.' },
        { text: 'Plain BFS', why: '0-cost edges break BFS layering: a node reached through many free moves should come before one reached in one paid move.' },
        { text: 'Bellman-Ford', why: 'Correct but O(V·E), around 10¹⁰ steps here. Far too slow.' },
        { text: 'Topological sort', why: 'A grid with moves in every direction has cycles, so there is no topological order.' },
      ],
    },
    {
      id: 'cd-trees-graphs-q4',
      kind: 'choice',
      level: 3,
      prompt: 'Alien Dictionary. A candidate adds an edge for every position where two adjacent words differ, not just the first. What goes wrong?',
      context: `words: ["wrt", "wrf", "er", "ett", "rftt"]
"wrt" vs "wrf": differs at index 2 (t, f) and the candidate also
compares later positions when words are longer`,
      options: [
        { text: 'Only the first difference carries information; later positions can add false edges, creating fake orderings or even fake cycles', correct: true, why: 'Dictionaries sort by the first differing character. After that, the letters are unconstrained, so any edge from them is invented.' },
        { text: 'Nothing; extra edges only add redundant information', why: 'They are not redundant, they are wrong. A false edge can contradict a true one and make a valid input look impossible.' },
        { text: 'It only affects performance', why: 'It affects correctness, which is far worse in an interview.' },
        { text: 'It breaks only when words have equal length', why: 'The problem appears with any lengths whenever letters after the first difference are compared.' },
      ],
    },
    {
      id: 'cd-trees-graphs-q5',
      kind: 'choice',
      level: 3,
      prompt: 'Which problem is the best match for union-find rather than BFS/DFS?',
      options: [
        { text: 'Redundant Connection: find the edge whose addition first creates a cycle in an undirected graph', correct: true, why: 'Process edges in order; the first union that returns false is the answer. Incremental cycle detection is union-find\'s home ground.' },
        { text: 'Rotting Oranges', why: 'That needs time steps, which is BFS layering. Union-find has no notion of distance.' },
        { text: 'Course Schedule', why: 'Directed dependencies; union-find ignores direction and cannot detect directed cycles.' },
        { text: 'Binary Tree Level Order Traversal', why: 'A tree traversal problem. BFS with a queue is the direct fit.' },
      ],
    },
  ],
};
