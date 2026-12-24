import { useRef, useState } from 'react'
import { Flag, Plus } from 'lucide-react'
import { add, days, fmt, span } from '@/lib/dates'
import { make } from '@/lib/model'
import { useApp } from './ui'

const scopes = ['Today', 'Weekly', 'Monthly', 'Yearly'] as const
export function TaskCapture({ expanded = false, empty = false }: { expanded?: boolean; empty?: boolean }) {
  const input = useRef<HTMLTextAreaElement>(null)
  const { save, day, period, message, today, rows } = useApp()
  const [open, expand] = useState(expanded || period !== 'Today')
  const [scope, choose] = useState<(typeof scopes)[number]>(period === '3 Months' ? 'Monthly' : period)
  const [value, set] = useState('')
  const [high, flag] = useState(false)
  const [skip, omit] = useState<string[]>(() =>
    days(...span(day, 'Weekly')).filter((d) => day === today && d < day),
  )
  const [start, end] = span(day, scope)
  const week = days(...span(day, 'Weekly'))
  const first = scope === 'Weekly' ? week.find((d) => !skip.includes(d)) : day
  const lines = value
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
  const weekly = scope === 'Weekly'
  const daily = scope === 'Today'
  const previous = weekly
    ? rows.filter((r) => r.kind === 'task' && r.taskPeriod === 'Weekly' && r.end === add(start, -1))
    : []
  function addTasks() {
    if (!first || !lines.length) return
    save(
      ...lines.map((title) =>
        make('task', first, {
          title,
          priority: high ? 'High' : 'Medium',
          repeat: daily ? 'Once' : 'Daily',
          end: daily ? undefined : end,
          skip: weekly ? skip : undefined,
          taskPeriod: scope,
        }),
      ),
    )
    message(daily ? 'Added to ' + fmt(day) : 'Added to daily tasks through ' + fmt(end))
    set('')
    flag(false)
    if (!expanded && daily) expand(false)
  }
  return (
    <form
      className="taskCapture"
      onClick={(e) => e.stopPropagation()}
      onSubmit={(e) => {
        e.preventDefault()
        addTasks()
      }}
    >
      {open && (
        <div className="scopeTabs">
          {scopes.map((s) => (
            <button key={s} type="button" aria-pressed={s === scope} onClick={() => choose(s)}>
              {s === 'Today' ? 'Daily' : s}
            </button>
          ))}
        </div>
      )}
      {open && weekly && (
        <>
          {previous.length > 0 && (
            <select
              aria-label="Reuse a task from last week"
              value=""
              onChange={(e) => {
                const prior = previous.find((r) => r.id === e.target.value)
                if (!prior) return
                set(prior.title)
                flag(prior.priority === 'High')
                omit(week.filter((d) => add(d, -7) < prior.day || prior.skip?.includes(add(d, -7))))
                input.current?.focus()
              }}
            >
              <option value="">Reuse a task from last week…</option>
              {previous.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          )}
          <WeekDays week={week} skip={skip} onChange={omit} />
          <small>
            {first ? 'On selected days · ' + fmt(start) + ' – ' + fmt(end) : 'Pick at least one day'}
          </small>
        </>
      )}
      {open && !weekly && (
        <small>{daily ? 'Once · ' + fmt(day) : 'Every day · ' + fmt(day) + ' – ' + fmt(end)}</small>
      )}
      <div className="inputBar">
        <textarea
          ref={input}
          rows={open && value.includes('\n') ? 3 : 1}
          aria-label="Quick capture"
          placeholder={empty && !open ? 'No tasks due · Add a task' : 'Add a task, e.g. Review notes'}
          maxLength={1000}
          value={value}
          onFocus={() => expand(true)}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              addTasks()
            }
          }}
        />
        {open && (
          <button type="button" aria-label="High priority" aria-pressed={high} onClick={() => flag(!high)}>
            <Flag size={16} />
          </button>
        )}
        <button
          aria-label="Add tasks"
          disabled={!first}
          onClick={() => {
            if (!lines.length) input.current?.focus()
          }}
        >
          <Plus size={18} />
        </button>
      </div>
      {open && (
        <div className="captureFoot">
          <small>One task per line</small>
          {!expanded && (
            <button
              type="button"
              onClick={() => {
                expand(false)
                choose('Today')
              }}
            >
              Collapse
            </button>
          )}
        </div>
      )}
    </form>
  )
}

export function WeekDays({
  week,
  skip,
  onChange,
  locked = [],
}: {
  week: string[]
  skip: string[]
  onChange: (days: string[]) => void
  locked?: string[]
}) {
  return (
    <div className="dayPicks">
      {week.map((d) => (
        <button
          key={d}
          type="button"
          title={fmt(d)}
          aria-label={fmt(d, { weekday: 'long', day: 'numeric', month: 'short' })}
          disabled={locked.includes(d)}
          aria-pressed={!skip.includes(d)}
          onClick={() => onChange(skip.includes(d) ? skip.filter((x) => x !== d) : [...skip, d])}
        >
          {fmt(d, { weekday: 'narrow' })}
          <b>{+d.slice(-2)}</b>
        </button>
      ))}
    </div>
  )
}
