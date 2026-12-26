import { weak } from '@/lib/revision'
import { cloud } from '@/lib/storage'
import { pickPractice } from '@/lib/provider'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check } from 'lucide-react'
import { useApp } from './ui'
import { difficulty, matching, names, topicFor, topics, todaysPractice, type Topic } from '@/lib/practice'
import { solves, problem, githubSolves, withChecks } from '@/lib/leetcode'

export function Practice() {
  const { rows, day, prefs, save, message } = useApp()
  const task = todaysPractice(rows, day)
  const [chosen, choose] = useState<Topic>()
  const topic = chosen ?? task?.topic ?? names.find((t) => weak(prefs).includes(t)) ?? 'Arrays'
  const logs = solves(rows, [day, day])
  const remaining =
    (task?.count ?? prefs.trackerGoals?.['leetcode-day']?.value ?? 2) -
    matching(logs, task?.topic, task?.level)
  const past = new Set(rows.filter((r) => r.category === 'LeetCode').map((r) => r.source))
  const [ai, setAI] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const candidates = topics[topic]
    .filter((s) => chosen || !task?.level || difficulty(s).toLowerCase() === task.level)
    .filter((s) => !logs.some((l) => l.source === s))
    .sort((a, b) => Number(past.has(a)) - Number(past.has(b)))
  const picks = [...new Set([...ai.filter((s) => candidates.includes(s)), ...candidates])].slice(
    0,
    Math.min(3, Math.max(0, remaining)),
  )
  async function suggest() {
    setBusy(true)
    try {
      const result = await pickPractice(
        day,
        topic +
          ' · weak topics ' +
          weak(prefs).slice(0, 5).join(', ') +
          ' · ' +
          (prefs.focusMinutes || 45) +
          ' min · ' +
          past.size +
          ' prior problems',
        candidates,
        candidates.filter((s) => past.has(s)),
        picks.length,
      )
      const valid = [...new Set(result.filter((s) => candidates.includes(s)))]
      if (!valid.length) throw Error()
      setAI(valid)
    } catch {
      message('AI unavailable · Showing local practice picks')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="practice">
      <div className="practiceTools">
        <select
          aria-label="Problem topic"
          value={topic}
          disabled={busy}
          onChange={(e) => {
            setAI([])
            choose(e.target.value as Topic)
          }}
        >
          {names.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        {cloud && picks.length > 0 && (
          <button className="link" disabled={busy} onClick={suggest}>
            {busy ? 'Choosing…' : 'Choose with AI'}
          </button>
        )}
      </div>
      {remaining <= 0 && <small>Daily set complete</small>}
      {logs.map((r) => (
        <div className="pick" key={r.id}>
          <Check size={15} />
          <span>{r.title}</span>
          <small>{r.tags || topicFor(r.source || '') || 'Other'}</small>
        </div>
      ))}
      {picks.map((slug) => (
        <div className="pick" key={slug}>
          <button
            aria-label={'Mark solved ' + slug}
            onClick={() => {
              save(...withChecks(rows, [problem(slug, day)!]))
              message('Solution logged')
            }}
          >
            <span />
          </button>
          <a target="_blank" rel="noreferrer" href={'https://leetcode.com/problems/' + slug + '/'}>
            {slug.replaceAll('-', ' ')} <ArrowUpRight size={14} />
          </a>
        </div>
      ))}
    </div>
  )
}

export function RepoSync() {
  const store = useApp()
  const latest = useRef(store)
  useEffect(() => {
    latest.current = store
  })
  const repo = store.prefs.leetcodeRepo
  const cursor = store.prefs.leetcodeCursor
  const zone = store.prefs.zone
  const [error, setError] = useState('')
  useEffect(() => {
    if (!repo || !cursor) return
    let disposed = false,
      busy = false,
      last = 0
    async function sync() {
      if (!repo || !cursor || disposed || busy || document.hidden || Date.now() - last < 60000) return
      busy = true
      last = Date.now()
      try {
        let head = ''
        const items = await githubSolves(repo, zone, cursor, (sha) => {
          head = sha
        })
        if (disposed) return
        setError('')
        if (!head || head === cursor) return
        const { today, rows, update, message, prefs } = latest.current
        if (prefs.leetcodeRepo !== repo || prefs.leetcodeCursor !== cursor) return
        const added = withChecks(
          rows,
          items.filter((i) => i.day <= today),
        )
        update({ leetcodeCursor: head }, added)
        if (added.length) message('LeetCode progress synced')
      } catch {
        if (!disposed) setError('Sync paused · Preview GitHub to catch up')
      } finally {
        busy = false
      }
    }
    void sync()
    window.addEventListener('focus', sync)
    const timer = setInterval(sync, 300000)
    return () => {
      disposed = true
      window.removeEventListener('focus', sync)
      clearInterval(timer)
    }
  }, [repo, cursor, zone])
  return repo && cursor ? <small>{error || 'GitHub sync on'}</small> : null
}
