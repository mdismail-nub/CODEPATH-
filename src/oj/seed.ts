// CODEPATH OJ — seeded problem library.
// These are real, solvable problems with real test cases. The seed is used
// as the fallback problem source when Firestore has no oj_problems yet, and
// as fixtures for tests and local development. Verdicts are never faked:
// every submission is actually executed by the judge.

import type { OJProblem } from './types';

const now = Date.now();

export const SEED_PROBLEMS: OJProblem[] = [
  {
    id: 'CP-1001',
    title: 'A + B',
    difficulty: 'Easy',
    tags: ['implementation', 'math'],
    statement:
      'Given two integers `a` and `b`, print their sum.\n\nThis is the classic first problem on any online judge. Read the two integers from standard input and write the result to standard output.',
    inputSpec: 'Two integers `a` and `b` separated by a space. `-10^9 ≤ a, b ≤ 10^9`.',
    outputSpec: 'A single integer: `a + b`.',
    constraints: 'Time limit 1s, memory limit 256 MB.',
    samples: [
      { input: '2 3', output: '5' },
      { input: '-10 4', output: '-6' },
    ],
    testCases: [
      { input: '2 3', output: '5' },
      { input: '-10 4', output: '-6' },
      { input: '0 0', output: '0' },
      { input: '1000000000 1000000000', output: '2000000000' },
      { input: '-1000000000 -1000000000', output: '-2000000000' },
    ],
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    isPublic: true,
    createdAt: now,
    updatedAt: now,
    submissionCount: 0,
    acceptedCount: 0,
  },
  {
    id: 'CP-1002',
    title: 'Two Sum',
    difficulty: 'Easy',
    tags: ['array', 'hash-map'],
    statement:
      'Given an array of `n` integers and a target value `t`, find two distinct indices `i < j` such that `a[i] + a[j] = t`. It is guaranteed that exactly one such pair exists.\n\nPrint the two indices (1-based) separated by a space, with the smaller index first.',
    inputSpec:
      'The first line contains two integers `n` and `t` (`2 ≤ n ≤ 10^5`, `-10^9 ≤ t ≤ 10^9`). The second line contains `n` integers `a[i]` (`-10^9 ≤ a[i] ≤ 10^9`).',
    outputSpec: 'Two integers `i` and `j` (1-based) with `i < j` and `a[i] + a[j] = t`.',
    constraints: 'n up to 10^5. An O(n log n) or O(n) solution is expected.',
    samples: [
      { input: '4 9\n2 7 11 15', output: '1 2' },
      { input: '3 6\n3 2 4', output: '2 3' },
    ],
    testCases: [
      { input: '4 9\n2 7 11 15', output: '1 2' },
      { input: '3 6\n3 2 4', output: '2 3' },
      { input: '2 0\n-5 5', output: '1 2' },
      { input: '5 10\n1 2 3 4 6', output: '4 5' },
      { input: '6 -1\n-3 1 2 0 5 -4', output: '1 3', hidden: true },
    ],
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    isPublic: true,
    createdAt: now,
    updatedAt: now,
    submissionCount: 0,
    acceptedCount: 0,
  },
  {
    id: 'CP-1003',
    title: 'Palindrome Check',
    difficulty: 'Easy',
    tags: ['strings', 'two-pointers'],
    statement:
      'Given a string `s` consisting of lowercase English letters, determine whether it is a palindrome — a string that reads the same forwards and backwards.\n\nPrint `YES` if it is a palindrome, otherwise print `NO`.',
    inputSpec: 'A single line containing the string `s` (`1 ≤ |s| ≤ 10^5`).',
    outputSpec: '`YES` or `NO`.',
    constraints: 'Linear time is expected.',
    samples: [
      { input: 'racecar', output: 'YES' },
      { input: 'codepath', output: 'NO' },
    ],
    testCases: [
      { input: 'racecar', output: 'YES' },
      { input: 'codepath', output: 'NO' },
      { input: 'a', output: 'YES' },
      { input: 'abba', output: 'YES' },
      { input: 'abcba', output: 'YES' },
      { input: 'abca', output: 'NO', hidden: true },
    ],
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    isPublic: true,
    createdAt: now,
    updatedAt: now,
    submissionCount: 0,
    acceptedCount: 0,
  },
  {
    id: 'CP-1004',
    title: 'Maximum Subarray Sum',
    difficulty: 'Medium',
    tags: ['array', 'dynamic-programming'],
    statement:
      "Given an array of `n` integers (which may be negative), find the maximum sum over all non-empty contiguous subarrays.\n\nThis is Kadane's algorithm problem.",
    inputSpec:
      'The first line contains an integer `n` (`1 ≤ n ≤ 10^5`). The second line contains `n` integers `a[i]` (`-10^4 ≤ a[i] ≤ 10^4`).',
    outputSpec: 'A single integer: the maximum subarray sum.',
    constraints: 'O(n) time, O(1) extra memory.',
    samples: [
      { input: '9\n-2 1 -3 4 -1 2 1 -5 4', output: '6' },
      { input: '3\n-1 -2 -3', output: '-1' },
    ],
    testCases: [
      { input: '9\n-2 1 -3 4 -1 2 1 -5 4', output: '6' },
      { input: '3\n-1 -2 -3', output: '-1' },
      { input: '1\n5', output: '5' },
      { input: '5\n1 2 3 4 5', output: '15' },
      { input: '4\n-2 -3 4 -1', output: '4', hidden: true },
    ],
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    isPublic: true,
    createdAt: now,
    updatedAt: now,
    submissionCount: 0,
    acceptedCount: 0,
  },
  {
    id: 'CP-1005',
    title: 'FizzBuzz',
    difficulty: 'Easy',
    tags: ['implementation'],
    statement:
      'Given an integer `n`, print the numbers from `1` to `n`, one per line. For multiples of 3 print `Fizz` instead of the number, for multiples of 5 print `Buzz`, and for multiples of both 3 and 5 print `FizzBuzz`.',
    inputSpec: 'A single integer `n` (`1 ≤ n ≤ 10^5`).',
    outputSpec: '`n` lines as described.',
    constraints: 'Straightforward simulation.',
    samples: [
      { input: '5', output: '1\n2\nFizz\n4\nBuzz' },
      { input: '15', output: '1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz' },
    ],
    testCases: [
      { input: '5', output: '1\n2\nFizz\n4\nBuzz' },
      { input: '1', output: '1' },
      { input: '3', output: '1\n2\nFizz' },
      {
        input: '15',
        output: '1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz',
        hidden: true,
      },
    ],
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    isPublic: true,
    createdAt: now,
    updatedAt: now,
    submissionCount: 0,
    acceptedCount: 0,
  },
  {
    id: 'CP-1006',
    title: 'Binary Search',
    difficulty: 'Easy',
    tags: ['binary-search', 'array'],
    statement:
      'Given a sorted array of `n` distinct integers and `q` queries, answer each query: print the 1-based index of the queried value, or `-1` if it is not present.',
    inputSpec:
      'The first line contains `n` and `q` (`1 ≤ n, q ≤ 10^5`). The second line contains `n` sorted distinct integers. Each of the next `q` lines contains one query value `x`.',
    outputSpec: '`q` lines, each the 1-based index of `x` or `-1`.',
    constraints: 'Each query must be answered in O(log n).',
    samples: [
      { input: '5 3\n1 3 5 7 9\n5\n2\n9', output: '3\n-1\n5' },
    ],
    testCases: [
      { input: '5 3\n1 3 5 7 9\n5\n2\n9', output: '3\n-1\n5' },
      { input: '1 2\n42\n42\n7', output: '1\n-1' },
      { input: '4 4\n-10 -5 0 100\n-10\n100\n0\n50', output: '1\n4\n3\n-1', hidden: true },
    ],
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    isPublic: true,
    createdAt: now,
    updatedAt: now,
    submissionCount: 0,
    acceptedCount: 0,
  },
  {
    id: 'CP-1007',
    title: 'Valid Parentheses',
    difficulty: 'Medium',
    tags: ['stack', 'strings'],
    statement:
      'Given a string `s` consisting only of the characters `()[]{}`, determine whether it is a valid parentheses sequence: every opening bracket must be closed by the same type of bracket in the correct order.\n\nPrint `YES` if valid, otherwise `NO`.',
    inputSpec: 'A single line containing the string `s` (`1 ≤ |s| ≤ 10^5`).',
    outputSpec: '`YES` or `NO`.',
    constraints: 'Use a stack. Linear time.',
    samples: [
      { input: '()[]{}', output: 'YES' },
      { input: '([)]', output: 'NO' },
      { input: '{[]}', output: 'YES' },
    ],
    testCases: [
      { input: '()[]{}', output: 'YES' },
      { input: '([)]', output: 'NO' },
      { input: '{[]}', output: 'YES' },
      { input: '(((', output: 'NO' },
      { input: '', output: 'YES', hidden: true },
      { input: '([{}])', output: 'YES', hidden: true },
    ],
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    isPublic: true,
    createdAt: now,
    updatedAt: now,
    submissionCount: 0,
    acceptedCount: 0,
  },
  {
    id: 'CP-1008',
    title: 'Longest Increasing Subsequence',
    difficulty: 'Hard',
    tags: ['dynamic-programming', 'binary-search'],
    statement:
      'Given an array of `n` integers, find the length of the longest strictly increasing subsequence (not necessarily contiguous).',
    inputSpec:
      'The first line contains an integer `n` (`1 ≤ n ≤ 10^5`). The second line contains `n` integers `a[i]` (`-10^9 ≤ a[i] ≤ 10^9`).',
    outputSpec: 'A single integer: the length of the longest increasing subsequence.',
    constraints: 'O(n log n) is expected for full marks; O(n^2) will TLE on the largest tests.',
    samples: [
      { input: '8\n10 9 2 5 3 7 101 18', output: '4' },
      { input: '5\n5 4 3 2 1', output: '1' },
    ],
    testCases: [
      { input: '8\n10 9 2 5 3 7 101 18', output: '4' },
      { input: '5\n5 4 3 2 1', output: '1' },
      { input: '6\n1 2 2 3 4 4', output: '4' },
      { input: '1\n-7', output: '1' },
      { input: '10\n3 10 2 1 20 4 5 6 7 8', output: '6', hidden: true },
    ],
    timeLimitMs: 2000,
    memoryLimitMb: 256,
    isPublic: true,
    createdAt: now,
    updatedAt: now,
    submissionCount: 0,
    acceptedCount: 0,
  },
];

export function getSeedProblem(id: string): OJProblem | undefined {
  return SEED_PROBLEMS.find((p) => p.id === id);
}

export const ALL_SEED_TAGS: string[] = Array.from(
  new Set(SEED_PROBLEMS.flatMap((p) => p.tags)),
).sort();
