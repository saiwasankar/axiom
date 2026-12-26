import { z } from 'zod'
export const kinds = [
  'task',
  'habit',
  'workout',
  'body',
  'activity',
  'water',
  'book',
  'reading',
  'meal',
  'study',
  'subject',
  'academic',
  'sleep',
  'journal',
  'event',
  'goal',
  'progress',
  'check',
  'money',
  'budget',
  'saving',
  'subscription',
] as const
export type Kind = (typeof kinds)[number]
export const labels: Record<Kind, string> = {
  task: 'Task',
  habit: 'Habit',
  workout: 'Workout',
  body: 'Body measurements',
  activity: 'Activity',
  water: 'Water',
  book: 'Book',
  reading: 'Pages read',
  meal: 'Meal',
  study: 'Study session',
  subject: 'Subject',
  academic: 'Academic item',
  sleep: 'Sleep',
  journal: 'Reflection',
  event: 'Event',
  goal: 'Goal',
  progress: 'Goal update',
  check: 'Completion',
  money: 'Transaction',
  budget: 'Monthly budget',
  saving: 'Savings goal',
  subscription: 'Subscription',
}
export const isFinance = (k: Kind) => ['money', 'budget', 'saving', 'subscription'].includes(k)
export const extras = ['Steps', 'Running', 'Cycling', 'Walking', 'Meditation', 'LeetCode'] as const
export type Extra = (typeof extras)[number]
export const isExtra = (name: string): name is Extra => extras.some((x) => x === name)
const standardCards = [
  'Daily progress',
  'Tasks',
  'Top priorities',
  'Water intake',
  'Books',
  'Gym & Fitness',
  'Nutrition',
  'Habits',
  'Study',
  'Sleep',
  'Journal',
  'AI insights',
  'Schedule',
  'Yearly goals',
  'Finance',
] as const
export const cards = [...standardCards, ...extras] as const
export type CardName = (typeof cards)[number]
export const periods = ['Today', 'Weekly', 'Monthly', '3 Months', 'Yearly'] as const
export type Period = (typeof periods)[number]
export const metrics = {
  workout: 'Workouts',
  volume: 'Training volume (kg)',
  leetcode: 'LeetCode problems solved',
  study: 'Study minutes',
  water: 'Water (ml)',
  reading: 'Pages read',
  books: 'Books finished',
  habit: 'Habit check-ins',
  task: 'Completed tasks',
  academic: 'Academic items done',
  meal: 'Meals',
  sleep: 'Sleep hours',
  journal: 'Reflections',
  manual: 'Custom units',
  children: 'Milestones',
} as const
export type Metric = keyof typeof metrics
export const macros = ['calories', 'protein', 'carbs', 'fat', 'fibre'] as const
export const stages = [
  'Annual goal',
  'Six-month milestone',
  'Quarterly goal',
  'Monthly goal',
  'Weekly target',
  'Daily action',
]
const num = z.number().nonnegative().max(1e10)
const str = z.string().max(1000)
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const day = z.iso.date().refine((s) => s >= '1900-01-01' && s <= '2200-12-31')
const optionalNumbers = {
  calories: num.optional(),
  protein: num.optional(),
  carbs: num.optional(),
  fat: num.optional(),
  fibre: num.optional(),
}
export const exercise = z.object({
  name: str,
  muscle: str,
  sets: num.int().positive(),
  reps: num.int().positive(),
  weight: num,
})
export type Exercise = z.infer<typeof exercise>
export const entrySchema = z
  .object({
    id: z.uuid(),
    kind: z.enum(kinds),
    title: str.trim().min(1),
    day,
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .optional(),
    created: z.iso.datetime(),
    deleted: z.iso.datetime().optional(),
    category: str.optional(),
    note: z.string().max(12000).optional(),
    tags: str.optional(),
    notionId: str.optional(),
    notionRevision: str.optional(),
    distanceKm: num.optional(),
    stravaId: str.optional(),
    movingSeconds: num.optional(),
    elevation: num.optional(),
    amount: num.optional(),
    target: num.positive().optional(),
    end: day.optional(),
    paceStart: day.optional(),
    parent: z.uuid().optional(),
    related: z.uuid().optional(),
    metric: z.enum(Object.keys(metrics) as Metric[]).optional(),
    taskPeriod: z.enum(['Today', 'Weekly', 'Monthly', 'Yearly']).optional(),
    priority: z.enum(['High', 'Medium', 'Low']).optional(),
    repeat: z.enum(['Once', 'Daily', 'Weekdays', 'Weekly', 'Monthly']).optional(),
    locked: z.boolean().optional(),
    commute: num.max(240).optional(),
    due: day.optional(),
    before: hhmm.optional(),
    skip: z.array(day).optional(),
    remind: z.boolean().optional(),
    subtasks: z.array(str).optional(),
    step: str.optional(),
    exercises: z.array(exercise).optional(),
    weight: num.optional(),
    waist: num.optional(),
    chest: num.optional(),
    arm: num.optional(),
    photo: z
      .string()
      .max(4500000)
      .regex(/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/)
      .optional(),
    ...optionalNumbers,
    servings: num.positive().optional(),
    saved: z.boolean().optional(),
    source: str.optional(),
    x: z.number().optional(),
    y: z.number().optional(),
  })
  .superRefine((r, c) => {
    if (
      [
        'water',
        'reading',
        'study',
        'sleep',
        'money',
        'budget',
        'saving',
        'subscription',
        'progress',
      ].includes(r.kind) &&
      !r.amount
    )
      c.addIssue({ code: 'custom', message: 'Enter an amount above zero.' })
    if (r.kind === 'reading' && (!r.parent || !Number.isInteger(r.amount)))
      c.addIssue({ code: 'custom', message: 'Choose a book and enter whole pages.' })
    if (r.kind === 'goal' && (!r.metric || !r.target || !r.end))
      c.addIssue({ code: 'custom', message: 'Set a metric, target and deadline.' })
    if (r.end && r.end < r.day)
      c.addIssue({ code: 'custom', message: 'The end date must follow the start date.' })
  })
