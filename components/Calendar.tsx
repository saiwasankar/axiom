import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useApp, Head, Button, Icon } from './ui'
import { Entry } from '@/lib/model'
import { days, fmt, span, add, monday, shift, month, diff, longDate } from '@/lib/dates'
import { completed, occurrences } from '@/lib/engine'
export default function Calendar() {
  const { period, setPeriod, rows, day, today, setDay, show, edit, save } = useApp()
  const view = period === '3 Months' ? 'Monthly' : period
  const [a, b] = span(day, view)
  const dates = view === 'Monthly' ? days(monday(a), add(monday(b), 6)) : days(a, b)
  const entries = occurrences(
    rows.filter(
      (r) =>
        !(r.related && rows.some((s) => s.id === r.related && s.kind === 'event' && r.day === s.day)) &&
        ['event', 'task', 'habit', 'study', 'workout', 'academic'].includes(r.kind),
    ),
    [dates[0], dates.at(-1)!],
  ).sort((x, y) => (x.time || '').localeCompare(y.time || ''))
  const [drag, setDrag] = useState<Entry>()
  const countByDate = new Map<string, number>()
  if (view === 'Yearly')
    for (const entry of entries) {
      countByDate.set(entry.day, (countByDate.get(entry.day) || 0) + 1)
    }
  function openDay(date: string) {
    setDay(date)
    setPeriod('Today')
  }
  function drop(date: string, time?: string) {
    if (!drag) return
    const orig = rows.find((x) => x.id === drag.id)!
    const checks = rows.filter((x) => x.kind === 'check' && x.parent === drag.id && x.day === drag.day)
    if (orig.repeat && orig.repeat !== 'Once' && drag.day !== date) {
      const copy = {
        ...drag,
        id: crypto.randomUUID(),
        day: date,
        time: time || drag.time,
        repeat: 'Once' as const,
        skip: [],
        end: undefined,
      }
      save(
        { ...orig, skip: [...(orig.skip || []), drag.day] },
        copy,
        ...checks.map((x) => ({ ...x, parent: copy.id, day: date })),
      )
    } else save({ ...orig, day: date, time: time || drag.time }, ...checks.map((x) => ({ ...x, day: date })))
    setDrag(undefined)
  }
  function event(r: Entry) {
    const type = r.kind === 'event' ? r.category : r.kind
    const color =
      type?.toLowerCase() === 'workout'
        ? '#bc9cff'
        : ['study', 'academic'].includes(type?.toLowerCase() || '')
          ? '#ffbc7d'
          : type === 'Personal'
            ? '#77d4ad'
            : '#88b4ff'
    return (
      <button
        key={r.id + r.day}
        className="event"
        style={{ color, background: 'color-mix(in srgb, ' + color + ' 20%, transparent)' }}
        draggable
        onDragStart={() => setDrag(r)}
        onDragEnd={() => setDrag(undefined)}
        onClick={() => show({ view: 'edit', item: rows.find((x) => x.id === r.id) })}
      >
        {completed(rows, r) || rows.some((x) => x.related === r.id && x.day === r.day) ? '✓ ' : ''}
        {r.time} {r.title}
      </button>
    )
  }
  return (
    <>
      <Head
        title={
          view === 'Yearly' ? day.slice(0, 4) + ' Calendar' : fmt(day, { month: 'long', year: 'numeric' })
        }
      >
        <Icon label="Previous" onClick={() => setDay(shift(day, view, -1))}>
          <ChevronLeft />
        </Icon>
        <Button variant="ghost" onClick={() => openDay(today)}>
          Today
        </Button>
        <Icon label="Next" onClick={() => setDay(shift(day, view, 1))}>
          <ChevronRight />
        </Icon>
        <Button onClick={() => edit('event')}>
          <Plus />
          Event
        </Button>
      </Head>
      <div className="stack">
        <div className="tabs">
          {(['Today', 'Weekly', 'Monthly', 'Yearly'] as const).map((p, i) => (
            <button key={p} onClick={() => setPeriod(p)} aria-pressed={p === view}>
              {['Day', 'Week', 'Month', 'Year'][i]}
            </button>
          ))}
        </div>
        {view === 'Yearly' ? (
          <div className="calendarYear" aria-label="Year calendar">
            {Array.from({ length: 12 }, (_, index) => {
              const first = month(a, index)
              const last = add(month(first, 1), -1)
              return (
                <section className="panel" key={first} aria-label={fmt(first, { month: 'long' })}>
                  <h3>
                    <button
                      onClick={() => {
                        setDay(first)
                        setPeriod('Monthly')
                      }}
                    >
                      {fmt(first, { month: 'long' })}
                    </button>
                  </h3>
                  <div className="calendarMiniMonth">
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, i) => (
                      <small key={i} aria-hidden="true">
                        {label}
                      </small>
                    ))}
                    {Array.from({ length: diff(monday(first), first) }, (_, i) => (
                      <span key={i} aria-hidden="true" />
                    ))}
                    {days(first, last).map((date) => {
                      const count = countByDate.get(date) || 0
                      const label = longDate(date) + (count ? ' · ' + count + ' scheduled' : '')
                      return (
                        <button
                          key={date}
                          aria-label={label}
                          title={label}
                          aria-current={date === today ? 'date' : undefined}
                          data-scheduled={count > 0}
                          onClick={() => openDay(date)}
                        >
                          {Number(date.slice(8))}
                        </button>
                      )
                    })}
                  </div>
                </section>
              )
            })}
          </div>
        ) : (
          <>
            <div className="calendarScroll">
              <div className={'calendar ' + (view === 'Today' ? 'daily' : '')}>
                {view !== 'Today' &&
                  ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((s) => <small key={s}>{s}</small>)}
                {dates.map((date) => (
                  <div
                    key={date}
                    className={
                      'cell ' + (date === today ? 'current ' : '') + (date < a || date > b ? 'outside' : '')
                    }
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => drop(date)}
                  >
                    <div className="flex justify-between items-center">
                      <button onClick={() => openDay(date)}>
                        {view === 'Today'
                          ? fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })
                          : Number(date.slice(8))}
                      </button>
                      <Icon label={'Schedule on ' + date} onClick={() => edit('event', { day: date })}>
                        <Plus />
                      </Icon>
                    </div>
                    {entries.filter((x) => x.day === date && (view === 'Monthly' || !x.time)).map(event)}
                    {view !== 'Monthly' &&
                      Array.from({ length: 24 }, (_, h) => {
                        const hour = String(h).padStart(2, '0')
                        return (
                          <div
                            className="hour"
                            key={h}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.stopPropagation()
                              drop(date, hour + ':00')
                            }}
                          >
                            <button onClick={() => edit('event', { day: date, time: hour + ':00' })}>
                              {hour}:00
                            </button>
                            {entries.filter((x) => x.day === date && x.time?.startsWith(hour)).map(event)}
                          </div>
                        )
                      })}
                  </div>
                ))}
              </div>
            </div>
            <small>
              Drag to reschedule a single occurrence. Editing a recurring record changes its series.
            </small>
          </>
        )}
      </div>
    </>
  )
}
