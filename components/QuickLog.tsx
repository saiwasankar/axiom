import { useState } from 'react'
import { Plus } from 'lucide-react'
import { make, type Entry } from '@/lib/model'
import { useApp } from './ui'

type Tracker = 'water' | 'study' | 'meal' | 'workout'

export function QuickLog({ kind, title }: { kind: Tracker; title: string }) {
  const { rows, day, time, edit, save, remove, message } = useApp()
  const [last, setLast] = useState<Entry>()
  const [showOptions, setShowOptions] = useState(false)
  const key = 'axiom.quick-log.' + kind
  const [chosen, choose] = useState(() => localStorage.getItem(key) || '')
  const templates =
    kind === 'meal'
      ? rows.filter((r) => r.kind === 'meal' && r.saved)
      : kind === 'study'
        ? rows.filter((r) => r.kind === 'subject')
        : kind === 'workout'
          ? rows.filter((r) => r.kind === 'workout').filter((r, index) => index < 12 || r.id === chosen)
          : []
  const options =
    kind === 'water'
      ? [
          { id: '250', title: '250 ml' },
          { id: '500', title: '500 ml' },
        ]
      : kind === 'study'
        ? [
            { id: 'generic', title: 'Study · 25 min' },
            ...templates.map((r) => ({ id: r.id, title: r.title + ' · 25 min' })),
          ]
        : templates
  const selected =
    options.find((o) => o.id === chosen) ?? (kind === 'study' || kind === 'water' ? options[0] : undefined)
  const template = templates.find((r) => r.id === selected?.id)
  function log() {
    if (!selected) return edit(kind)
    const entry =
      kind === 'water'
        ? make(kind, day, { amount: Number(selected.id), time })
        : kind === 'study'
          ? make(kind, day, { title: template?.title || 'Study', amount: 25, time, parent: template?.id })
          : template &&
            make(
              kind,
              day,
              kind === 'meal'
                ? {
                    title: template.title,
                    time,
                    category: template.category,
                    calories: template.calories,
                    protein: template.protein,
                    carbs: template.carbs,
                    fat: template.fat,
                    fibre: template.fibre,
                    servings: template.servings,
                  }
                : {
                    title: template.title,
                    time,
                    exercises: template.exercises,
                    amount: template.amount,
                    category: template.category,
                  },
            )
    if (!entry) return
    save(entry)
    setLast(entry)
    message(kind === 'water' ? 'Added ' + selected.title + ' of water' : entry.title + ' logged')
  }
  return (
    <div className="quickLog">
      <button className="tileAction" onClick={log}>
        <Plus size={15} />
        {selected
          ? kind === 'meal' || kind === 'workout'
            ? 'Log ' + selected.title
            : selected.title
          : title}
      </button>
      <div className="quickLogLinks">
        {options.length > 0 && (
          <button
            className="link"
            aria-expanded={showOptions}
            aria-label={'Customize ' + kind + ' quick log'}
            onClick={() => setShowOptions(!showOptions)}
          >
            Customize
          </button>
        )}
        {selected && kind !== 'water' && (
          <button className="link" onClick={() => edit(kind)}>
            Details
          </button>
        )}
        {last?.day === day && rows.some((r) => r.id === last.id) && (
          <button
            className="link"
            onClick={() => {
              remove(last)
              setLast(undefined)
              message('Log undone')
            }}
          >
            Undo
          </button>
        )}
      </div>
      {showOptions && (
        <select
          aria-label={kind + ' quick-log preset'}
          value={selected?.id || ''}
          onChange={(e) => {
            choose(e.target.value)
            localStorage.setItem(key, e.target.value)
            setShowOptions(false)
          }}
        >
          {(kind === 'meal' || kind === 'workout') && <option value="">Open log form</option>}
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.title}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}
