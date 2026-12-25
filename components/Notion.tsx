import { useState } from 'react'
import { notionChanges } from '@/lib/notion'
import { syncNotion, requestPlan } from '@/lib/provider'
import { planEntries } from '@/lib/year-plan'
import { targetPatch } from '@/lib/targets'
import { Panel, Button, useApp } from './ui'
import type { Entry } from '@/lib/model'
export function Notion() {
  const { today, data, prefs, update } = useApp()
  const [page, setPage] = useState(prefs.notionLink || '')
  const [database, setDatabase] = useState(!!prefs.notionDatabase)
  const [secret, setSecret] = useState('')
  const [changes, setChanges] = useState<ReturnType<typeof notionChanges>>([])
  const [plans, setPlans] = useState<Record<string, Entry[]>>({})
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [omit, setOmit] = useState<string[]>([])
  async function preview() {
    setBusy(true)
    setNotice('')
    setPlans({})
    setChanges([])
    setOmit([])
    try {
      const result = notionChanges(await syncNotion(page, database, secret), data.records, today).filter(
        (c) => prefs.notionTargets?.[c.item.id] !== c.item.revision,
      )
      setChanges(result)
      if (!result.length) setNotice('Already up to date')
    } catch (e) {
      setNotice((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function plan(entry: Entry) {
    setBusy(true)
    try {
      const start = entry.end!.slice(0, 4) === today.slice(0, 4) ? today : entry.end!.slice(0, 4) + '-01-01'
      const [goal] = await requestPlan({
        start,
        end: entry.end!,
        message: '',
        goals: [{ title: entry.title.slice(0, 100), target: 1, unit: 'outcome', end: entry.end! }],
      })
      const [root, ...children] = planEntries(goal, start, prefs)
      setPlans({
        ...plans,
        [entry.id]: children.map((r) => (r.parent === root.id ? { ...r, parent: entry.id } : r)),
      })
    } catch (e) {
      setNotice((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const chosen = changes.filter((c) => !omit.includes(c.item.id))
  function apply() {
    const targets = chosen.flatMap((c) => c.targets)
    const records = chosen.flatMap((c) => (c.targets.length ? [] : [c.entry, ...(plans[c.entry.id] || [])]))
    update(
      {
        ...targetPatch(prefs, targets),
        notionTargets: {
          ...prefs.notionTargets,
          ...Object.fromEntries(
            chosen.filter((c) => c.targets.length).map((c) => [c.item.id, c.item.revision]),
          ),
        },
        notionLink: page,
        notionDatabase: database,
      },
      records,
    )
    setChanges([])
    setNotice('Changes applied')
  }
  return (
    <Panel title="Notion">
      <div className="stack">
        <select
          disabled={busy}
          value={database ? 'database' : 'page'}
          onChange={(e) => {
            setDatabase(e.target.value === 'database')
            setChanges([])
          }}
        >
          <option value="page">Page</option>
          <option value="database">Database</option>
        </select>
        <input
          disabled={busy}
          aria-label="Notion source"
          placeholder="Shared Notion link"
          value={page}
          onChange={(e) => {
            setPage(e.target.value)
            setChanges([])
          }}
        />
        <input
          type="password"
          autoComplete="off"
          aria-label="Notion connection token"
          placeholder="Connection token unless configured on server"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
        />
        <small>Share the source with your Notion connection. The token lasts until you leave Settings.</small>
        <Button disabled={!page || busy} onClick={preview}>
          {busy ? 'Working…' : 'Preview sync'}
        </Button>
        {changes.map(({ item, old, targets, entry }) => (
          <div key={item.id}>
            <label className="check">
              <input
                type="checkbox"
                checked={!omit.includes(item.id)}
                onChange={(e) =>
                  setOmit(e.target.checked ? omit.filter((x) => x !== item.id) : [...omit, item.id])
                }
              />
              {old ? 'Update' : 'Add'} {targets.length ? 'target' : item.kind} · {item.title} {item.date}
            </label>
            {old && (
              <small>
                Previously · {old.title} · {old.end || old.day}
              </small>
            )}
            {targets.map((t) => (
              <small key={t.field}>
                {t.field} · {t.value} {t.unit}/{t.frequency}{' '}
              </small>
            ))}
            {!old && !targets.length && item.kind === 'goal' && entry.end! >= today && (
              <Button disabled={busy} variant="ghost" onClick={() => plan(entry)}>
                Plan with AI
              </Button>
            )}
            {plans[entry.id]?.map((r) => (
              <p key={r.id}>
                {r.day} · {r.title} {r.repeat === 'Daily' ? '· recurring' : ''}
              </p>
            ))}
          </div>
        ))}
        {!!changes.length && (
          <Button disabled={!chosen.length || busy} onClick={apply}>
            Apply selected
          </Button>
        )}
        {notice && <small role="status">{notice}</small>}
      </div>
    </Panel>
  )
}
