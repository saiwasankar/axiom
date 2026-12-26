import { add } from './dates'
import type { Prefs } from './model'

export const ratings = ['Easy', 'Needed a hint', 'Struggled', "Couldn't solve"]
type Revision = NonNullable<Prefs['revisions']>[string]
export function revise(
  previous: Revision | undefined,
  rating: number,
  day: string,
  difficulty: string,
  topic: string,
) {
  const level =
    rating >= 2
      ? 0
      : rating === 1
        ? Math.max(0, (previous?.level ?? 1) - 1)
        : Math.min(4, (previous?.level ?? (difficulty === 'Hard' ? -1 : 0)) + 1)
  return {
    level,
    history: [...(previous?.history || []), rating],
    next: add(day, [1, 3, 7, 14, 30][level]),
    difficulty,
    topic,
  }
}
export function weak(p: Prefs) {
  return Object.values(p.revisions || {})
    .filter((r) => r.history.at(-1)! >= 2)
    .map((r) => r.topic)
}
