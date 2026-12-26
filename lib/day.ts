import { z } from 'zod'
import { add, asDate, days } from './dates'
import { completed, occurs, occurrences } from './engine'
import { make, type Entry, type Prefs } from './model'
import { detect } from './targets'

export const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
export const intent = z.object({
  title: z.string().trim().min(1).max(120),
  minutes: z.number().int().min(1).max(1440).optional(),
  time: clock.optional(),
  day: z.iso.date().optional(),
  due: z.iso.date().optional(),
  before: clock.optional(),
  weekday: z.number().int().min(0).max(6).optional(),
  fixed: z.boolean().optional(),
  urgent: z.boolean().optional(),
  move: z.boolean().optional(),
})
export const intentions = z.object({
  items: z.array(intent).max(100),
  targets: z.array(z.string().max(180)).max(20).default([]),
})
export type Intent = z.infer<typeof intent>
export const mins = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3))
export const stamp = (n: number) =>
  [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, '0')).join(':')
export const once = (r: Entry) => !r.repeat || r.repeat === 'Once'
export const task = (r: Entry) => r.kind === 'task' || (r.kind === 'event' && r.category === 'Task')
export const key = (s: string) =>
  s
    .toLowerCase()
    .replace(/^(?:i (?:have|want to) |finish |complete |my )+/, '')
    .replace(/[^\p{L}\p{M}\d]/gu, '')
export const estimate = (s: string, p: Prefs) =>
  /work ?out|gym/i.test(s)
    ? 60
    : /study|leetcode|revise/i.test(s)
      ? p.focusMinutes || (p.learn && Math.min(240, Math.max(1, Number(p.memory?.['Study minutes'])))) || 45
      : 30
