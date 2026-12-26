import { Daily } from './Day'
import { MealHint } from './Meals'
import { practiceTask } from '@/lib/practice'
import { arrange, dashboardOrder } from '@/lib/targets'
import { LateGroup, ReviewLink } from './Review'
import { LeetCodeTile } from './LeetCode'
import { TargetLabel } from './TargetsReview'
import { ReadingTile } from './Books'
import { TaskCapture } from './TaskCapture'
import { Settings2, Undo2, Trash2 as Bin } from 'lucide-react'
import { type CSSProperties, useId, useState } from 'react'
import {
  Activity,
  ListChecks,
  Sparkles,
  ArrowRight,
  Dumbbell,
  Droplets,
  Salad,
  BookOpen,
  CodeXml,
  Plus,
  ArrowUpRight,
  CheckSquare,
  Repeat2,
  CalendarDays,
  Target,
  Moon,
  NotebookPen,
  LockKeyhole,
  Check,
  Flag,
} from 'lucide-react'
import { useApp, Icon, Add, Empty, Meter, Ring, type Page } from './ui'
import { ActivityTile, StravaStats } from './ActivityTile'
import { isExtra, type Extra, type CardName, type Entry, type Kind, make } from '@/lib/model'
import {
  pretty,
  ratio,
  percent,
  kind,
  score,
  streak,
  completed,
  occurrences,
  goalStats,
  sum,
  duration,
} from '@/lib/engine'
import { fmt, diff, span } from '@/lib/dates'
import { NowNext } from './NowNext'
import { QuickLog } from './QuickLog'
import { AnnualDashboard } from './AnnualDashboard'
import { annualGoals } from '@/lib/annual'
import { WeekStrip } from './WeekStrip'
import { Insight } from './Insight'
export function Glass({ value, target }: { value: number; target?: number }) {
  const id = useId(),
    level = Math.min(1, value / (target || Math.max(2000, value + 250)))
  return (
    <svg
      className={'glass ' + (target && value >= target ? 'reached' : '')}
      viewBox="0 0 108 114"
      aria-label={pretty(value) + ' ml'}
    >
      <defs>
        <linearGradient id={id + 'g'}>
          <stop stopColor="#c6ecff" stopOpacity=".68" />
          <stop offset=".14" stopColor="#82ceff" stopOpacity=".22" />
          <stop offset=".5" stopColor="#3e84f8" stopOpacity=".15" />
          <stop offset=".89" stopColor="#a0d1ff" stopOpacity=".34" />
          <stop offset="1" stopColor="#5584d9" stopOpacity=".72" />
        </linearGradient>
        <linearGradient id={id + 'w'} x2=".4" y2="1">
          <stop stopColor="#79eeff" />
          <stop offset=".55" stopColor="#3f9fff" />
          <stop offset="1" stopColor="#1558c8" />
        </linearGradient>
        <clipPath id={id}>
          <path d="M14 16Q52 24 84 16L77 94Q73 110 27 100Q20 98 20 91Z" />
        </clipPath>
      </defs>
      <path
        d="M82 33 Q106 26 100 50 Q99 77 80 73"
        stroke="#8cbeef"
        strokeOpacity=".65"
        strokeWidth="6"
        fill="none"
      />
      <path
        d="M12 13L19 94Q20 107 53 107Q78 106 79 95L86 13Z"
        fill={'url(#' + id + 'g)'}
        stroke="#90c3ee"
        strokeWidth="1.5"
      />
      <g clipPath={'url(#' + id + ')'}>
        <g style={{ transform: 'translateY(' + (108 - level * 86) + 'px)', transition: 'transform .8s' }}>
          <path
            className="wave"
            d="M-80 0q20 -9 40 0t40 0t40 0t40 0t40 0t40 0t40 0v112h-280z"
            fill={'url(#' + id + 'w)'}
          />
        </g>
      </g>
      <ellipse
        cx="49"
        cy="13"
        rx="37"
        ry="8"
        stroke="#b4dcff"
        strokeWidth="2.4"
        fill="#5588dd"
        fillOpacity=".3"
      />
      <path
        d="M20 26l5 64q1 8 15 9M78 24l-5 61"
        stroke="#dfedff"
        opacity=".7"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      {[36, 48, 60, 72, 84].map((y, i) => (
        <path
          key={y}
          d={'M' + (32 + i) + ' ' + y + 'h' + (i % 2 ? 7 : 13)}
          stroke="#badfff"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ))}
    </svg>
  )
}
export function TaskRow({ r, showDate = false }: { r: Entry; showDate?: boolean }) {
  const { rows, toggle, show, remove, save } = useApp()
  const done = !!completed(rows, r)
  return (
    <div className={'todo ' + (done ? 'done' : '')}>
      <button
        aria-label={(done ? 'Reopen ' : 'Complete ') + r.title}
        className="tick"
        onClick={() => toggle(r)}
      >
        {done && <Check size={14} />}
      </button>
      <button onClick={() => show({ view: 'edit', item: rows.find((x) => x.id === r.id) })}>{r.title}</button>
      {r.kind === 'task' && (
        <button
          className="flagTask"
          aria-pressed={r.priority === 'High'}
          aria-label={'Pin ' + r.title}
          onClick={() => {
            const original = rows.find((x) => x.id === r.id)
            if (original) save({ ...original, priority: r.priority === 'High' ? 'Medium' : 'High' })
          }}
        >
          <Flag size={14} />
        </button>
      )}
      {showDate && <small>{fmt(r.day)}</small>}
      <button
        aria-label={'Delete ' + r.title}
        style={{ marginLeft: 'auto', flex: 'none' }}
        onClick={() => {
          const original = rows.find((x) => x.id === r.id)
          if (
            original &&
            confirm(
              original.repeat && original.repeat !== 'Once'
                ? 'Delete this whole series and its checkoffs?'
                : 'Delete this? You can restore it in Settings.',
            )
          )
            remove(original)
        }}
      >
        <Bin size={15} />
      </button>
    </div>
  )
}
const config: Record<Exclude<CardName, Extra>, [typeof Activity, Page, string, Kind?]> = {
  'Daily progress': [Activity, 'Analytics', '#90b7ff'],
  'Top priorities': [ListChecks, 'Tasks & Habits', '#b499ff', 'task'],
  'AI insights': [Sparkles, 'AI Assistant', '#c7a5ff'],
  'Gym & Fitness': [Dumbbell, 'Gym & Fitness', '#b490ff', 'workout'],
  'Water intake': [Droplets, 'Water intake', '#6ac8ff', 'water'],
  Nutrition: [Salad, 'Diet & Nutrition', '#81d4a1', 'meal'],
  Study: [CodeXml, 'Study', '#ffc285', 'study'],
  Tasks: [CheckSquare, 'Tasks & Habits', '#8ab4f8', 'task'],
  Habits: [Repeat2, 'Tasks & Habits', '#78dbc4', 'habit'],
  Schedule: [CalendarDays, 'Calendar', '#edacff', 'event'],
  'Yearly goals': [Target, 'Goals', '#83b7ff', 'goal'],
  Sleep: [Moon, 'Sleep', '#ac9ffe', 'sleep'],
  Journal: [NotebookPen, 'Journal', '#ffbf8e', 'journal'],
  Books: [BookOpen, 'Books', '#bbaaff'],
  Finance: [LockKeyhole, 'Finance', '#92a1be'],
}