export type Entry = z.infer<typeof entrySchema>
// Retire the separate capture card without invalidating saved layouts or backups.
const layout = z
  .array(z.enum([...cards, 'Quick capture'] as const))
  .transform((items) => items.filter((item): item is CardName => item !== 'Quick capture'))
export const prefsSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    zone: str.refine((x) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: x })
        return true
      } catch {
        return false
      }
    }),
    setup: z.boolean(),
    brief: day.optional(),
    energyDay: day.optional(),
    energyOff: z.boolean().optional(),
    wake: hhmm.optional(),
    bed: hhmm.optional(),
    peak: hhmm.optional(),
    breakfast: hhmm.optional(),
    lunch: hhmm.optional(),
    dinner: hhmm.optional(),
    energyTime: hhmm.optional(),
    commute: num.max(240).optional(),
    focusMinutes: num.max(240).optional(),
    learn: z.boolean().optional(),
    memory: z.record(str, str).optional(),
    foodPrefs: z.record(str, str).optional(),
    favourites: z.array(str).optional(),
    rejected: z.array(str).optional(),
    quietStart: hhmm.optional(),
    quietEnd: hhmm.optional(),
    alerts: z.array(str).optional(),
    revisions: z
      .record(
        str,
        z.object({
          next: day,
          level: num,
          history: z.array(z.number().int().max(3).min(0)),
          difficulty: str,
          topic: str,
        }),
      )
      .optional(),
    manualLayout: z.boolean().optional(),
    trackerGoals: z
      .record(
        z.string(),
        z.object({ card: z.enum(cards), field: str, value: num, unit: str, frequency: str }),
      )
      .optional(),
    notionTargets: z.record(z.string(), str).optional(),
    intention: str.optional(),
    leetcodeCursor: str.optional(),
    leetcodeRepo: str.optional(),
    notionLink: str.optional(),
    notionDatabase: z.boolean().optional(),
    themePending: z.boolean().optional(),
    theme: z.enum(['classic', 'alpine', 'aurora', 'ink']).optional(),
    currentBook: z.uuid().optional(),
    hidden: layout,
    order: layout.transform((order) => {
      const previousDefault =
        'Water intake|Books|Sleep|Gym & Fitness|Habits|Study|Nutrition|Journal|AI insights|Schedule|Yearly goals|Finance'
      const originalHeader = order.slice(0, 3).join('|')
      if (
        ['Daily progress|Tasks|Top priorities', 'Daily progress|Top priorities|Tasks'].includes(
          originalHeader,
        ) &&
        order.slice(3).join('|') === previousDefault
      )
        return [...standardCards]
      if (order.includes('Books')) return order
      const next = [...order]
      next.splice(next.indexOf('Water intake') + 1, 0, 'Books')
      return next
    }),
    rest: z.array(num.int().max(6)),
    holidays: z.array(day),
    currency: z.string().regex(/^[A-Z]{3}$/),
    notify: z.boolean(),
    waterInterval: num,
    water: num.optional(),
    ...optionalNumbers,
    pin: str.optional(),
    splits: z.array(str),
  })
  .transform((prefs) => {
    // Layouts created before optional trackers existed must keep their visible cards.
    const missing = extras.filter((name) => !prefs.order.includes(name))
    return {
      ...prefs,
      manualLayout:
        prefs.manualLayout ?? prefs.order.filter((c) => !isExtra(c)).join('|') !== standardCards.join('|'),
      order: [...new Set([...prefs.order, ...missing])],
      hidden: [...new Set([...prefs.hidden, ...missing])],
    }
  })
export type Prefs = z.infer<typeof prefsSchema>
export const initial: Prefs = {
  name: 'Sai',
  zone: 'Asia/Kolkata',
  setup: false,
  manualLayout: false,
  order: [...cards],
  hidden: [...extras],
  rest: [],
  holidays: [],
  currency: 'INR',
  notify: false,
  waterInterval: 0,
  splits: ['Push', 'Pull', 'Legs', 'Upper', 'Lower', 'Full body'],
}
export const dataSchema = z
  .object({ prefs: prefsSchema, records: z.array(entrySchema) })
  .refine((s) => new Set(s.records.map((r) => r.id)).size === s.records.length, 'Duplicate record IDs')
export type Data = z.infer<typeof dataSchema>
export const empty: Data = { prefs: initial, records: [] }
export const make = (kind: Kind, day: string, fields: Partial<Entry> = {}): Entry => ({
  id: crypto.randomUUID(),
  kind,
  day,
  title: labels[kind],
  created: new Date().toISOString(),
  ...fields,
})
