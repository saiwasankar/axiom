import { useEffect, useState } from 'react'
import { ArrowUpRight, Clock3, Flag, Play } from 'lucide-react'
import { add, fmt } from '@/lib/dates'
import { completed, occurrences } from '@/lib/engine'
import { useApp } from './ui'

const minute = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
const focusKey = 'axiom.focus-block'

export function NowNext() {
  const { rows, today, day, time, go, setPeriod, setDay, show } = useApp()
  const [selection, select] = useState('')
  const [focus, setFocus] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(focusKey) || 'null')
      if (saved && typeof saved.id === 'string' && Number.isFinite(saved.until) && saved.until > Date.now())
        return saved as { id: string; until: number }
    } catch {}
    return null
  })
  const [clock, setClock] = useState(Date.now)
  const seconds = focus ? Math.max(0, Math.ceil((focus.until - clock) / 1000)) : 0
  useEffect(() => {
    if (!focus) return
    const tick = () => setClock(Date.now())
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [focus])
  function stop() {
    sessionStorage.removeItem(focusKey)
    setFocus(null)
  }
  const midnight = add(day, -1)
  const blocks = occurrences(
    rows.filter((r) => r.time && (r.kind === 'event' || r.kind === 'task')),
    [midnight, add(day, 7)],
  )
    .filter((r) => !completed(rows, r) && !rows.some((log) => log.related === r.id && log.day === r.day))
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))
  const now = minute(time)
  const current =
    day === today
      ? blocks
          .filter((r) => {
            const elapsed = now - minute(r.time!) + (r.day === midnight ? 1440 : 0)
            return (
              (r.day === day || r.day === midnight) &&
              elapsed >= 0 &&
              elapsed < (['event', 'task'].includes(r.kind) ? r.amount || 1 : 1)
            )
          })
          .at(-1)
      : undefined
  const next = blocks.find((r) => r.day >= day && (day !== today || r.day > day || minute(r.time!) > now))
  const remaining = current
    ? Math.ceil((current.amount || 1) - now + minute(current.time!) - (current.day === midnight ? 1440 : 0))
    : undefined
  const tasks = occurrences(
    rows.filter((r) => r.kind === 'task'),
    [today, today],
  ).filter((r) => !completed(rows, r))
  const task = tasks.find((r) => r.id === selection) ?? tasks[0]
  const focusTask = focus && rows.find((r) => r.id === focus.id)
  const showCalendar = (date: string) => {
    setDay(date)
    setPeriod('Today')
    go('Calendar')
  }

  if (!focusTask && !current && !next && !(day === today && task)) return null
  return (
    <section className="panel nowNext" aria-label="Now and next">
      <div className="nowCurrent">
        <Clock3 size={19} />
        <div>
          <small>{focusTask ? 'Focus session' : day === today ? 'Now' : fmt(day)}</small>
          {focusTask ? (
            <>
              <strong>{focusTask.title}</strong>
              <span className="focusTime">
                {seconds
                  ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
                  : 'Focus complete'}
              </span>
              <button className="link" onClick={stop}>
                {seconds ? 'End focus' : 'Dismiss'}
              </button>
            </>
          ) : current ? (
            <>
              <strong>{current.title}</strong>
              <small>{remaining} min left</small>
              {current.amount && (
                <progress
                  aria-label="Time elapsed"
                  max={current.amount}
                  value={current.amount - (remaining ?? 0)}
                />
              )}
            </>
          ) : day === today && task ? (
            <>
              <select
                aria-label="Task to focus on"
                value={task.id}
                onChange={(event) => select(event.target.value)}
              >
                {tasks.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
              <button
                className="link"
                onClick={() => {
                  const started = { id: task.id, until: Date.now() + 25 * 60000 }
                  sessionStorage.setItem(focusKey, JSON.stringify(started))
                  setClock(Date.now())
                  setFocus(started)
                }}
              >
                <Play size={14} /> Start 25 min focus
              </button>
            </>
          ) : (
            <strong>{day === today ? 'No active block' : 'Day schedule'}</strong>
          )}
        </div>
      </div>
      <button className="nowNextLink" onClick={() => showCalendar(next?.day || day)}>
        <span>
          <small>{day === today ? 'Next' : 'Scheduled'}</small>
          <strong>{next?.title || 'Open calendar'}</strong>
          {next && (
            <small>
              {next.day !== day && fmt(next.day) + ' · '}
              {next.time}
            </small>
          )}
        </span>
        <ArrowUpRight size={17} />
      </button>
      <button className="nowTrail" onClick={() => show({ view: 'plan' })}>
        <Flag size={17} /> Goal trail <ArrowUpRight size={14} />
      </button>
    </section>
  )
}
