import { local, span, between } from './dates'
import { make, type Entry } from './model'
import { completed, occurs } from './engine'
import { matching, practiceTask, topicFor } from './practice'

export function problem(input: string, day: string) {
  const slug = input
    .trim()
    .toLowerCase()
    .match(/^(?:https?:\/\/(?:www\.)?leetcode\.com\/problems\/)?([a-z0-9]+(?:-[a-z0-9]+)*)(?:[/?#].*)?$/)?.[1]
  if (!slug || slug.length > 180 || /^\d+$/.test(slug)) return
  return make('activity', day, {
    category: 'LeetCode',
    source: slug,
    tags: topicFor(slug),
    title: slug.replaceAll('-', ' '),
    amount: 1,
  })
}
export function solves(rows: Entry[], range: [string, string]) {
  return rows.filter(
    (r) => r.kind === 'activity' && r.category === 'LeetCode' && r.source && between(r.day, range),
  )
}
export function fresh(rows: Entry[], items: Entry[]) {
  const seen = new Set(
    rows.filter((r) => r.kind === 'activity' && r.category === 'LeetCode').map((r) => r.day + '/' + r.source),
  )
  return items.filter((r) => {
    const key = r.day + '/' + r.source
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
export function withChecks(rows: Entry[], items: Entry[]) {
  const added = fresh(rows, items)
  const checks: Entry[] = []
  for (const day of new Set(added.map((r) => r.day))) {
    const logs = solves([...rows, ...added], [day, day])
    for (const task of rows) {
      const target = practiceTask(task)
      if (!target || !occurs(task, day) || completed(rows, { ...task, day })) continue
      if (matching(logs, target.topic, target.level) >= target.count)
        checks.push(make('check', day, { title: task.title, parent: task.id, source: 'leetcode-auto' }))
    }
  }
  return [...added, ...checks]
}
export function undoSolve(rows: Entry[], item: Entry) {
  const logs = solves(
    rows.filter((r) => r.id !== item.id),
    span(item.day, 'Today'),
  )
  const checks = rows.filter((r) => {
    if (r.kind !== 'check' || r.day !== item.day || r.source !== 'leetcode-auto') return false
    const task = rows.find((t) => t.id === r.parent)
    const rule = task && practiceTask(task)
    return rule && matching(logs, rule.topic, rule.level) < rule.count
  })
  return [item, ...checks].map((r) => ({ ...r, deleted: new Date().toISOString() }))
}

// Public solution repositories only. Never request LeetCode credentials or fetch user-supplied URLs.
export async function githubSolves(
  repo: string,
  zone: string,
  cursor?: string,
  onHead?: (sha: string) => void,
) {
  if (!/^[\w-]+\/[\w.-]+$/.test(repo) || repo.endsWith('/.') || repo.endsWith('/..'))
    throw Error('Enter owner/repository.')
  async function read(path: string) {
    const response = await fetch('https://api.github.com/repos/' + repo + '/commits' + path, {
      credentials: 'omit',
      signal: AbortSignal.timeout(12000),
    })
    if (!response.ok)
      throw Error(
        response.status === 403 || response.status === 429
          ? 'GitHub limit reached. Try again later.'
          : 'Check the public repository name and try again.',
      )
    return response.json()
  }
  const commits: { sha: string; commit: { author: { date: string } } }[] = await read(
    cursor ? '?per_page=13' : '?per_page=12',
  )
  if (commits.length) onHead?.(commits[0].sha)
  if (cursor) {
    const at = commits.findIndex((c) => c.sha === cursor)
    if (at < 0) throw Error('Preview recent solutions to resume sync.')
    commits.splice(at)
  }
  const results: Entry[] = []
  for (let i = 0; i < commits.length; i += 3) {
    const batch = await Promise.all(
      commits.slice(i, i + 3).map(async (c) => {
        const { files } = await read('/' + c.sha)
        const day = local(zone, new Date(c.commit.author.date)).day
        return (files as { filename: string; status: string }[]).flatMap((f) => {
          if (
            !['added', 'modified'].includes(f.status) ||
            !/\.(py|java|cpp|c|js|ts|go|rs|rb|cs|kt|swift|sql|php|scala|dart|sh|mjs|cxx|cc)$/i.test(
              f.filename,
            )
          )
            return []
          const slug = f.filename.match(/(?:^|\/)\d+[-. ]+([a-z0-9]+(?:[- ]+[a-z0-9]+)*)(?=\/|\.)/i)?.[1]
          const item = slug && problem(slug.replace(/ +/g, '-'), day)
          return item ? [item] : []
        })
      }),
    )
    results.push(...batch.flat())
  }
  return fresh([], results)
}
