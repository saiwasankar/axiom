import { useState } from 'react'
import { Head, Button, Panel, Empty, Add, Stats, useApp } from './ui'
import Scheduled from './Scheduled'
import { Distribution, Trend } from './Charts'
import { Entry } from '@/lib/model'
import { kind, volume, sum, duration, pretty, chartSeries } from '@/lib/engine'
import { span, between } from '@/lib/dates'
import { Clock, History, periodChart } from './Tracking'
export default function Gym() {
  const { rows, selected, range, day, go, edit } = useApp(),
    list = kind(selected, 'workout'),
    all = kind(rows, 'workout')
      .filter((x) => x.day <= range[1])
      .sort((a, b) => b.day.localeCompare(a.day) || b.created.localeCompare(a.created))
  const names = [...new Set(all.flatMap((r) => r.exercises?.map((e) => e.name) || []))]
  const [chosen, choose] = useState(''),
    exercise = names.includes(chosen) ? chosen : names[0]
  const strength = (rs: Entry[]) =>
    Math.max(...rs.flatMap((r) => r.exercises?.filter((e) => e.name === exercise).map((e) => e.weight) || []))
  const muscles: Record<string, number> = {}
  list.forEach((r) =>
    new Set(r.exercises?.map((e) => e.muscle)).forEach((m) => (muscles[m] = (muscles[m] || 0) + 1)),
  )
  const current = list
    .slice()
    .sort((a, b) => b.day.localeCompare(a.day) || b.created.localeCompare(a.created))[0]
  const previous = all.find((r) => r.title === current?.title && r.id !== current.id && r.day <= current.day)
  const count = (p: 'Weekly' | 'Monthly') =>
    new Set(all.filter((r) => between(r.day, span(day, p))).map((x) => x.day)).size || '—'
  return (
    <>
      <Head title="Gym & Fitness">
        <Button variant="outline" onClick={() => go('Calendar')}>
          Calendar
        </Button>
        <Button variant="outline" onClick={() => edit('event', { category: 'Workout' })}>
          Schedule
        </Button>
        <Add k="body" text="Measurements" />
        <Add k="workout" text="Log workout" />
      </Head>
      <div className="stack">
        <Scheduled category="Workout" />
        <div key={list.length} className="gymSummary">
          <Stats
            items={[
              ['Workouts', list.length || '—'],
              ['Volume', list.length ? pretty(sum(list, volume)) + ' kg' : '—'],
              ['Training time', list.length ? duration(sum(list)) : '—'],
              ['Active days · week', count('Weekly')],
              ['Active days · month', count('Monthly')],
            ]}
          />
        </div>
        <div className="two">
          <Panel title="Strength · heaviest set">
            {exercise ? (
              <>
                <select value={exercise} onChange={(e) => choose(e.target.value)}>
                  {names.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                <Trend
                  line
                  data={chartSeries(
                    all.filter((r) => r.exercises?.some((e) => e.name === exercise)),
                    periodChart(range, day),
                    strength,
                  )}
                />
                <p>Personal record · {strength(all)} kg</p>
              </>
            ) : (
              <Empty>Log an exercise to track strength.</Empty>
            )}
          </Panel>
          <Clock />
        </div>
        <div className="two">
          <Panel title="Muscle group frequency">
            <Distribution values={muscles} />
          </Panel>
          <Panel title="Body measurements">
            <History list={kind(selected, 'body')} />
          </Panel>
        </div>
        <Panel title="Workout history">
          {previous && (
            <p className="mb-4">
              {current.title} · {pretty(volume(current))} kg vs {pretty(volume(previous))} kg last time
            </p>
          )}
          <History list={list} />
        </Panel>
      </div>
    </>
  )
}
