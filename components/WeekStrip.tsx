import { Flame } from 'lucide-react'
import { days, fmt, longDate, span } from '@/lib/dates'
import { percent, ratio, score, streak } from '@/lib/engine'
import { useApp } from './ui'

export function WeekStrip() {
  const { rows, prefs, day, setDay, today } = useApp()
  const dates = days(...span(day, 'Weekly'))
  const progress = dates.map((d) => {
    const { tasks, habits, targets } = score(rows, prefs, [d, d])
    const count = tasks.count + habits.count,
      done = tasks.done + habits.done
    return {
      count,
      done,
      value: ratio(done, count),
      targets,
      label: tasks.count && habits.count ? 'tasks & habits' : habits.count ? 'habits' : 'tasks',
    }
  })
  const selected = progress[dates.indexOf(day)]
  const { current: run, passes } = streak(rows, day > today ? today : day)
  return (
    <>
      <div className="weekStrip" role="group" aria-label="Select day of week">
        {dates.map((date, i) => {
          const { value, label: category } = progress[i]
          const label =
            longDate(date) + (value == null ? '' : ' · ' + percent(value) + ' of ' + category + ' complete')
          return (
            <button
              key={date}
              onClick={() => setDay(date)}
              title={label}
              aria-label={label}
              aria-pressed={day === date}
              aria-current={date === today ? 'date' : undefined}
            >
              {fmt(date, { weekday: 'short' })}
              <span>
                <svg viewBox="0 0 36 36" aria-hidden="true">
                  <circle cx="18" cy="18" r="16" opacity=".24" />
                  {value != null && (
                    <circle cx="18" cy="18" r="16" pathLength="100" strokeDasharray={value + ' 100'} />
                  )}
                </svg>
                {Number(date.slice(-2))}
              </span>
            </button>
          )
        })}
      </div>
      <div className="weekFoot">
        <span>
          {selected.count ? (
            <>
              <b>{percent(selected.value)}</b> {selected.done}/{selected.count} {selected.label} complete
            </>
          ) : (
            'No tasks or habits due'
          )}
        </span>
        <span>
          <Flame size={15} />
          {run ? run + ' day streak' : 'Start your streak'}
          {passes > 0 ? ' · ' + passes + ' rest ' + (passes === 1 ? 'pass' : 'passes') : ''}
        </span>
      </div>
      {selected.targets.count > 0 && (
        <small className="targetCount">
          {selected.targets.done}/{selected.targets.count} logged water and nutrition targets met
        </small>
      )}
    </>
  )
}
