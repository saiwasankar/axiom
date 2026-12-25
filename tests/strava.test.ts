import test from 'node:test'
import assert from 'node:assert/strict'
import { imports, mapActivity } from '../lib/strava'
import { make } from '../lib/model'
test('Strava imports use local dates, preserve manual records and update by athlete and activity', () => {
  const raw = {
    id: 123,
    sport_type: 'Run',
    start_date_local: '2026-12-26T00:10:00Z',
    distance: 5100,
    moving_time: 1500,
    total_elevation_gain: 15,
  }
  const run = mapActivity(raw, 42)!
  const ride = mapActivity({ ...raw, id: 124, sport_type: 'VirtualRide' }, 42)!
  assert.equal(ride.category, 'Cycling')
  assert.equal(run.amount, 5.1)
  assert.equal(run.day, '2026-12-26')
  assert.equal(mapActivity({ ...raw, sport_type: 'Swim' }, 42), undefined)
  const manual = make('activity', run.day, { category: 'Running', amount: 2 })
  const rows = imports([manual], [run, ride, run])
  assert.equal(rows.length, 2)
  assert.notEqual(rows[0].id, manual.id)
  assert.deepEqual(imports(rows, [run, ride]), [])
  assert.equal(imports(rows, [{ ...run, amount: 6 }])[0].id, rows[0].id)
})
