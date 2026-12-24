import { Trash2 as Bin } from 'lucide-react'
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
import { type CardName, type Entry, type Kind, make } from '@/lib/model'
import {
  pretty,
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
import { fmt, diff, add, span } from '@/lib/dates'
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
  const { rows, toggle, show, remove } = useApp()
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
      {r.priority === 'High' && <Flag size={14} color="#fea590" />}
      {showDate && <small>{fmt(r.day)}</small>}
      <button
        aria-label={'Delete ' + r.title}
        style={{ marginLeft: 'auto', flex: 'none' }}
        onClick={() => {
          const original = rows.find((x) => x.id === r.id)
          if (original && confirm('Delete this? You can restore it in Settings.')) remove(original)
        }}
      >
        <Bin size={15} />
      </button>
    </div>
  )
}
const config: Record<CardName, [typeof Activity, Page, string, Kind?]> = {
  'Daily progress': [Activity, 'Analytics', '#90b7ff'],
  'Top priorities': [ListChecks, 'Tasks & Habits', '#b499ff', 'task'],
  'AI insights': [Sparkles, 'AI Assistant', '#c7a5ff'],
  'Gym & Fitness': [Dumbbell, 'Gym & Fitness', '#b490ff', 'workout'],
  'Water intake': [Droplets, 'Water intake', '#6ac8ff', 'water'],
  Nutrition: [Salad, 'Diet & Nutrition', '#81d4a1', 'meal'],
  Study: [BookOpen, 'Study', '#ffc285', 'study'],
  Tasks: [CheckSquare, 'Tasks & Habits', '#8ab4f8', 'task'],
  Habits: [Repeat2, 'Tasks & Habits', '#78dbc4', 'habit'],
  Schedule: [CalendarDays, 'Calendar', '#edacff', 'event'],
  'Yearly goals': [Target, 'Goals', '#83b7ff', 'goal'],
  Sleep: [Moon, 'Sleep', '#ac9ffe', 'sleep'],
  Journal: [NotebookPen, 'Journal', '#ffbf8e', 'journal'],
  'Quick capture': [NotebookPen, 'Tasks & Habits', '#9abfff'],
  Finance: [LockKeyhole, 'Finance', '#92a1be'],
}

