import { useApp, Panel, Button, Icon } from './ui'
import { occurrences, kind, completed } from '@/lib/engine'
import { fmt } from '@/lib/dates'
import { Pencil } from 'lucide-react'
export default function Scheduled({ category }: { category: 'Workout' | 'Study' | 'Task' }) {
  const { rows, range, edit, show, toggle } = useApp()
  const planned = occurrences(
    kind(rows, 'event').filter((e) => e.category === category),
    range,
  )
  if (!planned.length) return null
  return (
    <Panel title={'Planned ' + category.toLowerCase() + 's'}>
      <div className="stack">
        {planned
          .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))
          .map((r) => {
            const linked = rows.find((x) => x.related === r.id && x.day === r.day)
            const done = completed(rows, r)
            return (
              <div className="row" key={r.id + r.day}>
                <div>
                  {r.title}
                  <small>
                    {fmt(r.day)} {r.time} {r.amount && ' · ' + r.amount + ' min'}
                  </small>
                </div>
                <Icon
                  label="Edit scheduled activity"
                  onClick={() => show({ view: 'edit', item: rows.find((x) => x.id === r.id) })}
                >
                  <Pencil />
                </Icon>
                {category === 'Task' ? (
                  <Button size="sm" variant="secondary" onClick={() => toggle(r)}>
                    {done ? 'Reopen' : 'Complete'}
                  </Button>
                ) : linked ? (
                  <Button size="sm" variant="secondary" onClick={() => show({ view: 'edit', item: linked })}>
                    View log
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() =>
                      edit(category === 'Workout' ? 'workout' : 'study', {
                        day: r.day,
                        time: r.time,
                        title: r.title,
                        amount: r.amount,
                        related: r.id,
                      })
                    }
                  >
                    Log
                  </Button>
                )}
              </div>
            )
          })}
      </div>
    </Panel>
  )
}
