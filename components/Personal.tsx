import type { Prefs } from '@/lib/model'
import { reminders } from '@/lib/personal'
export function Personal({ p, patch }: { p: Prefs; patch: (p: Partial<Prefs>) => void }) {
  return (
    <details className="daily">
      <summary>Planning, personalization & reminders</summary>
      <div className="stack">
        <div className="dayFields">
          {(
            [
              ['wake', 'Wake', '07:00'],
              ['bed', 'Sleep', '23:00'],
              ['peak', 'Focus starts', '09:00'],
              ['breakfast', 'Breakfast', '08:00'],
              ['lunch', 'Lunch', '13:00'],
              ['dinner', 'Dinner', '20:00'],
              ['energyTime', 'Energy check', '18:00'],
              ['quietStart', 'Quiet from', ''],
              ['quietEnd', 'Quiet until', ''],
            ] as const
          ).map(([k, label, fallback]) => (
            <label key={k}>
              {label}
              <input
                type="time"
                value={p[k] || fallback}
                onChange={(e) => patch({ [k]: e.target.value || undefined })}
              />
            </label>
          ))}
          <label>
            Commute minutes
            <input
              type="number"
              min="0"
              max="240"
              value={p.commute || 0}
              onChange={(e) => patch({ commute: +e.target.value })}
            />
          </label>
          <label>
            Study minutes
            <input
              type="number"
              min="1"
              max="240"
              value={p.focusMinutes || ''}
              onChange={(e) => patch({ focusMinutes: +e.target.value || undefined })}
            />
          </label>
        </div>
        <label>
          <input
            type="checkbox"
            checked={!p.energyOff}
            onChange={(e) => patch({ energyOff: !e.target.checked })}
          />{' '}
          Ask about energy
        </label>
        <label>
          <input type="checkbox" checked={!!p.learn} onChange={(e) => patch({ learn: e.target.checked })} />{' '}
          Learn from activity and include patterns in AI planning
        </label>
        <small>
          Counts saved activities and planning choices. Clearing these patterns leaves your records and food
          settings intact.
        </small>
        {Object.entries(p.memory || {}).map(([k, v]) => (
          <label key={k}>
            {k}
            <input
              maxLength={80}
              value={v}
              onChange={(e) => patch({ memory: { ...p.memory, [k]: e.target.value } })}
            />
          </label>
        ))}
        <button type="button" className="link" onClick={() => patch({ memory: {} })}>
          Clear patterns
        </button>
        <h3>While AXIOM is open</h3>
        <small>
          Enable browser notifications below. Background delivery is unavailable when the app is closed.
        </small>
        {reminders.map((label) => (
          <label key={label}>
            <input
              type="checkbox"
              checked={p.alerts?.includes(label) || false}
              onChange={(e) =>
                patch({
                  alerts: e.target.checked
                    ? [...(p.alerts || []), label]
                    : p.alerts?.filter((a) => a !== label),
                })
              }
            />{' '}
            {label}
          </label>
        ))}
      </div>
    </details>
  )
}
