import { Flame } from 'lucide-react'
import { days, fmt, longDate, span } from '@/lib/dates'
import { percent, score, streak } from '@/lib/engine'
import { useApp } from './ui'

export function WeekStrip() {
  const { rows, prefs, day, setDay, today } = useApp()
  const dates = days(...span(day, 'Weekly'))
  const progress = dates.map((d) => score(rows, prefs, [d, d]).value)
  const selected = progress[dates.indexOf(day)]
  const run = streak(rows, day > today ? today : day).current
  return (
    <>
      <div className="weekStrip" role="group" aria-label="Select day of week">
        {dates.map((date, i) => {
          const value = progress[i]
          const label = longDate(date) + (value == null ? '' : ' · ' + percent(value) + ' complete')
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
          {selected == null ? (
            'No progress data'
          ) : (
            <>
              <b>{percent(selected)}</b> complete
            </>
          )}
        </span>
        <span>
          <Flame size={15} />
          {run ? run + ' day streak' : 'Start your streak'}
        </span>
      </div>
    </>
  )
}
