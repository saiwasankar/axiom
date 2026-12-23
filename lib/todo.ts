export type TodoCommand =
  | { op: 'add' | 'done' | 'delete' | 'urgent'; name: string; tomorrow?: boolean }
  | { op: 'rename'; name: string; to: string }
  | { op: 'list' }

export function parseTodo(text: string): TodoCommand | null {
  const q = text.trim()
  if (/^(list|show)\b/i.test(q)) return { op: 'list' }
  const rename = q.match(/^(?:rename|change|edit)\s+(.+?)\s+to\s+(.+)$/i)
  if (rename) return { op: 'rename', name: rename[1], to: rename[2].slice(0, 120) }
  const m = q.match(/^(add|done|complete|finish|delete|remove|urgent)\s+(.+?)(\s+tomorrow)?$/i)
  if (!m) return null
  const verb = m[1].toLowerCase()
  const op = verb === 'add' ? 'add' : verb === 'urgent' ? 'urgent' : /delete|remove/.test(verb) ? 'delete' : 'done'
  return { op, name: m[2].slice(0, 120), tomorrow: !!m[3] }
}
