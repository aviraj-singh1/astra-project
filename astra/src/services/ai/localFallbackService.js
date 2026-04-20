/**
 * Local Fallback Service
 * Intent-based, category-aware response generator.
 * Used only when all API providers fail.
 * Returns { data, error: null, provider: "local" }
 */

// ─────────────────────────────────────────────────
// SECTION 1: Task-Based Plan Builder
// ─────────────────────────────────────────────────

const buildTaskBasedPlan = (tasks = []) => {
  const pending = tasks.filter(t => t.status !== "completed");

  if (pending.length === 0) {
    return "You have no pending tasks in your Planner right now. Add tasks to your Planner first and I can build a personalized plan for you!";
  }

  const totalMinutes = pending.reduce((sum, t) => sum + (t.duration || 0), 0);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const totalLabel = `${hours > 0 ? `${hours}h ` : ""}${mins > 0 ? `${mins}min` : ""}`;

  const taskLines = pending
    .map((t, i) => `${i + 1}. ${t.title} (${t.subject}) — ${t.duration} min`)
    .join("\n");

  const sessionLines = pending
    .map((t, i) => `Session ${i + 1}: ${t.title} — ${t.duration} min, then 10 min break`)
    .join("\n");

  return `Here is your personalized study plan based on your Planner:

Pending Tasks:
${taskLines}

Total study time needed: ${totalLabel}

Suggested session order:
${sessionLines}

Tip: Start with your hardest subject while your energy is highest. Mark each task done in your Planner after finishing!`;
};

// ─────────────────────────────────────────────────
// SECTION 2: Intent Detection
// ─────────────────────────────────────────────────

const detectIntent = (message) => {
  const lower = message.toLowerCase();

  const isCodeRequest =
    /\b(code|write|implement|program|function|algorithm|syntax|java|python|javascript|c\+\+|output|compile|run|snippet|example program)\b/.test(lower) ||
    /how to (write|code|implement|create)\b/.test(lower);

  const isPlanRequest =
    /\b(plan|schedule|timetable|roadmap|how to study|study plan|daily routine|create a plan|make a plan|give me a plan|revision schedule)\b/.test(lower);

  const isRevisionRequest =
    /\b(revise|revision|recap|review|summarize|summary|quick notes|brush up)\b/.test(lower);

  const isExplanationRequest =
    /\b(what is|what are|explain|define|meaning of|tell me about|how does|describe|give me an overview|overview of)\b/.test(lower);

  const isDSARequest =
    /\b(data structure|binary tree|bst|linked list|stack|queue|graph|heap|hash|sorting|searching|recursion|dynamic programming|dp|bfs|dfs|greedy|backtracking|complexity|big o|time complexity|space complexity)\b/.test(lower);

  const isScienceRequest =
    /\b(physics|chemistry|biology|photosynthesis|newton|force|atom|molecule|cell|dna|reaction|gravity|motion|energy|thermodynamics|evolution)\b/.test(lower);

  const isMathRequest =
    /\b(math|calculus|algebra|geometry|trigonometry|derivative|integral|matrix|probability|statistics|equation|theorem|proof|logarithm|function)\b/.test(lower);

  if (isCodeRequest) return "code";
  if (isPlanRequest) return "plan";
  if (isRevisionRequest) return "revision";
  if (isDSARequest) return "dsa";
  if (isScienceRequest) return "science";
  if (isMathRequest) return "math";
  if (isExplanationRequest) return "explanation";
  return "unknown";
};

// ─────────────────────────────────────────────────
// SECTION 3: Topic Keyword Extraction
// ─────────────────────────────────────────────────

// Extract the core topic from "what is X?" / "explain X" style questions
const extractTopicFromMessage = (message) => {
  const lower = message.toLowerCase().trim();

  // Patterns: "what is X", "explain X", "tell me about X", "define X", "what are X"
  const patterns = [
    /^what (?:is|are)\s+(?:a\s+|an\s+|the\s+)?(.+?)[\?\.]*$/,
    /^explain\s+(?:a\s+|an\s+|the\s+)?(.+?)[\?\.]*$/,
    /^define\s+(?:a\s+|an\s+|the\s+)?(.+?)[\?\.]*$/,
    /^tell me about\s+(?:a\s+|an\s+|the\s+)?(.+?)[\?\.]*$/,
    /^give me an overview of\s+(?:a\s+|an\s+|the\s+)?(.+?)[\?\.]*$/,
    /^how does\s+(.+?)\s+work[\?\.]*$/,
  ];

  for (const pattern of patterns) {
    const match = lower.match(pattern);
    if (match && match[1]) {
      // Capitalize first letter
      return match[1].trim().replace(/^\w/, c => c.toUpperCase());
    }
  }

  return null;
};

