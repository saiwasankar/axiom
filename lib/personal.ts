import type { Entry, Prefs } from './model'
import { completed, occurs } from './engine'
import { mins, stamp, task } from './day'
import { add } from './dates'

export const reminders = [
  'Morning planning',
  'Classes & work',
  'Deadlines',
  'Meals',
  'Study',
  'LeetCode revision',
  'Workouts',
  'Evening review',
]
export function notices(rows: Entry[], p: Prefs, day: string, time: string) {
  const selected = new Set(p.alerts)
  const result = new Set<string>()
  const morning = p.wake || '07:00'
  if (selected.has(reminders[0]) && time === morning) result.add(reminders[0])
  if (
    selected.has(reminders[3]) &&
    [p.breakfast || '08:00', p.lunch || '13:00', '16:30', p.dinner || '20:00'].includes(time)
  )
    result.add('Meal time')
  if (selected.has(reminders[7]) && time === stamp((mins(p.bed || '23:00') + 1380) % 1440))
    result.add(reminders[7])
  if (
    selected.has(reminders[5]) &&
    time === (p.peak || '09:00') &&
    Object.values(p.revisions || {}).some((r) => r.next <= day)
  )
    result.add(reminders[5])
  for (const r of rows) {
    if (r.deleted || !['task', 'habit', 'academic', 'event'].includes(r.kind)) continue
    if (
      selected.has(reminders[2]) &&
      time === morning &&
      (r.due || (r.kind === 'academic' ? r.day : undefined)) === day &&
      !completed(rows, r)
    )
      result.add('Due today · ' + r.title)
    if (!r.time) continue
    const when = mins(time) + 10
    const date = when >= 1440 ? add(day, 1) : day
    const category = /gym|workout|running/i.test(r.category + ' ' + r.title)
      ? 6
      : /study|revise|leetcode/i.test(r.category + ' ' + r.title)
        ? 4
        : r.kind === 'event'
          ? 1
          : -1
    if (
      selected.has(reminders[category]) &&
      r.time === stamp(when % 1440) &&
      occurs(r, date) &&
      !completed(rows, { ...r, day: date })
    )
      result.add(r.title + ' in 10 min')
  }
  return [...result]
}
export function quiet(p: Prefs, time: string) {
  const a = p.quietStart,
    b = p.quietEnd
  return a && b && (a > b ? time >= a || time < b : time >= a && time < b)
}
export function learn(p: Prefs, rows: Entry[], changes: Entry[], page: string) {
  const memory = { ...p.memory }
  const bump = (k: string) => {
    memory[k] = String((Number(memory[k]) || 0) + 1)
  }
  bump('Uses · ' + page)
  for (const r of changes) {
    if (r.deleted || rows.some((x) => x.id === r.id)) continue
    if (r.kind === 'study' && r.amount)
      memory['Study minutes'] = String(
        Math.round((Number(memory['Study minutes']) || r.amount) * 0.7 + r.amount * 0.3),
      )
    if (r.kind === 'workout') bump('Workout · ' + r.title.slice(0, 50))
    if (r.kind === 'meal') bump('Meal · ' + r.title.slice(0, 50))
    if (r.kind === 'event' && r.time && /college|office|work|class/i.test(r.title)) bump('Start · ' + r.time)
    if (r.kind === 'check' && !r.step && rows.some((x) => x.id === r.parent && task(x)))
      bump('Completed · ' + r.title.slice(0, 50))
  }
  return Object.fromEntries(
    Object.entries(memory)
      .sort((a, b) => Number(b[1]) - Number(a[1]))
      .slice(0, 40),
  )
}
