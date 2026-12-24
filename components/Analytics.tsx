import { useApp, Head, Stats, Panel, Meter } from './ui'
import { annualGoals, yearCutoff } from '@/lib/annual'
import { Trend } from './Charts'
import { span, days, monday, shift } from '@/lib/dates'
import { score, activity, streak, percent, ratio, goalStats } from '@/lib/engine'
export default function Analytics() {
  const { rows, day, today, range, prefs, page, period } = useApp()
  const logs = rows.filter(activity),
    dates = new Set(logs.map((x) => x.day)),
    run = streak(rows, day > today ? today : day)
  const elapsedEnd = range[1] < today ? range[1] : today
  const s = score(rows, prefs, [range[0], elapsedEnd])
  function comparison(p: 'Weekly' | 'Monthly') {
    const count = (d: string) => days(...span(d, p)).filter((x) => dates.has(x)).length || '—'
    return count(day) + ' / ' + count(shift(day, p, -1))
  }
  const year = span(day, 'Yearly'),
    yearDays = days(...year)
  const goals = annualGoals(rows, day)
  const stats = goals.map((x) => goalStats(x, rows, prefs, yearCutoff(day, today)))
  const periodDays = days(range[0], range[1] < today ? range[1] : today),
    active = periodDays.filter((d) => dates.has(d)).length
  if (page === 'Leaderboard')
    return (
      <>
        <Head title="Leaderboard" subtitle="Private trial · only you can see this view" />
        <Panel title={prefs.name}>
          <div className="stack">
            <Stats
              items={[
                ['Consistency', active ? percent(ratio(active, periodDays.length)) : '—'],
                [
                  'Mean goal completion',
                  stats.length ? Math.round(stats.reduce((n, x) => n + x.pct, 0) / stats.length) + '%' : '—',
                ],
              ]}
            />
            <p>
              Consistency counts active days in the elapsed period. Each annual goal carries equal weight.
              Friend groups and challenges are disabled. No records or scores are shared.
            </p>
          </div>
        </Panel>
      </>
    )
  const chart = period === 'Today' ? span(day, 'Weekly') : range
  return (
    <>
      <Head
        title="Analytics"
        subtitle="Only logged activities and scheduled commitments count. Gaps mean no data."
      />
      <div className="stack">
        <Stats
          items={[
            period === 'Yearly'
              ? [
                  'Annual goals',
                  stats.length ? stats.filter((g) => g.pct === 100).length + ' / ' + stats.length : '—',
                ]
              : ['Completion', percent(s.value)],
            ['Current streak', run.current || '—'],
            ['Best streak', run.best || '—'],
            ['Active days', active || '—'],
          ]}
        />
        <div className="two">
          <Panel title="Daily completion · %">
            <Trend
              line
              data={days(...chart).map((d) => ({
                day: d,
                value: d > today ? null : (score(rows, prefs, [d, d]).value ?? null),
              }))}
            />
          </Panel>
          <Panel title="Completion rates">
            {(['tasks', 'habits', 'targets'] as const).map((key) => {
              const v = ratio(s[key].done, s[key].count)
              return (
                <div key={key}>
                  <div className="lineRow capitalize">
                    {key}
                    <b>{percent(v)}</b>
                  </div>
                  <Meter value={v} />
                </div>
              )
            })}
            <p className="mt-5">
              Targets count logged nutrition and hydration metrics with a configured target.
            </p>
          </Panel>
        </div>
        <Panel title={day.slice(0, 4) + ' in review'}>
          <div className="stack">
            <div className="overflow-auto">
              <div
                style={{
                  display: 'grid',
                  gridTemplateRows: 'repeat(7, 12px)',
                  gap: 4,
                  gridAutoFlow: 'column',
                  gridAutoColumns: 'minmax(10px,1fr)',
                }}
              >
                {days(monday(year[0]), year[1]).map((d) => {
                  const n = logs.filter((x) => x.day === d).length
                  return (
                    <div
                      key={d}
                      title={d + ' · ' + (n ? n + ' activities' : 'No data')}
                      style={{
                        background:
                          d < year[0]
                            ? 'transparent'
                            : n
                              ? 'color-mix(in srgb, var(--blue) ' +
                                Math.min(100, 25 + n * 15) +
                                '%, transparent)'
                              : 'var(--muted-cell)',
                        borderRadius: 3,
                      }}
                    />
                  )
                })}
              </div>
            </div>
            <p>
              {yearDays.filter((d) => dates.has(d)).length || '—'} active days ·{' '}
              {stats.length
                ? stats.filter((x) => x.pct === 100).length + ' of ' + stats.length + ' goals complete'
                : 'No annual goals'}
            </p>
            <Stats
              items={[
                ['Active days · week / previous', comparison('Weekly')],
                ['Active days · month / previous', comparison('Monthly')],
              ]}
            />
            {goals.map((g, i) => (
              <div key={g.id} className="lineRow">
                {g.title}
                <b>
                  {percent(stats[i].pct)} · forecast {stats[i].forecast ?? '—'}
                </b>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>
  )
}
