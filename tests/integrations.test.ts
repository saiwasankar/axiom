import test from 'node:test'
import assert from 'node:assert/strict'
import { detect, targetPatch, arrange, dashboardOrder } from '../lib/targets'
import { initial, prefsSchema, entrySchema } from '../lib/model'
import { segments, joinSpeech } from '../lib/audio'
import { notionItem, notionChanges } from '../lib/notion'
import { imports, mapActivity } from '../lib/strava'
test('target detection, units, ordering and persistence', () => {
  const { targets } = detect(
    'Drink four litres of water daily and consume 90 gm protein daily. Run 5 km daily. Read 20 pages daily',
  )
  const prefs = prefsSchema.parse({ ...initial, ...targetPatch(initial, targets) })
  assert.equal(prefs.water, 4000)
  assert.equal(prefs.protein, 90)
  assert.equal(prefs.trackerGoals?.Running.value, 5)
  assert.equal(prefs.trackerGoals?.reading.value, 20)
  assert.equal(prefs.order.indexOf('Running'), prefs.order.indexOf('Gym & Fitness') + 1)
  assert.equal(detect('ran 5 km yesterday').targets.length, 0)
  assert.equal(detect('cycle 12 miles weekly').targets[0].frequency, 'week')
  assert.deepEqual(arrange({ ...initial, manualLayout: true }, ['Walking']).order, initial.order)
})
test('active hydration and sleep goals stay below work, manual layouts win', () => {
  const { targets, remaining } = detect(
    'I want to complete DSA, learn new language and also get a leaner physic, leaner body. Eat healthy. Drink 4 L of water daily. Also complete 90 g of protein intake daily. Sleep 8 hours daily.',
  )
  assert.match(remaining, /DSA/)
  assert.doesNotMatch(remaining, /water|protein|Sleep/)
  const p = { ...initial, ...targetPatch(initial, targets) }
  assert.equal(p.water, 4000)
  assert.equal(p.protein, 90)
  assert.deepEqual(p.order.slice(0, 3), ['Top priorities', 'Tasks', 'Daily progress'])
  for (const name of ['Water intake', 'Sleep'] as const)
    assert.ok(p.order.indexOf(name) > p.order.indexOf('Study'))
  assert.deepEqual(dashboardOrder({ ...initial, manualLayout: true }), initial.order)
})
test('Notion revisions update one record and skip unchanged records', () => {
  const item = notionItem('a', 'Habit: Practice', 'Habit', '2026-12-28')!
  const [first] = notionChanges([item], [], '2026-12-25')
  const saved = entrySchema.parse(first.entry)
  assert.equal(saved.repeat, 'Daily')
  assert.equal(notionChanges([item], [saved], '2026-12-25').length, 0)
  const [changed] = notionChanges([notionItem('a', 'Practice guitar', 'Habit')!], [saved], '2026-12-25')
  assert.equal(changed.entry.id, saved.id)
})
test('long audio segments preserve samples and remove overlapping sentences', async () => {
  const samples = new Float32Array(16000 * 183)
  const files = [...segments(samples, 16000)]
  assert.equal(files.length, 4)
  assert.equal(
    files.reduce((n, f) => n + f.size - 44, 0),
    samples.length * 2,
  )
  for (const f of files) {
    assert.ok(f.size < 4000000)
    assert.equal(await f.slice(0, 4).text(), 'RIFF')
  }
  assert.equal(joinSpeech('Read five pages.', 'Read five pages. Then run.'), 'Read five pages. Then run.')
})
test('walk and workout use distinct tracker units', () => {
  const base = {
    sport_type: 'Walk',
    id: 1,
    distance: 3100,
    start_date_local: '2026-12-23T10:00:00Z',
    moving_time: 1200,
    total_elevation_gain: 12,
    calories: 230,
  }
  const records = imports(
    [],
    [mapActivity(base, 4)!, mapActivity({ ...base, id: 2, sport_type: 'WeightTraining' }, 4)!],
  ).map((x) => entrySchema.parse(x))
  assert.equal(records[0].amount, 3.1)
  assert.equal(records[1].kind, 'workout')
  assert.equal(records[1].amount, 20)
  assert.equal(records[1].calories, 230)
})
