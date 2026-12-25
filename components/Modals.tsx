import { WeeklyReview } from './Review'
import { LeetCodeDialog } from './LeetCode'
import { useState } from 'react'
import {
  SquareCheckBig,
  Dumbbell,
  Salad,
  BookOpen,
  CodeXml,
  Droplets,
  Repeat2,
  CalendarDays,
  Target,
  Moon,
  NotebookPen,
  Scale,
  ChevronRight,
  Settings,
  LogOut,
  SlidersHorizontal,
} from 'lucide-react'
import { Pop, useApp, Button } from './ui'
import { type Entry, type Prefs, labels, stages } from '@/lib/model'
import { fmt, add } from '@/lib/dates'
import { yearCutoff } from '@/lib/annual'
import { goalStats, pretty, percent, occurrences, completed } from '@/lib/engine'
import { Editor, Targets } from './Editor'
import { cloud, pinHash } from '@/lib/storage'
import { LayoutPicker } from './LayoutPicker'
export default function Modals() {
  const { modal, prefs, show, go, edit, today, rows, update, unlock, message } = useApp()
  const [q, setQ] = useState(''),
    [p, setP] = useState(prefs),
    [error, setError] = useState('')
  const patch = (x: Partial<Prefs>) => setP({ ...p, ...x })
  const view = modal?.view
  if (view === 'review') return <WeeklyReview />
  if (view === 'leetcode') return <LeetCodeDialog />
  if (view === 'edit' && modal?.item) return <Editor item={modal.item} />
  if (view === 'setup' || view === 'plan') return null
  if (view === 'goalDetail' && modal?.item) return <GoalDetail g={modal.item} />
  if (view === 'menu')
    return (
      <Pop title={prefs.name}>
        <div className="stack">
          <p>{cloud ? 'Signed in • Supabase' : 'Private device workspace'}</p>
          <Button variant="secondary" onClick={() => go('Settings')}>
            <Settings />
            Settings
          </Button>
          <Button variant="secondary" onClick={() => show({ view: 'customize' })}>
            <SlidersHorizontal />
            Customize dashboard
          </Button>
          {cloud && (
            <Button variant="danger" onClick={() => cloud!.auth.signOut()}>
              <LogOut />
              Sign out
            </Button>
          )}
        </div>
      </Pop>
    )
  if (view === 'quick')
    return (
      <Pop title="Quick add">
        <div className="picker">
          {(
            [
              ['task', SquareCheckBig],
              ['habit', Repeat2],
              ['workout', Dumbbell],
              ['water', Droplets],
              ['meal', Salad],
              ['study', CodeXml],
              ['book', BookOpen],
              ['event', CalendarDays],
              ['goal', Target],
              ['sleep', Moon],
              ['journal', NotebookPen],
              ['body', Scale],
              ['academic', CodeXml],
            ] as const
          ).map(([k, I]) => (
            <button key={k} onClick={() => (k === 'goal' ? show({ view: 'setup' }) : edit(k))}>
              <I />
              {labels[k]}
            </button>
          ))}
        </div>
      </Pop>
    )
  if (view === 'search' || view === 'alerts') {
    const alerts = view === 'alerts'
    const results = alerts
      ? occurrences(
          rows.filter((r) => ['task', 'habit', 'event', 'academic'].includes(r.kind)),
          [today, add(today, 6)],
        )
          .filter((r) => !completed(rows, r))
          .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))
      : rows.filter(
          (r) =>
            r.kind !== 'check' &&
            r.kind !== 'reading' &&
            [
              r.title,
              r.note,
              r.tags,
              r.category,
              labels[r.kind],
              r.exercises?.map((e) => e.name + ' ' + e.muscle).join(' '),
            ]
              .join(' ')
              .toLowerCase()
              .includes(q.toLowerCase()),
        )
    return (
      <Pop title={alerts ? 'Next seven days' : 'Search your space'}>
        <div className="stack">
          {!alerts && (
            <input
              autoFocus
              placeholder="Goals, exercises, meals, tasks, study…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          )}
          {!results.length && <p>{alerts ? 'No upcoming activities.' : 'No matching records.'}</p>}
          {results.slice(0, 100).map((r) => (
            <button
              className="listLink"
              key={r.id + r.day}
              onClick={() =>
                show({
                  view: r.kind === 'goal' ? 'goalDetail' : 'edit',
                  item: rows.find((x) => x.id === r.id),
                })
              }
            >
              <div>
                {r.title}
                <small>
                  {labels[r.kind]} · {fmt(r.day)} {r.time}
                </small>
              </div>
              <ChevronRight />
            </button>
          ))}
          {alerts && (
            <Button variant="secondary" onClick={() => go('Settings')}>
              Notification preferences
            </Button>
          )}
        </div>
      </Pop>
    )
  }
  if (view === 'pin')
    return (
      <Pop title={prefs.pin ? 'Change finance PIN' : 'Set finance PIN'}>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!/^\d{4,12}$/.test(q)) return setError('Enter 4–12 digits.')
            update({ pin: await pinHash(q) })
            unlock(true)
            show(null)
          }}
        >
          <p>Screen lock only. Records and exported backups remain readable outside this app.</p>
          <input
            type="password"
            placeholder="New PIN"
            inputMode="numeric"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {error && <p>{error}</p>}
          <Button type="submit">Save PIN</Button>
          {prefs.pin && (
            <Button
              variant="danger"
              onClick={() => {
                update({ pin: undefined })
                show(null)
              }}
            >
              Remove PIN
            </Button>
          )}
        </form>
      </Pop>
    )
  return (
    <Pop title={view === 'customize' ? 'Customize dashboard' : 'Daily targets'}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          update(p)
          show(null)
          message('Preferences saved')
        }}
      >
        {view === 'customize' ? <LayoutPicker p={p} patch={patch} /> : <Targets draft={p} set={patch} />}
        <Button className={view === 'customize' ? 'layoutSave' : undefined} type="submit">
          Save changes
        </Button>
      </form>
    </Pop>
  )
}
function GoalDetail({ g }: { g: Entry }) {
  const { rows, prefs, today, day, edit, show, period } = useApp()
  const stats = goalStats(
    g,
    rows,
    prefs,
    period === 'Yearly' ? yearCutoff(day, today) : day < today ? day : today,
  )
  const level = stages.indexOf(g.tags || stages[0])
  return (
    <Pop title={g.title}>
      <div className="stack">
        <p>
          {g.tags || stages[0]} · {g.category} · {stats.status}
        </p>
        <h2>
          {pretty(stats.done)} / {pretty(stats.target)} · {percent(stats.pct)}
        </h2>
        <p>
          {pretty(stats.remaining)} remaining · {stats.remainingDays} days ({pretty(stats.weeks)} weeks) ·{' '}
          {stats.available} available days
        </p>
        {stats.pace != null && <p>Arithmetic pace · {pretty(stats.pace)} per week</p>}
        {stats.remaining > 0 &&
          stats.available > 0 &&
          !['workout', 'volume', 'meal', 'sleep', 'water'].includes(g.metric!) && (
            <p>
              Next seven days · {pretty(stats.nextShare)} units across {stats.nextWeek} available days at an
              even pace.
            </p>
          )}
        {stats.forecast != null && <p>Projected total at current pace · {stats.forecast}</p>}
        {stats.status === 'Behind' && (
          <p>
            Review the next milestone. Consider reducing its scope or extending the deadline while keeping
            your rest days.
          </p>
        )}
        {g.note && <p>{g.note}</p>}
        <div className="actions">
          <Button onClick={() => show({ view: 'edit', item: g })}>Edit goal</Button>
          {level < 5 && (
            <Button
              variant="secondary"
              onClick={() =>
                edit('goal', {
                  day: g.day,
                  parent: g.id,
                  end: g.end,
                  metric: g.metric,
                  related: g.related,
                  tags: stages[level + 1],
                })
              }
            >
              Add subgoal
            </Button>
          )}
          {g.metric === 'manual' && (
            <Button variant="secondary" onClick={() => edit('progress', { parent: g.id })}>
              Log progress
            </Button>
          )}
        </div>
        <h3>Related activities</h3>
        {stats.doneRows.length === 0 && <p>No matching logs yet.</p>}
        {stats.doneRows.map((r) => (
          <button
            className="row"
            key={r.id}
            onClick={() =>
              show({
                view: 'edit',
                item: r.kind === 'check' || r.kind === 'reading' ? rows.find((x) => x.id === r.parent) : r,
              })
            }
          >
            {fmt(r.day)} · {r.title} · {pretty(stats.value(r))}
          </button>
        ))}
      </div>
    </Pop>
  )
}
