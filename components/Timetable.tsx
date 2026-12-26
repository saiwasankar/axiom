import { useState } from 'react'
import { useApp, Button } from './ui'
import { Voice, TimelineDraft } from './PlanControls'
import { interpret } from '@/lib/provider'
import { localIntent, conflict } from '@/lib/day'
import { make, type Entry, entrySchema } from '@/lib/model'
import { add, asDate } from '@/lib/dates'
import { occurrences } from '@/lib/engine'
import { cloud } from '@/lib/storage'
export function Timetable() {
  const { today, day, rows, prefs, save, message, show } = useApp()
  const [start, from] = useState(today),
    [end, until] = useState(add(today, 112)),
    [holidays, skip] = useState(''),
    [text, write] = useState(''),
    [file, attach] = useState<File>(),
    [plan, set] = useState<Entry[]>([]),
    [busy, wait] = useState(false),
    [notice, note] = useState(''),
    [travel, commute] = useState(prefs.commute || 0)
  function event(title: string, date: string, time: string, amount: number) {
    return make('event', date, {
      title,
      time,
      amount,
      end,
      repeat: 'Weekly',
      locked: true,
      category: 'Personal',
      source: 'timetable',
      commute: /online/i.test(title) ? 0 : travel,
      skip: holidays.split(/[,\s]+/).filter((s) => /^\d{4}-\d\d-\d\d$/.test(s)),
    })
  }
  async function preview() {
    wait(true)
    note('')
    set([])
    try {
      if (
        holidays
          .split(/[,\s]+/)
          .filter(Boolean)
          .some((d) => !entrySchema.safeParse(make('event', d)).success)
      )
        throw Error('Check holiday dates.')
      if (!start || !end || start > end) throw Error('Check the term dates.')
      let parsed
      if (cloud)
        try {
          parsed = await interpret(text || 'Read this weekly timetable', start, '', true, file)
        } catch (e) {
          if (file) throw e
          note('Using local interpretation. Check every row.')
        }
      if (file && !cloud) throw Error('File reading requires cloud AI. Enter the schedule below.')
      const result = (parsed || localIntent(text, start)).items.flatMap((i) =>
        i.weekday != null && i.time && i.minutes
          ? [event(i.title, add(start, (i.weekday - asDate(start).getUTCDay() + 7) % 7), i.time, i.minutes)]
          : [],
      )
      if (!result.length) throw Error('Include weekday, title and start and end times.')
      set(result)
    } catch (e) {
      note((e as Error).message)
    } finally {
      wait(false)
    }
  }
  const series = occurrences(
    rows.filter((r) => r.source === 'timetable' && r.repeat === 'Weekly'),
    [day, day],
  )
  return (
    <details className="daily">
      <summary>Weekly timetable</summary>
      <div className="stack">
        <div className="dayFields">
          <label>
            Term start
            <input type="date" value={start} onChange={(e) => from(e.target.value)} />
          </label>
          <label>
            Term end
            <input type="date" value={end} onChange={(e) => until(e.target.value)} />
          </label>
          <label>
            Holidays (YYYY-MM-DD, …)
            <input value={holidays} onChange={(e) => skip(e.target.value)} />
          </label>
          <label>
            Travel each way (min)
            <input
              type="number"
              min={0}
              max={240}
              value={travel}
              onChange={(e) => commute(Math.max(0, Math.min(240, +e.target.value)))}
            />
          </label>
        </div>
        <Voice label="Monday Physics lab 09:00 to 10:30" value={text} set={write} busy={busy} />
        <label>
          Screenshot or PDF · Up to 3 MB · Sent to your AI provider on preview
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            onChange={(e) => attach(e.target.files?.[0])}
          />
        </label>
        <div className="dayActions">
          <Button disabled={busy} onClick={preview}>
            {busy ? 'Reading…' : 'Preview timetable'}
          </Button>
          <button className="link" onClick={() => set([...plan, event('Class', start, '09:00', 60)])}>
            Add weekly block
          </button>
        </div>
        {notice && <p>{notice}</p>}
        {!!plan.length && (
          <TimelineDraft
            term
            plan={plan}
            set={set}
            label="Import weekly events"
            approve={() => {
              if (!plan.every((r) => entrySchema.safeParse(r).success))
                return message('Check dates and fields.')
              save(...plan)
              set([])
              message('Timetable added')
            }}
          />
        )}
        {series.map((r) => {
          const original = rows.find((a) => a.id === r.id)!
          const cancel = { ...original, skip: [...(original.skip || []), day] }
          return (
            <div className="dayActions" key={r.id}>
              {day} · {r.time} {r.title}
              <button className="link" onClick={() => show({ view: 'edit', item: original })}>
                Edit series
              </button>
              <button
                className="link"
                onClick={() => {
                  if (confirm('Cancel only ' + day + '?')) save(cancel)
                }}
              >
                Cancel occurrence
              </button>
              <button
                className="link"
                onClick={() => {
                  const date = prompt('New date (YYYY-MM-DD)', day),
                    time = prompt('New time (HH:mm)', r.time)
                  if (
                    !date ||
                    !/^\d{4}-\d\d-\d\d$/.test(date) ||
                    !time ||
                    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
                  )
                    return
                  const moved = {
                    ...r,
                    day: date,
                    time,
                    id: crypto.randomUUID(),
                    repeat: 'Once' as const,
                    end: undefined,
                    skip: undefined,
                  }
                  if (!entrySchema.safeParse(moved).success) return message('Check the date.')
                  const error = conflict([...rows.filter((a) => a.id !== r.id), cancel], moved, prefs)
                  if (error) return message(error)
                  if (confirm('Move only this occurrence to ' + date + ' ' + time + '?')) save(cancel, moved)
                }}
              >
                Reschedule occurrence
              </button>
            </div>
          )
        })}
      </div>
    </details>
  )
}