// ─────────────────────────────────────────────────
// SECTION 4: Specific Topic Response Bank
// ─────────────────────────────────────────────────

const detectTopic = (message) => {
  const lower = message.toLowerCase();

  if (/binary tree|bst|binary search tree/.test(lower)) return "binary_tree";
  if (/level order|bfs|breadth.first/.test(lower)) return "bfs";
  if (/dfs|depth.first/.test(lower)) return "dfs";
  if (/linked list/.test(lower)) return "linked_list";
  if (/\bstack\b|\bqueue\b/.test(lower)) return "stack_queue";
  if (/recursion|recursive/.test(lower)) return "recursion";
  if (/sorting|bubble sort|merge sort|quick sort|insertion sort/.test(lower)) return "sorting";
  if (/dynamic programming|\bdp\b/.test(lower)) return "dp";
  if (/graph/.test(lower)) return "graph";
  if (/\bheap\b/.test(lower)) return "heap";
  if (/photosynthesis/.test(lower)) return "photosynthesis";
  if (/newton|laws? of motion/.test(lower)) return "newton";
  if (/\barray\b/.test(lower)) return "array";
  if (/hash|hashmap|hashtable/.test(lower)) return "hashmap";
  if (/big o|time complexity|space complexity/.test(lower)) return "complexity";
  return null;
};

