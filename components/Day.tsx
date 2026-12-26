import { learn } from '@/lib/personal'
import { useState, useEffect } from 'react'
import { Mic, X } from 'lucide-react'
import { Button, Icon, useApp } from './ui'
import { Voice, TimelineDraft } from './PlanControls'
import { add, fmt } from '@/lib/dates'
import { completed, occurrences, duration, goalStats, percent } from '@/lib/engine'
import { make, type Entry, type Prefs, dataSchema } from '@/lib/model'
import { detect, targetPatch, type Target } from '@/lib/targets'
import {
  roadmap,
  gaps,
  pending,
  localIntent,
  schedule,
  mins,
  stamp,
  once,
  task,
  type Intent,
} from '@/lib/day'
import { interpret } from '@/lib/provider'
import { cloud } from '@/lib/storage'
import { MealHint } from './Meals'
import { Evening } from './Evening'

export function Daily() {
  const { prefs, rows, briefKey, planText, setPlanText, update, time, today, go, message } = useApp()
  const [expanded, expand] = useState(prefs.brief !== today && localStorage.getItem(briefKey) !== today)
  const [view, open] = useState(planText ? 'plan' : '')
  const [text, write] = useState(planText)
  const [online, connect] = useState(!!cloud && !planText)
  const [busy, wait] = useState(false)
  const [goals, outline] = useState<Entry[]>([])
  const [plan, set] = useState<Entry[]>([])
  const [targets, change] = useState<Target[]>([])
  const [notes, note] = useState<string[]>([])
  const [variation, vary] = useState(0)
  const [cache, remember] = useState<{ text: string; items: Intent[]; targets: string[] }>()
  const [undo, restore] = useState<{
    patch: Partial<Prefs>
    expected: Partial<Prefs>
    old: Entry[]
    after: Entry[]
  }>()
  const [energy, feel] = useState('Normal')
  const due = pending(rows, today)
  const [registered, register] = useState<Entry[]>([])
  const active = occurrences(
    rows.filter((r) => ['habit', 'event', 'academic', 'task'].includes(r.kind)),
    [today, today],
  )
    .filter((r) => !completed(rows, r))
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''))
  const next = active.filter((r) => r.time)
  const free = gaps(rows, prefs, today, time).reduce((n, [a, b]) => n + b - a, 0)
  const deadlines = rows.filter(
    (r) =>
      (r.due || r.end || r.day) >= today &&
      (r.due || r.end || r.day) <= add(today, 7) &&
      (r.kind === 'academic' || r.due || r.kind === 'goal') &&
      !completed(rows, r),
  )
  const checkin = !prefs.energyOff && prefs.energyDay !== today && time >= (prefs.energyTime || '18:00')
  useEffect(() => {
    localStorage.setItem(briefKey, today)
    setPlanText('')
  }, [today, briefKey, setPlanText])
  async function generate(mood = energy, selected?: Entry[]) {
    wait(true)
    feel(mood)
    open('plan')
    register(rows)
    const info: string[] = []
    outline([])
    if (
      !selected &&
      /\bdsa\b.*\b(six|6) months?\b/i.test(text) &&
      !/[?]|completed|finished|never|don't/i.test(text)
    ) {
      const records = roadmap(today, prefs)
      if (rows.some((r) => r.source === 'dsa-roadmap' && r.end! >= today))
        info.push('Your DSA roadmap is already active.')
      else if (records.filter((r) => r.kind === 'goal').length < 7)
        info.push('Your days off leave a month without practice dates.')
      else outline(records)
      note(info)
      set([])
      change([])
      wait(false)
      return
    }
    try {
      let result = cache?.text === text ? cache : undefined
      if (/less hectic/i.test(text)) mood = 'Exhausted'
      let existing =
        selected ||
        due
          .filter(
            (r) =>
              once(r) &&
              !r.locked &&
              (!r.time ||
                r.day < today ||
                /reschedule/i.test(text) ||
                (r.time >= time && (mood !== 'Normal' || /reschedule/i.test(text)))),
          )
          .slice(0, 6)
      const limit = text.match(/(?:only have|free period for) (\d+|one|an?) (hour|min)/i)
      const shift = text.match(/shift everything after (.+?) by (\d+) min/i)
      if (selected) result = { text, items: [], targets: [] }
      else if (limit) {
        const length = (+limit[1] || 1) * (limit[2].startsWith('h') ? 60 : 1)
        existing = due
          .filter((r) => once(r) && !r.locked && !r.time && (r.amount || 15) <= length)
          .slice(0, 1)
          .map((r) => ({ ...r, amount: r.amount || Math.min(25, length) }))
        if (!existing.length) info.push('No pending task fits this window.')
        result = { text, items: [], targets: [] }
      } else if (shift) {
        const anchor = next.find((r) => r.title.toLowerCase().includes(shift[1].toLowerCase()))
        existing = []
        const items = anchor
          ? next
              .filter(
                (r) =>
                  !r.locked &&
                  once(r) &&
                  task(r) &&
                  mins(r.time!) >= mins(anchor.time!) + (anchor.amount || 30) &&
                  mins(r.time!) + Number(shift[2]) < 1440,
              )
              .reverse()
              .map((r) => ({ title: r.title, move: true, time: stamp(mins(r.time!) + Number(shift[2])) }))
          : []
        result = { text, items, targets: [] }
      } else if (/keep tomorrow evening free/i.test(text)) {
        existing = []
        result = {
          text,
          items: [{ title: 'Evening off', day: add(today, 1), time: '18:00', minutes: 300, fixed: true }],
          targets: [],
        }
      } else if (!result) {
        const summary = JSON.stringify({
          time,
          fixed: next.map((r) => [r.title, r.time, r.amount]),
          pending: due.slice(0, 10).map((r) => r.title),
          goals: rows
            .filter((r) => r.kind === 'goal' && r.end! >= today)
            .slice(0, 5)
            .map((r) => r.title),
          preferences: prefs.learn ? prefs.memory : undefined,
        })
        let parsed
        if (
          online &&
          text.trim() &&
          !/^(reschedule my incomplete tasks|make today less hectic)\.?$/i.test(text)
        )
          try {
            parsed = await interpret(text, today, summary)
          } catch {
            info.push('AI unavailable · Check the local interpretation.')
          }
        result = {
          text,
          ...(parsed ||
            localIntent(
              /^(reschedule my incomplete tasks|make today less hectic)/i.test(text) ? '' : text,
              today,
            )),
        }
        remember(result)
      }
      if (
        !selected &&
        text.trim() &&
        !result.items.length &&
        !/reschedule|less hectic|only have|free period/i.test(text)
      )
        existing = []
      if (mood === 'Energetic' && !existing.length && !result.items.length)
        result = {
          ...result,
          items: [{ title: 'Optional focus session', minutes: prefs.focusMinutes || 25 }],
        }
      if (mood === 'Exhausted')
        info.push('45 min to recover · Shorter study blocks · Flexible work moves to tomorrow')
      const draft = schedule(
        rows,
        prefs,
        today,
        time,
        result.items,
        existing,
        mood,
        variation,
        !!limit && !selected,
      )
      if (
        !selected &&
        text.trim() &&
        !result.items.length &&
        !result.targets.length &&
        !existing.length &&
        !limit &&
        !shift
      )
        info.push('Use AI Assistant for questions and completed activity logs.')
      if (limit && !selected) {
        const end = mins(time) + (+limit[1] || 1) * (limit[2].startsWith('h') ? 60 : 1)
        draft.plan = draft.plan.filter((r) => mins(r.time!) + (r.amount || 0) <= end)
      }
      if (selected && draft.plan.length === 0) info.push('Nothing moved. Check locked tasks or deadlines.')
      set(draft.plan)
      note([...info, ...draft.notes])
      change(detect(result.targets.join('\n')).targets)
      vary(variation + 1)
    } catch {
      note(['Could not interpret that. Edit the transcript and retry.'])
      set([])
      change([])
    } finally {
      wait(false)
    }
  }
  function approve() {
    const patch: Partial<Prefs> = targets.length ? targetPatch(prefs, targets) : {}
    const changes = [...plan, ...goals]
    if (
      changes.some((r) =>
        registered.some(
          (old) => old.id === r.id && (!rows.includes(old) || old.locked || completed(rows, old)),
        ),
      )
    )
      return message('An activity changed. Regenerate the plan.')
    if (prefs.learn) {
      patch.memory = { ...learn(prefs, rows, changes, 'Dashboard'), 'Planning style': energy }
      for (const r of changes.filter((r) => task(r) && rows.some((x) => x.id === r.id && x.day < r.day))) {
        const k = 'Deferred · ' + r.title.slice(0, 50)
        patch.memory[k] = String((Number(patch.memory[k]) || 0) + 1)
      }
    }
    if (prefs.manualLayout) {
      delete patch.order
      delete patch.hidden
    }
    if (!prefs.manualLayout && changes.some((r) => /leet ?code|DSA/i.test(r.title)))
      patch.hidden = (patch.hidden || prefs.hidden).filter((c) => c !== 'LeetCode')
    const old = changes.map(
      (r) => rows.find((a) => a.id === r.id) || { ...r, deleted: new Date().toISOString() },
    )
    if (!dataSchema.safeParse({ prefs: { ...prefs, ...patch }, records: changes }).success)
      return message('Check the edited plan.')
    update({ ...patch, energyDay: checkin ? today : prefs.energyDay }, changes)
    restore({
      patch: Object.fromEntries(Object.keys(patch).map((k) => [k, prefs[k as keyof Prefs]])),
      old,
      expected: patch,
      after: changes,
    })
    outline([])
    set([])
    write('')
    note([])
    change([])
    open('')
    expand(false)
    message('Day updated')
  }
  return (
    <section className="daily">
      <div className="dayActions">
        <Button size="sm" onClick={() => open(view === 'plan' ? '' : 'plan')}>
          <Mic size={15} />
          Plan my day
        </Button>
        <button className="link" onClick={() => expand(!expanded)}>
          {expanded ? 'Dismiss briefing' : 'Morning briefing'}
        </button>
        <button className="link" onClick={() => open(view === 'review' ? '' : 'review')}>
          Evening review
        </button>
        {!checkin && (
          <button className="link" onClick={() => open(view === 'energy' ? '' : 'energy')}>
            Energy
          </button>
        )}
        {undo && (
          <button
            className="link"
            onClick={() => {
              if (
                Object.entries(undo.expected).some(
                  ([k, v]) => k !== 'memory' && prefs[k as keyof Prefs] !== v,
                ) ||
                undo.after.some(
                  (r) =>
                    !rows.includes(r) ||
                    completed(rows, r) ||
                    rows.some((x) => x.parent === r.id && !undo.after.includes(x)),
                )
              )
                return message('Plan changed. Review it in Calendar.')
              update({ ...undo.patch, memory: prefs.memory }, undo.old)
              restore(undefined)
            }}
          >
            Undo plan
          </button>
        )}
      </div>
      {expanded && (
        <div className="brief">
          <b>
            Good {time < '12:00' ? 'morning' : time < '17:00' ? 'afternoon' : 'evening'}, {prefs.name}
          </b>
          <p>
            {duration(free)} free · {due.length} pending · {due.filter((r) => r.day < today).length} overdue
          </p>
          {due.length > 0 && (
            <p>
              Prioritize ·{' '}
              {due
                .slice(0, 3)
                .map((r) => r.title)
                .join(' · ')}
            </p>
          )}
          {next.length > 0 && (
            <p>
              {next
                .slice(0, 4)
                .map((r) => r.time + ' ' + r.title)
                .join(' · ')}
            </p>
          )}
          {deadlines.length > 0 && (
            <p>
              Due soon ·{' '}
              {deadlines
                .slice(0, 3)
                .map((r) => r.title + ' ' + fmt(r.due || r.end || r.day))
                .join(' · ')}
            </p>
          )}
          {active.some((r) => r.kind === 'habit') && (
            <p>
              Routines ·{' '}
              {active
                .filter((r) => r.kind === 'habit')
                .map((r) => r.title)
                .join(' · ')}
            </p>
          )}
          {rows
            .filter((r) => r.kind === 'goal' && r.day <= today && r.end! >= today && !r.parent)
            .slice(0, 2)
            .map((g) => (
              <small key={g.id}>
                {g.title} · {percent(goalStats(g, rows, prefs, today).pct)}{' '}
              </small>
            ))}
          {!prefs.hidden.includes('Nutrition') && <MealHint breakfast />}
        </div>
      )}
      {(checkin || view === 'energy') && (
        <div className="dayActions">
          How are you feeling?{' '}
          {['Exhausted', 'Normal', 'Energetic'].map((m) => (
            <button
              className="link"
              disabled={busy}
              key={m}
              onClick={() => {
                update({ energyDay: today })
                void generate(m)
              }}
            >
              {m}
            </button>
          ))}
          {checkin && (
            <Icon label="Dismiss check-in" onClick={() => update({ energyDay: today })}>
              <X size={16} />
            </Icon>
          )}
        </div>
      )}
      {view === 'plan' && (
        <div className="stack">
          <Voice
            value={text}
            set={(s) => {
              write(s)
              set([])
              outline([])
              note([])
              change([])
            }}
            label="Describe your commitments, goals and available time"
            busy={busy}
          />
          {cloud && (
            <label>
              <input
                type="checkbox"
                checked={online}
                onChange={(e) => {
                  connect(e.target.checked)
                  remember(undefined)
                }}
              />{' '}
              Use AI for planning · Shares your transcript, today's schedule, tasks, goals and enabled
              patterns
            </label>
          )}
          <div className="dayActions">
            <Button disabled={busy} onClick={() => generate()}>
              {busy ? 'Planning…' : variation ? 'Regenerate' : 'Preview day'}
            </Button>
            <button className="link" disabled={busy} onClick={() => generate('Exhausted')}>
              Make it lighter
            </button>
            <button
              className="link"
              onClick={() => set([...plan, make('task', today, { title: 'New task', amount: 30 })])}
            >
              Add another task
            </button>
            <button className="link" onClick={() => go('Calendar')}>
              Timetable
            </button>
          </div>
          {!busy && (
            <>
              {notes.map((s, i) => (
                <small key={i}>{s}</small>
              ))}
              {variation > 0 && !goals.length && !plan.length && !targets.length && (
                <p>No new slots proposed. Try another date or add a task.</p>
              )}
              {targets.map((t) => (
                <div className="dayActions" key={t.field}>
                  Target · {t.field} {t.value} {t.unit} / {t.frequency}
                  <button className="link" onClick={() => change(targets.filter((a) => a !== t))}>
                    Remove
                  </button>
                </div>
              ))}
              {!!goals.length && (
                <div className="brief">
                  <b>DSA · Six months</b>
                  <p>
                    One practice problem per active day. Revisit a missed problem at the end of each week.
                    Rest days and holidays excluded.
                  </p>
                  {goals
                    .filter((g) => g.kind === 'goal' && g.parent)
                    .map((g) => (
                      <p key={g.id}>
                        {fmt(g.day)} · {g.title} · {g.target} sessions
                      </p>
                    ))}
                  <button className="link" onClick={() => outline([])}>
                    Remove roadmap
                  </button>
                </div>
              )}
              {!!(plan.length || targets.length || goals.length) && (
                <TimelineDraft plan={plan} set={set} approve={approve} label="Approve day" />
              )}
            </>
          )}
        </div>
      )}
      {view === 'review' && (
        <Evening
          move={(items) => {
            write('')
            void generate('Normal', items)
          }}
        />
      )}
    </section>
  )
}
