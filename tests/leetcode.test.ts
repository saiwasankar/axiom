import test from 'node:test'
import assert from 'node:assert/strict'
import { problem, withChecks, undoSolve, githubSolves } from '../lib/leetcode'
import { make, entrySchema, initial, prefsSchema } from '../lib/model'
import { detect, targetPatch } from '../lib/targets'
import { goalStats } from '../lib/engine'
const day = '2026-01-01'
test('LeetCode targets remain separate and enable the study tracker', () => {
  const { targets } = detect('Solve two LeetCode problems daily and 10 questions yearly')
  const prefs = prefsSchema.parse({ ...initial, ...targetPatch(initial, targets) })
  assert.equal(prefs.trackerGoals?.['leetcode-day'].value, 2)
  assert.equal(prefs.trackerGoals?.['leetcode-year'].value, 10)
  assert.ok(!prefs.hidden.includes('LeetCode'))
  assert.equal(prefs.order.indexOf('LeetCode'), prefs.order.indexOf('Study') + 1)
  assert.equal(detect('I solved 2 LeetCode problems yesterday').targets.length, 0)
})
test('distinct solves, recurring tasks, undo and annual progress', () => {
  const task = make('task', day, { title: 'Solve 2 LeetCode questions', repeat: 'Daily' })
  const first = problem('two-sum', day)!
  const second = problem('reverse-integer', day)!
  const records = withChecks(
    [task],
    [first, problem('https://leetcode.com/problems/two-sum/description/', day)!, second],
  )
  assert.equal(records.length, 3)
  records.forEach((r) => entrySchema.parse(r))
  assert.equal(records[2].parent, task.id)
  assert.equal(undoSolve([task, ...records], first).length, 2)
  assert.equal(withChecks(records, [first]).length, 0)
  const goal = make('goal', day, { metric: 'leetcode', target: 10, end: '2026-12-31' })
  assert.equal(
    goalStats(goal, [...records, problem('two-sum', '2026-01-02')!], initial, '2026-12-31').done,
    2,
  )
})
test('GitHub preview ignores README files, respects local dates and rejects unrelated URLs', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url: string) =>
    Response.json(
      url.endsWith('/abc')
        ? {
            files: [
              { filename: 'Easy/0001-two-sum/solution.py', status: 'added' },
              { filename: '0002-test/README.md', status: 'added' },
            ],
          }
        : [{ sha: 'abc', commit: { author: { date: '2026-01-01T23:45:00Z' } } }],
    ),
  )
  const results = await githubSolves('me/solutions', 'Asia/Kolkata')
  assert.deepEqual(
    results.map((r) => [r.day, r.source]),
    [['2026-01-02', 'two-sum']],
  )
  await assert.rejects(githubSolves('https://example.com', 'UTC'))
})
