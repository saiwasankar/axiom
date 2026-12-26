import { useState } from 'react'
import { useApp } from './ui'
import { problem, solves } from '@/lib/leetcode'
import { names, topicFor, difficulty } from '@/lib/practice'
import { add } from '@/lib/dates'
import { ratings, revise, weak } from '@/lib/revision'
export function Revision({ compact = false }: { compact?: boolean }) {
  const { rows, prefs, today, update, message } = useApp()
  const revisions = prefs.revisions || {}
  const queue = Object.entries(revisions).sort((a, b) => a[1].next.localeCompare(b[1].next))
  const due = queue.filter(([, r]) => r.next <= today)
  const logs = solves(rows, ['1900-01-01', today])
  const solved = new Set(logs.map((r) => r.source!))
  const all = new Set([...solved, ...Object.keys(revisions)])
  const [input, set] = useState('')
  const slug = problem(input, today)?.source || ''
  const [level, choose] = useState(''),
    [tag, select] = useState('')
  const topic = tag || revisions[slug]?.topic || topicFor(slug) || 'Other'
  const diff = level || revisions[slug]?.difficulty || difficulty(slug)
  function load(s: string) {
    set(s)
    choose('')
    select('')
  }
  if (compact)
    return due.length ? (
      <a
        className="link"
        href={'https://leetcode.com/problems/' + encodeURIComponent(due[0][0]) + '/'}
        target="_blank"
        rel="noreferrer"
      >
        {due.length} due · Revise {due[0][0]}
      </a>
    ) : null
  const dates = new Set(logs.map((r) => r.day))
  let streak = 0
  for (let d = dates.has(today) ? today : add(today, -1); dates.has(d); d = add(d, -1)) streak++
  const reviews = queue.flatMap(([, r]) => r.history.slice(1))
  const levels = ['Easy', 'Medium', 'Hard', 'Unknown']
  return (
    <details className="daily">
      <summary>Practice history & spaced revision · {due.length} due</summary>
      <div className="stack">
        <p>
          {solved.size} solved · {all.size} attempted · {streak} day streak ·{' '}
          {reviews.length
            ? Math.round(reviews.filter((n) => n === 0).length / reviews.length) + '% unaided revisions'
            : 'No repeat ratings yet'}
        </p>
        <small>
          {levels
            .map(
              (l) =>
                l + ' ' + [...solved].filter((s) => (revisions[s]?.difficulty || difficulty(s)) === l).length,
            )
            .join(' · ')}
        </small>
        <p>
          Covered ·{' '}
          {[...new Set([...all].map((s) => revisions[s]?.topic || topicFor(s) || 'Other'))].join(', ') || '—'}
        </p>
        <p>Needs work · {[...new Set(weak(prefs))].join(', ') || '—'}</p>
        <label>
          Rate an attempt · rating never logs a solve
          <input placeholder="Problem slug or link" value={input} onChange={(e) => load(e.target.value)} />
        </label>
        <div className="dayFields">
          <label>
            Difficulty
            <select value={diff} onChange={(e) => choose(e.target.value)}>
              {levels.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label>
            Topic
            <select value={topic} onChange={(e) => select(e.target.value)}>
              {[...names, 'Other'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="dayActions">
          {ratings.map((l, i) => (
            <button
              className="link"
              key={l}
              disabled={!slug}
              onClick={() => {
                const r = revise(revisions[slug], i, today, diff, topic)
                update({ revisions: { ...revisions, [slug]: r } })
                message('Review on ' + r.next)
                load('')
              }}
            >
              {l}
            </button>
          ))}
        </div>
        {queue.map(([s, r]) => (
          <div className="dayActions" key={s}>
            <a
              target="_blank"
              rel="noreferrer"
              href={'https://leetcode.com/problems/' + encodeURIComponent(s) + '/'}
            >
              {s}
            </a>
            {r.next}
            <button className="link" onClick={() => load(s)}>
              Rate
            </button>
            <button
              className="link"
              onClick={() => update({ revisions: Object.fromEntries(queue.filter(([k]) => s !== k)) })}
            >
              Stop revision
            </button>
          </div>
        ))}
        {[...solved]
          .filter((s) => !revisions[s])
          .map((s) => (
            <button className="link" key={s} onClick={() => load(s)}>
              Rate {s}
            </button>
          ))}
      </div>
    </details>
  )
}
