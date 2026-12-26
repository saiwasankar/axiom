import { useState } from 'react'
import { X } from 'lucide-react'
import { Button, Icon, useApp } from './ui'
import { Dictate } from './Dictate'
import { fmt } from '@/lib/dates'
import { duration } from '@/lib/engine'
import { entrySchema, type Entry } from '@/lib/model'
import { task, conflict } from '@/lib/day'
export function Voice({
  value,
  set,
  label,
  busy = false,
}: {
  value: string
  set: (v: string) => void
  label: string
  busy?: boolean
}) {
  const [active, listen] = useState(false)
  return (
    <>
      <textarea
        disabled={busy}
        aria-label={label}
        placeholder={label}
        rows={2}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      <Dictate
        disabled={busy}
        onListening={listen}
        onText={(s) => set([value, s].filter(Boolean).join(' '))}
      />
    </>
  )
}
export function TimelineDraft({
  plan,
  set,
  term = false,
  approve,
  label,
}: {
  plan: Entry[]
  set: (p: Entry[]) => void
  term?: boolean
  approve: () => void
  label: string
}) {
  const { rows, prefs, today, time } = useApp()
  const ids = new Set(plan.map((r) => r.id))
  const base = rows.filter((r) => !ids.has(r.id))
  const errors = plan.map((r, i) =>
    !entrySchema.safeParse(r).success
      ? 'Check the dates and activity details'
      : !term && (r.day < today || (r.day === today && r.time && r.time < time))
        ? 'Choose a future time'
        : conflict([...base, ...plan.slice(0, i)], r, prefs),
  )
  return (
    <>
      {plan.map((r, i) => {
        const patch = (x: Partial<Entry>) => set(plan.map((a) => (a.id === r.id ? { ...r, ...x } : a)))
        const old = rows.find((a) => a.id === r.id)
        return (
          <div className="draftRow" key={r.id}>
            <div className="dayActions">
              <b>
                {r.time} · {r.title}
              </b>
              <Icon label={'Remove ' + r.title} onClick={() => set(plan.filter((x) => x.id !== r.id))}>
                <X size={16} />
              </Icon>
            </div>
            <small>
              {old && 'Was ' + fmt(old.day) + ' ' + (old.time || 'unscheduled') + ' → '}
              {r.day && fmt(r.day, { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
              {duration(r.amount || 0)} {r.repeat === 'Weekly' && ' · Weekly until ' + r.end}{' '}
              {r.locked ? ' · Fixed' : r.priority === 'High' ? ' · Priority' : ''}{' '}
              {r.due && ' · Due ' + r.due} {r.before && ' by ' + r.before}
            </small>
            {errors[i] && <p role="alert">{errors[i]}</p>}
            <details open={!!errors[i]}>
              <summary>Edit</summary>
              <div className="dayFields">
                <label>
                  Activity
                  <input value={r.title} onChange={(e) => patch({ title: e.target.value })} />
                </label>
                <label>
                  Date
                  <input type="date" value={r.day} onChange={(e) => patch({ day: e.target.value })} />
                </label>
                <label>
                  Start
                  <input type="time" value={r.time || ''} onChange={(e) => patch({ time: e.target.value })} />
                </label>
                <label>
                  Minutes
                  <input
                    type="number"
                    value={r.amount || ''}
                    onChange={(e) => patch({ amount: +e.target.value })}
                  />
                </label>
                {r.repeat === 'Weekly' && (
                  <label>
                    Until
                    <input type="date" value={r.end || ''} onChange={(e) => patch({ end: e.target.value })} />
                  </label>
                )}
                {task(r) && (
                  <label>
                    Priority
                    <select
                      value={r.priority || 'Medium'}
                      onChange={(e) => patch({ priority: e.target.value as Entry['priority'] })}
                    >
                      {['High', 'Medium', 'Low'].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </details>
          </div>
        )
      })}
      <Button disabled={errors.some(Boolean)} onClick={approve}>
        {label}
      </Button>
    </>
  )
}
