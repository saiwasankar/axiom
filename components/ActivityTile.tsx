import { stravaEnabled } from '@/lib/features'
import { TargetLabel } from './TargetsReview'
import { useState } from 'react'
import { Braces, Bike, Footprints, Route, Wind } from 'lucide-react'
import { make, type Extra } from '@/lib/model'
import { useApp } from './ui'
import { fmt } from '@/lib/dates'

export const activityIcons = {
  Steps: Footprints,
  Walking: Footprints,
  Running: Route,
  Cycling: Bike,
  Meditation: Wind,
  LeetCode: Braces,
}
const format = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 })

export function StravaStats({ logs }: { logs: import('@/lib/model').Entry[] }) {
  const synced = logs.filter((r) => r.stravaId)
  if (!synced.length) return null
  const sum = (f: (r: (typeof synced)[number]) => number | undefined) =>
    synced.reduce((a, r) => a + (f(r) || 0), 0)
  const km = sum((r) => r.distanceKm ?? (r.kind === 'activity' ? r.amount : 0))
  const seconds = sum((r) => r.movingSeconds)
  const pace = km ? Math.round(seconds / km) : 0
  return (
    <small>
      {stravaEnabled ? 'Strava' : 'Imported'} ·{' '}
      {[
        Math.round(seconds / 60) + ' min',
        km && synced[0].kind === 'workout' ? format(km) + ' km' : '',
        pace ? Math.floor(pace / 60) + ':' + String(pace % 60).padStart(2, '0') + '/km' : '',
        sum((r) => r.elevation) ? format(sum((r) => r.elevation)) + ' m ↑' : '',
        sum((r) => r.calories) ? format(sum((r) => r.calories)) + ' kcal' : '',
      ]
        .filter(Boolean)
        .join(' · ')}
    </small>
  )
}
export function ActivityTile({ name }: { name: Extra }) {
  const { rows, day, range, period, save, message, remove } = useApp()
  const Icon = activityIcons[name]
  const distance = name === 'Walking' || name === 'Running' || name === 'Cycling'
  const logs = rows.filter(
    (r) => r.kind === 'activity' && r.category === name && r.day >= range[0] && r.day <= range[1],
  )
  const current = logs.find((r) => r.day === day && !r.stravaId)
  const synced = logs.filter((r) => r.stravaId)
  const total = logs.reduce((sum, r) => sum + (r.amount ?? 0), 0)
  const [unit, setUnit] = useState(
    distance ? (current?.tags === 'km' ? 'km' : 'mi') : name === 'Steps' ? 'steps' : 'min',
  )
  const factor = unit === 'mi' ? 1.609344 : 1
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const daily = period === 'Today'
  return (
    <section className="panel tile activityTile" data-card={name}>
      <div className="sectionTitle">
        <h3>
          <Icon size={19} />
          {name}
        </h3>
        {distance && (
          <select
            aria-label={name + ' distance unit'}
            value={unit}
            onChange={(e) => {
              const next = e.target.value
              if (value)
                setValue(
                  String(Number(((Number(value) * factor) / (next === 'mi' ? 1.609344 : 1)).toFixed(2))),
                )
              setUnit(next)
            }}
          >
            <option>mi</option>
            <option>km</option>
          </select>
        )}
      </div>
      <TargetLabel card={name} />
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const amount = Number(value) * factor
            if (!Number.isFinite(amount) || amount <= 0) return
            save({ ...(current ?? make('activity', day)), category: name, title: name, amount, tags: unit })
            setEditing(false)
            message(name + ' saved')
          }}
        >
          <label>
            {synced.length ? 'Additional manual distance' : 'Daily total'} · {fmt(day)}
            <input
              autoFocus
              required
              aria-label={name + ' in ' + unit}
              type="number"
              min={distance ? 0.01 : 1}
              max={distance ? 10000 : name === 'Steps' ? 1000000 : 1440}
              step={distance ? 0.01 : 1}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={unit}
            />
          </label>
          <div className="row">
            <button type="submit" className="tileAction">
              Save
            </button>
            <button type="button" onClick={() => setEditing(false)}>
              Cancel
            </button>
            {current && (
              <button
                type="button"
                onClick={() => {
                  remove(current)
                  setEditing(false)
                }}
              >
                Clear
              </button>
            )}
          </div>
        </form>
      ) : (
        <>
          <div>
            <strong>{logs.length ? format(total / factor) : '—'}</strong> {unit}
            {synced.length ? (
              <StravaStats logs={logs} />
            ) : (
              <small>
                {name === 'Steps' && total
                  ? '≈ ' + format(total * 0.00075) + ' km · 75 cm per step'
                  : daily
                    ? current
                      ? 'Daily total'
                      : 'No entry yet'
                    : new Set(logs.map((r) => r.day)).size + ' days logged'}
              </small>
            )}
          </div>
          {daily && (
            <button
              className="tileAction"
              onClick={() => {
                setValue(current ? String(Number(((current.amount ?? 0) / factor).toFixed(2))) : '')
                setEditing(true)
              }}
            >
              {synced.length
                ? current
                  ? 'Edit manual distance'
                  : 'Add manual distance'
                : (current ? 'Update ' : 'Log ') + name.toLowerCase()}
            </button>
          )}
        </>
      )}
    </section>
  )
}
