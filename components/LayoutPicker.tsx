import { arrange } from '@/lib/targets'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { Button, Icon } from './ui'
import { type Prefs, cards, extras, isExtra } from '@/lib/model'
import { activityIcons } from './ActivityTile'

export function LayoutPicker({ p, patch }: { p: Prefs; patch: (x: Partial<Prefs>) => void }) {
  const active = p.order.filter((name) => !p.hidden.includes(name))
  function move(i: number, n: number) {
    const order = p.order.slice()
    const a = order.indexOf(active[i]),
      b = order.indexOf(active[i + n])
    ;[order[a], order[b]] = [order[b], order[a]]
    patch({ order, manualLayout: true })
  }
  return (
    <div className="layoutList">
      <small>Optional trackers</small>
      <div className="optionalGrid">
        {extras.map((name) => {
          const Glyph = activityIcons[name]
          const enabled = active.includes(name)
          return (
            <label key={name}>
              <Glyph size={17} />
              {name}
              <input
                type="checkbox"
                checked={enabled}
                onChange={() => patch(enabled ? { hidden: [...p.hidden, name] } : arrange(p, [name]))}
              />
            </label>
          )
        })}
      </div>
      <small>Home screen · {active.length} selected</small>
      {p.order.map((name) => {
        const i = active.indexOf(name)
        if (isExtra(name) && i < 0) return null
        return (
          <div key={name} className="row">
            <label className="check flex-1">
              <input
                type="checkbox"
                aria-label={isExtra(name) ? 'Show ' + name : name}
                checked={i >= 0}
                onChange={(e) =>
                  patch({
                    hidden: e.target.checked ? p.hidden.filter((t) => t !== name) : [...p.hidden, name],
                  })
                }
              />
              {name}
            </label>
            {i >= 0 && (
              <>
                <Icon label={'Move ' + name + ' up'} disabled={!i} onClick={() => move(i, -1)}>
                  <ArrowUp />
                </Icon>
                <Icon
                  label={'Move ' + name + ' down'}
                  disabled={i === active.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown />
                </Icon>
              </>
            )}
          </div>
        )
      })}
      <Button
        variant="ghost"
        onClick={() => patch({ manualLayout: false, order: [...cards], hidden: [...extras] })}
      >
        Reset layout
      </Button>
    </div>
  )
}
