import { useApp } from './ui'
import { make } from '@/lib/model'
import { completed } from '@/lib/engine'
import { add } from '@/lib/dates'
import { parseTodo } from '@/lib/todo'
import { parseMonthlyGoal } from '@/lib/chat-goals'

export function useChatActions() {
  const { rows, today: day, save, remove, toggle } = useApp()
  return (text: string, taskChat = false) => {
    const goal = parseMonthlyGoal(text, day, rows)
    if (goal) {
      if (goal.goal) save(goal.goal)
      return goal.message
    }
    const c = parseTodo(text, taskChat)
    if (!c) return null

    const tasks = rows.filter((r) => r.kind === 'task')
    let reply: string
    if (c.op === 'list')
      reply =
        tasks
          .filter((t) => !completed(rows, { ...t, day: t.repeat && t.repeat !== 'Once' ? day : t.day }))
          .map((t) => t.title)
          .join('\n') || 'No open tasks.'
    else if (c.op === 'add') {
      save(make('task', c.tomorrow ? add(day, 1) : day, { title: c.name }))
      reply = 'Added ' + c.name
    } else {
      const name = c.name.toLowerCase()
      const exact = tasks.filter((t) => t.title.toLowerCase() === name)
      const found = exact.length ? exact : tasks.filter((t) => t.title.toLowerCase().includes(name))
      const [t] = found
      if (!t) reply = 'No task matches "' + c.name + '".'
      else if (found.length > 1) reply = 'Which one? ' + found.map((x) => x.title).join(', ')
      else if (c.op === 'rename') {
        save({ ...t, title: c.to })
        reply = 'Renamed to ' + c.to
      } else if (c.op === 'urgent') {
        save({ ...t, priority: 'High' })
        reply = 'Marked high priority: ' + t.title
      } else if (c.op === 'delete') {
        remove(t)
        reply = 'Deleted ' + t.title + '. Restore it in Settings.'
      } else {
        const item = { ...t, day: t.repeat && t.repeat !== 'Once' ? day : t.day }
        if (!completed(rows, item)) toggle(item)
        reply = 'Completed ' + t.title
      }
    }
    return reply
  }
}