function Capture({ journal = false }: { journal?: boolean }) {
  const { day, time, save, message } = useApp()
  const [value, set] = useState('')
  const lines = value
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)
  return (
    <form
      className="capture"
      onClick={(e) => e.stopPropagation()}
      onSubmit={(e) => {
        e.preventDefault()
        if (!lines.length) return
        if (journal) save(make('journal', day, { note: value, title: lines[0].slice(0, 54), time }))
        else
          save(
            ...lines.map((title) => make('task', day, { title, time, priority: 'Medium', repeat: 'Once' })),
          )
        set('')
        message(
          journal ? 'Reflection saved' : 'Added ' + lines.length + (lines.length === 1 ? ' task' : ' tasks'),
        )
      }}
    >
      <textarea
        maxLength={1000}
        aria-label={journal ? 'Daily reflection' : 'Quick capture'}
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder={journal ? 'What made today worth remembering?' : 'What’s on your mind?'}
      />
      <div>
        <small>{journal ? 'One line a day' : 'One task per line'}</small>
        <button disabled={!lines.length}>
          {journal ? 'Save note' : 'Add tasks'} <ArrowRight size={14} />
        </button>
      </div>
    </form>
  )
}
export function Dashboard() {
  const { prefs, show, period, day } = useApp()
  if (period === 'Yearly') return <AnnualDashboard key={day.slice(0, 4)} />
  const visible = prefs.order.filter((c) => !prefs.hidden.includes(c))
  return (
    <div className="bento">
      {visible.map((c) => (
        <Tile key={c} name={c} />
      ))}
      {!visible.length && (
        <button className="panel col-span-full" onClick={() => show({ view: 'customize' })}>
          Choose dashboard cards
        </button>
      )}
    </div>
  )
}
function Tile({ name }: { name: CardName }) {
  const { go, rows, selected, period, day, range, prefs, today, edit, save, time, message } = useApp()
  const [I, page, color, k] = config[name],
    compact = ['workout', 'water', 'meal', 'study'].includes(k || '')
  const single = period === 'Today'
  const list = k ? kind(selected, k) : []
  const tasks = occurrences(
    rows.filter((r) => r.kind === 'task' || r.kind === 'habit'),
    range,
  )
  const title = name === 'Daily progress' && !single ? 'Period progress' : name
  const focus = day > today ? today : day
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
    if (name === 'Quick capture') return <Capture key={day} />
    if (name === 'Journal')
      return (
        <>
          {list.length > 0 && <p className="truncate">{list[0].note}</p>}
          <Capture journal key={day} />
        </>
      )
    if (name === 'Sleep') {
      const week = Array.from({ length: 7 }, (_, i) => add(day, i - 6))
      const logs = kind(rows, 'sleep')
      return (
        <>
          <div className="sleepNum">
            {list.length ? pretty(sum(list) / new Set(list.map((r) => r.day)).size) : '—'}{' '}
            <small>{single ? 'h' : 'h / night'}</small>
            <button onClick={() => edit('sleep')}>+ Log sleep</button>
          </div>
          <div className="nightBars">
            {week.map((d) => {
              const n = sum(logs.filter((r) => r.day === d))
              return (
                <div key={d} title={d + ' · ' + (n ? n + ' h' : 'Unlogged')}>
                  <i>
                    <b style={{ height: Math.min(n * 10, 100) + '%' }} />
                  </i>
                  {fmt(d, { weekday: 'narrow' })}
                </div>
              )
            })}
          </div>
        </>
      )
    }
    if (name === 'AI insights') return <Insight />
    if (name === 'Top priorities') {
      const due = tasks.filter((r) => r.kind === 'task' && r.priority === 'High')
      return due.length ? (
        due.slice(0, 3).map((r) => <TaskRow key={r.id + r.day} r={r} showDate={!single} />)
      ) : (
        <div className="priorityLines">
          {['Add a priority', 'Second priority', 'Third priority'].map((t, i) => (
            <button key={t} onClick={() => edit('task', { priority: 'High' })}>
              <i />
              {i === 0 ? t : <span>{t}</span>}
            </button>
          ))}
        </div>
      )
    }
    if (compact && k) {
      const water = k === 'water',
        meal = k === 'meal',
        total = sum(list),
        kcals = sum(list, (r) => (r.calories || 0) * (r.servings || 1)),
        protein = sum(list, (r) => (r.protein || 0) * (r.servings || 1)),
        count = diff(...range) + 1
      const value = water
        ? pretty(total)
        : meal
          ? pretty(kcals)
          : k === 'workout'
            ? list.length
            : duration(total)
      const unit = water
        ? 'ml'
        : meal
          ? 'kcal'
          : k === 'workout'
            ? list.length === 1
              ? 'session'
              : 'sessions'
            : ''
      const caption = water
        ? prefs.water
          ? 'of ' + pretty(prefs.water * count) + ' ml'
          : 'Set a target'
        : meal
          ? list.length
            ? pretty(protein) + ' g protein'
            : 'No meals logged'
          : k === 'workout'
            ? list.length
              ? duration(total)
              : 'No workouts yet'
            : list.length
              ? new Set(list.map((x) => x.title)).size + ' subjects'
              : 'No sessions yet'
      return (
        <>
          <div className="metricBody">
            <div>
              <strong>{list.length ? value : '—'}</strong>{' '}
              <small>{list.length || k !== 'study' ? unit : 'min'}</small>
              <p>{caption}</p>
            </div>
            {water ? (
              <Glass value={total} target={(prefs.water || 0) * count} />
            ) : k === 'study' ? (
              <span className="metricIcon studyBook" aria-hidden="true">
                <BookOpen />
                <svg viewBox="0 0 24 24" className="turningPage">
                  <path d="M12 7 Q14 2 21 2 L21 17 Q14 17 12 21 Z" />
                </svg>
              </span>
            ) : (
              <I className="metricIcon" />
            )}
          </div>
          <button
            className="tileAction"
            onClick={() => {
              if (water) {
                save(make('water', day, { amount: 250, time }))
                message('Added 250 ml of water')
              } else edit(k)
            }}
          >
            <Plus size={15} />
            {water ? '250 ml' : meal ? 'Log meal' : k === 'study' ? 'Log session' : 'Log workout'}
          </button>
        </>
      )
    }
    if (name === 'Tasks' || name === 'Habits') {
      const due = tasks.filter((r) => r.kind === k)
      return due.length ? (
        due.slice(0, 4).map((r) => <TaskRow r={r} key={r.id + r.day} showDate={!single} />)
      ) : (
        <div className="openList">
          <I />
          <p>{name === 'Tasks' ? 'No tasks due.' : 'No habits scheduled.'}</p>
          <button onClick={() => edit(name === 'Tasks' ? 'task' : 'habit')}>
            + Add {name === 'Tasks' ? 'task' : 'habit'}
          </button>
        </div>
      )
    }
    if (name === 'Schedule') {
      const upcoming = occurrences(
        rows.filter((r) => ['task', 'event', 'academic', 'habit'].includes(r.kind) && !completed(rows, r)),
        range,
      ).sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))
      return upcoming.length ? (
        upcoming.slice(0, 4).map((r) => (
          <div className="lineRow" key={r.id + r.day}>
            <small>
              {!single && fmt(r.day)} {r.time || 'All day'}
            </small>
            {r.title}
          </div>
        ))
      ) : (
        <Empty>Nothing scheduled.</Empty>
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
      className={'panel tile ' + (compact ? 'compact ' : '') + (name === 'AI insights' ? 'insight' : '')}
      style={{ '--tint': color } as CSSProperties}
      onClick={(e) => {
        if (!(e.target as Element).closest('button,a,input')) go(page)
      }}
    >
      <div className="sectionTitle">
        <h3>
          <button onClick={() => go(page)}>
            <I />
            {title}
          </button>
        </h3>
        {k && !compact ? (
          <Add k={k} fields={name === 'Top priorities' ? { priority: 'High' } : undefined} />
        ) : (
          <Icon label={'Open ' + page} onClick={() => go(page)}>
            <ArrowUpRight />
          </Icon>
        )}
      </div>
      {content()}
    </section>
  )
}
