import { Revision } from './Revision'
import { Practice, RepoSync } from './Practice'
import { names } from '@/lib/practice'
import { useState } from 'react'
import { Braces, Settings2 } from 'lucide-react'
import { fmt, span } from '@/lib/dates'
import { ratio } from '@/lib/engine'
import { fresh, githubSolves, problem, solves, undoSolve, withChecks } from '@/lib/leetcode'
import type { Entry } from '@/lib/model'
import { Button, Icon, Meter, Pop, useApp } from './ui'

export function LeetCodeTile() {
  const { rows, day, today, range, period, prefs, show } = useApp()
  const open = () => show({ view: 'leetcode' })
  return (
    <section className="panel tile activityTile" data-card="LeetCode">
      <div className="sectionTitle">
        <h3>
          <Braces size={19} />
          LeetCode
        </h3>
        <Icon label="Manage LeetCode" onClick={open}>
          <Settings2 />
        </Icon>
      </div>
      <div className="solveStats">
        {(['day', 'year'] as const).map((key) => {
          const daily = key === 'day'
          if (daily && period === 'Yearly') return null
          const count = new Set(solves(rows, daily ? range : span(day, 'Yearly')).map((r) => r.source)).size
          const target =
            !daily || period === 'Today' ? prefs.trackerGoals?.['leetcode-' + key]?.value : undefined
          return (
            <div key={key}>
              <div className="solveCount">
                <span>
                  {daily
                    ? period === 'Today'
                      ? day === today
                        ? 'Today'
                        : fmt(day)
                      : period
                    : day.slice(0, 4)}
                </span>
                <b>
                  {count}
                  {target ? ' / ' + target : ''} {target && count >= target ? '✓' : ''}
                </b>
              </div>
              {target ? <Meter value={ratio(count, target)} /> : null}
            </div>
          )
        })}
      </div>
      {period === 'Today' && day <= today && <Practice key={day} />}
      <Revision compact />
      <RepoSync />
      <button className="tileAction" onClick={open}>
        Log solves &amp; set goals
      </button>
    </section>
  )
}
export function LeetCodeDialog() {
  const { prefs, day, today, rows, save, update, message, show } = useApp()
  const [date, setDate] = useState(day > today ? today : day)
  const [text, setText] = useState('')
  const [repo, setRepo] = useState(prefs.leetcodeRepo ?? '')
  const [head, setHead] = useState('')
  const [topic, setTopic] = useState('')
  const [pending, setPending] = useState<Entry[]>([])
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const logs = solves(rows, [date, date])
  function apply(items: Entry[]) {
    const records = withChecks(rows, items)
    if (!records.length) {
      setStatus('Already logged for this date.')
      return
    }
    save(...records)
    setText('')
    setPending([])
    setStatus(
      'Saved · ' + (records.some((r) => r.kind === 'check') ? 'Matching task completed' : 'Progress updated'),
    )
  }
  return (
    <Pop title="LeetCode">
      <Revision />
      <div className="stack">
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget)
            const trackerGoals = { ...prefs.trackerGoals }
            for (const frequency of ['day', 'year']) {
              const field = 'leetcode-' + frequency
              const value = Number(data.get(frequency))
              if (value) trackerGoals[field] = { field, frequency, value, card: 'LeetCode', unit: 'problems' }
              else delete trackerGoals[field]
            }
            update({ trackerGoals })
            message('LeetCode goals saved')
            show(null)
          }}
        >
          <div className="two">
            {['day', 'year'].map((k) => (
              <label key={k}>
                Problems per {k}
                <input
                  type="number"
                  name={k}
                  min={1}
                  max={100000}
                  defaultValue={prefs.trackerGoals?.['leetcode-' + k]?.value}
                  placeholder={k === 'day' ? 'e.g. 2' : 'e.g. 100'}
                />
              </label>
            ))}
          </div>
          <small>Repeats count once per day and once per year.</small>
          <Button type="submit">Save goals</Button>
        </form>
        <div className="row">
          <a href="https://leetcode.com/problemset/" target="_blank" rel="noreferrer">
            Open LeetCode ↗
          </a>
        </div>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            const items = text
              .trim()
              .split(/\n+/)
              .map((x) => problem(x, date))
            if (items.some((x) => !x)) {
              setStatus('Use a problem URL or slug like two-sum.')
              return
            }
            apply((items as Entry[]).map((r) => ({ ...r, tags: r.tags || topic || undefined })))
          }}
        >
          <label>
            Practice date
            <input type="date" required max={today} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            Solved problems
            <textarea
              required
              placeholder="https://leetcode.com/problems/two-sum/"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <small>
            One link or slug per line. Matching daily LeetCode tasks are checked off automatically.
          </small>
          <select
            aria-label="Topic for untagged problems"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          >
            <option value="">Detect topic</option>
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <Button type="submit">Log solved problems</Button>
        </form>
        {logs.map((r) => (
          <div className="row" key={r.id}>
            <span>
              {r.title} · {r.tags || 'Other'}
            </span>
            <Button
              variant="ghost"
              onClick={() => {
                save(...undoSolve(rows, r))
                setStatus('Removed')
              }}
            >
              Undo
            </Button>
          </div>
        ))}
        <p role="status">{status}</p>
        <details>
          <summary>Import from GitHub</summary>
          <div className="stack">
            <small>
              Preview the latest 12 commits from a public solutions repo. Use numbered folders like
              0001-two-sum. Only select accepted solutions. Dates follow commit times.
            </small>
            <label>
              Public repository
              <input
                disabled={busy}
                placeholder="owner/repository"
                value={repo}
                onChange={(e) => {
                  setHead('')
                  setRepo(e.target.value)
                  setPending([])
                }}
              />
            </label>
            <Button
              disabled={busy || !repo.trim()}
              onClick={async () => {
                setBusy(true)
                setPending([])
                setStatus('')
                try {
                  let latest = ''
                  const items = fresh(
                    rows,
                    await githubSolves(repo.trim(), prefs.zone, undefined, (sha) => {
                      latest = sha
                    }),
                  ).filter((r) => r.day <= today)
                  setHead(latest)
                  setPending(items)
                  if (!items.length) setStatus('No new solutions in the last 12 commits.')
                } catch (e) {
                  setStatus(e instanceof Error ? e.message : 'Could not load GitHub. Try again.')
                } finally {
                  setBusy(false)
                }
              }}
            >
              {busy ? 'Checking…' : 'Preview solutions'}
            </Button>
            {head && (
              <>
                <small>
                  Enable only for your own accepted solutions. New numbered code commits count as solves while
                  this dashboard is open. Check at least every 12 commits. GitHub cannot verify acceptance.
                </small>
                <Button
                  variant="outline"
                  onClick={() => {
                    update({ leetcodeRepo: repo.trim(), leetcodeCursor: head })
                    setStatus('Sync enabled for new commits')
                  }}
                >
                  Sync new commits
                </Button>
              </>
            )}
            {pending.length > 0 && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  const data = new FormData(e.currentTarget)
                  const items = pending.filter((r) => data.has(r.id))
                  if (!items.length) {
                    setStatus('Select at least one solution.')
                    return
                  }
                  update(
                    {
                      leetcodeRepo: repo.trim(),
                      leetcodeCursor: repo.trim() === prefs.leetcodeRepo ? prefs.leetcodeCursor : undefined,
                    },
                    withChecks(rows, items),
                  )
                  setPending([])
                  setStatus('Solutions imported')
                }}
              >
                {pending.map((r) => (
                  <label className="check" key={r.id}>
                    <input type="checkbox" name={r.id} defaultChecked />
                    {r.day} · {r.title}
                  </label>
                ))}
                <Button type="submit">Import selected</Button>
              </form>
            )}
            {prefs.leetcodeRepo && (
              <Button
                variant="ghost"
                onClick={() => {
                  update({ leetcodeRepo: '', leetcodeCursor: undefined })
                  setHead('')
                  setRepo('')
                  setPending([])
                }}
              >
                Forget repository
              </Button>
            )}
          </div>
        </details>
      </div>
    </Pop>
  )
}