export function pending(rows: Entry[], day: string) {
  return rows
    .filter(
      (r) =>
        task(r) && (once(r) ? r.day <= day : occurs(r, day)) && !completed(rows, once(r) ? r : { ...r, day }),
    )
    .map((r) => (once(r) ? r : { ...r, day }))
    .sort(
      (a, b) =>
        Number(b.priority === 'High') - Number(a.priority === 'High') ||
        (a.due || a.day).localeCompare(b.due || b.day),
    )
}
function parseHour(h: string, m: string, ap: string) {
  return ((+h % (ap ? 12 : 24)) + (ap?.toLowerCase() === 'pm' ? 12 : 0)) * 60 + Number(m || 0)
}
export function localIntent(text: string, today: string) {
  const items: Intent[] = [],
    targets: string[] = []
  for (const raw of text.replace(/(\d),(?=\d{3}\b)/g, '$1').split(/[,;\n]|\.\s+|\band\b/i)) {
    const part = raw
      .trim()
      .replace(/^(?:i want to |i have |please )/i, '')
      .replace(/\.$/, '')
    if (
      !part ||
      /\?|\b(drank|consumed|completed|ate|did|solved|finished|don't|not|logged|yesterday|should|could|what|how|why|ran)\b/i.test(
        part,
      )
    )
      continue
    const day = /tomorrow/i.test(part) ? add(today, 1) : today
    if (/\bexam\b/i.test(part) && /tomorrow/i.test(part) && !/[0-9]/.test(part)) {
      items.push({
        title: 'Review for ' + part.replace(/tomorrow/i, '').trim(),
        day: today,
        due: day,
        urgent: true,
        minutes: 45,
      })
      continue
    }
    const range = part.match(
      /(\d{1,2})(?::(\d\d))?\s*(am|pm)?\s*(?:to|[-–])\s*(\d{1,2})(?::(\d\d))?\s*(am|pm)?\b/i,
    )
    const weekday = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].findIndex((w) =>
      new RegExp('\\b' + w + '(?:day|nesday|sday|urday|esday)?\\b', 'i').test(part),
    )
    if (range) {
      const start = parseHour(range[1], range[2], range[3]),
        end = parseHour(range[4], range[5], range[6])
      const title = part
        .replace(range[0], '')
        .replace(/\b(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?\b/gi, '')
        .replace(/\b(from|on|tomorrow|today)\b/gi, '')
        .trim()
      if (end > start && title)
        items.push({
          title,
          day,
          time: stamp(start),
          minutes: end - start,
          fixed: true,
          weekday: weekday >= 0 ? weekday : undefined,
        })
      continue
    }
    if (
      detect(part).targets.length ||
      (/water|protein|kcal|carbs|fibre/i.test(part) && detect(part + ' daily').targets.length)
    ) {
      targets.push(detect(part).targets.length ? part : part + ' daily')
      const run = part.match(/run (\d+(?:\.\d+)?) km (\d|three|two|one|four|five) times a week/i)
      if (run) {
        const n = Number(run[2]) || ['', 'one', 'two', 'three', 'four', 'five'].indexOf(run[2].toLowerCase())
        targets[targets.length - 1] = 'Run ' + Number(run[1]) * n + ' km weekly'
        for (let i = 0; i < n && i < 7; i++)
          items.push({
            title: 'Run ' + run[1] + ' km',
            weekday: asDate(add(day, Math.floor((i * 7) / n))).getUTCDay(),
            minutes: 45,
          })
      }
      continue
    }
    const at = part.match(/\b(at|to|before|by) (\d{1,2})(?::(\d\d))?\s*(am|pm)\b/i)
    const duration = part.match(/\b(\d+|an?|one) (hours?|minutes?|mins?)\b/i)
    const title = part
      .replace(at?.[0] || '', '')
      .replace(/^(move (my )?|i missed (my )?)/i, '')
      .replace(/\b(today|tomorrow)\b/gi, '')
      .trim()
    const when = at && stamp(parseHour(at[2], at[3], at[4]))
    if (title)
      items.push({
        title,
        day,
        urgent: /exam|deadline|before|urgent/i.test(part),
        minutes: duration ? (+duration[1] || 1) * (/^hour/i.test(duration[2]) ? 60 : 1) : undefined,
        move: /^move/i.test(part),
        ...(when && (/before|by/i.test(at![1]) ? { before: when } : { time: when })),
      })
  }
  return intentions.parse({ items, targets })
}
export function busy(rows: Entry[], day: string, p: Prefs) {
  return occurrences(
    rows.filter((r) => ['task', 'habit', 'academic', 'event', 'study', 'workout'].includes(r.kind) && r.time),
    [add(day, -1), add(day, 1)],
  )
    .filter((r) => !completed(rows, r))
    .map((r) => {
      const start = mins(r.time!) + (day === r.day ? 0 : r.day < day ? -1440 : 1440)
      const travel = r.commute ?? (/college|office|work shift/i.test(r.title) ? p.commute || 0 : 0)
      return [start - travel, start + (r.amount || estimate(r.title, p)) + travel]
    })
}
export function gaps(rows: Entry[], p: Prefs, day: string, now: string, rest = 10) {
  const end = mins(p.bed || '23:00')
  let cursor = Math.max(mins(p.wake || '07:00') + 20, mins(now) + (now === '00:00' ? 0 : rest))
  const blocks = busy(rows, day, p).map(([a, b]) => [a - 10, b + 10])
  for (const m of [p.breakfast || '08:00', p.lunch || '13:00', p.dinner || '20:00'])
    blocks.push([mins(m), mins(m) + 40])
  const slots: number[][] = []
  for (const [a, b] of [...blocks, [end, 1440]].sort((a, b) => a[0] - b[0])) {
    if (a - cursor >= 10) slots.push([cursor, a])
    cursor = Math.max(cursor, b)
  }
  return slots
}
export function conflict(rows: Entry[], item: Entry, p: Prefs) {
  if (
    !z.iso.date().safeParse(item.day).success ||
    (item.repeat === 'Weekly' && !item.end) ||
    !clock.safeParse(item.time).success ||
    !item.time ||
    !item.title.trim() ||
    !item.amount ||
    item.amount < 1 ||
    !Number.isInteger(item.amount) ||
    !item.day ||
    (item.end && item.end < item.day)
  )
    return 'Check dates, duration and title'
  if (item.end && item.end > add(item.day, 730)) return 'Choose a term up to two years'
  const from = mins(item.time),
    to = from + item.amount
  if (to > 1440 || (item.before && to > mins(item.before)) || (item.due && item.day > item.due))
    return 'Outside deadline or day'
  const travel = item.commute ?? (/college|office|work shift/i.test(item.title) ? p.commute || 0 : 0)
  const others = rows.filter((r) => r.id !== item.id)
  for (const d of days(item.day, item.end || item.day).filter((d) => occurs(item, d))) {
    if (
      others.some(
        (r) =>
          (task(r) || r.kind === 'event') &&
          occurs(r, d) &&
          key(r.title) === key(item.title) &&
          (task(item) || item.time === r.time),
      )
    )
      return 'Already planned · ' + d
    const nearby =
      item.source === 'timetable'
        ? others.map((r) => (r.source === 'timetable' ? { ...r, commute: 0 } : r))
        : others
    if (
      item.source === 'timetable' &&
      busy(
        nearby.filter((r) => r.source === 'timetable'),
        d,
        p,
      ).some(([a, b]) => from < b && to > a)
    )
      return 'Time conflict · ' + d
    if (
      busy(item.source === 'timetable' ? others.filter((r) => r.source !== 'timetable') : others, d, p).some(
        ([a, b]) => from - travel < b && to + travel > a,
      )
    )
      return 'Time conflict · ' + d
  }
  return ''
}
export function schedule(
  rows: Entry[],
  p: Prefs,
  today: string,
  time: string,
  items: Intent[],
  existing: Entry[] = [],
  energy = 'Normal',
  variation = 0,
  immediate = false,
) {
  const plan: Entry[] = [],
    notes: string[] = []
  let base = rows
  const tomorrow = add(today, 1)
  function place(r: Entry) {
    if (plan.some((a) => a.id === r.id)) return
    const error = conflict(base, r, p)
    if (error) {
      notes.push(r.title + ' · ' + error)
      return
    }
    base = [...base.filter((x) => x.id !== r.id), r]
    plan.push(r)
  }
  for (const i of [...items].sort(
    (a, b) => Number(!!b.time) - Number(!!a.time) || Number(!!b.urgent) - Number(!!a.urgent),
  )) {
    let day = i.day || today
    if (i.weekday != null) day = add(day, (i.weekday - asDate(day).getUTCDay() + 7) % 7)
    const old = base.find(
      (r) =>
        occurs(r, day) &&
        (task(r) || r.kind === 'event') &&
        (key(r.title) === key(i.title) ||
          (i.move &&
            key(r.title).length >= 3 &&
            (key(i.title).includes(key(r.title)) || key(r.title).includes(key(i.title))))),
    )
    if (
      i.move &&
      old &&
      base.filter((r) => occurs(r, day) && (task(r) || r.kind === 'event') && key(r.title) === key(old.title))
        .length > 1
    ) {
      notes.push(i.title + ' · choose a specific event in Calendar')
      continue
    }
    if ((old && (!i.move || old.locked || !once(old) || completed(rows, old))) || (i.move && !old)) {
      notes.push(i.title + ' · unchanged')
      continue
    }
    const r = old
      ? { ...old, time: i.time }
      : make(i.fixed ? 'event' : 'task', day, {
          title: i.title,
          time: i.time,
          amount: i.minutes || estimate(i.title, p),
          priority: i.fixed
            ? undefined
            : i.urgent ||
                (energy !== 'Exhausted' &&
                  plan.filter(task).length + existing.filter((r) => r.priority === 'High').length < 3)
              ? 'High'
              : 'Medium',
          due: i.due,
          before: i.before,
          locked: i.fixed,
          repeat: i.weekday != null ? 'Weekly' : 'Once',
          end: i.weekday != null ? add(day, 84) : undefined,
        })
    if (r.time) place({ ...r, amount: r.amount || 30 })
    else existing = [...existing, r]
  }
  const ordered = [...existing].sort(
    (a, b) =>
      Number(b.priority === 'High') - Number(a.priority === 'High') ||
      (a.due || '9999').localeCompare(b.due || '9999'),
  )
  for (const old of ordered) {
    if (old.locked || (!once(old) && rows.some((r) => r.id === old.id)) || plan.some((r) => r.id === old.id))
      continue
    const tired = energy === 'Exhausted'
    const amount =
      tired && /study|revise/i.test(old.title)
        ? Math.min(25, old.amount || 45)
        : old.amount || estimate(old.title, p)
    let day = old.day < today ? today : old.day
    if (tired && once(old) && old.priority !== 'High' && !old.due && !old.before && day === today)
      day = tomorrow
    const free = gaps(
      base.filter((r) => r.id !== old.id),
      p,
      day,
      day === today ? time : '00:00',
      tired ? 45 : immediate ? 0 : 10,
    )
    const slots = free.flatMap(([a, b]) =>
      [...new Set([a, Math.max(a, mins(p.peak || '09:00')), a + 15])].filter(
        (t) => t + amount <= Math.min(b, old.before ? mins(old.before) : 1440),
      ),
    )
    if (!slots.length) {
      notes.push(old.title + ' · no free slot')
      continue
    }
    if (!immediate && old.priority !== 'High' && p.peak)
      slots.sort((a, b) => Math.abs(a - mins(p.peak!)) - Math.abs(b - mins(p.peak!)))
    place({ ...old, day, time: stamp(slots[variation % slots.length]), amount })
  }
  return { plan: plan.sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time)), notes }
}

