'use client'
import { TargetsReview } from './TargetsReview'
import { detect } from '@/lib/targets'
import { Dictate } from './Dictate'
import { useState } from 'react'
import { Plus, Trash2, Sparkles, ArrowRight } from 'lucide-react'
import { Button, Icon, Field, useApp } from './ui'
import { completed, occurs } from '@/lib/engine'
import { fmt } from '@/lib/dates'
import { requestPlan, readNotion } from '@/lib/provider'
import { GoalTrail } from './GoalTrail'
import { ImportPlan } from './ImportPlan'
import { cloud } from '@/lib/storage'
import {
  goalSuggestions,
  localDrafts,
  monthsUntil,
  objective,
  planEntries,
  schedule,
  type Draft,
} from '@/lib/year-plan'

export default function YearPlan() {
  const { rows, prefs, today, toggle, update, modal, show, go, setDay, setPeriod } = useApp()
  const tasks = rows
    .filter((r) => r.tags === 'Year plan' || r.tags === 'Daily routine')
    .filter((r) => r.kind === 'habit' || r.kind === 'task')
  const editing = modal?.view === 'setup'
  if (modal && !editing && modal.view !== 'plan') return null
  if (!editing && modal?.view !== 'plan') return null
  function close() {
    show(null)
  }
  const due = tasks.filter((r) => occurs(r, today))
  const nextMilestone = rows
    .filter((r) => r.kind === 'goal' && r.tags === 'Monthly goal' && r.end && r.end >= today)
    .sort((a, b) => a.end!.localeCompare(b.end!))[0]
  const planYear = (nextMilestone?.end || today).slice(0, 4)
  return (
    <div className="plan" role="dialog" aria-label="My plan">
      <div>
        <div className="planHead">
          <strong>AXIOM</strong>
          <Button
            variant="ghost"
            onClick={() => {
              if (editing && !prefs.setup) update({ setup: true, themePending: true })
              close()
            }}
          >
            {editing && !prefs.setup ? 'Skip for now' : 'Go to dashboard'}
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
                    setDay(planYear + '-01-01')
                    setPeriod('Yearly')
                    go('Dashboard')
                  }}
                >
                  View {planYear} yearly goals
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
            <GoalTrail />
            <section>
              <ImportPlan />
            </section>
          </>
        )}
      </div>
    </div>
  )
}

