import { useState } from 'react'
import { z } from 'zod'
import { entrySchema, type Entry } from '@/lib/model'
import { Button, Field, useApp } from './ui'

const planSchema = z.array(entrySchema).min(1).max(200)

export function ImportPlan() {
  const { data, save, message } = useApp()
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<Entry[]>([])
  const [error, setError] = useState('')

  function review() {
    try {
      const entries = planSchema.parse(JSON.parse(text))
      const seen = new Set<string>()
      const existing = new Set(data.records.map((record) => record.id))
      for (const entry of entries) {
        if (!['goal', 'task', 'habit'].includes(entry.kind) || entry.deleted)
          throw Error('A plan can contain active goals, tasks and habits.')
        if (seen.has(entry.id)) throw Error('The plan has a duplicate record ID.')
        seen.add(entry.id)
      }
      const fresh = entries.filter((entry) => !existing.has(entry.id))
      if (!fresh.length) throw Error('These plan entries are already in your workspace.')
      if (fresh.some((entry) => entry.parent && !seen.has(entry.parent) && !existing.has(entry.parent)))
        throw Error('A plan entry points to a missing parent.')
      setPreview(fresh)
      setError('')
    } catch (err) {
      setPreview([])
      setError(
        err instanceof Error && !(err instanceof SyntaxError || err instanceof z.ZodError)
          ? err.message
          : 'Paste a valid AXIOM plan containing goals, tasks and habits.',
      )
    }
  }

  return (
    <details>
      <summary>Import plan</summary>
      <div className="stack">
        <Field label="Plan JSON">
          <textarea
            rows={5}
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setPreview([])
              setError('')
            }}
          />
        </Field>
        <Button variant="outline" disabled={!text.trim()} onClick={review}>
          Review import
        </Button>
        {error && <p role="alert">{error}</p>}
        {preview.length > 0 && (
          <>
            <p>
              {preview.filter((r) => r.kind === 'goal').length} goals and{' '}
              {preview.filter((r) => r.kind !== 'goal').length} actions to add.
            </p>
            <ul>
              {preview
                .filter((r) => r.kind === 'goal' && !r.parent)
                .map((goal) => (
                  <li key={goal.id}>{goal.title}</li>
                ))}
            </ul>
            <Button
              onClick={() => {
                const existing = new Set(data.records.map((record) => record.id))
                const fresh = preview.filter((entry) => !existing.has(entry.id))
                if (fresh.length) save(...fresh)
                setPreview([])
                setText('')
                message('Added ' + fresh.length + ' plan entries')
              }}
            >
              Add plan entries
            </Button>
          </>
        )}
      </div>
    </details>
  )
}
