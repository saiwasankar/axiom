import { z } from 'zod'
import { asDate, days, month, add } from './dates'
import { make, type Entry, type Prefs } from './model'

export const objective = z.object({
  title: z.string().trim().min(1).max(100),
  target: z.number().int().positive().max(1000000),
  unit: z.string().trim().min(1).max(32),
  end: z.iso.date(),
})
export type Objective = z.infer<typeof objective>
export const planRequest = z
  .object({
    start: z.iso.date(),
    end: z.iso.date(),
    goals: z.array(objective).max(8),
    message: z.string().trim().max(6000),
    history: z.array(z.string().max(6000)).max(3).optional(),
  })
  .refine(
    (r) =>
      r.start <= r.end &&
      r.start.slice(0, 4) === r.end.slice(0, 4) &&
      r.goals.every((g) => g.end >= r.start && g.end <= r.end) &&
      (r.message || r.goals.length),
  )
const phase = z.object({
  milestone: z.string().trim().min(1).max(160),
  action: z.string().trim().min(1).max(160),
  weight: z.number().int().min(1).max(100),
  daysPerWeek: z.number().int().min(1).max(7),
})
export const planResponse = z.object({
  goals: z
    .array(objective.extend({ months: z.array(phase).min(1).max(12) }))
    .min(1)
    .max(8),
})
export type Draft = z.infer<typeof planResponse>['goals'][number]

export function monthsUntil(start: string, end: string) {
  return Number(end.slice(5, 7)) - Number(start.slice(5, 7)) + 1
}

export function evenPlan(goal: Objective, start: string): Draft {
  return {
    ...goal,
    months: Array.from({ length: monthsUntil(start, goal.end) }, () => ({
      milestone: goal.title,
      action: 'Work on ' + goal.title,
      weight: 1,
      daysPerWeek: 3,
    })),
  }
}

export function schedule(goal: Draft, start: string, prefs: Prefs) {
  const total = goal.months.reduce((n, p) => n + p.weight, 0)
  let weight = 0
  let assigned = 0
  return goal.months.map((phase, index) => {
    const from = index ? month(start, index) : start
    const end = index === goal.months.length - 1 ? goal.end : add(month(start, index + 1), -1)
    weight += phase.weight
    const cumulative = Math.floor((goal.target * weight) / total)
    const amount = cumulative - assigned
    assigned = cumulative
    const available = days(from, end).filter(
      (d) => !prefs.holidays.includes(d) && !prefs.rest.includes(asDate(d).getUTCDay()),
    )
    const dates: string[] = []
    for (let offset = 0; offset < available.length; offset += 7) {
      const week = available.slice(offset, offset + 7)
      const count = Math.min(week.length, Math.ceil((week.length * phase.daysPerWeek) / 7))
      for (let n = 0; n < count; n++) dates.push(week[Math.floor((n * week.length) / count)])
    }
    return { ...phase, from, end, amount, dates }
  })
}

export function planEntries(goal: Draft, start: string, prefs: Prefs) {
  const annual = make('goal', start, {
    title: goal.title,
    metric: 'manual',
    tags: 'Annual goal',
    category: 'Numerical',
    target: goal.target,
    end: goal.end,
    note: 'Measure in ' + goal.unit,
  })
  const records: Entry[] = [annual]
  for (const phase of schedule(goal, start, prefs)) {
    const milestone = make('goal', phase.from, {
      title: phase.milestone,
      metric: 'manual',
      tags: 'Monthly goal',
      category: 'Milestone',
      parent: annual.id,
      target: phase.amount || 1,
      end: phase.end,
      note: phase.amount ? 'Measure in ' + goal.unit : 'Preparation only',
    })
    if (phase.amount) records.push(milestone)
    else if (phase.dates.length)
      records.push(
        make('task', phase.dates.at(-1)!, { title: phase.milestone, tags: 'Year plan', parent: annual.id }),
      )
    if (phase.dates.length)
      records.push(
        make('task', phase.dates[0], {
          title: phase.action,
          tags: 'Year plan',
          parent: phase.amount ? milestone.id : annual.id,
          repeat: 'Daily',
          end: phase.end,
          skip: days(phase.dates[0], phase.end).filter((d) => !phase.dates.includes(d)),
        }),
      )
  }
  return records
}
