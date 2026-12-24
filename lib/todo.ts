export type TodoCommand =
  | { op: 'add' | 'done' | 'delete' | 'urgent'; name: string; tomorrow?: boolean }
  | { op: 'rename'; name: string; to: string }
  | { op: 'list' }

export function parseTodo(text: string, shorthand = true): TodoCommand | null {
  const q = text.trim().replace(/^please\s+/i, '')
  if (!shorthand && !/\btasks?\b/i.test(q)) return null
  if (q.endsWith('?') && !/^(list|show)\b/i.test(q)) return null
  if (/^(list|show)\b/i.test(q)) return { op: 'list' }
  const command = q.replace(
    /^(add|create|done|complete|finish|delete|remove|urgent|rename|change|edit)\s+(?:(?:a|the|my)\s+)?task\s*[: ]\s*/i,
    '$1 ',
  )
  const rename = command.match(/^(?:rename|change|edit)\s+(.+?)\s+to\s+(.+)$/i)
  if (rename) return { op: 'rename', name: rename[1], to: rename[2].slice(0, 120) }
  const m = command.match(/^(add|create|done|complete|finish|delete|remove|urgent)\s+(.+?)(\s+tomorrow)?$/i)
  if (!m) return null
  const verb = m[1].toLowerCase()
  const op = ['add', 'create'].includes(verb)
    ? 'add'
    : verb === 'urgent'
      ? 'urgent'
      : /delete|remove/.test(verb)
        ? 'delete'
        : 'done'
  return { op, name: m[2].slice(0, 120), tomorrow: !!m[3] }
}