// Six rolling months, including plans that span New Year.
export function roadmap(start: string, prefs: Prefs) {
  const titles = [
    'Arrays and strings',
    'Linked lists, stacks and queues',
    'Binary search and sliding window',
    'Trees and recursion',
    'Graphs and backtracking',
    'Dynamic programming and greedy algorithms',
  ]
  const boundary = (n: number) => {
    const d = asDate(start)
    const date = d.getUTCDate()
    d.setUTCDate(1)
    d.setUTCMonth(d.getUTCMonth() + n + 1)
    d.setUTCDate(0)
    d.setUTCDate(Math.min(date, d.getUTCDate()))
    return d.toISOString().slice(0, 10)
  }
  const root = make('goal', start, {
    title: 'DSA · Six months',
    target: 6,
    metric: 'children',
    tags: 'Six-month milestone',
    end: add(boundary(6), -1),
    source: 'dsa-roadmap',
  })
  const records = [root]
  titles.forEach((title, index) => {
    const day = boundary(index),
      end = add(boundary(index + 1), -1)
    const dates = days(day, end).filter(
      (d) => !prefs.holidays.includes(d) && !prefs.rest.includes(asDate(d).getUTCDay()),
    )
    if (!dates.length) return
    const goal = make('goal', day, {
      title,
      metric: 'task',
      target: dates.length,
      parent: root.id,
      tags: 'Monthly goal',
      end,
    })
    goal.related = goal.id
    records.push(goal)
    const review = dates.filter(
      (d, i) => !dates[i + 1] || asDate(dates[i + 1]).getUTCDay() <= asDate(d).getUTCDay(),
    )
    for (const revise of [false, true]) {
      const planned = dates.filter((d) => review.includes(d) === revise)
      if (planned.length)
        records.push(
          make('task', planned[0], {
            title:
              (revise ? 'Weekly revision · Re-solve a missed problem · ' : 'Solve one LeetCode problem · ') +
              title,
            parent: goal.id,
            repeat: 'Daily',
            end,
            skip: days(planned[0], end).filter((d) => !planned.includes(d)),
            amount: prefs.focusMinutes || 30,
            priority: 'Medium',
          }),
        )
    }
  })
  return records
}