const RESPONSES = {
  binary_tree: {
    explanation: `A binary tree is a data structure where each node has at most 2 children: left and right.

Key facts:
- Root: topmost node | Leaf: no children | Height: number of levels
- Binary Search Tree (BST): left < parent < right
- Search in BST: O(log n) average case`,
    code: `// Java: BST search
class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

boolean search(TreeNode root, int target) {
    if (root == null) return false;
    if (root.val == target) return true;
    if (target < root.val) return search(root.left, target);
    return search(root.right, target);
}`
  },
  bfs: {
    explanation: `BFS (Breadth-First Search) / Level Order Traversal visits nodes level by level using a Queue.
Time complexity: O(n). Used in shortest path problems and tree level processing.`,
    code: `// Java: Level Order Traversal
import java.util.*;
void levelOrder(TreeNode root) {
    if (root == null) return;
    Queue<TreeNode> q = new LinkedList<>();
    q.add(root);
    while (!q.isEmpty()) {
        TreeNode node = q.poll();
        System.out.print(node.val + " ");
        if (node.left != null) q.add(node.left);
        if (node.right != null) q.add(node.right);
    }
}`
  },
  dfs: {
    explanation: `DFS (Depth-First Search) explores as deep as possible before backtracking.
Used in tree traversals (inorder, preorder, postorder) and cycle detection.
Can be implemented recursively or with an explicit Stack.`,
    code: `// Java: Inorder DFS (Left → Root → Right)
void inorder(TreeNode node) {
    if (node == null) return;
    inorder(node.left);
    System.out.print(node.val + " ");
    inorder(node.right);
}`
  },
  linked_list: {
    explanation: `A linked list is a chain of nodes. Each node stores data and a pointer to the next node.
Types: Singly, Doubly, Circular.
Access: O(n) | Insert at head: O(1) | Insert at tail: O(n)`,
    code: `// Java: Singly Linked List - insert at head
class Node {
    int data; Node next;
    Node(int data) { this.data = data; }
}
Node insertHead(Node head, int val) {
    Node n = new Node(val);
    n.next = head;
    return n;
}`
  },
  stack_queue: {
    explanation: `Stack (LIFO): Last element pushed is the first removed. Used in undo, DFS, parsing.
Queue (FIFO): First element added is the first removed. Used in BFS, scheduling.`,
    code: `// Java: Stack and Queue
import java.util.*;
Stack<Integer> s = new Stack<>();
s.push(1); s.push(2);
System.out.println(s.pop()); // 2

Queue<Integer> q = new LinkedList<>();
q.add(1); q.add(2);
System.out.println(q.poll()); // 1`
  },
  recursion: {
    explanation: `Recursion: a function that calls itself to solve smaller versions of the same problem.
Every recursive function needs: 1) a base case (stop condition), 2) a recursive call with reduced input.
Risk: infinite recursion if base case is missing.`,
    code: `// Java: Factorial
int factorial(int n) {
    if (n == 0) return 1;        // base case
    return n * factorial(n - 1);  // recursive call
}
// factorial(5) = 5*4*3*2*1 = 120`
  },
  sorting: {
    explanation: `Common sorting algorithms:
- Bubble Sort: O(n²) — swap adjacent out-of-order elements
- Merge Sort: O(n log n) — divide, sort, merge
- Quick Sort: O(n log n) avg — pivot partition`,
    code: `// Java: Merge Sort
void mergeSort(int[] arr, int l, int r) {
    if (l >= r) return;
    int mid = (l + r) / 2;
    mergeSort(arr, l, mid);
    mergeSort(arr, mid + 1, r);
    merge(arr, l, mid, r); // combine sorted halves
}`
  },
  dp: {
    explanation: `Dynamic Programming (DP): Break a problem into overlapping subproblems and store results to avoid recomputation.
Two approaches: Top-down (memoization) and Bottom-up (tabulation).
Classic problems: Fibonacci, Knapsack, Longest Common Subsequence.`,
    code: `// Java: Fibonacci with DP (bottom-up)
int fib(int n) {
    int[] dp = new int[n + 1];
    dp[0] = 0; dp[1] = 1;
    for (int i = 2; i <= n; i++)
        dp[i] = dp[i-1] + dp[i-2];
    return dp[n];
}`
  },
  graph: {
    explanation: `A graph is a set of nodes (vertices) connected by edges.
Types: Directed/Undirected, Weighted/Unweighted, Cyclic/Acyclic.
Representations: Adjacency Matrix (O(V²) space), Adjacency List (O(V+E) space).
Common algorithms: BFS, DFS, Dijkstra, Floyd-Warshall.`,
    code: `// Java: Graph using Adjacency List
import java.util.*;
Map<Integer, List<Integer>> graph = new HashMap<>();
graph.put(1, Arrays.asList(2, 3));
graph.put(2, Arrays.asList(4));
graph.put(3, Arrays.asList(4));
graph.put(4, new ArrayList<>());`
  },
  heap: {
    explanation: `A heap is a complete binary tree where parent is always greater (Max-Heap) or smaller (Min-Heap) than children.
Used in priority queues, Dijkstra's algorithm, and heap sort.
Insert and delete: O(log n). Access min/max: O(1).`,
    code: `// Java: Min-Heap using PriorityQueue
import java.util.*;
PriorityQueue<Integer> minHeap = new PriorityQueue<>();
minHeap.add(5); minHeap.add(1); minHeap.add(3);
System.out.println(minHeap.poll()); // 1 (smallest)`
  },
  array: {
    explanation: `An array is a fixed-size collection stored in contiguous memory.
Access: O(1) | Search: O(n) | Insert/delete at end: O(1) | Insert/delete at middle: O(n)`,
    code: `// Java: Array basics
int[] arr = {5, 3, 8, 1};
System.out.println(arr[2]); // 8
Arrays.sort(arr);           // [1, 3, 5, 8]
int idx = Arrays.binarySearch(arr, 5); // binary search`
  },
  hashmap: {
    explanation: `HashMap stores key-value pairs. Uses hashing for O(1) average lookup.
Great for: frequency counting, caching, fast lookups.
Worst case O(n) due to collisions, but rare with good hash functions.`,
    code: `// Java: HashMap
import java.util.*;
HashMap<String, Integer> map = new HashMap<>();
map.put("apple", 3);
map.put("banana", 5);
System.out.println(map.get("apple"));      // 3
System.out.println(map.containsKey("banana")); // true`
  },
  photosynthesis: {
    explanation: `Photosynthesis: plants convert sunlight, CO2, and water into glucose and oxygen.
Formula: 6CO2 + 6H2O + light → C6H12O6 + 6O2
Location: chloroplasts. Two stages: Light Reactions (thylakoid) + Calvin Cycle (stroma).`,
    code: null
  },
  newton: {
    explanation: `Newton's 3 Laws of Motion:
1. Inertia: objects stay at rest or in motion unless acted on by a force
2. F = ma: force = mass × acceleration
3. Action-Reaction: every action has an equal and opposite reaction`,
    code: null
  },
  complexity: {
    explanation: `Big O notation describes how algorithm time/space grows with input size n.
Common complexities (best → worst):
O(1) → O(log n) → O(n) → O(n log n) → O(n²) → O(2^n) → O(n!)

O(1): constant — array access
O(log n): binary search
O(n): linear scan
O(n log n): merge sort
O(n²): bubble sort`,
    code: null
  }
};

// ─────────────────────────────────────────────────
// SECTION 5: Generic Templates
// ─────────────────────────────────────────────────

const STUDY_PLAN = `Here is a practical daily study structure:

Block 1 (60-90 min): Learn new material — read, watch, take notes
Break: 15 min
Block 2 (60 min): Practice problems or write code related to the topic
Break: 10 min
Block 3 (30 min): Summarize what you learned in your own words

Tips:
- Use the Pomodoro technique: 25 min focused, 5 min break
- Prioritize understanding over memorizing
- Test yourself before moving to the next topic`;

