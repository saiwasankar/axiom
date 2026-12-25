import { z } from 'zod'
import { asDate, days, month, add, monday } from './dates'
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
    message: z.string().trim().max(30000),
    history: z.array(z.string().max(30000)).max(3).optional(),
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
      action: suggestAction(goal.title),
      weight: 1,
      daysPerWeek: 3,
    })),
  }
}

export function schedule(goal: Draft, start: string, prefs: Prefs) {
  const total = goal.months.reduce((n, p) => n + p.weight, 0)
  let weight = 0
  let assigned = 0
  const planned = new Map<string, number>()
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
    // A calendar week can straddle two phases. Keep its frequency cap across both.
    for (let key = monday(from); key <= end; key = add(key, 7)) {
      const week = available.filter((d) => d >= key && d <= add(key, 6))
      const used = planned.get(key) || 0
      const limit = Math.max(0, phase.daysPerWeek - used)
      const count = Math.min(week.length, limit, Math.ceil((week.length * phase.daysPerWeek) / 7))
      for (let n = 0; n < count; n++) dates.push(week[Math.floor((n * week.length) / count)])
      planned.set(key, used + count)
    }
    return { ...phase, from, end, amount, dates }
  })
}

export function planEntries(goal: Draft, start: string, prefs: Prefs) {
  const metric =
    /leet\s*code/i.test(goal.title) && /^(problems?|questions?)$/i.test(goal.unit.trim())
      ? 'leetcode'
      : /^pages?$/i.test(goal.unit.trim())
        ? 'reading'
        : /^books?$/i.test(goal.unit.trim())
          ? 'books'
          : 'manual'
  const annual = make('goal', start, {
    title: goal.title,
    metric,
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
      metric,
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
        make('task', phase.dates.at(-1)!, {
          title: ('Review progress · ' + phase.milestone).slice(0, 160),
          tags: 'Year plan',
          parent: annual.id,
        }),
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

function suggestAction(title: string) {
  if (/\b(read|books?|pages?)\b/i.test(title)) return 'Read for 15 minutes before bed'
  if (/\b(dsa|leetcode|algorithms?)\b/i.test(title)) return 'Solve one practice problem and note the approach'
  if (/portfolio|website/i.test(title)) return 'Spend 20 minutes building one portfolio section'
  if (/course|study|exam|learn/i.test(title)) return 'Study one topic and write three recall questions'
  if (/write|writing/i.test(title)) return 'Draft one paragraph without editing'
  return ('Spend 15 minutes on ' + title).slice(0, 160)
}

// Device-only fallback. Keep the user's wording and expose every inferred value for review.
export function localDrafts(text: string, start: string, end: string): Draft[] {
  const lines = text
    .split(/[\n;]+/)
    .filter((line) => !/^[-*] \[x\]/i.test(line.trim()))
    .map((line) => line.replace(/^\s*(?:[-*#]+|\d+\.)?\s*(?:\[ \])?\s*/, '').trim())
    .filter(Boolean)
  if (!lines.length || lines.length > 8 || lines.some((line) => line.length > 100))
    throw Error('For a local plan, enter up to 8 short goals, one per line (100 characters each).')
  return lines.map((title) => {
    const match = title.match(
      /\b(\d{1,6})\s+(pages?|books?|lessons?|projects?|problems?|chapters?|sessions?|workouts?|courses?|articles?|hours?)\b/i,
    )
    const deadline = title.match(/\bby\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i)
    const m = deadline ? 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(deadline[1].toLowerCase()) / 3 : 11
    const due = add(month(start.slice(0, 4) + '-01-01', m + 1), -1)
    const draft = evenPlan(
      {
        title,
        target: Number(match?.[1]) || 1,
        unit: match?.[2] || 'milestone',
        end: due >= start ? due : end,
      },
      start,
    )
    const frequency = title.match(/\b([1-7])\s*(?:x|days?|times?)\s*(?:a|per|each|\/)\s*week/i)
    for (const phase of draft.months)
      phase.daysPerWeek = /daily|every day/i.test(title) ? 7 : Number(frequency?.[1]) || 3
    return draft
  })
}

// Complete the current goal in place so adding detail never creates a second goal.
export function goalSuggestions(message: string) {
  const goal =
    message
      .trim()
      .split(/[\n;]+/)
      .at(-1)
      ?.trim() ?? ''
  if (!goal) return ['Read 12 books', 'Build a portfolio', 'Learn Spanish']
  const hasSchedule =
    /\b(daily|weekly|each|every|weekends?|weekdays?|per week|a week|mornings?|evenings?|nightly)\b|रोज|हर दिन/i.test(
      goal,
    )
  const hasDuration = /\d+\s*(?:minutes?|mins?|hours?|hrs?|मिनट|घंटे)/i.test(goal)
  const hasDeadline = /\b(by|before|until|deadline|within)\b|तक/i.test(goal)
  const choices: string[] = []
  if (/\b(read|reading|books?|pages?|novels?)\b|किताब/i.test(goal)) {
    if (!/\d/.test(goal) && /\bread$/i.test(goal)) choices.push('12 books', '600 pages')
    if (!hasSchedule) choices.push('every night before bed')
    choices.push('and summarize each chapter')
  } else if (/\b(code|coding|leetcode|dsa|algorithms?|programming|python|javascript)\b/i.test(goal)) {
    choices.push('with one practice problem at a time', 'and revisit problems I missed')
  } else if (/portfolio|website|project|app\b|launch/i.test(goal)) {
    choices.push('starting with a working prototype', 'and share a demo for feedback')
  } else if (/\b(gym|fitness|workouts?|work out|run|running|exercise|strength|marathon)\b/i.test(goal)) {
    choices.push('and track each session', 'with rest days built in')
  } else if (/\b(language|spanish|french|english|hindi|german|japanese)\b/i.test(goal)) {
    choices.push('through short conversations', 'and review new vocabulary')
  } else if (/study|exam|learn|course|revision|पढ़/i.test(goal)) {
    choices.push('using practice questions', 'and review weak topics')
  } else if (/write|writing|blog|journal/i.test(goal)) {
    choices.push('starting with an outline', 'and edit each draft')
  }
  if (!hasDuration) choices.push('for 20 minutes')
  if (!hasSchedule) choices.push('3 days a week', 'every day')
  if (!hasDeadline) choices.push('by December')
  return choices.filter((choice) => !goal.toLowerCase().includes(choice.toLowerCase())).slice(0, 3)
}
