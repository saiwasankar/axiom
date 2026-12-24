import { useState } from 'react'
import { useApp, Head, Panel, Button, Pop, Field } from './ui'
import { type Prefs, type Entry, type Data, make, dataSchema, isFinance } from '@/lib/model'
import { cloud, download, pinHash } from '@/lib/storage'
import { local } from '@/lib/dates'
import { monthlyGoal } from '@/lib/chat-goals'
import { Targets } from './Editor'
import { LayoutPicker } from './LayoutPicker'
function Basics({ p, patch }: { p: Prefs; patch: (x: Partial<Prefs>) => void }) {
  return (
    <>
      <Field label="Display name">
        <input required maxLength={60} value={p.name} onChange={(e) => patch({ name: e.target.value })} />
      </Field>
      <Field label="Time zone">
        <select value={p.zone} onChange={(e) => patch({ zone: e.target.value })}>
          {[...new Set(['Asia/Kolkata', 'UTC', ...Intl.supportedValuesOf('timeZone')])].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </Field>
      <Field label="Currency">
        <select value={p.currency} onChange={(e) => patch({ currency: e.target.value })}>
          {Intl.supportedValuesOf('currency').map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </Field>
    </>
  )
}
function Schedule({ p, patch }: { p: Prefs; patch: (x: Partial<Prefs>) => void }) {
  const [date, setDate] = useState(''),
    [error, setError] = useState('')
  return (
    <>
      <h3>Fitness rest days</h3>
      <div className="actions">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((s, i) => (
          <Button
            key={s}
            size="sm"
            variant={p.rest.includes(i) ? 'default' : 'outline'}
            onClick={() =>
              patch({ rest: p.rest.includes(i) ? p.rest.filter((n) => n !== i) : [...p.rest, i] })
            }
          >
            {s}
          </Button>
        ))}
      </div>
      <Field label="Holiday">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <div className="actions">
        <Button
          size="sm"
          variant="secondary"
          disabled={!date || p.holidays.includes(date)}
          onClick={() => {
            patch({ holidays: [...p.holidays, date] })
            setDate('')
          }}
        >
          Add holiday
        </Button>
        {p.holidays.map((d) => (
          <Button
            size="sm"
            variant="outline"
            key={d}
            onClick={() => patch({ holidays: p.holidays.filter((x) => x !== d) })}
          >
            {d} ×
          </Button>
        ))}
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={p.notify}
          onChange={async (e) => {
            if (e.target.checked) {
              if (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted')
                return setError('Notifications unavailable or blocked by this browser.')
              patch({ notify: true })
            } else patch({ notify: false })
          }}
        />
        Browser reminders while open
      </label>
      {p.notify && (
        <Field label="Water reminder interval in minutes • 0 disables">
          <input
            type="number"
            min="0"
            value={p.waterInterval}
            onChange={(e) => patch({ waterInterval: Number(e.target.value) })}
          />
        </Field>
      )}
      {error && <p>{error}</p>}
    </>
  )
}
export function Setup() {
  const { prefs, update, show } = useApp()
  const [p, set] = useState(prefs),
    [step, next] = useState(0),
    [s, change] = useState<Record<string, string>>({}),
    [error, setError] = useState('')
  const { day: today } = local(p.zone)
  const year = Number(today.slice(0, 4))
  const patch = (x: Partial<Prefs>) => set({ ...p, ...x })
  const field = (label: string, key: string, type = 'text') => (
    <Field label={label}>
      <input
        type={type}
        min=".01"
        max={type === 'number' ? 1e10 : undefined}
        step="any"
        maxLength={type === 'text' ? 1000 : undefined}
        value={s[key] || ''}
        onChange={(e) => change({ ...s, [key]: e.target.value })}
      />
    </Field>
  )
  const titles = [
    'Your space',
    'Goals and routines',
    'Daily targets',
    'Schedule and reminders',
    'Dashboard layout',
  ]
  function finish() {
    const logs: Entry[] = []
    if (s.goal?.trim() && Number(s.target) > 0)
      logs.push(
        make('goal', year + '-01-01', {
          title: s.goal.trim(),
          target: Number(s.target),
          tags: 'Annual goal',
          paceStart: today,
          metric: (s.metric || 'manual') as Entry['metric'],
          category: 'Numerical',
          end: year + '-12-31',
        }),
      )
    if (s.monthly?.trim() && Number(s.monthTarget) > 0)
      logs.push(monthlyGoal(s.monthly.trim(), Number(s.monthTarget), today, s.monthUnit?.trim()))
    for (const key of ['habit', 'subject', 'task'] as const)
      s[key]
        ?.split(',')
        .map((x) => x.trim())
        .filter(Boolean)
        .forEach((title) =>
          logs.push(make(key, today, { title, repeat: key === 'habit' ? 'Daily' : undefined })),
        )
    if (Number(s.budget) > 0) logs.push(make('budget', today, { title: 'Overall', amount: Number(s.budget) }))
    const validation = dataSchema.safeParse({ prefs: { ...p, setup: true }, records: logs })
    if (!validation.success) return setError(validation.error.issues[0].message)
    update(validation.data.prefs, validation.data.records)
    show(null)
  }
  return (
    <Pop title={titles[step]}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!p.name.trim()) return
          setError('')
          if (
            step === 1 &&
            (Boolean(s.goal?.trim()) !== Number(s.target) > 0 ||
              Boolean(s.monthly?.trim()) !== Number(s.monthTarget) > 0)
          ) {
            setError('Enter a name and target for each goal you want to create.')
            return
          }
          if (step === 4) finish()
          else next(step + 1)
        }}
      >
        <small>Step {step + 1} of 5 · Goals, trackers and tasks are created when you finish.</small>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {step === 0 && <Basics p={p} patch={patch} />}
        {step === 1 && (
          <>
            {field('Annual goal for ' + year, 'goal')}
            <Field label="Measure">
              <select value={s.metric || 'manual'} onChange={(e) => change({ ...s, metric: e.target.value })}>
                <option value="manual">Manual units</option>
                <option value="workout">Workouts</option>
                <option value="study">Study minutes</option>
                <option value="academic">Academic items done</option>
              </select>
            </Field>
            {field('Target units', 'target', 'number')}
            {field('Goal for the next month', 'monthly')}
            {field('Monthly target amount', 'monthTarget', 'number')}
            {field('Monthly target unit (optional)', 'monthUnit')}
            {field('First tasks, comma separated', 'task')}
            {field('Study subjects, comma separated', 'subject')}
            {field('Daily habits, comma separated', 'habit')}
            {field('Monthly budget (' + p.currency + ')', 'budget', 'number')}
          </>
        )}
        {step === 2 && <Targets draft={p} set={patch} />}
        {step === 3 && <Schedule p={p} patch={patch} />}
        {step === 4 && <LayoutPicker p={p} patch={patch} />}
        <div className="actions">
          {step > 0 && (
            <Button variant="ghost" onClick={() => next(step - 1)}>
              Back
            </Button>
          )}
          <Button
            className="ml-auto"
            variant="ghost"
            onClick={() => {
              update({ setup: true })
              show(null)
            }}
          >
            Skip setup
          </Button>
          <Button type="submit">{step === 4 ? 'Finish' : 'Continue'}</Button>
        </div>
      </form>
    </Pop>
  )
}
export default function Settings() {
  const { prefs, update, show, data, replace, today, message, unlocked, unlock } = useApp()
  const [p, set] = useState(prefs),
    [restore, setRestore] = useState<Data>(),
    [code, setCode] = useState('')
  const patch = (x: Partial<Prefs>) => set({ ...p, ...x })
  const locked = prefs.pin && !unlocked
  return (
    <>
      <Head
        title="Settings"
        subtitle={cloud ? 'Supabase workspace' : 'Device only • Save a backup before clearing browser data.'}
      >
        <Button variant="outline" onClick={() => show({ view: 'setup' })}>
          Run setup
        </Button>
      </Head>
      <div className="two">
        <Panel title="Preferences">
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              update({ ...p, hidden: prefs.hidden, order: prefs.order, name: p.name.trim() })
              message('Preferences saved')
            }}
          >
            <Basics p={p} patch={patch} />
            <h3>Daily targets</h3>
            <Targets draft={p} set={patch} />
            <Schedule p={p} patch={patch} />
            <Button type="submit">Save preferences</Button>
          </form>
        </Panel>
        <div className="stack">
          <Panel title="Dashboard">
            <Button variant="secondary" onClick={() => show({ view: 'customize' })}>
              Customize dashboard
            </Button>
          </Panel>
          <Panel title="Backup and recovery">
            <div className="stack">
              {locked ? (
                <>
                  <input
                    type="password"
                    value={code}
                    placeholder="Finance PIN"
                    onChange={(e) => setCode(e.target.value)}
                  />
                  <Button
                    onClick={async () => {
                      if ((await pinHash(code, prefs.pin!.split(':')[0])) === prefs.pin) unlock(true)
                      else message('Incorrect PIN')
                    }}
                  >
                    Unlock backup
                  </Button>
                </>
              ) : (
                <>
                  <p>
                    Backups include private finances, photos and deleted records. Keep this unencrypted file
                    safe.
                  </p>
                  <Button
                    variant="secondary"
                    onClick={() => download('axiom-' + today + '.json', JSON.stringify(data))}
                  >
                    Export JSON backup
                  </Button>
                  <Field label="Restore from backup">
                    <input
                      type="file"
                      accept=".json"
                      onChange={async (e) => {
                        const f = e.target.files?.[0]
                        setRestore(undefined)
                        if (f)
                          try {
                            setRestore(dataSchema.parse(JSON.parse(await f.text())))
                          } catch {
                            message('Invalid backup')
                          }
                      }}
                    />
                  </Field>
                  {restore && (
                    <Button
                      variant="danger"
                      onClick={() => {
                        if (confirm('Replace all current data with this backup?')) {
                          replace(restore)
                          set(restore.prefs)
                          setRestore(undefined)
                          unlock(false)
                        }
                      }}
                    >
                      Replace workspace with {restore.records.length} records
                    </Button>
                  )}
                  <h3>Recently deleted</h3>
                  {!data.records.some((x) => x.deleted) && <p>Nothing in the trash.</p>}
                  {data.records
                    .filter((r) => r.deleted && r.kind !== 'check')
                    .map((r) => (
                      <button
                        key={r.id}
                        className="row"
                        onClick={() =>
                          replace({
                            ...data,
                            records: data.records.map((x) =>
                              x.deleted === r.deleted ? { ...x, deleted: undefined } : x,
                            ),
                          })
                        }
                      >
                        Restore · {isFinance(r.kind) ? 'Financial record' : r.title} · {r.day}
                      </button>
                    ))}
                </>
              )}
            </div>
          </Panel>
          {cloud && (
            <Button variant="danger" onClick={() => cloud!.auth.signOut()}>
              Sign out
            </Button>
          )}
        </div>
      </div>
    </>
  )
}
