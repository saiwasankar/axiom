import { useState } from 'react'
import { cloud } from '@/lib/storage'
import { extractTargets } from '@/lib/provider'
import { detect, targetPatch } from '@/lib/targets'
import { type CardName } from '@/lib/model'
import { Button, useApp } from './ui'
export function TargetsReview({
  text,
  done,
  finish,
}: {
  text: string
  done?: (remaining: string) => void
  finish?: (remaining: string, patch: Partial<import('@/lib/model').Prefs>) => void
}) {
  const { prefs, update, message, today } = useApp()
  const [ai, setAi] = useState<{ input: string; lines: string[]; remaining: string }>()
  const [busy, setBusy] = useState(false)
  const suggestion = ai?.input === text ? ai : undefined
  const { targets, remaining } = suggestion
    ? { targets: detect(suggestion.lines.join('\n')).targets, remaining: suggestion.remaining }
    : detect(text)
  if (!targets.length)
    return cloud && text.trim() ? (
      <Button
        variant="ghost"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          try {
            const result = await extractTargets(text, today)
            if (!detect(result.lines.join('\n')).targets.length) message('No measurable targets found')
            else setAi({ input: text, ...result })
          } catch {
            message('Could not extract targets. Include an amount, unit and frequency.')
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? 'Checking…' : 'Find targets with AI'}
      </Button>
    ) : null
  return (
    <div className="panel stack">
      <strong>Dashboard targets</strong>
      {targets.map((t) => (
        <div className="row" key={t.field}>
          <span>{t.card === 'Nutrition' ? t.field : t.card}</span>
          <b>
            {t.value} {t.unit} / {t.frequency}
          </b>
        </div>
      ))}
      <Button
        onClick={() => {
          const patch = targetPatch(prefs, targets)
          if (finish) finish(remaining, patch)
          else {
            update(patch)
            done?.(remaining)
          }
          message('Dashboard targets saved')
        }}
      >
        Apply targets
      </Button>
    </div>
  )
}
export function TargetLabel({ card }: { card: CardName }) {
  const { prefs } = useApp()
  return (
    <>
      {Object.values(prefs.trackerGoals || {})
        .filter(
          (t) =>
            t.card === card && !(t.frequency === 'day' && ['water', 'calories', 'protein'].includes(t.field)),
        )
        .map((t) => (
          <small key={t.field}>
            Goal · {t.value} {t.unit} {t.card === 'Nutrition' ? t.field : ''} / {t.frequency}
          </small>
        ))}
    </>
  )
}
