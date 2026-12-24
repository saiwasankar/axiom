import { add, month } from './dates'
import { entrySchema, make, type Entry } from './model'

export function monthlyGoal(title: string, target: number, day: string, unit?: string) {
  const nextMonth = month(day, 1)
  const lastDay = Number(add(month(day, 2), -1).slice(-2))
  return make('goal', day, {
    title,
    target,
    end: nextMonth.slice(0, 8) + String(Math.min(Number(day.slice(-2)), lastDay)).padStart(2, '0'),
    metric: 'manual',
    tags: 'Monthly goal',
    category: 'Numerical',
    note: unit ? 'Log measured progress in ' + unit + '.' : undefined,
  })
}

export function parseMonthlyGoal(message: string, day: string, rows: Entry[]) {
  const match = message
    .trim()
    .match(
      /^(?:please\s+)?(?:make|set|update|change)\s+(?:my\s+)?(.+?)\s+(?:target|goal)\s*(?:to|of|=)?\s*(\d+(?:\.\d+)?)\s*([a-z]+)?\s+(?:in|over|within|for)\s+(?:one|1|a|the next)\s+month[.!]?$/i,
    )
  if (!match) return null
  const [, label, value, unit] = match
  const name = label.trim()
  const title = name.charAt(0).toUpperCase() + name.slice(1)
  const current = rows.filter(
    (r) =>
      r.kind === 'goal' &&
      !r.parent &&
      r.tags === 'Monthly goal' &&
      r.title.toLowerCase() === title.toLowerCase() &&
      r.day <= day &&
      (r.end ?? '') >= day,
  )
  if (current.length > 1)
    return { message: 'Several active monthly goals have that name. Give the goal a unique name first.' }
  const existing = current[0]
  const draft = monthlyGoal(title, Number(value), day, unit)
  const goal = existing ? { ...existing, target: draft.target, note: draft.note ?? existing.note } : draft
  if (!entrySchema.safeParse(goal).success)
    return { message: 'Enter a positive target within the supported range.' }
  return {
    goal,
    message:
      (existing ? 'Updated' : 'Added') +
      ' monthly goal · ' +
      title +
      ' · ' +
      value +
      (unit ? ' ' + unit : '') +
      ' · due ' +
      goal.end,
  }
}
