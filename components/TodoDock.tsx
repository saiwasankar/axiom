import { useState } from 'react'
import { MessageSquare, X } from 'lucide-react'
import { useApp, Button } from './ui'
import { make } from '@/lib/model'
import { completed } from '@/lib/engine'
import { add } from '@/lib/dates'
import { parseTodo } from '@/lib/todo'

const help = 'Try: add call mom tomorrow · done gym · urgent report · rename gym to leg day · delete report · list'

export default function TodoDock() {
  const { rows, day, save, remove, toggle } = useApp()
  const [open, setOpen] = useState(false),
    [q, setQ] = useState(''),
    [log, setLog] = useState([help])

  function run() {
    const c = parseTodo(q)
    const tasks = rows.filter((r) => r.kind === 'task')
    let reply = help
    if (c?.op === 'list') reply = tasks.filter((t) => !completed(rows, { ...t, day })).map((t) => t.title).join('\n') || 'No open tasks.'
    else if (c?.op === 'add') {
      save(make('task', c.tomorrow ? add(day, 1) : day, { title: c.name }))
      reply = 'Added ' + c.name
    } else if (c) {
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
    setLog([...log, '› ' + q, reply])
    setQ('')
  }

  return (
    <>
      {open && (
        <div className="panel dock" role="dialog" aria-label="To-do chat">
          <div className="log" aria-live="polite">{log.join('\n')}</div>
          <form onSubmit={(e) => (e.preventDefault(), run())}>
            <input autoFocus aria-label="To-do command" value={q} onChange={(e) => setQ(e.target.value)} />
            <Button disabled={!q.trim()}>Send</Button>
          </form>
        </div>
      )}
      <button className="btn primary dockBtn" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? <X /> : <MessageSquare />} To-do chat
      </button>
    </>
  )
}
