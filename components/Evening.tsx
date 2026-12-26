import { useState } from 'react'
import { useApp, Button } from './ui'
import { Voice } from './PlanControls'
import { pending, once, task } from '@/lib/day'
import { score, kind, sum, completed, occurrences, percent } from '@/lib/engine'
import { add } from '@/lib/dates'
import { make, type Entry } from '@/lib/model'
import { requestAssistant } from '@/lib/provider'
import { solves } from '@/lib/leetcode'
export function Evening({ move }: { move: (r: Entry[]) => void }) {
  const { rows, data, prefs, today, unlocked, toggle, message, save, time } = useApp()
  const todo = pending(rows, today)
  const [selected, select] = useState(
    todo
      .filter((r) => once(r) && !r.locked)
      .slice(0, 3)
      .map((r) => r.id),
  )
  const prior = rows.find((r) => r.kind === 'journal' && r.source === 'evening' && r.day === today)
  const [text, write] = useState(prior?.note || ''),
    [busy, wait] = useState(false)
  const logs = rows.filter((r) => r.day === today)
  const report = score(rows, prefs, [today, today])
  const done = occurrences(rows.filter(task), [today, today]).filter((r) => completed(rows, r))
  const summary = [
    percent(report.value) + ' daily progress',
    report.tasks.done + '/' + report.tasks.count + ' tasks',
    report.habits.done + '/' + report.habits.count + ' habits',
    sum(kind(logs, 'study')) + ' min study',
    solves(logs, [today, today]).length + ' LeetCode',
    kind(logs, 'workout').length + ' workouts',
    sum(kind(logs, 'water')) + ' / ' + (prefs.water || '—') + ' ml',
    ...(['calories', 'protein'] as const).map(
      (k) =>
        Math.round(sum(kind(logs, 'meal'), (r) => (r[k] || 0) * (r.servings || 1))) +
        ' / ' +
        (prefs[k] || '—') +
        ' ' +
        k,
    ),
  ].join(' · ')
  const next = rows.filter(
    (r) =>
      (r.due || r.end || r.day) > today &&
      (r.due || r.end || r.day) <= add(today, 7) &&
      (r.due || ['academic', 'goal'].includes(r.kind)) &&
      !completed(rows, r),
  )
  async function reflect() {
    wait(true)
    try {
      const reply = await requestAssistant(
        'Write a two sentence evening reflection based only on these counts. No proposals.',
        today,
        summary,
      )
      write((s) => [s, reply.answer].filter(Boolean).join('\n'))
    } catch {
      message('AI unavailable · Your activity summary is ready.')
    } finally {
      wait(false)
    }
  }
  return (
    <div className="stack">
      <b>Today · {summary}</b>
      {!prefs.hidden.includes('Finance') && (!prefs.pin || unlocked) && (
        <small>
          Spent · {prefs.currency}{' '}
          {sum(
            data.records.filter(
              (r) => !r.deleted && r.day === today && r.kind === 'money' && r.category === 'Expense',
            ),
          )}
        </small>
      )}
      {!!done.length && <p>Finished · {done.map((r) => r.title).join(' · ')}</p>}
      {!!next.length && (
        <p>Coming up · {next.map((r) => r.title + ' ' + (r.due || r.end || r.day)).join(' · ')}</p>
      )}
      {todo.map((r) => (
        <details key={r.id}>
          <summary>
            {r.title} · {r.day}
          </summary>
          <div className="dayActions">
            <button className="link" onClick={() => toggle(r)}>
              Complete now
            </button>
            {once(r) && !r.locked && (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={selected.includes(r.id)}
                    onChange={(e) =>
                      select(e.target.checked ? [...selected, r.id] : selected.filter((id) => id !== r.id))
                    }
                  />{' '}
                  Include
                </label>
                <button className="link" onClick={() => move([{ ...r, day: add(today, 1) }])}>
                  Move to tomorrow
                </button>
                <label>
                  Choose another date
                  <input
                    type="date"
                    min={add(today, 1)}
                    onChange={(e) => {
                      if (e.target.value > today) move([{ ...r, day: e.target.value }])
                    }}
                  />
                </label>
                <button
                  className="link"
                  onClick={() => {
                    const title = prompt('Smaller first step', r.title)
                    if (title?.trim()) save({ ...r, title, amount: Math.ceil((r.amount || 30) / 2) })
                  }}
                >
                  Reduce scope
                </button>
              </>
            )}
            {!r.locked && (
              <button
                className="link"
                onClick={() => {
                  if (confirm('Remove this occurrence?'))
                    save(
                      once(r)
                        ? { ...r, deleted: new Date().toISOString() }
                        : { ...rows.find((x) => x.id === r.id)!, skip: [...(r.skip || []), r.day] },
                    )
                }}
              >
                Remove
              </button>
            )}
          </div>
        </details>
      ))}
      {!!todo.length && (
        <Button
          disabled={!todo.some((r) => selected.includes(r.id))}
          onClick={() =>
            move(
              todo
                .filter((r) => selected.includes(r.id))
                .map((r, i) => ({ ...r, day: add(today, 1 + Math.floor(i / 3)) })),
            )
          }
        >
          Reschedule selected · up to 3 per day
        </Button>
      )}
      <Voice label="What went well today, and what could be better tomorrow?" value={text} set={write} />
      <div className="dayActions">
        <button className="link" disabled={busy} onClick={reflect}>
          {busy ? 'Reflecting…' : 'Draft AI reflection'}
        </button>
        <Button
          onClick={() => {
            save({
              ...(prior || make('journal', today, { source: 'evening', title: 'Evening review' })),
              time,
              note: text || summary,
              category: 'Evening review',
            })
            message('Saved in Journal')
          }}
        >
          Save review
        </Button>
      </div>
    </div>
  )
}
