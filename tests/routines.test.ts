import test from 'node:test'
import assert from 'node:assert/strict'
import { habitUpdates, lateTasks, moveToday } from '../lib/routines'
import { initial, make } from '../lib/model'
import { streak, goalStats } from '../lib/engine'
import { add } from '../lib/dates'
import { problem, withChecks, undoSolve } from '../lib/leetcode'
const day = '2026-04-01'
test('seven days protect one missed day without inventing activity', () => {
  const logs = Array.from({ length: 7 }, (_, i) => make('water', add(day, i)))
  assert.equal(streak(logs, add(day, 7)).passes, 1)
  assert.equal(streak(logs, add(day, 8)).current, 7)
  assert.equal(streak(logs, add(day, 9)).current, 0)
  assert.equal(streak([...logs, make('water', add(day, 8))], add(day, 8)).current, 8)
})
test('water updates habit goals, undo preserves manual checks', () => {
  const h = make('habit', day, { title: 'Drink 2 L water', repeat: 'Daily' })
  const w = make('water', day, { amount: 2000 })
  const dates = new Set([day])
  const checks = habitUpdates([h, w], initial, dates)
  assert.equal(checks[0].parent, h.id)
  assert.equal(
    goalStats(
      make('goal', day, { metric: 'habit', related: h.id, target: 5, end: add(day, 5) }),
      [h, w, ...checks],
      initial,
      day,
    ).done,
    1,
  )
  assert.ok(habitUpdates([h, ...checks], initial, dates)[0].deleted)
  assert.deepEqual(habitUpdates([h, make('check', day, { parent: h.id })], initial, dates), [])
})
test('overdue excludes completed and repeating tasks', () => {
  const task = make('task', day)
  const late = lateTasks([task, make('task', day, { repeat: 'Daily' })], add(day, 2))
  assert.equal(late.length, 1)
  assert.equal(moveToday(late, add(day, 2))[0].id, task.id)
  assert.deepEqual(lateTasks([task, make('check', day, { parent: task.id })], add(day, 2)), [])
})
test('array task counts matching questions only', () => {
  const task = make('task', day, { title: 'Solve two questions from arrays' })
  const first = problem('two-sum', day)!
  const items = withChecks([task], [first, problem('valid-anagram', day)!])
  assert.equal(items.length, 2)
  const extra = withChecks([task, ...items], [problem('contains-duplicate', day)!])
  assert.equal(extra[1].parent, task.id)
  assert.equal(undoSolve([task, ...items, ...extra], items[1]).length, 1)
})
