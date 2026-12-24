import { between, fmt, span } from '@/lib/dates'
import { ArrowRight } from 'lucide-react'
import { useApp } from './ui'
import { useState } from 'react'
import { cloud } from '@/lib/storage'
import { requestAssistant } from '@/lib/provider'
import { kind, completed, occurrences, score, sum, percent, activity, pretty, duration } from '@/lib/engine'
export function Insight() {
  const { rows, selected, range, go, prefs, day } = useApp()
  const [ai, setAI] = useState<{ key: string; text: string }>()
  const [busy, wait] = useState(false)
  const active = selected.filter(activity)
  const water = sum(kind(active, 'water'))
  const reading = kind(active, 'reading')
  const books = new Set(reading.map((r) => r.parent))
  const pages = sum(reading)
  const study = sum(kind(active, 'study'))
  const daily = range[0] === range[1]
  const tasks = occurrences(kind(rows, 'task'), range)
    .filter((t) => !completed(rows, t))
    .sort(
      (a, b) => Number(b.priority === 'High') - Number(a.priority === 'High') || a.day.localeCompare(b.day),
    )
  function takeaway() {
    if (daily && prefs.water && water >= prefs.water) {
      const week = span(day, 'Weekly')
      const totals = new Map<string, number>()
      for (const r of kind(rows, 'water'))
        if (between(r.day, week)) totals.set(r.day, (totals.get(r.day) || 0) + r.amount!)
      const best = totals.size > 1 && water === Math.max(...totals.values())
      return (
        'Water goal met · ' +
        pretty(water) +
        ' ml' +
        (best ? ' — your highest total this week.' : ' of ' + pretty(prefs.water) + ' ml.')
      )
    }
    if (tasks.length)
      return (
        (tasks[0].priority === 'High' ? 'Top priority' : 'Up next') +
        ' · ' +
        tasks[0].title +
        (daily ? '' : ' on ' + fmt(tasks[0].day)) +
        (tasks[0].time ? ' at ' + tasks[0].time : '') +
        '.'
      )
    if (pages)
      return (
        'You read ' +
        pretty(pages) +
        (pages === 1 ? ' page' : ' pages') +
        (books.size === 1 ? ' of ' + reading[0].title : ' across ' + books.size + ' books') +
        '.'
      )
    if (study)
      return (
        duration(study) +
        ' of focused study across ' +
        kind(active, 'study').length +
        (kind(active, 'study').length === 1 ? ' session.' : ' sessions.')
      )
    if (water)
      return (
        pretty(water) +
        ' ml logged' +
        (daily && prefs.water ? ' · ' + pretty(prefs.water - water) + ' ml below your goal.' : '.')
      )
    const workout = kind(active, 'workout')[0]
    if (workout)
      return (
        'Latest workout · ' +
        workout.title +
        ' on ' +
        fmt(workout.day) +
        (workout.amount ? ' · ' + duration(workout.amount) : '')
      )
    const checks = kind(active, 'check')
    if (checks.length) return 'Checked off ' + checks.length + ' · Most recently “' + checks[0].title + '”.'
    if (active.length) return 'Latest log · ' + active[0].title + ' on ' + fmt(active[0].day) + '.'
    return 'Add one task and flag it to keep it at the top of your day.'
  }
  const summary = [
    range.join(' to '),
    'Completion ' + percent(score(rows, prefs, range).value),
    'Water ml ' + water,
    'Daily water goal ' + (prefs.water || 'none'),
    'Pages read ' + pages,
    'Open tasks ' + tasks.length,
    'Study minutes ' + (sum(kind(active, 'study')) || '—'),
    'Workouts ' + (kind(active, 'workout').length || '—'),
    'Tasks and habits checked ' + (kind(active, 'check').length || '—'),
  ].join(' · ')
  const insight = takeaway()
  const key = summary + insight
  async function generate() {
    wait(true)
    try {
      const result = await requestAssistant(
        'Give one specific reflection in under 25 words on these period totals. No proposals.',
        day,
        summary,
      )
      setAI({ key, text: result.answer })
    } catch (e) {
      setAI({ key, text: (e as Error).message })
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <div className="aurora" aria-hidden="true">
        <svg viewBox="0 0 360 110" preserveAspectRatio="none">
          <defs>
            <linearGradient id="spectrum">
              <stop stopColor="#649cff" />
              <stop offset=".4" stopColor="#8ecaff" />
              <stop offset=".68" stopColor="#aa77ff" />
              <stop offset="1" stopColor="#f19cf7" />
            </linearGradient>
          </defs>
          {Array.from({ length: 32 }, (_, i) => (
            <path
              key={i}
              style={{ animationDelay: -i * 0.065 + 's' }}
              d={
                'M-20 ' +
                (68 - i * 0.55) +
                ' C70 ' +
                (-32 + i * 4.1) +
                ' 104 ' +
                (151 - i * 2.8) +
                ' 192 ' +
                (53 - i * 0.4) +
                ' S305 ' +
                (88 + i * 2.1) +
                ' 390 ' +
                (22 - i * 0.6)
              }
              fill="none"
              stroke="url(#spectrum)"
              strokeOpacity={0.24 + i * 0.009}
              strokeWidth=".78"
            />
          ))}
        </svg>
      </div>
      <p>{ai?.key === key ? ai.text : insight}</p>
      {cloud && active.length > 0 && (
        <button className="link mb-2" disabled={busy} onClick={generate}>
          {busy ? 'Thinking…' : 'Send totals for AI insight'}
        </button>
      )}
      <button className="link" onClick={() => go('AI Assistant')}>
        Ask assistant <ArrowRight size={15} />
      </button>
    </>
  )
}
