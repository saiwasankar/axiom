import { useState } from 'react'
import { Flag, Check, ArrowUpRight } from 'lucide-react'
import { add, fmt, month } from '@/lib/dates'
import { goalStats, occurrences, pretty } from '@/lib/engine'
import { Button, useApp } from './ui'
import { TaskRow } from './Dashboard'

export function GoalTrail() {
  const { rows, prefs, today, show, setDay, setPeriod, go } = useApp()
  const [selected, select] = useState('')
  const [actionDate, setActionDate] = useState('')
  const goals = rows.filter((r) => r.kind === 'goal' && r.tags === 'Monthly goal' && r.end)
  const years = [...new Set(goals.map((r) => r.end!.slice(0, 4)))].sort()
  const currentYear = today.slice(0, 4)
  const [preferredYear, selectYear] = useState('')
  const year = years.includes(preferredYear)
    ? preferredYear
    : years.find((y) => y >= currentYear) || years.at(-1)
  if (!year)
    return (
      <section className="stack">
        <h2>Goal trail</h2>
        <p>Save a plan with monthly milestones to see them here.</p>
        <Button onClick={() => show({ view: 'setup' })}>Plan goals</Button>
      </section>
    )

  const checkpoints = [
    ...new Set(goals.filter((g) => g.end!.startsWith(year)).map((g) => g.end!.slice(0, 7))),
  ]
    .sort()
    .map((key) => {
      const milestones = goals
        .filter((g) => g.end!.startsWith(key))
        .map((goal) => ({ goal, stats: goalStats(goal, rows, prefs, today) }))
      return { key, milestones, done: milestones.filter((m) => m.stats.pct === 100).length }
    })
  const active =
    checkpoints.find((c) => c.key === selected) ??
    checkpoints.find((c) => c.key >= today.slice(0, 7)) ??
    checkpoints.at(-1)!
  const start = active.key + '-01'
  const end = add(month(start, 1), -1)
  const ids = new Set(active.milestones.map((m) => m.goal.id))
  // New plans attach daily actions to their monthly goal. Older plans used a tag.
  const tasks = occurrences(
    rows.filter(
      (r) =>
        (r.kind === 'task' || r.kind === 'habit') &&
        (ids.has(r.parent || '') || ids.has(r.related || '') || (r.tags === 'Year plan' && !r.parent)),
    ),
    [start, end],
  ).sort((a, b) => a.day.localeCompare(b.day))
  const defaultDay =
    tasks.find((r) => r.day >= today)?.day ||
    (today >= start && today <= end ? today : tasks[0]?.day || start)
  const date = actionDate >= start && actionDate <= end ? actionDate : defaultDay
  const dayTasks = tasks.filter((r) => r.day === date)
  return (
    <section className="goalTrail stack" aria-label="Goal trail">
      <div className="planHead">
        <h2>Goal trail</h2>
        <select
          aria-label="Trail year"
          value={year}
          onChange={(e) => {
            selectYear(e.target.value)
            select('')
            setActionDate('')
          }}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
      <div className="trailMap">
        <ol>
          {checkpoints.map((point, i) => (
            <li key={point.key} style={{ marginTop: (Math.min(12, checkpoints.length) - i - 1) * 5 + 'px' }}>
              <button
                className="trailStop"
                aria-pressed={active.key === point.key}
                onClick={() => {
                  select(point.key)
                  setActionDate('')
                }}
              >
                <span>
                  {point.done === point.milestones.length ? <Check size={16} /> : <Flag size={16} />}
                </span>
                <strong>{fmt(point.key + '-01', { month: 'short' })}</strong>
                <small>
                  {point.done}/{point.milestones.length}
                </small>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <h3>{fmt(start, { month: 'long', year: 'numeric' })} milestones</h3>
      {active.milestones.map(({ goal, stats }) => (
        <button
          className="trailMilestone"
          key={goal.id}
          onClick={() => show({ view: 'goalDetail', item: goal })}
        >
          <span>
            <strong>{goal.title}</strong>
            <small>
              {pretty(stats.done)} / {pretty(stats.target)} · Due {fmt(goal.end!)}
            </small>
          </span>
          <progress aria-label={goal.title + ' progress'} max={100} value={stats.pct} />
          <ArrowUpRight size={16} />
        </button>
      ))}
      <div className="planHead">
        <h3>Daily actions</h3>
        <label className="trailDate">
          <span className="sr-only">Action date</span>
          <input
            type="date"
            min={start}
            max={end}
            value={date}
            onChange={(e) => setActionDate(e.target.value)}
          />
        </label>
      </div>
      {dayTasks.length ? (
        dayTasks.map((task) => <TaskRow key={task.id} r={task} />)
      ) : (
        <p>No linked actions on {fmt(date)}.</p>
      )}
      <Button
        variant="outline"
        onClick={() => {
          setDay(date)
          setPeriod('Today')
          go('Tasks & Habits')
        }}
      >
        Open day’s tasks
      </Button>
    </section>
  )
}