function Planner({ close }: { close: () => void }) {
  const { today, day, period, prefs, rows, update, setDay, setPeriod, go, edit } = useApp()
  const current = Number(today.slice(0, 4))
  const initialYear =
    period === 'Yearly' && +day.slice(0, 4) >= current && +day.slice(0, 4) <= current + 1
      ? +day.slice(0, 4)
      : current + Number(!prefs.setup && today.slice(5, 7) === '12')
  const [year, setYear] = useState(initialYear)
  const start = year === current ? today : year + '-01-01'
  const end = year + '-12-31'
  const [name, setName] = useState(prefs.setup ? prefs.name : '')
  const [draft, setDraft] = useState<Draft[]>([])
  const [intention, setIntention] = useState(prefs.intention ?? '')
  const groups = [
    [
      'What would make ' + year + ' yours?',
      ['Read 12 books', 'Build a portfolio', 'Learn Spanish', 'Finish 3 projects', 'Run a half marathon'],
    ],
    [
      'Small things to repeat',
      [
        'Drink 3 L water daily',
        'Sleep 8 hours daily',
        'Read 10 pages daily',
        'Walk 2 km daily',
        'Solve 2 LeetCode problems daily',
        'Study 30 minutes daily',
      ],
    ],
  ] as const
  const [message, setMessage] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [error, setError] = useState('')
  const [listening, setListening] = useState(false)
  const [waiting, setBusy] = useState(false)
  const busy = waiting || listening
  const [page, setPage] = useState('')
  const [source, setSource] = useState('')
  function append(text: string) {
    setMessage((prev) => [prev.trim(), text.trim()].filter(Boolean).join('\n').slice(0, 30000))
  }
  async function importText(load: () => Promise<string>) {
    setBusy(true)
    setError('')
    try {
      const text = (await load()).trim()
      if (!text || message.length + text.length + Number(!!message) > 30000)
        throw Error('Paste a shorter selection of your goals (up to 30,000 characters).')
      append(text)
      setPage('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function generate(ai: boolean) {
    if (detect(message).targets.length)
      return setError('Apply the dashboard targets first or edit your text.')
    setError('')
    setBusy(true)
    try {
      const result = ai
        ? await requestPlan({
            start,
            end,
            goals: draft.map((g) => objective.parse(g)),
            message,
            history: history.slice(-3),
          })
        : localDrafts(message, start, end)
      setDraft(result)
      setSource(ai ? 'AI suggestions' : 'Local suggestions')
      setHistory([...history, message])
      setMessage('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.')
    } finally {
      setBusy(false)
    }
  }
  function change(index: number, patch: Partial<Draft>) {
    setDraft((prev) => prev.map((g, i) => (i === index ? { ...g, ...patch } : g)))
    setError('')
  }
  const valid = draft.every(
    (g) =>
      objective.safeParse(g).success &&
      g.end >= start &&
      g.end <= end &&
      g.months.every((m) => m.action.trim()),
  )
  function save() {
    const titles = new Set(
      rows
        .filter((r) => r.kind === 'goal' && !r.parent && r.day <= end && r.end! >= start)
        .map((r) => r.title.toLowerCase()),
    )
    for (const goal of draft) {
      if (titles.has(goal.title.trim().toLowerCase()))
        return setError('A goal named “' + goal.title + '” already exists. Choose a distinct name.')
      titles.add(goal.title.trim().toLowerCase())
    }
    update(
      { intention, name: name.trim() || prefs.name, setup: true, themePending: !prefs.setup },
      draft.flatMap((g) => planEntries(g, start, prefs)),
    )
    close()
    setPeriod('Today')
    setDay(start)
    go('Dashboard')
  }
  const reviewing = !!draft.length
  return (
    <div className="easyPlan stack">
      <h1>{reviewing ? 'Your plan' : 'What’s your goal?'}</h1>
      {!reviewing && <small>Pick a few ideas or describe your own. Tap again to remove a choice.</small>}
      {!reviewing && (
        <section className="stack">
          <div className="planBasics">
            <Field label="Your name (optional)">
              <input
                value={name}
                maxLength={60}
                placeholder={prefs.name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label="Plan year">
              <select disabled={busy} value={year} onChange={(e) => setYear(+e.target.value)}>
                <option>{current}</option>
                <option>{current + 1}</option>
              </select>
            </Field>
          </div>
          <div className="dreamSet">
            <div className="dreamGroup">
              <small>01 · A word for your year</small>
              <div className="moods">
                {['Focus', 'Balance', 'Growth', 'Courage', 'Calm'].map((word, i) => (
                  <button
                    key={word}
                    disabled={busy}
                    aria-pressed={word === intention}
                    onClick={() => setIntention(word === intention ? '' : word)}
                  >
                    <i style={{ color: ['#af9df8', '#fab477', '#81cdb2', '#ef8593', '#8fcaf9'][i] }} />
                    {word}
                  </button>
                ))}
              </div>
            </div>
            {groups.map(([title, options], i) => (
              <div className="dreamGroup" key={title}>
                <small>
                  0{i + 2} · {title}
                </small>
                <div className="exampleGoals">
                  {options.map((option) => {
                    const lines = message.split('\n')
                    const picked = lines.includes(option)
                    return (
                      <button
                        key={option}
                        disabled={busy}
                        aria-pressed={picked}
                        onClick={() =>
                          picked ? setMessage(lines.filter((s) => s !== option).join('\n')) : append(option)
                        }
                      >
                        {picked ? '✓ ' : ''}
                        {option}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="goalPad">
            <textarea
              aria-label="Your goals"
              rows={2}
              maxLength={30000}
              disabled={busy}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                'Read 12 books this year. I have 15 minutes before bed.\nBuild a portfolio by June.'
              }
            />
            <TargetsReview
              text={message}
              finish={(remaining, patch) => {
                setMessage(remaining)
                setError('')
                if (!remaining && !draft.length) {
                  update({
                    intention,
                    name: name.trim() || prefs.name,
                    setup: true,
                    themePending: !prefs.setup,
                    ...patch,
                  })
                  close()
                  go('Dashboard')
                } else update(patch)
              }}
            />
            <Dictate onListening={setListening} disabled={busy} onText={append} />
          </div>
          <div className="exampleGoals">
            {message.trim() &&
              !detect(message).targets.length &&
              goalSuggestions(message).map((example) => (
                <button
                  key={example}
                  disabled={busy}
                  onClick={() => setMessage((message.trimEnd() + ' ' + example).trim().slice(0, 30000))}
                >
                  <Plus size={13} />
                  {example}
                </button>
              ))}
          </div>
          <details className="notionImport">
            <summary>Import from Notion</summary>
            {cloud && (
              <div className="inputBar">
                <input
                  placeholder="Paste a connected Notion page link"
                  aria-label="Notion page"
                  value={page}
                  onChange={(e) => setPage(e.target.value)}
                  disabled={busy}
                />
                <Button disabled={busy || !page.trim()} onClick={() => importText(() => readNotion(page))}>
                  Read page
                </Button>
              </div>
            )}
            <label className="field">
              Choose a Markdown or text export
              <input
                type="file"
                accept=".md,.txt,.markdown"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) void importText(() => file.slice(0, 25000).text())
                  e.target.value = ''
                }}
              />
            </label>
          </details>
          {!detect(message).targets.length && (
            <div className="actions">
              {cloud && (
                <Button disabled={busy || !message.trim()} onClick={() => generate(true)}>
                  <Sparkles />
                  {waiting ? 'Please wait…' : 'Suggest tasks with AI'}
                </Button>
              )}
              <Button
                variant={cloud ? 'outline' : 'default'}
                disabled={busy || !message.trim()}
                onClick={() => generate(false)}
              >
                Make a simple plan <ArrowRight />
              </Button>
            </div>
          )}
          {cloud && <small>AI receives the text above. Simple plans are drafted on this device.</small>}
          {prefs.setup && (
            <button disabled={busy} className="link" onClick={() => edit('goal', { day: start, end })}>
              Set a target without daily tasks
            </button>
          )}
        </section>
      )}
      {reviewing && (
        <>
          <div className="planHead">
            <small>
              {source} · Starts {fmt(start, { dateStyle: 'medium' })}
            </small>
            <button
              disabled={busy}
              onClick={() => {
                setMessage(history[0])
                setDraft([])
                setHistory([])
                setError('')
              }}
            >
              Edit goals
            </button>
          </div>
          {draft.map((g, i) => {
            const phases = schedule(g, start, prefs)
            const first = phases.find((p) => p.dates.length)
            return (
              <section className="stack reviewGoalPlan" key={i}>
                <fieldset disabled={busy} className="stack">
                  <div className="inputBar">
                    <input
                      aria-label="Goal"
                      maxLength={100}
                      value={g.title}
                      onChange={(e) => change(i, { title: e.target.value })}
                    />
                    {draft.length > 1 && (
                      <Icon label="Remove goal" onClick={() => setDraft(draft.filter((_, n) => n !== i))}>
                        <Trash2 />
                      </Icon>
                    )}
                  </div>
                  <div className="goalNumbers">
                    <Field label="How many?">
                      <input
                        type="number"
                        min="1"
                        max="1000000"
                        value={g.target || ''}
                        onChange={(e) => change(i, { target: +e.target.value })}
                      />
                    </Field>
                    <Field label="Unit">
                      <input
                        value={g.unit}
                        maxLength={32}
                        placeholder="pages"
                        onChange={(e) => change(i, { unit: e.target.value })}
                      />
                    </Field>
                    <Field label="By when?">
                      <input
                        type="date"
                        min={start}
                        max={end}
                        value={g.end}
                        onChange={(e) => {
                          const deadline = e.target.value
                          if (deadline < start || deadline > end) return
                          change(i, {
                            end: deadline,
                            months: Array.from(
                              { length: monthsUntil(start, deadline) },
                              (_, n) => g.months[n] ?? g.months.at(-1)!,
                            ),
                          })
                        }}
                      />
                    </Field>
                  </div>
                  <div className="goalRoutine">
                    <Field label="Daily task">
                      <input
                        value={g.months[0].action}
                        maxLength={160}
                        onChange={(e) =>
                          change(i, { months: g.months.map((m) => ({ ...m, action: e.target.value })) })
                        }
                      />
                    </Field>
                    <Field label="Days a week">
                      <select
                        value={g.months[0].daysPerWeek}
                        onChange={(e) =>
                          change(i, { months: g.months.map((m) => ({ ...m, daysPerWeek: +e.target.value })) })
                        }
                      >
                        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  {g.months.some(
                    (m) => m.action !== g.months[0].action || m.daysPerWeek !== g.months[0].daysPerWeek,
                  ) && <small>Later months vary. Editing the routine above applies it to every month.</small>}
                  <small>
                    {first
                      ? 'First dates · ' +
                        phases
                          .flatMap((p) => p.dates)
                          .slice(0, 4)
                          .map((d) => fmt(d))
                          .join(' · ')
                      : 'No days available. Check your rest days and holidays.'}
                  </small>
                  <small>
                    {/^pages?$/i.test(g.unit.trim())
                      ? 'Page taps in Books count toward this goal.'
                      : /^books?$/i.test(g.unit.trim())
                        ? 'Set total pages in Books. The last page counts as a finished book.'
                        : 'Log results with +1 in Goals. Check off your routine in Tasks.'}
                  </small>
                  <details>
                    <summary>Monthly milestones & tasks</summary>
                    {phases.map((m, j) => (
                      <div className="phase" key={m.from}>
                        <strong>
                          {fmt(m.from, { month: 'long' })} ·{' '}
                          {m.amount ? m.amount + ' ' + g.unit : 'Preparation'}
                        </strong>
                        <p>{m.milestone}</p>
                        <input
                          aria-label={'Task for ' + fmt(m.from, { month: 'long' })}
                          value={m.action}
                          maxLength={160}
                          onChange={(e) =>
                            change(i, {
                              months: g.months.map((phase, n) =>
                                n === j ? { ...phase, action: e.target.value } : phase,
                              ),
                            })
                          }
                        />
                        <small>{m.dates.map((d) => fmt(d)).join(' · ') || 'No available dates'}</small>
                      </div>
                    ))}
                  </details>
                </fieldset>
              </section>
            )
          })}
          {cloud && (
            <details className="changePlan">
              <summary>Ask AI to adjust the plan</summary>
              <textarea
                disabled={busy}
                value={message}
                maxLength={30000}
                placeholder="I only have three evenings a week."
                onChange={(e) => setMessage(e.target.value)}
              />
              <TargetsReview
                text={message}
                finish={(remaining, patch) => {
                  setMessage(remaining)
                  setError('')
                  if (!remaining && !draft.length) {
                    update({
                      name: name.trim() || prefs.name,
                      setup: true,
                      themePending: !prefs.setup,
                      ...patch,
                    })
                    close()
                    go('Dashboard')
                  } else update(patch)
                }}
              />
              <Dictate onListening={setListening} disabled={busy} onText={append} />
              <Button disabled={busy || !valid || !message.trim()} onClick={() => generate(true)}>
                {waiting ? 'Revising…' : 'Revise plan'}
              </Button>
            </details>
          )}
          {!valid && <p role="alert">Enter a title, a positive whole number, a unit and a daily task.</p>}
          <Button disabled={busy || !valid} onClick={save}>
            Save plan <ArrowRight />
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  )
}