function JournalCapture() {
  const { day, time, save, message } = useApp()
  const [value, set] = useState('')
  return (
    <form
      className="capture"
      onClick={(e) => e.stopPropagation()}
      onSubmit={(e) => {
        e.preventDefault()
        if (!value.trim()) return
        save(make('journal', day, { note: value, title: value.trim().split('\n')[0].slice(0, 54), time }))
        set('')
        message('Reflection saved')
      }}
    >
      <textarea
        maxLength={1000}
        aria-label="Daily reflection"
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder="What made today worth remembering?"
      />
      <div>
        <small>One line a day</small>
        <button disabled={!value.trim()}>
          Save note <ArrowRight size={14} />
        </button>
      </div>
    </form>
  )
}

function WaterTile() {
  const { rows, day, time, prefs, save, remove, message, go, update, period } = useApp()
  const selected = rows.filter((r) => r.day === day)
  const [open, expand] = useState(false)
  const logs = kind(selected, 'water').sort((a, b) => b.created.localeCompare(a.created))
  const total = sum(logs)
  const target = prefs.water
  const met = target && total >= target
  function log() {
    save(make('water', day, { amount: 250, time }))
    message('Added 250 ml')
  }
  return (
    <section
      data-card="Water intake"
      className={'panel tile compact tapCard waterCard' + (met ? ' goalMet' : '')}
    >
      {period !== 'Today' && <small>{fmt(day)} · Daily log</small>}
      <TargetLabel card="Water intake" />
      <div className="sectionTitle">
        <h3>
          <button onClick={log}>
            <Droplets />
            Water intake
          </button>
        </h3>
        <button
          className="tapOption"
          aria-label="Water settings"
          aria-expanded={open}
          onClick={() => expand(!open)}
        >
          <Settings2 size={17} />
        </button>
      </div>
      {open ? (
        <form
          className="waterSettings"
          onSubmit={(e) => {
            e.preventDefault()
            const amount = Number(new FormData(e.currentTarget).get('target'))
            update({ water: amount || undefined })
            expand(false)
          }}
        >
          <label>
            Daily goal (ml)
            <input
              name="target"
              type="number"
              min="1"
              max="10000000000"
              defaultValue={target}
              placeholder="No goal"
            />
          </label>
          <button className="tileAction">Save goal</button>
          <button type="button" className="link" onClick={() => go('Water intake')}>
            History & custom amounts
          </button>
        </form>
      ) : (
        <>
          <button className="tapSurface" aria-label="Log 250 ml of water" onClick={log}>
            <span className="metricBody">
              <span>
                <strong key={total}>{pretty(total)}</strong> ml
                <small>{target ? 'of ' + pretty(target) + ' ml' : 'No goal set'}</small>
              </span>
              <Glass value={total} target={target} />
            </span>
            <span className="tileAction">+250 ml</span>
          </button>
          <div className="tapFooter">
            {met ? (
              <small className="met">
                <Check size={14} />
                {total === target ? 'Goal met' : pretty(total - target!) + ' ml over goal'}
              </small>
            ) : !target ? (
              <button className="tapOption" onClick={() => expand(true)}>
                Set goal
              </button>
            ) : (
              <small>{pretty(target - total)} ml left</small>
            )}
            {logs.length > 0 && (
              <button className="tapOption" aria-label="Undo last water log" onClick={() => remove(logs[0])}>
                <Undo2 size={14} />
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}

function SleepSlider({ logs }: { logs: Entry[] }) {
  const { day, time, save, message, go } = useApp()
  const last = logs[0]
  const [hours, setHours] = useState(Math.min(10, last?.amount ?? 8))
  if ((last?.amount ?? 0) > 10)
    return (
      <button className="link" onClick={() => go('Sleep')}>
        {pretty(sum(logs))} h · Edit logs
      </button>
    )
  return (
    <form
      className="sleepSlider"
      onClick={(e) => e.stopPropagation()}
      onSubmit={(e) => {
        e.preventDefault()
        save(last ? { ...last, amount: hours } : make('sleep', day, { amount: hours, time }))
        message('Sleep saved')
      }}
    >
      {logs.length > 1 && (
        <button type="button" onClick={() => go('Sleep')}>
          {pretty(sum(logs))} h total · Latest entry
        </button>
      )}
      <output>{duration(Math.round(hours * 60))}</output>
      <input
        type="range"
        style={{ '--filled': ((hours - 0.25) / 9.75) * 100 + '%' } as CSSProperties}
        aria-label="Hours slept"
        aria-valuetext={duration(Math.round(hours * 60))}
        min=".25"
        max="10"
        step=".25"
        value={hours}
        onChange={(e) => setHours(+e.target.value)}
      />
      <button disabled={hours === last?.amount}>
        {!last ? 'Log sleep' : hours === last.amount ? 'Saved ✓' : 'Update'}
      </button>
    </form>
  )
}

function MealScale({ meals }: { meals: Entry[] }) {
  const { prefs, range, show } = useApp()
  const count = diff(...range) + 1
  return (
    <button
      className="mealScale"
      aria-label="Set calorie and protein targets"
      onClick={() => show({ view: 'targets' })}
    >
      {(['calories', 'protein'] as const).map((key) => {
        const target = (prefs[key] || 0) * count
        const value = sum(meals, (r) => (r[key] || 0) * (r.servings || 1))
        return (
          <span key={key}>
            <span>
              <b key={value}>{meals.some((r) => r[key] != null) ? pretty(value) : '—'}</b>
              {target > 0 && ' / ' + pretty(target)} {key === 'calories' ? 'kcal' : 'g protein'}
            </span>
            <i>
              <em style={{ width: (ratio(value, target) || 0) + '%' }} />
            </i>
          </span>
        )
      })}
      {!prefs.calories && !prefs.protein && <small>Set targets</small>}
    </button>
  )
}

export function Dashboard() {
  const { prefs, show, period, day, rows, range, today } = useApp()
  if (period === 'Yearly') return <AnnualDashboard key={day.slice(0, 4)} />
  const tasks = occurrences(
    rows.filter(
      (r) => r.kind === 'task' || r.kind === 'habit' || (r.kind === 'event' && r.category === 'Task'),
    ),
    range,
  )
  const visible = dashboardOrder(prefs).filter((card) => !prefs.hidden.includes(card))
  const taskIndex = visible.indexOf('Tasks')
  const priorityIndex = visible.indexOf('Top priorities')
  const stackTasks = taskIndex >= 0 && priorityIndex >= 0 && Math.abs(taskIndex - priorityIndex) === 1
  const stackStart = Math.min(taskIndex, priorityIndex)
  return (
    <div className="stack">
      {period === 'Today' && day === today && prefs.setup && !prefs.themePending && <Daily key={today} />}
      <div className="bento packed">
        {visible.map((c, index) => {
          if (stackTasks && index === stackStart)
            return (
              <div key="taskStack" className="taskStack">
                <Tile name={c} tasks={tasks} />
                <Tile name={visible[index + 1]} tasks={tasks} />
              </div>
            )
          if (stackTasks && index === stackStart + 1) return null
          if (c === 'Books') return <ReadingTile key={c} />
          if (c === 'Water intake') return <WaterTile key={c + day} />
          return <Tile key={c} name={c} tasks={tasks} />
        })}
        {!visible.length && (
          <button className="panel col-span-full" onClick={() => show({ view: 'customize' })}>
            Choose dashboard cards
          </button>
        )}
      </div>
      <NowNext />
      <ReviewLink />
    </div>
  )
}
function FocusSlot({ day }: { day: string }) {
  const { rows, today, time, edit, go } = useApp()
  const [length, setLength] = useState(25)
  const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3))
  const busy = occurrences(
    rows.filter((r) => r.time && ['task', 'event', 'habit', 'study', 'workout', 'academic'].includes(r.kind)),
    [day, day],
  )
    .map((r) => ({ start: minutes(r.time!), duration: r.amount || 30 }))
    .sort((a, b) => a.start - b.start)
  let start = day === today ? Math.ceil(minutes(time) / 5) * 5 : 9 * 60
  for (const block of busy) {
    if (start + length <= block.start) break
    start = Math.max(start, Math.ceil((block.start + block.duration) / 5) * 5)
  }
  if (day < today || start + length > 1440)
    return (
      <button className="link" onClick={() => go('Calendar')}>
        View calendar <ArrowUpRight size={15} />
      </button>
    )
  const clock = String(Math.floor(start / 60)).padStart(2, '0') + ':' + String(start % 60).padStart(2, '0')
  return (
    <div className="focusSlot">
      <small>
        Open at {clock} · {fmt(day)}
      </small>
      <div className="tabs" aria-label="Focus duration">
        {[15, 25, 50].map((n) => (
          <button key={n} aria-pressed={length === n} onClick={() => setLength(n)}>
            {n} min
          </button>
        ))}
      </div>
      <button
        className="link"
        onClick={() => edit('event', { day, time: clock, title: 'Focus time', amount: length })}
      >
        <Plus size={15} /> Plan focus time
      </button>
    </div>
  )
}
function Tile({ name, tasks }: { name: CardName; tasks: Entry[] }) {
  const { go, rows, selected, period, day, range, prefs, today, edit, show, update } = useApp()
  if (name === 'LeetCode') return <LeetCodeTile />
  if (isExtra(name)) return <ActivityTile key={name + day + period} name={name} />
  const [I, page, color, k] = config[name],
    compact = ['workout', 'meal', 'study'].includes(k || '')
  const single = period === 'Today'
  const list = k ? kind(selected, k) : []
  const title = name === 'Daily progress' && !single ? 'Period progress' : name
  const focus = day > today ? today : day
  const dueTasks =
    name === 'Tasks' || name === 'Top priorities'
      ? tasks.filter((r) => r.kind !== 'habit').sort((a, b) => a.day.localeCompare(b.day))
      : []
  const priorities = dueTasks.filter((r) => r.priority === 'High')
  const quiet =
    (name === 'Tasks' && !dueTasks.length) ||
    (name === 'Top priorities' && !priorities.length) ||
    (k === 'workout' && !list.length)
  function content() {
    if (name === 'Daily progress') {
      if (single) return <WeekStrip />
      const data = score(rows, prefs, [range[0], range[1] < today ? range[1] : today]),
        run = streak(rows, focus)
      const [start, end] = span(day, 'Monthly')
      return (
        <>
          <div className="dateFeature">
            <div>
              <strong>
                {fmt(day, { month: 'short' }).toUpperCase()} <em>{day.slice(-2)}</em>
              </strong>
              <p>
                {fmt(day, { weekday: 'long' })} ·{' '}
                {run.current ? run.current + ' day streak' : 'Start your streak'}
              </p>
            </div>
            <Ring value={data.value} />
          </div>
          <div className="monthLine">
            <span>
              Day {+day.slice(-2)} of {+end.slice(-2)}
            </span>
            <span>{fmt(day, { month: 'long', year: 'numeric' })}</span>
          </div>
          <Meter value={((diff(start, day) + 1) * 100) / (diff(start, end) + 1)} />
        </>
      )
    }
    if (name === 'Journal')
      return (
        <>
          {list.length > 0 && <p className="truncate">{list[0].note}</p>}
          <JournalCapture key={day} />
        </>
      )
    if (name === 'Sleep') {
      const nights = list.filter((r) => r.day === day).sort((a, b) => b.created.localeCompare(a.created))
      return (
        <>
          {!single && (
            <small>
              {fmt(day)}
              {list.length ? ' · ' + pretty(sum(list) / new Set(list.map((r) => r.day)).size) + ' h avg' : ''}
            </small>
          )}
          <SleepSlider key={day + nights[0]?.id} logs={nights} />
        </>
      )
    }
    if (name === 'AI insights') return <Insight />
    if (name === 'Top priorities')
      return priorities.slice(0, 3).map((r) => <TaskRow key={r.id + r.day} r={r} showDate={!single} />)
    if (name === 'Tasks')
      return (
        <>
          <LateGroup />
          {prefs.hidden.includes('LeetCode') &&
            dueTasks.some((r) => practiceTask(r) && !completed(rows, r)) && (
              <button className="link" onClick={() => update(arrange(prefs, ['LeetCode']))}>
                Show LeetCode practice picks
              </button>
            )}
          {dueTasks.slice(0, 4).map((r) => (
            <TaskRow key={r.id + r.day} r={r} showDate={!single} />
          ))}
          {dueTasks.length > 4 && (
            <button className="link" onClick={() => go(page)}>
              View all {dueTasks.length} tasks
            </button>
          )}
          <TaskCapture key={day + period} empty={!dueTasks.length} />
        </>
      )
    if (k === 'meal')
      return (
        <>
          <MealScale meals={list} />
          <QuickLog kind="meal" title="Log meal" />
        </>
      )
    if (k === 'study' || k === 'workout') {
      const workout = k === 'workout'
      return (
        <>
          <div className="metricBody" key={list.length}>
            <div>
              <strong>{!list.length ? '—' : workout ? list.length : duration(sum(list))}</strong>{' '}
              <small>
                {workout ? (list.length === 1 ? 'session' : 'sessions') : !list.length ? 'min' : ''}
              </small>
              <p>
                {workout
                  ? list.length
                    ? duration(sum(list))
                    : 'No workouts yet'
                  : list.length
                    ? new Set(list.map((r) => r.title)).size + ' subjects'
                    : 'No sessions yet'}
              </p>
            </div>
            <I className="metricIcon" />
          </div>
          <QuickLog kind={k} title={workout ? 'Log workout' : 'Log session'} />
        </>
      )
    }
    if (name === 'Habits') {
      const due = tasks.filter((r) => r.kind === k)
      return due.length ? (
        due.slice(0, 4).map((r) => <TaskRow r={r} key={r.id + r.day} showDate={!single} />)
      ) : (
        <div className="openList">
          <I />
          <p>No habits scheduled.</p>
          <button onClick={() => edit('habit')}>+ Add habit</button>
        </div>
      )
    }
    if (name === 'Schedule') {
      const upcoming = occurrences(
        rows.filter((r) => ['task', 'event', 'academic', 'habit'].includes(r.kind)),
        range,
      )
        .filter((r) => !completed(rows, r))
        .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))
      return (
        <>
          {upcoming.slice(0, 4).map((r) => (
            <div className="lineRow" key={r.id + r.day}>
              <small>
                {!single && fmt(r.day)} {r.time || 'All day'}
              </small>
              {r.title}
            </div>
          ))}
          {upcoming.length < 3 && <FocusSlot day={range[0] <= today && range[1] >= today ? today : day} />}
        </>
      )
    }
    if (name === 'Yearly goals') {
      const goals = annualGoals(rows, day)
      return goals.length ? (
        goals.slice(0, 3).map((g) => {
          const v = goalStats(g, rows, prefs, focus).pct
          return (
            <div key={g.id}>
              <div className="lineRow">
                {g.title}
                <b>{percent(v)}</b>
              </div>
              <Meter value={v} />
            </div>
          )
        })
      ) : (
        <Empty>Set a goal for your year.</Empty>
      )
    }
    if (name === 'Finance')
      return (
        <div className="private">
          <b>••••••</b>
          <p>Open Finance to view</p>
        </div>
      )
    return null
  }
  return (
    <section
      data-card={name}
      className={
        'panel tile ' +
        (quiet ? 'quiet ' : '') +
        (compact ? 'compact ' : '') +
        (name === 'AI insights' ? 'insight' : '')
      }
      style={{ '--tint': color } as CSSProperties}
      onClick={(e) => {
        if (!(e.target as Element).closest('button,a,input,textarea,select,form,label,summary,details'))
          go(page)
      }}
    >
      <div className="sectionTitle">
        <h3>
          <button onClick={() => go(page)}>
            <I />
            {title}
          </button>
        </h3>
        {name === 'Yearly goals' ? (
          <Icon label="Add goal" onClick={() => show({ view: 'setup' })}>
            <Plus />
          </Icon>
        ) : name === 'Tasks' ? (
          <button className="link" onClick={() => go(page)}>
            Plan tasks <ArrowUpRight size={14} />
          </button>
        ) : name === 'Top priorities' && !priorities.length ? (
          <small className="priorityHint">Flag a task</small>
        ) : k && !compact && !['Top priorities', 'Sleep', 'Journal'].includes(name) ? (
          <Add k={k} />
        ) : (
          <Icon label={'Open ' + page} onClick={() => go(page)}>
            <ArrowUpRight />
          </Icon>
        )}
      </div>
      <TargetLabel card={name} />
      {k === 'workout' && <StravaStats logs={list} />}
      {content()}
      {name === 'Nutrition' && single && day === today && <MealHint />}
    </section>
  )
}
