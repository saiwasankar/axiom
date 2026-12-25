import test from 'node:test'
import assert from 'node:assert/strict'
import { make, initial, prefsSchema, extras, isExtra } from '../lib/model'
import { span, local } from '../lib/dates'
import { annualGoals, annualPlan, yearCutoff } from '../lib/annual'
import { occurrences, score, goalStats, volume, chartSeries, sum, streak } from '../lib/engine'
import { parseCommand } from '../lib/assistant'
import { estimate } from '../lib/food'
test('IST boundaries, Monday weeks, month and year transitions', () => {
  assert.equal(local('Asia/Kolkata', new Date('2026-12-31T18:30:00Z')).day, '2027-01-01')
  assert.deepEqual(span('2027-01-01', 'Weekly'), ['2026-12-28', '2027-01-03'])
  assert.deepEqual(span('2028-02-29', '3 Months'), ['2027-12-01', '2028-02-29'])
  assert.deepEqual(span('2027-04-16', '3 Months'), ['2027-02-01', '2027-04-30'])
  assert.deepEqual(span('2027-05-09', 'Monthly'), ['2027-05-01', '2027-05-31'])
  assert.deepEqual(span('2027-05-09', 'Yearly'), ['2027-01-01', '2027-12-31'])
})
test('annual goal counts unique logs and respects days off', () => {
  const g = make('goal', '2027-01-01', { target: 200, metric: 'workout', end: '2027-12-31' })
  const workouts = Array.from({ length: 24 }, () => make('workout', '2027-01-02'))
  const stats = goalStats(
    g,
    [...workouts, ...workouts, make('workout', '2026-12-31'), make('workout', '2027-09-01')],
    { ...initial, rest: [0], holidays: ['2027-02-01'] },
    '2027-02-01',
  )
  assert.equal(stats.done, 24)
  assert.equal(stats.remaining, 176)
  assert.equal(stats.pct, 12)
  assert.equal(stats.remainingDays, 334)
  assert.equal(stats.available, 286)
  assert.equal(stats.pace, (176 * 7) / 334)
  assert.equal(
    volume(
      make('workout', '2027-01-03', {
        exercises: [{ name: 'Test', muscle: 'Arms', weight: 20, sets: 3, reps: 8 }],
      }),
    ),
    480,
  )
})
test('recurrence, missing data, streak and exact completion', () => {
  const date = '2027-03-01',
    h = make('habit', date, { repeat: 'Weekdays', skip: ['2027-03-03'] }),
    c = make('check', date, { parent: h.id })
  assert.equal(occurrences([h], span(date, 'Weekly')).length, 4)
  assert.equal(score([], initial, [date, date]).value, undefined)
  assert.equal(score([h], initial, [date, date]).value, 0)
  assert.equal(score([h, c], initial, [date, date]).value, 100)
  assert.equal(score([h, c], initial, span(date, 'Weekly')).value, 25)
  assert.equal(streak([c, c], date).current, 1)
  assert.equal(chartSeries([], span(date, 'Weekly'), sum)[0].value, null)
})
test('local commands and food estimate use portions', () => {
  const meal = estimate('I had two rotis, 100 grams of paneer and a glass of milk.')
  assert.equal(meal?.calories, 527)
  assert.equal(parseCommand('I studied DSA for 90 minutes today.', '2027-01-10')[0].amount, 90)
  assert.equal(parseCommand('Add 500 ml of water.', '2027-01-10')[0].amount, 500)
})
test('nested goals roll up once, even with duplicate activity references', () => {
  const day = '2027-01-01'
  const g = make('goal', day, { metric: 'manual', target: 200, end: '2027-12-31' })
  const child = make('goal', day, { metric: 'manual', target: 24, end: '2027-03-31', parent: g.id })
  const log = make('progress', day, { parent: child.id, amount: 24 })
  assert.equal(goalStats(g, [g, child, log, log], initial, day).pct, 12)
  assert.equal(goalStats({ ...g, metric: 'children', target: 1 }, [g, child, log], initial, day).pct, 100)
})

test('annual review admits only annual outcomes and respects the calendar year', () => {
  const start = '2027-01-01',
    end = '2027-12-31'
  const training = make('goal', start, { end, target: 100, metric: 'workout' })
  const records = [
    training,
    ...(['water', 'sleep', 'habit', 'journal', 'meal', 'task'] as const).map((metric) =>
      make('goal', start, { end, target: 30, metric, tags: 'Annual goal' }),
    ),
    make('goal', start, { end, metric: 'study', target: 90, tags: 'Daily action' }),
    make('goal', start, { end, metric: 'manual', target: 1, tags: 'Monthly goal' }),
    make('goal', start, { end, metric: 'study', target: 100, parent: training.id }),
    make('goal', '2026-01-01', { end: '2026-12-31', metric: 'manual', target: 1 }),
    make('water', start, { amount: 500 }),
    make('sleep', start, { amount: 8 }),
  ]
  assert.deepEqual(annualGoals(records, start), [training])
  assert.equal(yearCutoff(start, '2028-01-01'), end)
  assert.equal(yearCutoff(start, '2027-09-01'), '2027-09-01')
  assert.deepEqual(annualPlan(records, start, end).totals, { workout: 0, study: 0, academic: 0 })
  assert.equal(annualPlan(records, '2028-01-01', start).remaining, 366)
})
test('midyear pacing credits previous sessions without retroactive missed workouts', () => {
  const goal = make('goal', '2027-01-01', {
    paceStart: '2027-12-20',
    end: '2027-12-31',
    target: 4,
    metric: 'workout',
  })
  const rows = [make('workout', '2027-08-01')]
  const accepted = goalStats(goal, rows, initial, '2027-12-20')
  assert.equal(accepted.done, 1)
  assert.equal(accepted.status, 'On track')
  assert.equal(accepted.forecast, undefined)
  assert.equal(goalStats(goal, rows, initial, '2027-12-30').status, 'Behind')
})

test('existing layouts keep their order and optional trackers stay off until selected', () => {
  const order = initial.order.filter((name) => !isExtra(name)).reverse()
  const prefs = prefsSchema.parse({ ...initial, order, hidden: ['Books'] })
  assert.deepEqual(prefs.order, [...order, ...extras])
  assert.deepEqual(prefs.hidden, ['Books', ...extras])
  const enabled = prefsSchema.parse({ ...prefs, hidden: prefs.hidden.filter((name) => name !== 'Steps') })
  assert.ok(!enabled.hidden.includes('Steps'))
})
