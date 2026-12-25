import { make, type Entry, type Prefs } from './model'
import { completed, occurs, sum } from './engine'
import { detect } from './targets'

export function lateTasks(rows: Entry[], today: string) {
  return rows
    .filter(
      (r) =>
        (r.kind === 'task' || (r.kind === 'event' && r.category === 'Task')) &&
        (!r.repeat || r.repeat === 'Once') &&
        r.day < today &&
        !completed(rows, r) &&
        !rows.some((x) => x.related === r.id && x.day === r.day),
    )
    .sort((a, b) => a.day.localeCompare(b.day))
}
export function moveToday(tasks: Entry[], today: string) {
  return tasks.map((r) => ({ ...r, day: today, end: r.end && r.end < today ? today : r.end }))
}

// Reconcile only the dates touched by the edit. Never replace a manual check.
export function habitUpdates(rows: Entry[], prefs: Prefs, dates: Set<string>) {
  const changes: Entry[] = []
  const habits = rows.filter((r) => r.kind === 'habit')
  for (const day of dates) {
    const logs = rows.filter((r) => r.day === day)
    for (const h of habits) {
      if (!occurs(h, day)) continue
      const check = completed(rows, { ...h, day })
      if (check && check.source !== 'tracker-check') continue
      const title = h.title.toLowerCase()
      const match = detect(title + ' daily').targets[0]
      const glasses = title.match(/(\d+)\s*(?:glasses|cups) of water/)
      const water =
        match?.field === 'water' || glasses || /^(?:drink (?:more )?water|hydrate)(?: daily)?$/.test(title)
      const field = water ? 'water' : match?.field
      if (
        !field ||
        ![
          'water',
          'reading',
          'sleep',
          'study',
          'workout',
          'Steps',
          'Running',
          'Walking',
          'Cycling',
          'Meditation',
        ].includes(field)
      )
        continue
      const threshold = match?.value ?? (glasses ? Number(glasses[1]) * 250 : (prefs.water ?? 250))
      const total = sum(
        logs.filter((x) => x.kind === field || (x.kind === 'activity' && x.category === field)),
        (x) => (x.kind === 'workout' ? 1 : x.amount || 0),
      )
      if (total >= threshold && !check)
        changes.push(make('check', day, { parent: h.id, title: h.title, source: 'tracker-check' }))
      if (total < threshold && check) changes.push({ ...check, deleted: new Date().toISOString() })
    }
  }
  return changes
}
