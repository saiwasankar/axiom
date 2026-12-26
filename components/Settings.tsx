import { Personal } from './Personal'
import { Notion } from './Notion'
import { StravaSettings } from './Strava'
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
export default function Settings() {
  const { prefs, update, show, data, replace, today, message, unlocked, unlock } = useApp()
  const [changes, set] = useState<Partial<Prefs>>({}),
    [restore, setRestore] = useState<Data>(),
    [code, setCode] = useState('')
  const p = { ...prefs, ...changes }
  const patch = (x: Partial<Prefs>) => set({ ...changes, ...x })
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
      <StravaSettings />
      {cloud && <Notion />}
      <div className="two">
        <Panel title="Preferences">
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              update({ ...changes, name: p.name.trim() })
              set({})
              message('Preferences saved')
            }}
          >
            <Basics p={p} patch={patch} />
            <Personal p={p} patch={patch} />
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
                          set({})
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
