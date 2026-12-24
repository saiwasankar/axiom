import { z } from 'zod'
export const kinds = [
  'task',
  'habit',
  'workout',
  'body',
  'water',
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
  water: 'Water',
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
export const cards = [
  'Daily progress',
  'Quick capture',
  'Top priorities',
  'Tasks',
  'Water intake',
  'Sleep',
  'Gym & Fitness',
  'Habits',
  'Study',
  'Nutrition',
  'Journal',
  'AI insights',
  'Schedule',
  'Yearly goals',
  'Finance',
] as const
export type CardName = (typeof cards)[number]
export const periods = ['Today', 'Weekly', 'Monthly', '3 Months', 'Yearly'] as const
export type Period = (typeof periods)[number]
export const metrics = {
  workout: 'Workouts',
  volume: 'Training volume (kg)',
  study: 'Study minutes',
  water: 'Water (ml)',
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
    amount: num.optional(),
    target: num.positive().optional(),
    end: day.optional(),
    paceStart: day.optional(),
    parent: z.uuid().optional(),
    related: z.uuid().optional(),
    metric: z.enum(Object.keys(metrics) as Metric[]).optional(),
    priority: z.enum(['High', 'Medium', 'Low']).optional(),
    repeat: z.enum(['Once', 'Daily', 'Weekdays', 'Weekly', 'Monthly']).optional(),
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
      ['water', 'study', 'sleep', 'money', 'budget', 'saving', 'subscription', 'progress'].includes(r.kind) &&
      !r.amount
    )
      c.addIssue({ code: 'custom', message: 'Enter an amount above zero.' })
    if (r.kind === 'goal' && (!r.metric || !r.target || !r.end))
      c.addIssue({ code: 'custom', message: 'Set a metric, target and deadline.' })
    if (r.end && r.end < r.day)
      c.addIssue({ code: 'custom', message: 'The end date must follow the start date.' })
  })
export type Entry = z.infer<typeof entrySchema>
export const prefsSchema = z.object({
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
  hidden: z.array(z.enum(cards)),
  order: z.array(z.enum(cards)).transform((order) => {
    if (order.includes('Quick capture')) return order
    if (
      order.join('|') ===
      'Daily progress|Top priorities|AI insights|Gym & Fitness|Water intake|Nutrition|Study|Tasks|Habits|Schedule|Yearly goals|Sleep|Journal|Finance'
    )
      return [...cards]
    return [...order.slice(0, 1), 'Quick capture' as const, ...order.slice(1)]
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
export type Prefs = z.infer<typeof prefsSchema>
export const initial: Prefs = {
  name: 'Sai',
  zone: 'Asia/Kolkata',
  setup: false,
  order: [...cards],
  hidden: [],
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
