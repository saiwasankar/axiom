'use client'
import { useState } from 'react'
import { Plus, Trash2, Sparkles, ArrowRight } from 'lucide-react'
import { Button, Icon, Field, useApp } from './ui'
import { completed, occurs } from '@/lib/engine'
import { fmt } from '@/lib/dates'
import { requestPlan } from '@/lib/provider'
import { cloud } from '@/lib/storage'
import { evenPlan, objective, planEntries, schedule, type Draft, type Objective } from '@/lib/year-plan'

const emptyGoal = (year: number): Objective => ({ title: '', target: 1, unit: '', end: year + '-12-31' })

export default function YearPlan() {
  const { rows, prefs, today, toggle, update, modal, show, go } = useApp()
  const [open, setOpen] = useState(false)
  const tasks = rows
    .filter((r) => r.tags === 'Year plan' || r.tags === 'Daily routine')
    .filter((r) => r.kind === 'habit' || r.kind === 'task')
  const editing = modal?.view === 'setup'
  if (modal && !editing) return null
  if (!editing && !open)
    return (
      <button className="planTab" onClick={() => (tasks.length ? setOpen(true) : show({ view: 'setup' }))}>
        My plan
      </button>
    )
  function close() {
    setOpen(false)
    show(null)
  }
  const due = tasks.filter((r) => occurs(r, today))
  return (
    <div className="plan" role="dialog" aria-label="My plan">
      <div>
        <div className="planHead">
          <strong>AXIOM</strong>
          <Button
            variant="ghost"
            onClick={() => {
              if (!prefs.setup) update({ setup: true })
              close()
            }}
          >
            {prefs.setup ? 'Go to dashboard' : 'Skip for now'}
          </Button>
        </div>
        {editing ? (
          <Planner close={close} />
        ) : (
          <>
            <section className="stack">
              <h2>Today</h2>
              {!due.length && <p>No actions scheduled today.</p>}
              {due.map((r) => {
                const item = { ...r, day: today }
                return (
                  <label key={r.id}>
                    <input type="checkbox" checked={!!completed(rows, item)} onChange={() => toggle(item)} />
                    {item.title}
                  </label>
                )
              })}
              <div className="actions">
                <Button onClick={() => show({ view: 'setup' })}>Plan more goals</Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    close()
                    go('Goals')
                  }}
                >
                  View goals
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    close()
                    go('Tasks & Habits')
                  }}
                >
                  Manage tasks
                </Button>
              </div>
            </section>
            <div className="months">
              {Array.from(new Set(tasks.filter((t) => t.kind === 'task').map((t) => t.day.slice(0, 7))))
                .sort()
                .map((key) => (
                  <section key={key}>
                    <h3>{fmt(key + '-01', { month: 'long', year: 'numeric' })}</h3>
                    {tasks
                      .filter((r) => r.kind === 'task' && r.day.startsWith(key))
                      .map((r) => (
                        <p key={r.id}>{r.title}</p>
                      ))}
                  </section>
                ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Planner({ close }: { close: () => void }) {
  const { today, prefs, rows, update, setDay, setPeriod, go } = useApp()
  const current = Number(today.slice(0, 4))
  const initialYear = current + Number(today.slice(5, 7) === '12')
  const [year, setYear] = useState(initialYear)
  const start = year === current ? today : year + '-01-01'
  const end = year + '-12-31'
  const [name, setName] = useState(prefs.setup ? prefs.name : '')
  const [canvas, setCanvas] = useState(false)
  const [goals, setGoals] = useState([emptyGoal(initialYear)])
  const [draft, setDraft] = useState<Draft[]>([])
  const [message, setMessage] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  function clear() {
    setDraft([])
    setError('')
    setHistory([])
  }
  function change(index: number, patch: Partial<Objective>) {
    clear()
    setGoals(goals.map((g, i) => (i === index ? { ...g, ...patch } : g)))
  }
  async function generate(local = false) {
    setError('')
    const input = canvas ? draft.map((g) => objective.parse(g)) : goals
    if (!canvas && goals.some((g) => !objective.safeParse(g).success || g.end < start || g.end > end)) {
      setError('Give each goal a title, a whole-number target, a unit and a deadline within the plan year.')
      return
    }
    setBusy(true)
    try {
      const result = local
        ? goals.map((g) => evenPlan(g, start))
        : await requestPlan({
            start,
            end,
            goals: input,
            message: canvas ? message.trim() : '',
            history: canvas ? history.slice(-3) : [],
          })
      setDraft(result)
      if (canvas) {
        setHistory([...history, message.trim()])
        setMessage('')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.')
    } finally {
      setBusy(false)
    }
  }
  function save() {
    const titles = new Set(
      rows
        .filter((r) => r.kind === 'goal' && !r.parent && r.day <= end && r.end! >= start)
        .map((r) => r.title.toLowerCase()),
    )
    for (const goal of draft) {
      if (titles.has(goal.title.toLowerCase()))
        return setError('A goal named “' + goal.title + '” already exists. Choose a distinct name.')
      titles.add(goal.title.toLowerCase())
    }
    update(
      { name: name.trim(), setup: true },
      draft.flatMap((g) => planEntries(g, start, prefs)),
    )
    close()
    setPeriod('Today')
    setDay(start)
    go('Dashboard')
  }
  return (
    <>
      <h1>Plan your year</h1>
      <section className="stack">
        <div className="fields">
          <Field label="Display name">
            <input maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Plan year">
            <select
              disabled={busy}
              value={year}
              onChange={(e) => {
                const next = Number(e.target.value)
                setYear(next)
                setGoals(goals.map((g) => ({ ...g, end: next + '-12-31' })))
                clear()
              }}
            >
              {[current, current + 1].map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="tabs">
          {['Enter goals', 'AI Canvas'].map((label, index) => (
            <button
              key={label}
              disabled={busy}
              aria-pressed={canvas === Boolean(index)}
              onClick={() => {
                if (canvas !== Boolean(index)) {
                  setCanvas(Boolean(index))
                  clear()
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {canvas ? (
          <>
            {history.map((text, i) => (
              <p className="canvasMessage" key={i}>
                {text}
              </p>
            ))}
            <Field
              label={
                draft.length ? 'What would you like to change?' : 'What do you want to achieve this year?'
              }
            >
              <textarea
                rows={5}
                maxLength={6000}
                disabled={busy}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="I want to build a portfolio by June, read 12 books and finish my algorithms course. I have limited time during exams."
              />
            </Field>
          </>
        ) : (
          <>
            <fieldset className="stack" disabled={busy}>
              {goals.map((goal, i) => (
                <div className="goalInputs" key={i}>
                  <Field label="Goal">
                    <input
                      maxLength={100}
                      placeholder="Read more"
                      value={goal.title}
                      onChange={(e) => change(i, { title: e.target.value })}
                    />
                  </Field>
                  <Field label="Target">
                    <input
                      type="number"
                      min="1"
                      max="1000000"
                      value={goal.target || ''}
                      onChange={(e) => change(i, { target: Number(e.target.value) })}
                    />
                  </Field>
                  <Field label="Unit">
                    <input
                      maxLength={32}
                      placeholder="Books"
                      value={goal.unit}
                      onChange={(e) => change(i, { unit: e.target.value })}
                    />
                  </Field>
                  <Field label="Deadline">
                    <input
                      type="date"
                      min={start}
                      max={end}
                      value={goal.end}
                      onChange={(e) => change(i, { end: e.target.value })}
                    />
                  </Field>
                  <Icon
                    label={'Remove goal ' + (i + 1)}
                    disabled={goals.length === 1}
                    onClick={() => {
                      clear()
                      setGoals(goals.filter((_, n) => n !== i))
                    }}
                  >
                    <Trash2 />
                  </Icon>
                </div>
              ))}
              <button
                className="link"
                disabled={goals.length >= 8}
                onClick={() => {
                  clear()
                  setGoals([...goals, emptyGoal(year)])
                }}
              >
                <Plus size={16} /> Add goal
              </button>
            </fieldset>
          </>
        )}
        <small>
          {cloud
            ? 'AI planning sends your goals and message to the configured provider.'
            : 'AI planning requires a cloud connection. Enter goals and choose Distribute evenly to make a plan on this device.'}
        </small>
        <div className="actions">
          {cloud && (
            <Button disabled={busy || (canvas && !message.trim())} onClick={() => generate()}>
              <Sparkles />
              {busy ? 'Planning…' : canvas && draft.length ? 'Revise plan' : 'Draft with AI'}
            </Button>
          )}
          {!canvas && (
            <Button variant={cloud ? 'outline' : 'default'} disabled={busy} onClick={() => generate(true)}>
              Distribute evenly
            </Button>
          )}
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </section>
      {draft.length > 0 && (
        <>
          <h2>Review your plan</h2>
          {draft.map((g, i) => (
            <section key={i} className="stack">
              <h2>
                {g.title} · {g.target} {g.unit}
              </h2>
              <p>Due {fmt(g.end, { dateStyle: 'long' })}</p>
              {schedule(g, start, prefs).map((m) => (
                <details key={m.from} className="phase">
                  <summary>
                    {fmt(m.from, { month: 'long' })} · {m.amount ? m.amount + ' ' + g.unit : 'Preparation'} ·{' '}
                    {m.milestone}
                  </summary>
                  <p>{m.action}</p>
                  <small>
                    {m.dates.length ? m.dates.map((d) => fmt(d)).join(' · ') : 'No available days'}
                  </small>
                </details>
              ))}
            </section>
          ))}
          <p>Track results in Goals. Daily actions appear in Tasks and Calendar.</p>
          {!name.trim() && <p>Enter your display name to save.</p>}
          <Button disabled={busy || !name.trim() || (canvas && !!message.trim())} onClick={save}>
            Save plan <ArrowRight />
          </Button>
        </>
      )}
    </>
  )
}
