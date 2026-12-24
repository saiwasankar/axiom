import { useState, useEffect } from 'react'
import { Pencil, Timer, Undo2, Play, Pause, RotateCcw } from 'lucide-react'
import { Head, Button, Icon, Panel, Empty, useApp } from './ui'
import { Glass } from './Dashboard'
import { Trend } from './Charts'
import { Entry, labels, make, macros } from '@/lib/model'
import { kind, volume, sum, duration, percent, ratio, pretty, chartSeries, type Range } from '@/lib/engine'
import { fmt, span, diff } from '@/lib/dates'

export function History({ list }: { list: Entry[] }) {
  const { show } = useApp()
  if (!list.length) return <Empty />
  return (
    <div className="stack">
      {list
        .slice()
        .sort((a, b) => (b.day + (b.time || '')).localeCompare(a.day + (a.time || '')))
        .map((r) => {
          const { kind: k, amount: n } = r
          const summary =
            k === 'workout'
              ? duration(n || 0) +
                ' · ' +
                pretty(volume(r)) +
                ' kg · ' +
                r.exercises
                  ?.map((x) => x.name + ' ' + x.sets + '×' + x.reps + ' @ ' + x.weight + ' kg')
                  .join(', ')
              : k === 'meal'
                ? macros
                    .filter((m) => r[m] != null)
                    .map((m) => pretty(r[m]! * (r.servings || 1)) + ' ' + m)
                    .join(' · ')
                : k === 'body'
                  ? [r.weight && r.weight + ' kg', r.waist && r.waist + ' cm waist', r.photo && 'Photo']
                      .filter(Boolean)
                      .join(' · ')
                  : k === 'water'
                    ? n + ' ml'
                    : k === 'study'
                      ? duration(n!)
                      : k === 'sleep'
                        ? n + ' h'
                        : n
                          ? pretty(n)
                          : ''
          return (
            <div key={r.id + r.day} className="row">
              <button onClick={() => show({ view: 'edit', item: r })}>
                {r.title}
                <small>
                  {fmt(r.day)} {r.time} · {r.category || labels[k]} {summary && ' · ' + summary}
                </small>
                {r.note && <small>{r.note}</small>}
              </button>
              <Icon label={'Edit ' + r.title} onClick={() => show({ view: 'edit', item: r })}>
                <Pencil />
              </Icon>
            </div>
          )
        })}
    </div>
  )
}
export function Water() {
  const { rows, selected, range, period, day, time, save, show, prefs, remove, edit } = useApp()
  const water = kind(selected, 'water'),
    total = sum(water),
    target = (prefs.water || 0) * (diff(...range) + 1)
  const week = span(day, 'Weekly')
  const yearly = period === 'Yearly'
  const loggedDays = new Set(water.map((r) => r.day)).size
  return (
    <>
      <Head title="Water intake" subtitle={fmt(day)}>
        <Button variant="outline" onClick={() => show({ view: 'targets' })}>
          Daily target
        </Button>
      </Head>
      <div className="stack">
        <div className="two">
          <Panel>
            <div className="stack items-center">
              {period === 'Today' && (
                <button
                  aria-label="Log 250 ml of water"
                  className="w-full flex justify-center waterHero"
                  onClick={() => save(make('water', day, { amount: 250, time }))}
                >
                  <Glass value={total} target={target} />
                </button>
              )}
              {yearly ? (
                <h2>{loggedDays ? pretty(total / loggedDays) + ' ml per logged day' : 'No water logged'}</h2>
              ) : (
                <h2>
                  {water.length
                    ? pretty(total) + ' ml · ' + Number((total / 1000).toFixed(3)) + ' L'
                    : 'No water logged'}
                </h2>
              )}
              <p>
                {yearly
                  ? loggedDays + ' days logged'
                  : target
                    ? 'Target ' +
                      pretty(target) +
                      ' ml · ' +
                      (water.length ? percent(ratio(total, target)) : '—')
                    : 'No target set'}
              </p>
              <div className="actions">
                {[250, 500].map((amount) => (
                  <Button key={amount} onClick={() => save(make('water', day, { amount, time }))}>
                    + {amount} ml
                  </Button>
                ))}
                <Button variant="secondary" onClick={() => edit('water')}>
                  Custom
                </Button>
              </div>
              {water.length > 0 && (
                <Button
                  variant="ghost"
                  onClick={() => remove(water.slice().sort((a, b) => b.created.localeCompare(a.created))[0])}
                >
                  <Undo2 />
                  Undo last
                </Button>
              )}
            </div>
          </Panel>
          <Panel title="Hydration · ml">
            <Trend data={chartSeries(kind(rows, 'water'), range[0] === range[1] ? week : range, sum)} />
            <small>Gaps indicate unlogged days.</small>
          </Panel>
        </div>
        <Panel title="Consumption history">
          <History list={water} />
        </Panel>
      </div>
    </>
  )
}
export function Clock({ study = false }: { study?: boolean }) {
  const { edit, message } = useApp()
  const storageKey = study ? 'p27.focus' : 'p27.rest'
  const [timer] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(storageKey) || '{}') as {
        seconds?: number
        start?: number
        acc?: number
      }
    } catch {
      return {}
    }
  })
  const [seconds, set] = useState(timer.seconds ?? (study ? 0 : 90)),
    [start, run] = useState(timer.start || 0),
    [now, tick] = useState(Date.now()),
    [acc, elapsed] = useState(timer.acc || 0)
  useEffect(() => {
    sessionStorage.setItem(storageKey, JSON.stringify({ seconds, start, acc }))
  }, [storageKey, seconds, start, acc])
  const raw = acc + (start ? Math.floor((now - start) / 1000) : 0)
  const used = seconds ? Math.min(seconds, raw) : raw
  const display = seconds ? Math.max(0, seconds - used) : used
  useEffect(() => {
    if (start) {
      const id = setInterval(() => tick(Date.now()), 300)
      return () => clearInterval(id)
    }
  }, [start])
  useEffect(() => {
    if (start && seconds && used >= seconds) {
      run(0)
      elapsed(seconds)
      message('Timer complete')
    }
  }, [used, seconds, start, message])
  function reset() {
    run(0)
    elapsed(0)
  }
  return (
    <Panel title={study ? 'Focus timer' : 'Rest timer'} action={<Timer size={18} />}>
      <div className="stack">
        <select
          aria-label="Timer mode"
          value={seconds}
          onChange={(e) => {
            set(Number(e.target.value))
            reset()
          }}
        >
          {(study ? [0, 1500, 300, 3000] : [30, 60, 90, 120, 180]).map((s) => (
            <option key={s} value={s}>
              {s === 0
                ? 'Stopwatch'
                : s === 1500
                  ? 'Pomodoro · 25 min'
                  : s === 300
                    ? 'Short break · 5 min'
                    : s >= 60
                      ? s / 60 + ' min'
                      : s + ' s'}
            </option>
          ))}
        </select>
        <h1>
          {String(Math.floor(display / 60)).padStart(2, '0')}:{String(display % 60).padStart(2, '0')}
        </h1>
        <div className="actions">
          <Button
            onClick={() => {
              if (start) {
                elapsed(used)
                run(0)
              } else {
                if (seconds && used >= seconds) elapsed(0)
                tick(Date.now())
                run(Date.now())
              }
            }}
          >
            {start ? <Pause /> : <Play />}
            {start ? 'Pause' : 'Start'}
          </Button>
          <Icon label="Reset timer" onClick={reset}>
            <RotateCcw />
          </Icon>
          {study && seconds !== 300 && used >= 60 && (
            <Button
              variant="secondary"
              onClick={() => {
                elapsed(used)
                run(0)
                edit('study', { amount: Math.floor(used / 60) })
              }}
            >
              Log time
            </Button>
          )}
        </div>
      </div>
    </Panel>
  )
}
export function periodChart(range: Range, day: string) {
  return range[0] === range[1] ? span(day, 'Weekly') : range
}
