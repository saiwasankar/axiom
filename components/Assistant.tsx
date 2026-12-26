import { TargetsReview } from './TargetsReview'
import { detect } from '@/lib/targets'
import { Dictate } from './Dictate'
import { useState } from 'react'
import { Sparkles, ArrowRight } from 'lucide-react'
import { useApp, Head, Button, Panel } from './ui'
import { cloud } from '@/lib/storage'
import { Entry, make, labels } from '@/lib/model'
import { kind, score, activity, percent, goalStats, occurrences, completed, sum } from '@/lib/engine'
import { annualGoals, yearCutoff } from '@/lib/annual'
import { span, between } from '@/lib/dates'
import { requestAssistant } from '@/lib/provider'
import { useChatActions } from './useChatActions'
import { parseCommand } from '@/lib/assistant'
export default function Assistant() {
  const { rows, prefs, range, day, today, show, data, go, setDay, setPeriod, setPlanText } = useApp()
  const [q, set] = useState(''),
    [answer, reply] = useState(''),
    [busy, wait] = useState(false),
    [items, propose] = useState<Entry[]>([]),
    [online, toggle] = useState(false)
  const [listening, setListening] = useState(false)
  const goal = annualGoals(rows, day)[0]?.title
  const suggestions = q.trim()
    ? followUps(q.trim(), online)
    : [
        goal ? 'How am I progressing on ' + goal + '?' : 'How consistent was I this month?',
        'Create a study plan for next week',
        'Add task: Review notes tomorrow',
      ]
  const runAction = useChatActions()
  const [sent, setSent] = useState('')
  async function ask() {
    if (detect(q).targets.length) {
      reply('Review the dashboard targets above.')
      return
    }
    setSent(q)
    const result = runAction(q)
    if (result) {
      propose([])
      reply(result)
      set('')
      return
    }
    const period = /year|annual/i.test(q)
      ? span(day, 'Yearly')
      : /month/i.test(q)
        ? span(day, 'Monthly')
        : /week/i.test(q)
          ? span(day, 'Weekly')
          : /today/i.test(q)
            ? span(today, 'Today')
            : range
    const subset = rows.filter((x) => between(x.day, period))
    const goals = annualGoals(rows, day).map((g) => {
      const s = goalStats(g, rows, prefs, yearCutoff(day, today))
      return g.title + ' ' + s.pct + '% ' + s.status
    })
    const annual = period[0].endsWith('-01-01') && period[1].endsWith('-12-31')
    const todos = occurrences(
      rows.filter((x) => ['task', 'habit'].includes(x.kind)),
      period,
    )
    const habits = kind(rows, 'habit')
      .map((h) => {
        const due = todos.filter((r) => r.id === h.id && r.day <= today)
        return due.length
          ? h.title + ' ' + due.filter((x) => completed(rows, x)).length + '/' + due.length
          : ''
      })
      .filter(Boolean)
    const open = todos
      .filter((x) => x.kind === 'task' && !completed(rows, x))
      .sort((a, b) => Number(b.priority === 'High') - Number(a.priority === 'High'))
    const summary = annual
      ? [
          period[0].slice(0, 4) + ' annual goals',
          ...(goals.length
            ? goals
            : ['No annual goals yet. Open Yearly on the dashboard to review suggestions.']),
        ].join('\n')
      : [
          period.join(' to '),
          'Completion ' + percent(score(rows, prefs, period).value),
          'Active days ' + (new Set(subset.filter(activity).map((r) => r.day)).size || '—'),
          'Workouts ' + (kind(subset, 'workout').length || '—'),
          'Study minutes ' + (sum(kind(subset, 'study')) || '—'),
          'Sleep hours ' + sum(kind(subset, 'sleep')),
          'Journal entries ' + kind(subset, 'journal').length,
          'LeetCode problems ' +
            new Set(
              subset.filter((r) => r.category === 'LeetCode' && r.kind === 'activity').map((r) => r.source),
            ).size,
          'Running km ' +
            sum(
              subset.filter((r) => r.category === 'Running' && r.kind === 'activity'),
              (r) => r.distanceKm || r.amount || 0,
            ),
          'Meals kcal ' + sum(kind(subset, 'meal'), (r) => (r.calories || 0) * (r.servings || 1)),
          'Protein grams ' + sum(kind(subset, 'meal'), (r) => (r.protein || 0) * (r.servings || 1)),
          'Calendar ' +
            occurrences(kind(rows, 'event'), period)
              .slice(0, 12)
              .map((r) => [r.day, r.time, r.title].join(' '))
              .join(', '),
          'Pages read ' + sum(kind(subset, 'reading')),
          'Water ml ' + (sum(kind(subset, 'water')) || '—'),
          'Habit check-ins ' + (habits.join(', ') || '—'),
          'Annual goals ' + (goals.join(', ') || '—'),
          'Open tasks by priority ' +
            (open
              .slice(0, 8)
              .map((x) => x.title)
              .join(', ') || '—'),
        ].join('\n')
    propose([])
    if (!online) {
      const proposals = parseCommand(q, day)
      propose(proposals)
      reply(
        proposals.length
          ? 'Review each draft before saving.'
          : summary +
              '\n\nLocal mode supports water, study, workout, food entries and a study plan for next week.',
      )
      return
    }
    wait(true)
    reply('')
    try {
      const parsed = await requestAssistant(q, day, summary)
      reply(parsed.answer)
      propose(
        parsed.proposals.map(({ kind, day, ...fields }) =>
          make(kind, day, {
            ...fields,
            ...(kind === 'meal'
              ? { source: 'Estimate • AI provider, unverified portion and nutrition values', servings: 1 }
              : kind === 'goal'
                ? { metric: fields.metric || ('manual' as const) }
                : {}),
          }),
        ),
      )
    } catch (e) {
      reply((e as Error).message + ' Switch to local mode to continue.')
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <Head
        title="AI Assistant"
        subtitle={
          online
            ? 'Shares your message, calendar, task, habit and goal names, and progress totals with your provider.'
            : 'Local commands and summaries • Cloud AI ' + (cloud ? 'off' : 'unavailable')
        }
      />
      <Panel
        title={
          <>
            <Sparkles />
            Plan, reflect or log
          </>
        }
      >
        <div className="stack">
          {cloud && (
            <label className="check">
              <input type="checkbox" checked={online} onChange={(e) => toggle(e.target.checked)} />
              Use configured AI provider
            </label>
          )}
          <div className="actions">
            {suggestions.map((s) => (
              <Button disabled={busy || listening} variant="outline" size="sm" key={s} onClick={() => set(s)}>
                {s}
              </Button>
            ))}
          </div>
          <p>
            Send a task command or a monthly target to save it directly. Other suggestions stay in review.
          </p>
          <textarea
            aria-label="Message to assistant"
            value={q}
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                q.trim() &&
                !listening &&
                !busy
              ) {
                e.preventDefault()
                void ask()
              }
            }}
            placeholder="What would you like to review or log?"
            maxLength={30000}
          />
          {q.trim() && (
            <button
              className="link"
              onClick={() => {
                setPlanText(q)
                setDay(today)
                setPeriod('Today')
                go('Dashboard')
              }}
            >
              Preview in day planner
            </button>
          )}
          <TargetsReview text={q} done={set} />
          <Dictate
            onListening={setListening}
            disabled={busy}
            onText={(text) => set((prev) => (prev + ' ' + text).trim().slice(0, 30000))}
          />
          <Button disabled={!q.trim() || busy || listening} onClick={ask}>
            {busy ? 'Thinking…' : online ? 'Ask AI' : 'Run locally'}
            <ArrowRight />
          </Button>
          {answer && (
            <div className="stack" role="status">
              <strong>{sent}</strong>
              <p className="whitespace-pre-line">{answer}</p>
            </div>
          )}
          {items.map((r) => {
            const saved = data.records.some((x) => x.id === r.id)
            return (
              <button
                key={r.id}
                disabled={saved}
                className="listLink"
                onClick={() => show({ view: 'edit', item: r })}
              >
                <div>
                  {r.title}
                  <small>
                    {r.day} {r.time} · {labels[r.kind]} {r.amount || ''}
                  </small>
                </div>
                {saved ? 'Saved' : 'Review'}
              </button>
            )
          })}
        </div>
      </Panel>
    </>
  )
}

function followUps(query: string, online: boolean) {
  if (query.length < 3 || query.length > 120) return []
  if (/\b(week|month|year|today|tomorrow|yesterday|weekly|monthly|yearly|\w+day)\b/i.test(query)) return []
  if (/^add task\b/i.test(query)) return [query + ' today', query + ' tomorrow']
  if (/^(complete|remove|log|i ate|i studied|add)\b/i.test(query)) return []
  if (/\b(progress|review|how|what|when|show|track|consistent)\b/i.test(query))
    return [query.replace(/\?$/, '') + ' this week', query.replace(/\?$/, '') + ' this month']
  if (/\b(study|exam|revision)\b/i.test(query)) return ['Create a study plan for next week for ' + query]
  return online
    ? ['Break this into daily tasks — ' + query, 'Suggest a first step for ' + query]
    : ['Add task: ' + query, 'Add task: ' + query + ' tomorrow']
}
