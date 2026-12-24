import { useState } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  ReactFlowProvider,
  Node,
  Edge,
  applyNodeChanges,
  BackgroundVariant,
} from '@xyflow/react'
import { Plus, Minus, Network, List } from 'lucide-react'
import { Head, Button, Icon, Panel, Meter, Empty, useApp } from './ui'
import { Entry, metrics, make } from '@/lib/model'
import { kind, goalStats, pretty, percent, sum } from '@/lib/engine'
import { annualGoals, yearCutoff } from '@/lib/annual'
import { between, fmt } from '@/lib/dates'
export default function Goals() {
  const { rows, prefs, show, save, message, range, day, today, period } = useApp()
  const [map, setMap] = useState(false),
    [expanded, expand] = useState<string[]>([])
  const goals = kind(rows, 'goal')
  const [allYears, setAllYears] = useState(false)
  const annual = period === 'Yearly' && !allYears
  const roots = annual
    ? annualGoals(rows, day)
    : goals.filter((g) => !g.parent && (allYears || (g.day <= range[1] && g.end! >= range[0])))
  const display: { g: Entry; level: number }[] = []
  function tree(g: Entry, level = 0) {
    if (level > 5) return
    display.push({ g, level })
    if (map || expanded.includes(g.id))
      goals.filter((x) => x.parent === g.id).forEach((x) => tree(x, level + 1))
  }
  roots.forEach((x) => tree(x))
  const cards = display.map(({ g, level }) => {
    const s = goalStats(g, rows, prefs, annual ? yearCutoff(day, today) : day > today ? today : day)
    const has = goals.some((x) => x.parent === g.id)
    const change = () =>
      expand(expanded.includes(g.id) ? expanded.filter((i) => i !== g.id) : [...expanded, g.id])
    return {
      g,
      level,
      revision: [
        g.id,
        g.title,
        g.tags,
        g.metric,
        g.end,
        s.pct,
        s.done,
        s.target,
        s.status,
        range.join(),
      ].join(),
      label: (
        <div className="goalNode">
          <div className="flex gap-2 items-center">
            {has && !map && (
              <Icon
                className="nodrag"
                label={expanded.includes(g.id) ? 'Collapse' : 'Expand'}
                onClick={change}
              >
                {expanded.includes(g.id) ? <Minus /> : <Plus />}
              </Icon>
            )}
            <button className="nodrag text-left flex-1" onClick={() => show({ view: 'goalDetail', item: g })}>
              <h3>{g.title}</h3>
              <small>
                {g.note?.startsWith('Measure in ') ? g.note.slice(11) : metrics[g.metric!]} ·{' '}
                {g.tags || 'Annual goal'} · {fmt(g.end!, { month: 'short', day: 'numeric', year: 'numeric' })}
              </small>
            </button>
            <b>{percent(s.pct)}</b>
          </div>
          <Meter value={s.pct} />
          {g.metric === 'manual' && s.remaining >= 1 && today >= g.day && today <= g.end! && (
            <button
              className="link nodrag"
              onClick={() => {
                const milestone = goals.find(
                  (x) =>
                    x.parent === g.id &&
                    x.tags === 'Monthly goal' &&
                    x.metric === 'manual' &&
                    x.day <= today &&
                    x.end! >= today,
                )
                save(make('progress', today, { amount: 1, parent: milestone?.id || g.id, title: g.title }))
                message('Added 1 to ' + g.title)
              }}
            >
              +1 {g.note?.startsWith('Measure in ') ? g.note.slice(11).replace(/s$/, '') : 'unit'} today
            </button>
          )}
          <small>
            {pretty(s.done)} of {pretty(s.target)} · {s.status} · +
            {pretty(
              sum(
                s.doneRows.filter((r) => between(r.day, range)),
                s.value,
              ),
            )}{' '}
            this period
          </small>
        </div>
      ),
    }
  })
  return (
    <>
      <Head title="Goals" subtitle="Open a goal to see its pace, milestones and contributing activities.">
        <Button variant="outline" onClick={() => setAllYears(!allYears)}>
          {allYears ? 'Selected period' : 'All years'}
        </Button>
        <Button variant="outline" onClick={() => setMap(!map)}>
          {map ? <List /> : <Network />}
          {map ? 'List' : 'Goal map'}
        </Button>
        <Button onClick={() => show({ view: 'setup' })}>
          <Plus />
          New goal
        </Button>
      </Head>
      {!cards.length ? (
        <Panel>
          <Empty>No active goals in this period.</Empty>
        </Panel>
      ) : map ? (
        <ReactFlowProvider>
          <MapView key={cards.map((c) => c.revision).join()} cards={cards} />
        </ReactFlowProvider>
      ) : (
        <div className="stack">
          {cards.map((c) => (
            <div
              key={c.g.id}
              className="panel cursor-pointer"
              style={{ marginLeft: c.level * 14 }}
              onClick={(e) => {
                if (!(e.target as Element).closest('button')) show({ view: 'goalDetail', item: c.g })
              }}
            >
              {c.label}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
function MapView({ cards }: { cards: { g: Entry; level: number; label: React.ReactNode }[] }) {
  const { save } = useApp()
  const [nodes, setNodes] = useState<Node[]>(() =>
    cards.map(({ g, level, label }, i) => ({
      id: g.id,
      position: { x: g.x ?? level * 360, y: g.y ?? i * 172 },
      data: { label },
      style: {
        background: 'var(--card)',
        border: '1px solid var(--blue)',
        color: 'var(--text)',
        borderRadius: 16,
        boxShadow: '0 0 30px #688bff19',
        width: 280,
        padding: 15,
      },
    })),
  )
  const edges: Edge[] = cards
    .filter((x) => x.g.parent)
    .map(({ g }) => ({
      id: g.id,
      source: g.parent!,
      target: g.id,
      style: { stroke: 'var(--blue)', strokeWidth: 2 },
    }))
  return (
    <div style={{ height: '64vh' }} className="panel">
      <ReactFlow
        fitView
        nodes={nodes}
        edges={edges}
        style={{ background: 'var(--bg)' }}
        nodesConnectable={false}
        deleteKeyCode={null}
        onNodesChange={(changes) => setNodes((ns) => applyNodeChanges(changes, ns))}
        onNodeDragStop={(_, n) => save({ ...cards.find((c) => c.g.id === n.id)!.g, ...n.position })}
      >
        <Background variant={BackgroundVariant.Dots} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  )
}
