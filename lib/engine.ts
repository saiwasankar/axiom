import { add, asDate, between, days, diff, span } from './dates'
import { Entry, Prefs, Kind, macros } from './model'
export type Range = [string, string]
export const sum = (rows: Entry[], f: (r: Entry) => number = (r) => r.amount || 0) =>
  rows.reduce((n, r) => n + f(r), 0)
export const pretty = (n: number) => Number(n.toFixed(1)).toLocaleString('en-IN')
export const duration = (n: number) =>
  n >= 60 ? Math.floor(n / 60) + 'h ' + (n % 60 ? pretty(n % 60) + 'm' : '') : pretty(n) + ' min'
export const ratio = (n: number, t: number) =>
  t > 0 ? (n >= t ? 100 : Math.min(99, Math.round((n / t) * 100))) : undefined
export const percent = (n?: number) => (n == null ? '—' : n + '%')
export const volume = (r: Entry) => r.exercises?.reduce((n, x) => n + x.sets * x.reps * x.weight, 0) || 0
export const kind = (rows: Entry[], k: Kind) => rows.filter((r) => r.kind === k)
export const activity = (r: Entry) =>
  [
    'study',
    'reading',
    'water',
    'workout',
    'meal',
    'sleep',
    'journal',
    'body',
    'activity',
    'progress',
    'check',
  ].includes(r.kind) && !r.step
