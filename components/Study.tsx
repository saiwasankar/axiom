import { Head, Panel, Empty, Add, Meter, Stats, useApp } from './ui'
import Scheduled from './Scheduled'
import { TaskRow } from './Dashboard'
import { Distribution, Trend } from './Charts'
import { kind, sum, duration, percent, ratio, streak, completed, chartSeries } from '@/lib/engine'
import { span, between, diff, add, days } from '@/lib/dates'
import { Clock, History, periodChart } from './Tracking'
export default function Study() {
  const { rows, selected, range, day, today, show } = useApp()
  const sessions = kind(selected, 'study'),
    items = kind(rows, 'academic'),
    subjects = kind(rows, 'subject')
  const distribution: Record<string, number> = {}
  sessions.forEach((r) => {
    const title = subjects.find((s) => s.id === r.parent)?.title || 'General'
    distribution[title] = (distribution[title] || 0) + r.amount!
  })
  const week = kind(rows, 'study').filter((r) => between(r.day, span(day, 'Weekly')))
  const done = items.filter((x) => completed(rows, x))
  const monthly = done.filter((x) => between(completed(rows, x)!.day, span(day, 'Monthly')))
  return (
    <>
      <Head title="Study">
        <Add k="subject" text="Subject" />
        <Add k="academic" text="Academic item" />
        <Add k="study" text="Log session" />
      </Head>
      <div className="stack">
        <Scheduled category="Study" />
        <Stats
          items={[
            ['Study time', sessions.length ? duration(sum(sessions)) : '—'],
            ['Days this week', week.length ? new Set(week.map((x) => x.day)).size + ' / 7' : '—'],
            ['Study streak', streak(kind(rows, 'study'), today).current || '—'],
            ['Done this month', monthly.length || '—'],
          ]}
        />
        <div className="two">
          <Clock study />
          <Panel title="Study time · minutes">
            <Trend data={chartSeries(kind(rows, 'study'), periodChart(range, day), sum)} />
          </Panel>
          <Panel title="Subjects" action={<Add k="subject" />}>
            {!subjects.length && <Empty>Add a subject to group topics and sessions.</Empty>}
            {subjects.map((s) => {
              const related = items.filter((x) => x.parent === s.id)
              const v = ratio(related.filter((x) => completed(rows, x)).length, related.length)
              return (
                <div key={s.id}>
                  <button className="lineRow w-full" onClick={() => show({ view: 'edit', item: s })}>
                    {s.title}
                    <b>{percent(v)}</b>
                  </button>
                  <Meter value={v} />
                </div>
              )
            })}
          </Panel>
          <Panel title="Subject time · minutes">
            <Distribution values={distribution} />
          </Panel>
        </div>
        <Panel title="Coursework and exams" action={<Add k="academic" />}>
          {!items.length && <Empty>Add a topic, assignment, exam, DSA problem or milestone.</Empty>}
          {items
            .slice()
            .sort((a, b) => a.day.localeCompare(b.day))
            .map((r) => (
              <div key={r.id}>
                <TaskRow r={r} showDate />
                <small>
                  {r.category} · {subjects.find((x) => x.id === r.parent)?.title || 'General'}{' '}
                  {r.category === 'Exam' &&
                    diff(today, r.day) >= 0 &&
                    ' · ' + diff(today, r.day) + ' days left'}
                </small>
              </div>
            ))}
        </Panel>
        <Panel title="Topic completions · last 12 weeks">
          <div className="flex flex-wrap gap-1">
            {days(add(day, -83), day).map((d) => {
              const n = done.filter(
                (r) => ['Topic', 'Chapter'].includes(r.category!) && completed(rows, r)?.day === d,
              ).length
              return (
                <div
                  className="size-3 rounded-xs"
                  title={d + ' · ' + (n || 'No data')}
                  key={d}
                  style={{ background: n ? 'var(--blue)' : 'var(--muted-cell)' }}
                />
              )
            })}
          </div>
        </Panel>
        <Panel title="Session history">
          <History list={sessions} />
        </Panel>
      </div>
    </>
  )
}
