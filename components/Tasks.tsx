import { LateGroup } from './Review'
import { useState } from 'react'
import { GripVertical, Check } from 'lucide-react'
import { Head, Panel, Empty, Add, useApp } from './ui'
import { TaskCapture } from './TaskCapture'
import Scheduled from './Scheduled'
import { TaskRow } from './Dashboard'
import { Entry, labels } from '@/lib/model'
import { kind, occurrences, streak, completed } from '@/lib/engine'
import { fmt } from '@/lib/dates'

export default function Tasks() {
  const { rows, range, today, save, selected, period, day } = useApp()
  const [drag, setDrag] = useState('')
  const scheduled = occurrences(
    rows.filter((r) => ['task', 'habit'].includes(r.kind)),
    range,
  )
  function reorder(id: string) {
    if (!drag || drag === id) return
    const list = rows
      .filter((r) => ['task', 'habit'].includes(r.kind))
      .sort((a, b) => (a.x || 0) - (b.x || 0))
    const moving = list.splice(
      list.findIndex((t) => t.id === drag),
      1,
    )[0]
    list.splice(
      list.findIndex((t) => t.id === id),
      0,
      moving,
    )
    save(...list.map((x, i) => ({ ...x, x: i })))
    setDrag('')
  }
  return (
    <>
      <Head title="Tasks & Habits">
        <Add k="task" text="Task" />
        <Add k="habit" text="Habit" />
      </Head>
      <div className="stack">
        <LateGroup />
        <Panel title="Plan daily tasks">
          <TaskCapture key={period + day} expanded />
        </Panel>
        <Scheduled category="Task" />
        <div className="two">
          {(['task', 'habit'] as const).map((k) => (
            <Panel title={labels[k] + 's'} key={k} action={<Add k={k} />}>
              {!kind(scheduled, k).length && <Empty />}
              {kind(scheduled, k)
                .sort((a, b) => a.day.localeCompare(b.day) || (a.x || 0) - (b.x || 0))
                .map((r) => (
                  <div
                    draggable
                    key={r.id + r.day}
                    onDragStart={() => setDrag(r.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => reorder(r.id)}
                    className="border-b border-slate-700/40 py-2"
                  >
                    <div className="flex gap-2 items-center">
                      <GripVertical className="cursor-grab text-slate-500" size={16} />
                      <div className="flex-1">
                        <TaskRow r={r} showDate={period !== 'Today'} />
                      </div>
                    </div>
                    <small>
                      {[
                        r.time,
                        r.priority,
                        r.category,
                        r.tags,
                        r.taskPeriod && r.taskPeriod !== 'Today' ? r.taskPeriod + ' plan' : r.repeat,
                        k === 'habit'
                          ? streak(
                              rows.filter((x) => x.parent === r.id),
                              today,
                            ).current + ' day streak'
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                    {r.subtasks?.filter(Boolean).map((s, i) => (
                      <Subtask key={i} r={r} step={s} />
                    ))}
                  </div>
                ))}
            </Panel>
          ))}
        </div>
        <Panel title="Completion history">
          <HistoryChecks
            list={kind(selected, 'check').filter(
              (c) => !c.step && rows.some((x) => x.id === c.parent && ['task', 'habit'].includes(x.kind)),
            )}
          />
        </Panel>
      </div>
    </>
  )
}
function Subtask({ r, step }: { r: Entry; step: string }) {
  const { rows, toggle } = useApp()
  return (
    <label className="check mt-2 ml-6">
      <input type="checkbox" checked={!!completed(rows, r, step)} onChange={() => toggle(r, step)} />
      {step}
    </label>
  )
}
function HistoryChecks({ list }: { list: Entry[] }) {
  return list.length ? (
    list.map((x) => (
      <div key={x.id} className="lineRow">
        <Check size={15} />
        {x.title}
        <small>{fmt(x.day)}</small>
      </div>
    ))
  ) : (
    <Empty />
  )
}
