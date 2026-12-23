import { ArrowDown, ArrowUp } from 'lucide-react'
import { Button, Icon } from './ui'
import { type Prefs, cards } from '@/lib/model'
export function LayoutPicker({ p, patch }: { p: Prefs; patch: (x: Partial<Prefs>) => void }) {
  function move(i: number, n: number) {
    const order = p.order.slice()
    order.splice(i + n, 0, ...order.splice(i, 1))
    patch({ order })
  }
  return (
    <div className="stack">
      {p.order.map((name, i) => (
        <div key={name} className="row">
          <label className="check flex-1">
            <input
              type="checkbox"
              checked={!p.hidden.includes(name)}
              onChange={(e) =>
                patch({ hidden: e.target.checked ? p.hidden.filter((t) => t !== name) : [...p.hidden, name] })
              }
            />
            {name}
          </label>
          <Icon label={'Move ' + name + ' up'} disabled={!i} onClick={() => move(i, -1)}>
            <ArrowUp />
          </Icon>
          <Icon
            label={'Move ' + name + ' down'}
            disabled={i === p.order.length - 1}
            onClick={() => move(i, 1)}
          >
            <ArrowDown />
          </Icon>
        </div>
      ))}
      <Button variant="ghost" onClick={() => patch({ order: [...cards], hidden: [] })}>
        Reset layout
      </Button>
    </div>
  )
}
