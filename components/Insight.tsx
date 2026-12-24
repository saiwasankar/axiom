import { ArrowRight } from 'lucide-react'
import { useApp } from './ui'
import { useState } from 'react'
import { cloud } from '@/lib/storage'
import { requestAssistant } from '@/lib/provider'
import { kind, completed, occurrences, score, sum, percent, activity } from '@/lib/engine'
export function Insight() {
  const { rows, selected, range, go, prefs, day } = useApp()
  const [ai, setAI] = useState<{ key: string; text: string }>()
  const [busy, wait] = useState(false)
  const active = selected.filter(activity)
  const key = range.join() + '-' + active.map((r) => r.id).join()
  const summary = [
    range.join(' to '),
    'Completion ' + percent(score(rows, prefs, range).value),
    'Study minutes ' + (sum(kind(active, 'study')) || '—'),
    'Workouts ' + (kind(active, 'workout').length || '—'),
    'Tasks and habits checked ' + (kind(active, 'check').length || '—'),
  ].join(' · ')
  async function generate() {
    wait(true)
    try {
      const result = await requestAssistant(
        'Give one specific reflection in under 25 words on these period totals. No proposals.',
        day,
        summary,
      )
      setAI({ key, text: result.answer })
    } catch (e) {
      setAI({ key, text: (e as Error).message })
    } finally {
      wait(false)
    }
  }
  const tasks = occurrences(kind(rows, 'task'), range).filter((t) => !completed(rows, t))
  return (
    <>
      <div className="aurora" aria-hidden="true">
        <svg viewBox="0 0 360 110" preserveAspectRatio="none">
          <defs>
            <linearGradient id="spectrum">
              <stop stopColor="#649cff" />
              <stop offset=".4" stopColor="#8ecaff" />
              <stop offset=".68" stopColor="#aa77ff" />
              <stop offset="1" stopColor="#f19cf7" />
            </linearGradient>
          </defs>
          {Array.from({ length: 32 }, (_, i) => (
            <path
              key={i}
              style={{ animationDelay: -i * 0.065 + 's' }}
              d={
                'M-20 ' +
                (68 - i * 0.55) +
                ' C70 ' +
                (-32 + i * 4.1) +
                ' 104 ' +
                (151 - i * 2.8) +
                ' 192 ' +
                (53 - i * 0.4) +
                ' S305 ' +
                (88 + i * 2.1) +
                ' 390 ' +
                (22 - i * 0.6)
              }
              fill="none"
              stroke="url(#spectrum)"
              strokeOpacity={0.24 + i * 0.009}
              strokeWidth=".78"
            />
          ))}
        </svg>
      </div>
      <p>
        {ai?.key === key
          ? ai.text
          : tasks.length
            ? 'You have ' +
              tasks.length +
              ' open task' +
              (tasks.length === 1 ? '' : 's') +
              '. Ask for help choosing what to tackle first.'
            : active.length
              ? 'You logged ' +
                active.length +
                ' activit' +
                (active.length === 1 ? 'y' : 'ies') +
                ' this period. Review your progress with the assistant.'
              : 'Log your activities to unlock personalized insights and suggestions.'}
      </p>
      {cloud && active.length > 0 && (
        <button className="link mb-2" disabled={busy} onClick={generate}>
          {busy ? 'Thinking…' : 'Send totals for AI insight'}
        </button>
      )}
      <button className="link" onClick={() => go('AI Assistant')}>
        Ask assistant <ArrowRight size={15} />
      </button>
    </>
  )
}
