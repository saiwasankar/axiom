import type { Entry } from './model'
import { occurs, completed } from './engine'
import { detect } from './targets'

export const topics = {
  Arrays: [
    'two-sum',
    'contains-duplicate',
    'best-time-to-buy-and-sell-stock',
    'maximum-subarray',
    'product-of-array-except-self',
    'move-zeroes',
    'merge-sorted-array',
    'rotate-array',
    'three-sum',
    'majority-element',
  ],
  Strings: [
    'valid-anagram',
    'longest-common-prefix',
    'valid-palindrome',
    'reverse-string',
    'group-anagrams',
    'longest-substring-without-repeating-characters',
  ],
  Trees: [
    'maximum-depth-of-binary-tree',
    'invert-binary-tree',
    'same-tree',
    'symmetric-tree',
    'binary-tree-level-order-traversal',
  ],
  Graphs: ['number-of-islands', 'clone-graph', 'course-schedule', 'flood-fill', 'rotting-oranges'],
  'Dynamic programming': ['climbing-stairs', 'house-robber', 'coin-change', 'unique-paths', 'edit-distance'],
  'Linked lists': [
    'reverse-linked-list',
    'merge-two-sorted-lists',
    'linked-list-cycle',
    'middle-of-the-linked-list',
    'remove-nth-node-from-end-of-list',
  ],
  'Binary search': [
    'binary-search',
    'search-insert-position',
    'first-bad-version',
    'search-in-rotated-sorted-array',
  ],
  Stacks: ['valid-parentheses', 'min-stack', 'daily-temperatures', 'evaluate-reverse-polish-notation'],
}
export type Topic = keyof typeof topics
export const names = Object.keys(topics) as Topic[]
export function topicFor(slug: string) {
  return names.find((k) => topics[k].includes(slug))
}
export function taskTopic(title: string) {
  return (
    names.find((k) => new RegExp('\\b' + k.replace(/s$/, 's?') + '\\b', 'i').test(title)) ??
    (/\bdp\b/i.test(title) ? 'Dynamic programming' : undefined)
  )
}
export function practiceTask(r: Entry) {
  const topic = taskTopic(r.title)
  if (
    !(r.kind === 'task' || (r.kind === 'event' && r.category === 'Task')) ||
    /weekly|monthly|yearly|per (week|month|year)|annual|review|revise/i.test(r.title)
  )
    return
  if (!/\bleet\s*code\b/i.test(r.title) && !(topic && /\bsolve\b/i.test(r.title))) return
  const title = r.title
    .replace(
      /\b(arrays?|strings?|trees?|graphs?|dynamic programming|dp|linked lists?|binary search|stacks?)\b/gi,
      '',
    )
    .replace(/\s+/g, ' ')
  const goal = detect('LeetCode ' + title + ' daily').targets.find((t) => t.field === 'leetcode-day')
  if (goal) return { topic, count: goal.value }
}
export function todaysPractice(rows: Entry[], day: string) {
  return rows
    .filter((r) => occurs(r, day) && !completed(rows, { ...r, day }))
    .map(practiceTask)
    .find(Boolean)
}
export function matching(rows: Entry[], topic?: Topic) {
  return new Set(
    rows.filter((r) => !topic || (r.tags || topicFor(r.source || '')) === topic).map((r) => r.source),
  ).size
}