export function occurs(r: Entry, d: string) {
  if (d < r.day || (r.end && d > r.end) || r.skip?.includes(d)) return false
  const weekDay = asDate(d).getUTCDay()
  switch (r.repeat) {
    case 'Weekly':
      return weekDay === asDate(r.day).getUTCDay()
    case 'Weekdays':
      return weekDay !== 0 && weekDay !== 6
    case 'Daily':
      return true
    case 'Monthly':
      return d.slice(8) === r.day.slice(8) || (add(d, 1).endsWith('01') && r.day.slice(8) > d.slice(8))
    default:
      return d === r.day
  }
}
export function occurrences(rows: Entry[], range: Range) {
  const dates = days(...range)
  return rows.flatMap((r) =>
    r.repeat && r.repeat !== 'Once'
      ? dates.filter((d) => occurs(r, d)).map((day) => ({ ...r, day }))
      : between(r.day, range)
        ? [r]
        : [],
  )
}
export function completed(rows: Entry[], r: Entry, step?: string) {
  return rows.find(
    (x) =>
      x.kind === 'check' &&
      x.parent === r.id &&
      x.step === step &&
      (!r.repeat || r.repeat === 'Once' || x.day === r.day),
  )
}
export function score(rows: Entry[], prefs: Prefs, range: Range) {
  const scheduled = occurrences(
    rows.filter((r) => ['task', 'habit'].includes(r.kind) || (r.kind === 'event' && r.category === 'Task')),
    range,
  )
  const breakdown = (k: Kind) => {
    const due = scheduled.filter((r) => r.kind === k || (k === 'task' && r.kind === 'event'))
    return { count: due.length, done: due.filter((r) => completed(rows, r)).length }
  }
  const tasks = breakdown('task'),
    habits = breakdown('habit')
  let targets = 0,
    met = 0
  const logged = rows.filter((r) => (r.kind === 'water' || r.kind === 'meal') && between(r.day, range))
  for (const day of days(...range)) {
    for (const key of ['water' as const, ...macros]) {
      const target = prefs[key]
      if (!target) continue
      const dayRows = logged.filter(
        (r) => r.day === day && (key === 'water' ? r.kind === 'water' : r.kind === 'meal' && r[key] != null),
      )
      if (!dayRows.length) continue
      targets++
      if (sum(dayRows, (r) => (key === 'water' ? r.amount! : r[key]! * (r.servings || 1))) >= target) met++
    }
  }
  return {
    tasks,
    habits,
    targets: { count: targets, done: met },
    value: ratio(tasks.done + habits.done + met, tasks.count + habits.count + targets),
  }
}
export function streak(rows: Entry[], today: string) {
  const dates = [...new Set(rows.filter((r) => activity(r) && r.day <= today).map((r) => r.day))].sort()
  let current = 0,
    best = 0,
    passes = 0,
    earned = 0,
    protectedDays = 0
  function bridge(gap: number) {
    if (gap <= passes) {
      passes -= gap
      protectedDays += gap
    } else {
      current = 0
      earned = 0
      passes = 0
    }
  }
  dates.forEach((d, i) => {
    if (i) bridge(diff(dates[i - 1], d) - 1)
    current++
    if (++earned === 7) {
      passes++
      earned = 0
    }
    best = Math.max(current, best)
  })
  if (dates.length) bridge(Math.max(0, diff(dates.at(-1)!, today) - 1))
  return { current, best, passes, protectedDays }
}
export function contributions(g: Entry, rows: Entry[], range: Range) {
  if (g.metric === 'leetcode') {
    const seen = new Set<string>()
    return rows
      .filter(
        (r) =>
          r.kind === 'activity' &&
          r.category === 'LeetCode' &&
          r.source &&
          between(r.day, range) &&
          between(r.day, [g.day, g.end!]),
      )
      .sort((a, b) => a.day.localeCompare(b.day))
      .filter((r) => !seen.has(r.source!) && seen.add(r.source!))
  }
  if (g.metric === 'books') {
    // Attribute each finish to the page that crossed the total. Undoing that page reopens the book.
    const remaining = new Map(
      kind(rows, 'book')
        .filter((b) => b.target)
        .map((b) => [b.id, b.target! - (b.amount || 0)]),
    )
    return kind(rows, 'reading')
      .sort((a, b) => a.day.localeCompare(b.day) || a.created.localeCompare(b.created))
      .filter((r) => {
        const left = remaining.get(r.parent!)
        if (!left || left < 0) return false
        remaining.set(r.parent!, left - r.amount!)
        return left <= r.amount! && between(r.day, range) && between(r.day, [g.day, g.end!])
      })
  }
  const goals = kind(rows, 'goal')
  const ids = new Set([g.id])
  for (let i = 0; i < 6; i++)
    goals.forEach((x) => {
      if (x.parent && ids.has(x.parent)) ids.add(x.id)
    })
  const byId = new Map(rows.map((x) => [x.id, x]))
  const unique = new Set<string>()
  return rows.filter((r) => {
    if (!between(r.day, range) || !between(r.day, [g.day, g.end!]) || r.step) return false
    const source = r.parent ? byId.get(r.parent) : null
    const k =
      r.kind === 'check'
        ? source?.kind === 'event' && source.category === 'Task'
          ? 'task'
          : source?.kind
        : r.kind === 'progress'
          ? 'manual'
          : r.kind === 'workout' && g.metric === 'volume'
            ? 'volume'
            : r.kind
    if (k !== g.metric || ['task', 'habit', 'academic'].includes(r.kind)) return false
    if (k === 'manual' && !ids.has(r.parent || '')) return false
    if (g.related && g.related !== r.parent && g.related !== source?.parent) return false
    const key = r.kind === 'check' ? r.parent + ':' + r.day : r.id
    if (unique.has(key)) return false
    unique.add(key)
    return true
  })
}
export function goalStats(g: Entry, rows: Entry[], prefs: Prefs, at: string, seen = new Set<string>()) {
  const end = g.end!
  const target = g.target!
  // A goal accepted midyear can count previous logs without retroactive deadlines.
  const paceStart = g.paceStart && between(g.paceStart, [g.day, end]) ? g.paceStart : g.day
  const calendar = days(paceStart, end)
  const available = calendar.filter(
    (d) =>
      !prefs.holidays.includes(d) &&
      (!['workout', 'volume'].includes(g.metric!) || !prefs.rest.includes(asDate(d).getUTCDay())),
  )
  const left = available.filter((d) => d >= at).length,
    elapsed = available.length - left
  const doneRows = contributions(g, rows, [g.day, at])
  const value = (r: Entry) =>
    g.metric === 'volume'
      ? volume(r)
      : ['study', 'reading', 'water', 'sleep', 'manual'].includes(g.metric!)
        ? r.amount || 0
        : 1
  let done = sum(doneRows, value)
  if (g.metric === 'children' && !seen.has(g.id) && seen.size < 6) {
    const next = new Set([...seen, g.id])
    done = rows.filter(
      (x) => x.kind === 'goal' && x.parent === g.id && goalStats(x, rows, prefs, at, next).pct === 100,
    ).length
  }
  const remaining = Math.max(0, target - done),
    remainingDays = Math.max(0, diff(at < g.day ? g.day : at, end) + 1)
  const baseline =
    paceStart === g.day
      ? 0
      : sum(
          doneRows.filter((r) => r.day < paceStart),
          value,
        )
  const expected = baseline + ((target - baseline) * elapsed) / (available.length || 1)
  const status =
    done >= target
      ? 'Complete'
      : at < g.day
        ? 'Upcoming'
        : at > end
          ? 'Past due'
          : !available.length
            ? 'No available days'
            : done < Math.floor(expected)
              ? 'Behind'
              : done > Math.ceil(expected)
                ? 'Ahead'
                : 'On track'
  const pace = remainingDays && left ? (remaining * 7) / remainingDays : undefined
  const nextWeek = available.filter((d) => d >= at && d <= add(at, 6)).length
  const nextShare = left ? (remaining * nextWeek) / left : 0
  const forecast =
    done > baseline && elapsed
      ? Math.round(baseline + ((done - baseline) * available.length) / elapsed)
      : undefined
  return {
    done,
    target,
    remaining,
    remainingDays,
    weeks: remainingDays / 7,
    available: left,
    nextWeek,
    nextShare,
    pace,
    status,
    forecast,
    doneRows,
    value,
    pct: ratio(done, target)!,
  }
}
export function chartSeries(rows: Entry[], range: Range, f: (rs: Entry[]) => number) {
  const bucket = diff(...range) > 89 ? 7 : 1
  const dates = days(...range)
  return dates
    .filter((_, i) => i % bucket === 0)
    .map((d) => {
      const list = rows.filter((r) => r.day >= d && r.day <= add(d, bucket - 1) && r.day <= range[1])
      return { day: d, value: list.length ? f(list) : null }
    })
}
export function yearRange(day: string): Range {
  return span(day, 'Yearly')
}
