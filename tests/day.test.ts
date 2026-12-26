import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localIntent, schedule, gaps, conflict, intentions } from '../lib/day'
import { detect } from '../lib/targets'
import { make, initial, dataSchema } from '../lib/model'
import { add, local } from '../lib/dates'
import { menu, remaining } from '../lib/meals'
import { revise } from '../lib/revision'
import { notices, quiet, learn } from '../lib/personal'
import { POST } from '../app/api/assistant/route'
const day = '2026-12-28'
test('mixed intentions, buffers, distinct tracker targets, duplicates and explicit deadlines', () => {
  const raw = localIntent(
    'I have college from 9 AM to 6 PM. I want to complete two LeetCode array questions, consume 90 grams of protein, drink four litres of water, work out for an hour and finish my assignment before sleeping.',
    day,
  )
  assert.deepEqual(
    detect(raw.targets.join('\n')).targets.map((t) => t.value),
    [90, 4000],
  )
  const p = { ...initial, commute: 20 }
  const { plan } = schedule([], p, day, '06:00', raw.items)
  assert.equal(plan.length, 4)
  assert.equal(plan[0].priority, 'High')
  assert.ok(dataSchema.safeParse({ prefs: p, records: plan }).success)
  for (const r of plan) assert.equal(conflict(plan, r, p), '')
  assert.equal(schedule(plan, p, day, '06:00', raw.items).plan.length, 0)
  assert.equal(schedule([], p, day, '17:00', [{ title: 'Report', before: '17:05' }]).plan.length, 0)
  assert.deepEqual(localIntent('Drank 1 L water, did my workout, how should I study?', day).items, [])
})
test('overnight, recurring commitments, skip dates and locked energy changes', () => {
  const overnight = make('event', add(day, -1), { time: '23:00', amount: 570 })
  const weekly = make('event', day, { time: '09:00', amount: 120, repeat: 'Weekly', skip: [add(day, 7)] })
  assert.equal(gaps([overnight, weekly], initial, day, '07:00')[0][0], 520)
  const r = make('task', day, { time: '09:30', amount: 30, title: 'Study' })
  assert.ok(conflict([weekly], r, initial))
  assert.equal(conflict([weekly], { ...r, day: add(day, 7) }, initial), '')
  const locked = make('task', day, { locked: true, time: '18:10' })
  const draft = schedule([r, locked], initial, day, '18:00', [], [r, locked], 'Exhausted')
  assert.equal(draft.plan.length, 1)
  assert.equal(draft.plan[0].day, add(day, 1))
  assert.equal(draft.plan[0].amount, 25)
  assert.equal(local('Asia/Kolkata', new Date('2026-12-27T18:30Z')).day, day)
})
test('meal filters, scaled servings and history', () => {
  const prefs = { ...initial, protein: 90, foodPrefs: { Diet: 'Vegan', Restrictions: 'soy' } }
  const list = menu([], prefs, day, 'Breakfast')
  assert.ok(list.length)
  assert.ok(list.every((m) => !/tofu|milk|egg|curd|paneer/.test(m.ingredients)))
  assert.equal(remaining([make('meal', day, { protein: 20, servings: 1.5 })], prefs, day).protein, 60)
  assert.ok(menu([], initial, day, 'Lunch').every((m) => m.values.calories! > 0))
})
test('spaced repetition adapts independently of solves', () => {
  const a = revise(undefined, 3, day, 'Hard', 'Arrays')
  assert.equal(a.next, add(day, 1))
  const b = revise(a, 0, a.next, 'Hard', 'Arrays')
  assert.equal(b.next, add(a.next, 3))
  assert.equal(revise(b, 2, b.next, 'Hard', 'Arrays').level, 0)
})
test('personalization and quiet reminders', () => {
  const prefs = { ...initial, alerts: ['Classes & work'], quietStart: '22:00', quietEnd: '07:00' }
  assert.ok(quiet(prefs, '00:05'))
  assert.ok(!quiet(prefs, '08:00'))
  assert.deepEqual(notices([make('event', day, { title: 'Class', time: '08:10' })], prefs, day, '08:00'), [
    'Class in 10 min',
  ])
  assert.equal(learn(initial, [], [make('study', day, { amount: 35 })], 'Study')['Study minutes'], '35')
})
test('authenticated timetable server passes image and PDF only as attachments and validates result (simulated Gemini)', async (t) => {
  process.env.GEMINI_API_KEY = 'test'
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.invalid'
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test'
  let type = ''
  t.mock.method(globalThis, 'fetch', async (url: string, opts: RequestInit) => {
    if (url.includes('/auth/v1/user')) return Response.json({ id: 'test' })
    type = JSON.parse(String(opts.body)).contents[0].parts[1].inlineData.mimeType
    return Response.json({
      candidates: [
        {
          content: {
            parts: [
              { text: JSON.stringify({ items: [{ title: 'Lab', weekday: 1, time: '09:00', minutes: 90 }] }) },
            ],
          },
        },
      ],
    })
  })
  for (const mime of ['image/png', 'application/pdf']) {
    const res = await POST(
      new Request('https://example.invalid/api/assistant?mode=timetable', {
        method: 'POST',
        headers: { authorization: 'Bearer fake' },
        body: JSON.stringify({ day, message: 'Read', summary: '', file: { type: mime, data: 'YWJjZGVm' } }),
      }),
    )
    assert.equal(res.status, 200)
    assert.equal(type, mime)
    assert.equal(intentions.parse(await res.json()).items[0].minutes, 90)
  }
  assert.equal(intentions.safeParse({ items: [{ title: 'Bad', time: '25:12' }] }).success, false)
})
test('six month roadmap crosses New Year, respects rest and tracks practice', async () => {
  const { roadmap } = await import('../lib/day')
  const { goalStats, occurrences } = await import('../lib/engine')
  const records = roadmap(day, { ...initial, rest: [0] })
  assert.ok(dataSchema.safeParse({ prefs: initial, records }).success)
  assert.equal(records[0].end, '2027-06-27')
  const tasks = occurrences(
    records.filter((r) => r.kind === 'task'),
    [day, add(day, 6)],
  )
  assert.equal(tasks.length, 6)
  assert.equal(
    goalStats(records[1], [...records, make('check', day, { parent: tasks[0].id })], initial, day).done,
    1,
  )
})
test('medium practice cannot be completed by easy problems', async () => {
  const { problem, withChecks } = await import('../lib/leetcode')
  const r = make('task', day, { title: 'Solve two medium array questions' })
  assert.equal(withChecks([r], [problem('two-sum', day)!, problem('contains-duplicate', day)!]).length, 2)
  assert.equal(withChecks([r], [problem('maximum-subarray', day)!, problem('rotate-array', day)!]).length, 3)
})
test('weekly runs, timetable travel, short windows and repeated targets', () => {
  const runs = localIntent('Run 5 km three times a week', day)
  assert.equal(runs.items.length, 3)
  assert.equal(detect(runs.targets[0]).targets[0].value, 15)
  assert.equal(schedule([], initial, day, '06:00', runs.items).plan.length, 3)
  const first = make('event', day, { source: 'timetable', time: '09:00', commute: 30, amount: 60 })
  assert.equal(conflict([first], { ...first, id: crypto.randomUUID(), time: '10:00' }, initial), '')
  assert.ok(conflict([first], make('task', day, { time: '10:00', amount: 10 }), initial))
  assert.equal(
    schedule([], initial, day, '10:00', [], [make('task', day, { amount: 30 })], 'Normal', 0, true).plan[0]
      .time,
    '10:00',
  )
})