const REVISION_TEMPLATE = `Here is a focused revision framework:

1. List all topics you need to revise
2. Rate each: Easy / Medium / Hard
3. Spend more time on Hard topics
4. Use active recall: close your notes and explain the concept aloud
5. Practice 2-3 past problems or exercises per topic

For each topic, check:
- Can I explain it in simple words?
- Can I write the code or formula from memory?
- Can I apply it to solve a problem?`;

// Response for general "what is X?" questions about unknown topics
const buildGenericExplanationTemplate = (topic) => {
  const topicLabel = topic || "this concept";
  return `I am currently offline and cannot give a precise explanation for "${topicLabel}". But here is how you can quickly understand it:

1. Search Strategy:
   - Search: "${topicLabel} explained simply" or "${topicLabel} for beginners"
   - Check Wikipedia's introduction paragraph for a quick overview
   - Look for a short YouTube video (5-10 min)

2. Note-Making Strategy:
   - Write the definition in one sentence
   - Write one real-world example
   - Write why it matters or where it is used

3. Retention Strategy:
   - After 10 minutes, close your notes and write what you remember
   - Explain it to someone or speak it aloud
   - Review again after 24 hours

Once you have read it, ask me again — I will help you practice or test your understanding!`;
};

const buildUnknownTopicResponse = () =>
  `I am currently offline and cannot look up information on that specific topic right now.

Here is what you can do instead:
1. Search the topic on Google with "explained simply" or "for beginners"
2. Check Khan Academy or Wikipedia for a structured overview
3. Write a 3-line summary of what you read
4. Come back and ask me to quiz you on it or explain it further

Once the AI connection is restored, I can give you a full, precise answer!`;

const DSA_OFFLINE_RESPONSE =
  `I am offline right now, but for Data Structures and Algorithms questions, these resources are excellent:
1. GeeksForGeeks (gfg.org) — covers almost every DSA topic with code
2. LeetCode — search the topic to find related problems
3. Visualgo.net — visual animations of data structures
Once I am back online, I can explain the concept and write code for you directly!`;

// ─────────────────────────────────────────────────
// SECTION 6: Main Export
// ─────────────────────────────────────────────────

export const generateLocalFallbackResponse = (message, tasks = []) => {
  const intent = detectIntent(message);
  const topic = detectTopic(message);
  const extractedTopic = extractTopicFromMessage(message);

  console.log(`[LocalFallback] Intent: ${intent} | Topic: ${topic || "none"} | Extracted: ${extractedTopic || "none"} | Tasks: ${tasks.length}`);

  // ── Plan / Schedule ──
  if (intent === "plan") {
    const hasPending = tasks.some(t => t.status !== "completed");
    if (hasPending) return { data: buildTaskBasedPlan(tasks), error: null, provider: "local" };
    return { data: STUDY_PLAN, error: null, provider: "local" };
  }

  // ── Revision ──
  if (intent === "revision") {
    const hasPending = tasks.some(t => t.status !== "completed");
    if (hasPending) return { data: buildTaskBasedPlan(tasks), error: null, provider: "local" };
    return { data: REVISION_TEMPLATE, error: null, provider: "local" };
  }

  // ── Specific known DSA/Science topic ──
  if (topic && RESPONSES[topic]) {
    const topicData = RESPONSES[topic];

    if (intent === "code") {
      if (topicData.code) {
        return { data: `Here is a working implementation:\n\n${topicData.code}`, error: null, provider: "local" };
      }
      return {
        data: `Code offline for this topic. Here is a quick explanation:\n\n${topicData.explanation}`,
        error: null,
        provider: "local"
      };
    }

    return { data: topicData.explanation, error: null, provider: "local" };
  }

  // ── Code request for unknown topic ──
  if (intent === "code" || intent === "dsa") {
    return { data: DSA_OFFLINE_RESPONSE, error: null, provider: "local" };
  }

  // ── General "what is X?" with extractable topic ──
  if (intent === "explanation" && extractedTopic) {
    return { data: buildGenericExplanationTemplate(extractedTopic), error: null, provider: "local" };
  }

  // ── Pure science or math question ──
  if (intent === "science" || intent === "math") {
    return {
      data: `I am currently offline and cannot look up that specific topic. For ${intent} questions, try:
1. Khan Academy (khanacademy.org) — structured lessons with exercises
2. Wikipedia introduction section — usually the clearest overview
3. Search "topic + explained simply" on YouTube

Once connected, I can explain and quiz you directly!`,
      error: null,
      provider: "local"
    };
  }

  // ── Unknown intent, no extractable topic ──
  return { data: buildUnknownTopicResponse(), error: null, provider: "local" };
};
