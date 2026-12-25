import { make, type Entry } from './model'
import { detect } from './targets'
export type NotionItem = {
  id: string
  title: string
  date?: string
  kind: 'goal' | 'task' | 'habit'
  revision: string
}
export function notionItem(id: string, label: string, type = '', date?: string): NotionItem | undefined {
  const title = label
    .replace(/^(goal|task|habit)\s*:\s*/i, '')
    .trim()
    .slice(0, 300)
  if (!title) return
  const hint = type || label
  const kind = /^habit|daily|every day/i.test(hint)
    ? 'habit'
    : /^goal|objective/i.test(hint)
      ? 'goal'
      : 'task'
  const due = date?.slice(0, 10)
  return { id, title, kind, date: due, revision: JSON.stringify([title, kind, due]) }
}
export function notionChanges(items: NotionItem[], records: Entry[], today: string) {
  return items.flatMap((item) => {
    const old = records.find((r) => r.notionId === item.id)
    if (old?.deleted || old?.notionRevision === item.revision) return []
    const targets = detect(item.title).targets
    const goal = item.kind === 'goal'
    const day = goal ? old?.day || today : item.date || old?.day || today
    const end = goal ? item.date || today.slice(0, 4) + '-12-31' : undefined
    const entry: Entry = {
      ...(old || make(item.kind, day)),
      kind: item.kind,
      day: end && end < day ? end : day,
      end,
      title: item.title,
      notionId: item.id,
      notionRevision: item.revision,
      repeat: item.kind === 'habit' ? 'Daily' : 'Once',
      ...(goal ? { metric: old?.metric || 'manual', target: old?.target || 1, tags: 'Annual goal' } : {}),
    }
    return [{ item, entry, targets, old }]
  })
}
