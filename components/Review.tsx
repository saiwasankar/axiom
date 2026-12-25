import { useState } from 'react'
import { ArrowRight, CalendarCheck } from 'lucide-react'
import { add, fmt, monday } from '@/lib/dates'
import { score, streak, occurs, completed } from '@/lib/engine'
import { make } from '@/lib/model'
import { lateTasks, moveToday } from '@/lib/routines'
import { Button, Pop, useApp } from './ui'

export function LateGroup() {
  const { today, rows, save, message } = useApp()
  const late = lateTasks(rows, today)
  if (!late.length) return null
  return (
    <details className="lateGroup">
      <summary>Overdue · {late.length}</summary>
      <Button
        variant="outline"
        onClick={() => {
          save(...moveToday(late, today))
          message('Moved to today')
        }}
      >
        Move all to today
      </Button>
      {late.map((r) => (
        <div className="row" key={r.id}>
          <span>
            {r.title} · {fmt(r.day)}
          </span>
          <button className="link" onClick={() => save(...moveToday([r], today))}>
            Today
          </button>
        </div>
      ))}
    </details>
  )
}

export function ReviewLink() {
  const { today, rows, show, period } = useApp()
  const sunday = add(monday(today), 6) === today
  const done = rows.some((r) => r.source === 'weekly-' + monday(today))
  if (period !== 'Weekly' && (!sunday || done)) return null
  const run = streak(rows, today)
  return (
    <button className="panel row reviewLink" onClick={() => show({ view: 'review' })}>
      <CalendarCheck size={18} /> {done ? 'Week in review' : 'Review your week'}
      <small>
        {run.current} active days · {run.passes} rest passes
      </small>
      <ArrowRight size={16} />
    </button>
  )
}
const steps = ['Look back', 'Put it into words', 'Loose ends', 'The week ahead', 'Close the week']
export function WeeklyReview() {
  const { today, rows, prefs, save, show, message } = useApp()
  const start = monday(today),
    next = add(start, 7)
  const prior = rows.find((r) => r.source === 'weekly-' + start)
  const [index, setIndex] = useState(0)
  const [note, setNote] = useState(prior?.note ?? '')
  const [focus, setFocus] = useState('')
  const stats = score(rows, prefs, [start, today])
  const late = lateTasks(rows, today)
  const open = rows.filter(
    (r) => r.kind === 'task' && occurs(r, today) && !completed(rows, { ...r, day: today }),
  )
  const run = streak(rows, today)
  function finish() {
    const entry = {
      ...(prior ?? make('journal', today)),
      title: 'Week of ' + fmt(start),
      source: 'weekly-' + start,
      note: note.trim() || 'Weekly review complete',
    }
    const tasks =
      focus.trim() && !rows.some((r) => r.kind === 'task' && r.day === next && r.title === focus.trim())
        ? [make('task', next, { title: focus.trim(), priority: 'High' })]
        : []
    save(entry, ...tasks)
    show(null)
    message('Weekly review saved')
  }
  return (
    <Pop title="Weekly review">
      <div className="stack">
        <small>
          {fmt(start)} – {fmt(add(start, 6))} · {index + 1} / 5
        </small>
        <h3>{steps[index]}</h3>
        {index === 0 && (
          <>
            <p>
              {stats.tasks.done}/{stats.tasks.count} tasks · {stats.habits.done}/{stats.habits.count} habits
            </p>
            <p>
              {run.current} day streak · {run.passes} rest passes
            </p>
            <small>
              Every seven active days earn a pass. A missed day uses one automatically, without adding a
              completion.
            </small>
          </>
        )}
        {index === 1 && (
          <>
            <div className="exampleGoals">
              {['Found my rhythm', 'Made progress', 'Needed more rest'].map((x) => (
                <button key={x} onClick={() => setNote([note, x].filter(Boolean).join(' · '))}>
                  {x}
                </button>
              ))}
            </div>
            <textarea
              aria-label="Reflection"
              placeholder="What worked this week?"
              value={note}
              maxLength={2000}
              onChange={(e) => setNote(e.target.value)}
            />
          </>
        )}
        {index === 2 && (
          <>
            <LateGroup />
            {!late.length && !open.length && <p>Nothing left open.</p>}
            {open.map((r) => (
              <p key={r.id}>{r.title} · Today</p>
            ))}
          </>
        )}
        {index === 3 && (
          <>
            <label>
              Monday’s priority
              <input
                placeholder="Choose one thing to start with"
                value={focus}
                maxLength={200}
                onChange={(e) => setFocus(e.target.value)}
              />
            </label>
            <div className="exampleGoals">
              {['Plan the week', 'Review my goals', 'Study for 25 minutes'].map((x) => (
                <button key={x} onClick={() => setFocus(x)}>
                  {x}
                </button>
              ))}
            </div>
          </>
        )}
        {index === 4 && (
          <>
            <p>{note || 'Save this week’s review to your journal.'}</p>
            {focus.trim() && (
              <p>
                {fmt(next)} · {focus}
              </p>
            )}
          </>
        )}
        <div className="row">
          <Button variant="ghost" disabled={!index} onClick={() => setIndex(index - 1)}>
            Back
          </Button>
          <Button onClick={() => (index === 4 ? finish() : setIndex(index + 1))}>
            {steps[index + 1] || 'Save review'}
          </Button>
        </div>
      </div>
    </Pop>
  )
}
