import { span, between, diff } from './dates'
import { Entry, Metric, stages } from './model'
import { sum } from './engine'

export const annualAreas = [
  { name: 'Training', metric: 'workout', title: 'Build a consistent training routine' },
  { name: 'Study', metric: 'study', title: 'Build focused study time' },
  { name: 'Coursework', metric: 'academic', title: 'Complete course topics and assignments' },
  { name: 'Projects', metric: 'manual', title: 'Publish a portfolio project' },
] as const

export type AnnualMetric = (typeof annualAreas)[number]['metric']
export function annualArea(metric?: Metric): AnnualMetric | undefined {
  if (metric === 'leetcode') return 'study'
  if (metric === 'volume') return 'workout'
  if (metric === 'reading' || metric === 'books' || metric === 'children') return 'manual'
  return annualAreas.find((area) => area.metric === metric)?.metric
}

export function annualGoals(rows: Entry[], day: string) {
  const [start, end] = span(day, 'Yearly')
  return rows.filter((g) => {
    if (g.kind !== 'goal' || g.parent || !annualArea(g.metric) || !g.end) return false
    // Earlier versions left the default level blank on goals ending December 31.
    const annual = g.tags ? g.tags === stages[0] : g.end === end
    return annual && g.day >= start && g.end <= end && g.day < g.end
  })
}

export function yearCutoff(day: string, today: string) {
  const end = span(day, 'Yearly')[1]
  return end < today ? end : today
}

export function annualPlan(rows: Entry[], day: string, today: string) {
  const [start, end] = span(day, 'Yearly')
  const cutoff = yearCutoff(day, today)
  const observed = rows.filter((r) => r.day <= cutoff && between(r.day, [start, end]))
  const academicIds = new Set(rows.filter((r) => r.kind === 'academic').map((r) => r.id))
  const totals = {
    workout: observed.filter((r) => r.kind === 'workout').length,
    study: sum(observed.filter((r) => r.kind === 'study')),
    academic: observed.filter((r) => r.kind === 'check' && !r.step && academicIds.has(r.parent || '')).length,
  }
  const remaining = Math.max(0, diff(today < start ? start : today, end) + 1)
  const months = (remaining / (diff(start, end) + 1)) * 12
  const targets = {
    workout: totals.workout + Math.ceil(months * 4),
    study: totals.study + Math.ceil(months * 10) * 60,
    academic: totals.academic + Math.ceil(months * 2),
    manual: 1,
  }
  return { totals, targets, remaining }
}

export function goalUnits(metric: Metric, amount: number) {
  const units: Partial<Record<Metric, string>> = {
    study: 'min',
    workout: 'workouts',
    volume: 'kg',
    academic: 'items',
    children: 'milestones',
    manual: 'units',
    reading: 'pages',
    books: 'books',
  }
  if (metric === 'study' && amount % 60 === 0) return (amount / 60).toLocaleString('en-IN') + ' h'
  const unit = units[metric] || ''
  return amount.toLocaleString('en-IN') + ' ' + (amount === 1 ? unit.replace(/s$/, '') : unit)
}
