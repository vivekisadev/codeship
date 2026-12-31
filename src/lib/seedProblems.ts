import type { ProblemDetailDTO } from "@/app/problems/[slug]/ProblemDetailClientUI";

export interface RichProblemSeed extends ProblemDetailDTO {
  statement: string;
  examples: { input: string; output: string; explanation?: string }[];
  constraints: string[];
  tags: string[];
}

export const SEED_PROBLEMS: RichProblemSeed[] = [
  {
    id: "seed-two-sum",
    titleSlug: "two-sum",
    title: "1. Two Sum",
    difficulty: "Easy",
    totalAccepted: 148,
    tags: ["Array", "Hash Table"],
    statement:
      "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target. You may assume that each input would have exactly one solution, and you may not use the same element twice.",
    examples: [
      {
        input: "nums = [2,7,11,15], target = 9",
        output: "[0,1]",
        explanation: "Because nums[0] + nums[1] == 9, we return [0, 1].",
      },
      {
        input: "nums = [3,2,4], target = 6",
        output: "[1,2]",
      },
    ],
    constraints: [
      "2 <= nums.length <= 10^4",
      "-10^9 <= nums[i] <= 10^9",
      "Only one valid answer exists.",
    ],
    topSolutions: [
      {
        id: "seed-two-sum-1",
        authorName: "Vivek Kumar Verma",
        language: "cpp",
        similarityCount: 42,
        runtimeLabel: "4 ms",
        memoryLabel: "14.1 MB",
        performanceScore: 1177.2,
        code: `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        unordered_map<int, int> seen;
        seen.reserve(nums.size());
        for (int i = 0; i < (int)nums.size(); ++i) {
            int need = target - nums[i];
            auto it = seen.find(need);
            if (it != seen.end()) return {it->second, i};
            seen[nums[i]] = i;
        }
        return {};
    }
};`,
      },
      {
        id: "seed-two-sum-2",
        authorName: "Aarav Sharma",
        language: "python3",
        similarityCount: 31,
        runtimeLabel: "44 ms",
        memoryLabel: "17.6 MB",
        performanceScore: 257.9,
        code: `class Solution:
    def twoSum(self, nums: list[int], target: int) -> list[int]:
        seen: dict[int, int] = {}
        for i, num in enumerate(nums):
            diff = target - num
            if diff in seen:
                return [seen[diff], i]
            seen[num] = i
        return []`,
      },
      {
        id: "seed-two-sum-3",
        authorName: "Riya Patel",
        language: "typescript",
        similarityCount: 18,
        runtimeLabel: "51 ms",
        memoryLabel: "51.2 MB",
        performanceScore: 197.4,
        code: `function twoSum(nums: number[], target: number): number[] {
  const seen = new Map<number, number>();
  for (let i = 0; i < nums.length; i++) {
    const complement = target - nums[i];
    if (seen.has(complement)) {
      return [seen.get(complement)!, i];
    }
    seen.set(nums[i], i);
  }
  return [];
}`,
      },
    ],
  },
  {
    id: "seed-valid-parentheses",
    titleSlug: "valid-parentheses",
    title: "20. Valid Parentheses",
    difficulty: "Easy",
    totalAccepted: 112,
    tags: ["String", "Stack"],
    statement:
      "Given a string s containing just the characters '(', ')', '{', '}', '[' and ']', determine if the input string is valid. Open brackets must be closed by the same type of brackets in the correct order.",
    examples: [
      { input: 's = "()[]{}"', output: "true" },
      { input: 's = "(]"', output: "false" },
    ],
    constraints: ["1 <= s.length <= 10^4", "s consists of parentheses only '()[]{}'."],
    topSolutions: [
      {
        id: "seed-vp-1",
        authorName: "Vivek Kumar Verma",
        language: "cpp",
        similarityCount: 29,
        runtimeLabel: "0 ms",
        memoryLabel: "7.8 MB",
        performanceScore: 2113.6,
        code: `class Solution {
public:
    bool isValid(string s) {
        string st;
        st.reserve(s.size());
        for (char c : s) {
            if (c == '(' || c == '[' || c == '{') st.push_back(c);
            else {
                if (st.empty()) return false;
                char top = st.back();
                if ((c == ')' && top != '(') ||
                    (c == ']' && top != '[') ||
                    (c == '}' && top != '{')) return false;
                st.pop_back();
            }
        }
        return st.empty();
    }
};`,
      },
      {
        id: "seed-vp-2",
        authorName: "Neha Gupta",
        language: "python3",
        similarityCount: 24,
        runtimeLabel: "31 ms",
        memoryLabel: "16.4 MB",
        performanceScore: 335.2,
        code: `class Solution:
    def isValid(self, s: str) -> bool:
        pairs = {')': '(', ']': '[', '}': '{'}
        stack: list[str] = []
        for ch in s:
            if ch in pairs:
                if not stack or stack.pop() != pairs[ch]:
                    return False
            else:
                stack.append(ch)
        return not stack`,
      },
      {
        id: "seed-vp-3",
        authorName: "Kabir Verma",
        language: "javascript",
        similarityCount: 15,
        runtimeLabel: "48 ms",
        memoryLabel: "49.0 MB",
        performanceScore: 208.7,
        code: `var isValid = function(s) {
  const map = { ')': '(', ']': '[', '}': '{' };
  const stack = [];
  for (const ch of s) {
    if (ch in map) {
      if (stack.pop() !== map[ch]) return false;
    } else {
      stack.push(ch);
    }
  }
  return stack.length === 0;
};`,
      },
    ],
  },
  {
    id: "seed-max-subarray",
    titleSlug: "maximum-subarray",
    title: "53. Maximum Subarray",
    difficulty: "Medium",
    totalAccepted: 94,
    tags: ["Array", "Dynamic Programming", "Kadane's Algorithm"],
    statement:
      "Given an integer array nums, find the contiguous subarray with the largest sum, and return its sum.",
    examples: [
      {
        input: "nums = [-2,1,-3,4,-1,2,1,-5,4]",
        output: "6",
        explanation: "The subarray [4,-1,2,1] has the largest sum 6.",
      },
    ],
    constraints: ["1 <= nums.length <= 10^5", "-10^4 <= nums[i] <= 10^4"],
    topSolutions: [
      {
        id: "seed-ms-1",
        authorName: "Vivek Kumar Verma",
        language: "cpp",
        similarityCount: 36,
        runtimeLabel: "3 ms",
        memoryLabel: "67.8 MB",
        performanceScore: 1264.5,
        code: `class Solution {
public:
    int maxSubArray(vector<int>& nums) {
        int cur = nums[0], best = nums[0];
        for (size_t i = 1; i < nums.size(); ++i) {
            cur = max(nums[i], cur + nums[i]);
            best = max(best, cur);
        }
        return best;
    }
};`,
      },
      {
        id: "seed-ms-2",
        authorName: "Ishaan Mehta",
        language: "python3",
        similarityCount: 22,
        runtimeLabel: "498 ms",
        memoryLabel: "30.9 MB",
        performanceScore: 51.2,
        code: `class Solution:
    def maxSubArray(self, nums: list[int]) -> int:
        cur = best = nums[0]
        for x in nums[1:]:
            cur = max(x, cur + x)
            best = max(best, cur)
        return best`,
      },
      {
        id: "seed-ms-3",
        authorName: "Ananya Rao",
        language: "java",
        similarityCount: 11,
        runtimeLabel: "1 ms",
        memoryLabel: "57.2 MB",
        performanceScore: 1683.8,
        code: `class Solution {
    public int maxSubArray(int[] nums) {
        int cur = nums[0], best = nums[0];
        for (int i = 1; i < nums.length; i++) {
            cur = Math.max(nums[i], cur + nums[i]);
            best = Math.max(best, cur);
        }
        return best;
    }
}`,
      },
    ],
  },
  {
    id: "seed-merge-intervals",
    titleSlug: "merge-intervals",
    title: "56. Merge Intervals",
    difficulty: "Medium",
    totalAccepted: 78,
    tags: ["Array", "Sorting"],
    statement:
      "Given an array of intervals where intervals[i] = [start_i, end_i], merge all overlapping intervals, and return an array of the non-overlapping intervals that cover all the intervals in the input.",
    examples: [
      {
        input: "intervals = [[1,3],[2,6],[8,10],[15,18]]",
        output: "[[1,6],[8,10],[15,18]]",
        explanation: "Intervals [1,3] and [2,6] overlap and merge into [1,6].",
      },
    ],
    constraints: ["1 <= intervals.length <= 10^4", "intervals[i].length == 2"],
    topSolutions: [
      {
        id: "seed-mi-1",
        authorName: "Vivek Kumar Verma",
        language: "cpp",
        similarityCount: 25,
        runtimeLabel: "11 ms",
        memoryLabel: "22.4 MB",
        performanceScore: 667.7,
        code: `class Solution {
public:
    vector<vector<int>> merge(vector<vector<int>>& intervals) {
        sort(intervals.begin(), intervals.end());
        vector<vector<int>> out;
        for (const auto& iv : intervals) {
            if (out.empty() || out.back()[1] < iv[0]) out.push_back(iv);
            else out.back()[1] = max(out.back()[1], iv[1]);
        }
        return out;
    }
};`,
      },
      {
        id: "seed-mi-2",
        authorName: "Devika Nair",
        language: "python3",
        similarityCount: 19,
        runtimeLabel: "112 ms",
        memoryLabel: "20.8 MB",
        performanceScore: 131.3,
        code: `class Solution:
    def merge(self, intervals: list[list[int]]) -> list[list[int]]:
        intervals.sort(key=lambda x: x[0])
        merged = [intervals[0]]
        for start, end in intervals[1:]:
            if start <= merged[-1][1]:
                merged[-1][1] = max(merged[-1][1], end)
            else:
                merged.append([start, end])
        return merged`,
      },
      {
        id: "seed-mi-3",
        authorName: "Siddharth Jain",
        language: "typescript",
        similarityCount: 9,
        runtimeLabel: "78 ms",
        memoryLabel: "58.1 MB",
        performanceScore: 137.4,
        code: `function merge(intervals: number[][]): number[][] {
  intervals.sort((a, b) => a[0] - b[0]);
  const res: number[][] = [intervals[0]];
  for (let i = 1; i < intervals.length; i++) {
    const last = res[res.length - 1];
    if (intervals[i][0] <= last[1]) last[1] = Math.max(last[1], intervals[i][1]);
    else res.push(intervals[i]);
  }
  return res;
}`,
      },
    ],
  },
  {
    id: "seed-lru-cache",
    titleSlug: "lru-cache",
    title: "146. LRU Cache",
    difficulty: "Medium",
    totalAccepted: 65,
    tags: ["Hash Table", "Linked List", "Design"],
    statement:
      "Design a data structure that follows the constraints of a Least Recently Used (LRU) cache. Implement get(key) and put(key, value) in O(1) average time complexity.",
    examples: [
      {
        input: "LRUCache(2), put(1,1), put(2,2), get(1), put(3,3), get(2)",
        output: "[null, null, null, 1, null, -1]",
      },
    ],
    constraints: ["1 <= capacity <= 3000", "O(1) average time for get and put"],
    topSolutions: [
      {
        id: "seed-lru-1",
        authorName: "Vivek Kumar Verma",
        language: "cpp",
        similarityCount: 20,
        runtimeLabel: "88 ms",
        memoryLabel: "165.2 MB",
        performanceScore: 113.6,
        code: `class LRUCache {
    int cap;
    list<pair<int, int>> dll;
    unordered_map<int, list<pair<int, int>>::iterator> mp;
public:
    LRUCache(int capacity) : cap(capacity) {}
    int get(int key) {
        auto it = mp.find(key);
        if (it == mp.end()) return -1;
        dll.splice(dll.begin(), dll, it->second);
        return it->second->second;
    }
    void put(int key, int value) {
        auto it = mp.find(key);
        if (it != mp.end()) {
            it->second->second = value;
            dll.splice(dll.begin(), dll, it->second);
            return;
        }
        if ((int)dll.size() == cap) {
            mp.erase(dll.back().first);
            dll.pop_back();
        }
        dll.emplace_front(key, value);
        mp[key] = dll.begin();
    }
};`,
      },
      {
        id: "seed-lru-2",
        authorName: "Karan Malhotra",
        language: "python3",
        similarityCount: 14,
        runtimeLabel: "580 ms",
        memoryLabel: "77.4 MB",
        performanceScore: 29.8,
        code: `from collections import OrderedDict

class LRUCache:
    def __init__(self, capacity: int):
        self.cap = capacity
        self.cache: OrderedDict[int, int] = OrderedDict()

    def get(self, key: int) -> int:
        if key not in self.cache:
            return -1
        self.cache.move_to_end(key)
        return self.cache[key]

    def put(self, key: int, value: int) -> None:
        if key in self.cache:
            self.cache.move_to_end(key)
        self.cache[key] = value
        if len(self.cache) > self.cap:
            self.cache.popitem(last=False)`,
      },
      {
        id: "seed-lru-3",
        authorName: "Meera Krishnan",
        language: "typescript",
        similarityCount: 8,
        runtimeLabel: "392 ms",
        memoryLabel: "102.5 MB",
        performanceScore: 34.8,
        code: `class LRUCache {
  private map = new Map<number, number>();
  constructor(private cap: number) {}
  get(key: number): number {
    if (!this.map.has(key)) return -1;
    const val = this.map.get(key)!;
    this.map.delete(key);
    this.map.set(key, val);
    return val;
  }
  put(key: number, value: number): void {
    if (this.map.has(key)) this.map.delete(key);
    else if (this.map.size >= this.cap) {
      this.map.delete(this.map.keys().next().value!);
    }
    this.map.set(key, value);
  }
}`,
      },
    ],
  },
  {
    id: "seed-trapping-rain-water",
    titleSlug: "trapping-rain-water",
    title: "42. Trapping Rain Water",
    difficulty: "Hard",
    totalAccepted: 53,
    tags: ["Array", "Two Pointers", "Stack"],
    statement:
      "Given n non-negative integers representing an elevation map where the width of each bar is 1, compute how much water it can trap after raining.",
    examples: [
      {
        input: "height = [0,1,0,2,1,0,1,3,2,1,2,1]",
        output: "6",
        explanation: "6 units of rain water are trapped between the elevation bars.",
      },
    ],
    constraints: ["n == height.length", "1 <= n <= 2 * 10^4", "0 <= height[i] <= 10^5"],
    topSolutions: [
      {
        id: "seed-trw-1",
        authorName: "Vivek Kumar Verma",
        language: "cpp",
        similarityCount: 17,
        runtimeLabel: "0 ms",
        memoryLabel: "23.1 MB",
        performanceScore: 2041.5,
        code: `class Solution {
public:
    int trap(vector<int>& h) {
        int l = 0, r = (int)h.size() - 1, lMax = 0, rMax = 0, water = 0;
        while (l < r) {
            if (h[l] <= h[r]) {
                lMax = max(lMax, h[l]);
                water += lMax - h[l++];
            } else {
                rMax = max(rMax, h[r]);
                water += rMax - h[r--];
            }
        }
        return water;
    }
};`,
      },
      {
        id: "seed-trw-2",
        authorName: "Tanvi Deshmukh",
        language: "python3",
        similarityCount: 12,
        runtimeLabel: "89 ms",
        memoryLabel: "18.5 MB",
        performanceScore: 157.7,
        code: `class Solution:
    def trap(self, height: list[int]) -> int:
        l, r = 0, len(height) - 1
        l_max = r_max = water = 0
        while l < r:
            if height[l] <= height[r]:
                l_max = max(l_max, height[l])
                water += l_max - height[l]
                l += 1
            else:
                r_max = max(r_max, height[r])
                water += r_max - height[r]
                r -= 1
        return water`,
      },
      {
        id: "seed-trw-3",
        authorName: "Arjun Nair",
        language: "java",
        similarityCount: 7,
        runtimeLabel: "1 ms",
        memoryLabel: "46.1 MB",
        performanceScore: 1687.9,
        code: `class Solution {
    public int trap(int[] h) {
        int l = 0, r = h.length - 1, lMax = 0, rMax = 0, ans = 0;
        while (l < r) {
            if (h[l] <= h[r]) {
                lMax = Math.max(lMax, h[l]);
                ans += lMax - h[l++];
            } else {
                rMax = Math.max(rMax, h[r]);
                ans += rMax - h[r--];
            }
        }
        return ans;
    }
}`,
      },
    ],
  },
];

export function findSeedProblem(slug: string): RichProblemSeed | undefined {
  return SEED_PROBLEMS.find((p) => p.titleSlug === slug);
}
