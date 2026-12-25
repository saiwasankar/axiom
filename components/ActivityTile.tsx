import { useState } from 'react'
import { Bike, Footprints, Route, Wind } from 'lucide-react'
import { make, type Extra } from '@/lib/model'
import { useApp } from './ui'
import { fmt } from '@/lib/dates'

export const activityIcons = { Steps: Footprints, Running: Route, Cycling: Bike, Meditation: Wind }
const format = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 })

export function ActivityTile({ name }: { name: Extra }) {
  const { rows, day, range, period, save, message, remove } = useApp()
  const Icon = activityIcons[name]
  const distance = name === 'Running' || name === 'Cycling'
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
            <small>
              {synced.length
                ? 'Strava · ' +
                  synced.length +
                  ' activities · ' +
                  Math.round(synced.reduce((sum, r) => sum + (r.movingSeconds || 0), 0) / 60) +
                  ' min'
                : name === 'Steps' && total
                  ? '≈ ' + format(total * 0.00075) + ' km · 75 cm per step'
                  : daily
                    ? current
                      ? 'Daily total'
                      : 'No entry yet'
                    : logs.length + ' days logged'}
            </small>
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
