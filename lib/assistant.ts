import { z } from 'zod'
import { estimate } from './food'
import { add, monday } from './dates'
import { Entry, make } from './model'
export const commandSchema = z.object({
  message: z.string().trim().min(1).max(30000),
  day: z.iso.date(),
  summary: z.string().max(8000),
})
export const answerSchema = z.object({
  answer: z.string().max(6000),
  proposals: z
    .array(
      z.object({
        kind: z.enum(['water', 'study', 'meal', 'workout', 'event', 'task', 'goal']),
        title: z.string().min(1).max(120),
        day: z.iso.date(),
        time: z
          .string()
          .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
          .optional(),
        amount: z.number().positive().optional(),
        category: z.string().optional(),
        metric: z.enum(['workout', 'study', 'academic', 'manual']).optional(),
        calories: z.number().nonnegative().optional(),
        protein: z.number().nonnegative().optional(),
        carbs: z.number().nonnegative().optional(),
        fat: z.number().nonnegative().optional(),
        fibre: z.number().nonnegative().optional(),
        target: z.number().positive().optional(),
        end: z.iso.date().optional(),
      }),
    )
    .max(15)
    .default([]),
})
export function parseCommand(text: string, day: string) {
  const q = text.toLowerCase()
  const amount = Number(q.match(/\d+(?:\.\d+)?/)?.[0])
  const date = q.includes('yesterday') ? add(day, -1) : q.includes('tomorrow') ? add(day, 1) : day
  const proposals: Entry[] = []
  if (/\bwater\b/.test(q) && amount)
    proposals.push(
      make('water', date, { amount: /\d\s*(?:l|litres?|liters?)\b/.test(q) ? amount * 1000 : amount }),
    )
  else if (/stud(y|ied)/.test(q) && amount)
    proposals.push(
      make('study', date, {
        amount: amount * (/hours?|\d\s*h\b/.test(q) ? 60 : 1),
        title: text.match(/stud(?:y|ied)\s+(.+?)\s+(?:for |\d)/i)?.[1] || 'Study',
      }),
    )
  else if (/workout/.test(q) && /log|add|did/.test(q))
    proposals.push(
      make('workout', date, {
        title: text.replace(/log|add|my|workout|today|i did/gi, '').trim() || 'Workout',
      }),
    )
  else if (/study plan/.test(q)) {
    for (let i = 0; i < 5; i++)
      proposals.push(
        make('event', add(monday(day), 7 + i), {
          title: ['Review notes', 'Practice DSA', 'Project work', 'Practice problems', 'Weekly revision'][i],
          time: '18:00',
          category: 'Study',
          amount: 45,
        }),
      )
  } else if (!q.includes('?')) {
    const meal = estimate(q)
    if (meal) proposals.push(make('meal', date, { category: 'Custom', ...meal }))
  }
  return proposals
}
