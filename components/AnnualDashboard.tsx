import { LeetCodeTile } from './LeetCode'
import { useState, type CSSProperties } from 'react'
import { ArrowUpRight, CodeXml, Dumbbell, GraduationCap, Layers, Network, Plus, Sparkles } from 'lucide-react'
import {
  annualAreas,
  annualArea,
  annualGoals,
  annualPlan,
  goalUnits,
  yearCutoff,
  type AnnualMetric,
} from '@/lib/annual'
import { diff, fmt, month } from '@/lib/dates'
import { goalStats, percent, ratio } from '@/lib/engine'
import { stages } from '@/lib/model'
import { requestAssistant } from '@/lib/provider'
import { cloud } from '@/lib/storage'
import { Button, Meter, Ring, useApp } from './ui'

const styles = {
  workout: { Icon: Dumbbell, color: '#bea3fa' },
  study: { Icon: CodeXml, color: '#8ab4f8' },
  academic: { Icon: GraduationCap, color: '#81c995' },
  manual: { Icon: Layers, color: '#ffb095' },
}
type Drafts = Partial<Record<AnnualMetric, { title: string; target: number }>>

export function AnnualDashboard() {
  const { rows, day, today, range, prefs, go, edit, show } = useApp()
  const [drafts, setDrafts] = useState<Drafts>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [start, end] = range
  const year = start.slice(0, 4)
  const cutoff = yearCutoff(day, today)
  const plan = annualPlan(rows, day, today)
  const goals = annualGoals(rows, day).map((goal) => ({ goal, stats: goalStats(goal, rows, prefs, cutoff) }))
  const average = goals.length
    ? Math.round(goals.reduce((total, g) => total + g.stats.pct, 0) / goals.length)
    : undefined
  const complete = goals.filter((g) => g.stats.pct === 100).length
  const missing = annualAreas.filter((a) => !goals.some((g) => annualArea(g.goal.metric) === a.metric))
  const duration = diff(start, end) + 1
  const elapsed = duration - plan.remaining
  const canPlan = plan.remaining > 0
  async function suggest() {
    setBusy(true)
    setError('')
    try {
      const result = await requestAssistant(
        'Draft one annual goal for each requested metric. Use kind goal, metric, a concise title, day, end, and a positive integer target. Study is measured in minutes. Manual means portfolio projects. Use only the provided workout target. Suggest realistic full-year totals, accounting for remaining days. No daily routines.',
        start,
        JSON.stringify({
          start,
          end,
          metrics: missing.map((a) => a.metric),
          logged: plan.totals,
          daysLeft: plan.remaining,
          workoutTarget: plan.targets.workout,
        }),
      )
      const next: Drafts = {}
      for (const { metric } of missing) {
        const proposal = result.proposals.find((p) => p.kind === 'goal' && p.metric === metric)
        if (!proposal?.target || !Number.isSafeInteger(proposal.target) || proposal.target > 1e10) continue
        next[metric] = {
          title: proposal.title,
          target: metric === 'workout' ? plan.targets.workout : proposal.target,
        }
      }
      if (!Object.keys(next).length) throw Error('No usable annual suggestions returned.')
      setDrafts(next)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="yearView">
      <section className="yearOverview">
        <div className="yearSummary">
          <div>
            <h1>
              {year} <span>goals</span>
            </h1>
            <p>
              {goals.length
                ? complete + ' / ' + goals.length + ' completed'
                : 'Choose a goal to start tracking your year.'}
            </p>
          </div>
          {goals.length > 0 && <Ring value={average} />}
        </div>
        <div className="yearTime">
          <div>
            <strong>
              {today < start
                ? 'Starts 1 Jan ' + year
                : canPlan
                  ? plan.remaining + ' days left'
                  : 'Year complete'}
            </strong>
            <span>{percent(ratio(elapsed, duration))} of year elapsed</span>
          </div>
          <Meter value={(elapsed / duration) * 100} />
          <div className="months">
            {Array.from({ length: 12 }, (_, i) => {
              const date = month(start, i)
              return (
                <span key={date} className={date.slice(0, 7) === today.slice(0, 7) ? 'currentMonth' : ''}>
                  {fmt(date, { month: 'short' })}
                </span>
              )
            })}
          </div>
        </div>
      </section>
      {!prefs.hidden.includes('LeetCode') && <LeetCodeTile />}
      <div className="yearTools">
        <h2>Annual plan</h2>
        <div className="actions">
          {cloud && canPlan && missing.length > 0 && (
            <Button variant="secondary" disabled={busy} onClick={suggest}>
              <Sparkles />
              {busy ? 'Drafting…' : 'Suggest with AI'}
            </Button>
          )}
          <Button variant="outline" onClick={() => go('Tasks & Habits')}>
            Yearly tasks
          </Button>
          <Button variant="outline" onClick={() => go('Goals')}>
            <Network />
            View goals
          </Button>
          <Button
            onClick={() =>
              canPlan ? show({ view: 'setup' }) : edit('goal', { day: start, end, tags: stages[0] })
            }
          >
            <Plus />
            New goal
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="annualCards">
        {annualAreas.map(({ name, metric, title }) => {
          const { Icon, color } = styles[metric]
          const assigned = goals.filter(({ goal }) => annualArea(goal.metric) === metric)
          const draft = drafts[metric] || { title, target: plan.targets[metric] }
          return (
            <section key={metric} style={{ '--area': color } as CSSProperties} className="panel annualCard">
              <h3>
                <Icon size={19} />
                {metric === 'manual' &&
                assigned.some(({ goal }) => goal.metric === 'books' || goal.metric === 'reading')
                  ? 'Personal goals'
                  : name}
              </h3>
              {assigned.length ? (
                assigned.map(({ goal, stats }) => (
                  <button
                    className="yearGoal"
                    key={goal.id}
                    onClick={() => show({ view: 'goalDetail', item: goal })}
                  >
                    <div>
                      <strong>{goal.title}</strong>
                      <ArrowUpRight size={16} />
                    </div>
                    <div>
                      <span>
                        {goalUnits(goal.metric!, stats.done)} / {goalUnits(goal.metric!, stats.target)}
                      </span>
                      <b>{stats.pct}%</b>
                    </div>
                    <Meter value={stats.pct} color={color} />
                    <small>
                      {stats.status} · Due {fmt(goal.end!)}
                    </small>
                  </button>
                ))
              ) : canPlan ? (
                <button
                  className="yearGoal"
                  disabled={busy}
                  onClick={() =>
                    edit('goal', {
                      day: start,
                      end,
                      metric,
                      tags: stages[0],
                      category: 'Cumulative',
                      ...draft,
                    })
                  }
                >
                  <div>
                    <strong>{draft.title}</strong>
                    <ArrowUpRight size={16} />
                  </div>
                  <div>
                    <span>{drafts[metric] ? 'AI suggestion' : 'Suggested target'}</span>
                    <b>
                      {metric === 'manual' && !drafts[metric] ? '1 project' : goalUnits(metric, draft.target)}
                    </b>
                  </div>
                  <span className="reviewGoal">Review goal</span>
                </button>
              ) : (
                <p>No goal set for {year}.</p>
              )}
            </section>
          )
        })}
      </div>
      {canPlan && missing.length > 0 && (
        <small>
          Review and save a suggestion to include it in your plan.
          {cloud ? ' AI uses activity totals and time remaining.' : ''}
        </small>
      )}
    </div>
  )
}
