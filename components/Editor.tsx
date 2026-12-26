import { conflict } from '@/lib/day'
import { requestAssistant } from '@/lib/provider'
import { cloud } from '@/lib/storage'
import { WeekDays } from './TaskCapture'
import { useState } from 'react'
import { Trash2, Plus, X } from 'lucide-react'
import { useApp, Pop, Button, Field, Icon } from './ui'
import { Entry, entrySchema, Exercise, macros, labels, metrics, stages } from '@/lib/model'
import { kind, volume, pretty, sum } from '@/lib/engine'
import { estimate, foods } from '@/lib/food'
import { annualArea } from '@/lib/annual'
import { days, span } from '@/lib/dates'
export const exercises: Record<string, string> = {
  'Bench press': 'Chest',
  'Incline press': 'Chest',
  'Push-up': 'Chest',
  'Chest fly': 'Chest',
  'Pull-up': 'Back',
  'Lat pulldown': 'Back',
  'Barbell row': 'Back',
  Deadlift: 'Back',
  'Back squat': 'Legs',
  'Leg press': 'Legs',
  Lunge: 'Legs',
  'Leg curl': 'Legs',
  'Calf raise': 'Legs',
  'Hip thrust': 'Glutes',
  'Biceps curl': 'Arms',
  'Hammer curl': 'Arms',
  'Triceps extension': 'Arms',
  'Overhead press': 'Shoulders',
  'Lateral raise': 'Shoulders',
  Plank: 'Core',
  Crunch: 'Core',
}
const freshExercise: Exercise = { name: '', muscle: 'Chest', sets: 1, reps: 1, weight: 0 }
const units = { calories: 'kcal', protein: 'g', fat: 'g', carbs: 'g', fibre: 'g', water: 'ml' }
export function Targets({
  draft,
  set,
}: {
  draft: Partial<Record<keyof typeof units, number>>
  set: (x: Partial<Record<keyof typeof units, number | undefined>>) => void
}) {
  return (
    <div className="fields">
      {(['water', ...macros] as const).map((key) => (
        <Field label={key[0].toUpperCase() + key.slice(1) + ' (' + units[key] + ')'} key={key}>
          <input
            type="number"
            step="any"
            min=".01"
            value={draft[key] ?? ''}
            placeholder="Optional"
            onChange={(e) => set({ [key]: Number(e.target.value) || undefined })}
          />
        </Field>
      ))}
    </div>
  )
}
export function Editor({ item }: { item: Entry }) {
  const { data, prefs, rows, save, show, remove, update, message, today } = useApp()
  const k = item.kind,
    existing = data.records.find((x) => x.id === item.id)
  const auto = ['body', 'water', 'sleep', 'progress'].includes(k)
  const defaults: Partial<Entry> = {
    ...(k === 'task'
      ? { priority: 'Medium', repeat: 'Once' }
      : k === 'habit'
        ? { repeat: 'Daily' }
        : k === 'meal'
          ? { category: 'Breakfast', servings: 1 }
          : k === 'workout'
            ? { exercises: [] }
            : k === 'academic'
              ? { category: 'Topic' }
              : k === 'money'
                ? { category: 'Expense' }
                : k === 'subscription'
                  ? { repeat: 'Monthly' }
                  : k === 'event'
                    ? { category: 'Personal' }
                    : k === 'goal'
                      ? { category: 'Cumulative', metric: 'workout', end: span(item.day, 'Yearly')[1] }
                      : {}),
  }
  const [r, setR] = useState<Entry>(() => {
    const draft = { ...defaults, ...item, title: item.title || (auto ? labels[k] : '') }
    if (k === 'goal' && !draft.tags && !draft.parent && !annualArea(draft.metric)) {
      draft.tags = 'Daily action'
    }
    return draft
  })
  const weekly = k === 'task' && r.taskPeriod === 'Weekly' && r.repeat === 'Daily' && r.end
  const week = weekly ? days(...span(weekly, 'Weekly')) : []
  const annual = k === 'goal' && !r.parent && (!r.tags || r.tags === stages[0])
  const [error, setError] = useState(''),
    [query, search] = useState(''),
    [confirm, ask] = useState(false),
    [description, describe] = useState('')
  const patch = (x: Partial<Entry>) => setR((prev) => ({ ...prev, ...x }))
  const text = (
    key: keyof Entry,
    label: string,
    required = false,
    placeholder = '',
    type = 'text',
    list?: string,
  ) => (
    <Field label={label}>
      <input
        type={type}
        required={required}
        placeholder={placeholder}
        list={list}
        value={String(r[key] ?? '')}
        onChange={(e) => patch({ [key]: e.target.value || undefined })}
      />
    </Field>
  )
  const num = (key: keyof Entry, label: string, required = false, min = 0) => (
    <Field key={key} label={label}>
      <input
        type="number"
        min={min}
        step="any"
        required={required}
        value={String(r[key] ?? '')}
        onChange={(e) => patch({ [key]: e.target.value === '' ? undefined : Number(e.target.value) })}
      />
    </Field>
  )
  const options = (key: keyof Entry, label: string, values: string[]) => (
    <Field label={label}>
      <select value={String(r[key] || values[0])} onChange={(e) => patch({ [key]: e.target.value })}>
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </Field>
  )
  const check = (key: 'saved' | 'remind' | 'locked', title: string) => (
    <label className="check">
      <input type="checkbox" checked={!!r[key]} onChange={(e) => patch({ [key]: e.target.checked })} />
      {title}
    </label>
  )
  const subjects = kind(rows, 'subject'),
    list = r.exercises || []
  function exercise(i: number, x: Partial<Exercise>) {
    patch({ exercises: list.map((e, j) => (j === i ? { ...e, ...x } : e)) })
  }
  const [estimating, setEstimating] = useState(false)
  function submit() {
    if (estimating) return
    if (weekly && week.every((d) => r.skip?.includes(d))) return setError('Choose at least one day.')
    if (annual && (r.day.slice(0, 4) !== r.end?.slice(0, 4) || r.day === r.end))
      return setError('Choose an annual goal within a single calendar year, or select a shorter level.')
    if (annual && !annualArea(r.metric))
      return setError('Choose an annual measure or change the level for a daily tracker.')
    if (
      k === 'goal' &&
      rows.some((c) => c.parent === r.id && c.kind === 'goal' && (c.day < r.day || c.end! > r.end!))
    )
      return setError('Update child milestones to fit these dates first.')
    if (k === 'goal' && r.parent) {
      const parentGoal = rows.find((g) => g.id === r.parent)
      if (parentGoal && (r.day < parentGoal.day || r.end! > parentGoal.end!))
        return setError('Keep this milestone within the parent goal dates.')
    }
    if (k === 'book') {
      const pages = (r.amount || 0) + sum(rows.filter((x) => x.kind === 'reading' && x.parent === r.id))
      if (!Number.isInteger(pages) || (r.target != null && (!Number.isInteger(r.target) || r.target < pages)))
        return setError('Use whole pages. Total pages must cover the pages already read.')
    }
    if (k === 'body' && !r.photo && !r.weight && !r.arm && !r.chest && !r.waist)
      return setError('Add a measurement or photo.')
    if (k === 'task' && r.subtasks) {
      const names = r.subtasks.filter(Boolean)
      if (names.length !== new Set(names).size) return setError('Give each subtask a distinct name.')
    }
    if (k === 'meal' && !macros.some((m) => r[m] != null))
      return setError('Enter at least one nutrition value.')
    if (k === 'workout' && list.some((x) => !x.name.trim())) return setError('Enter an exercise name.')
    const result = entrySchema.safeParse(r)
    if (!result.success) return setError(result.error.issues[0].message)
    const next = result.data
    if (next.source === 'timetable' && next.kind === 'event') {
      const error = conflict(rows, next, prefs)
      if (error) return setError(error)
    }
    if (annual) {
      next.tags = stages[0]
      if (!existing && next.day < today && today <= next.end!) next.paceStart = today
    } else if (k === 'goal') delete next.paceStart
    const links = rows
      .filter(
        (t) =>
          t.kind === 'check' &&
          t.parent === r.id &&
          existing?.day === t.day &&
          (!existing.repeat || existing.repeat === 'Once'),
      )
      .map((t) => ({ ...t, day: r.day, title: r.title }))

    if (k === 'study' && r.parent && !subjects.some((s) => s.id === r.parent)) next.parent = undefined
    if (k === 'book' && !existing) update({ currentBook: next.id }, [next])
    else if (k === 'workout' && !prefs.splits.includes(next.title))
      update({ splits: [...prefs.splits, next.title] }, [next])
    else save(next, ...links)
    show(null)
    message(existing ? 'Changes saved' : labels[k] + ' saved')
  }
  const history = kind(rows, 'meal'),
    unique = [...new Set(history.map((x) => x.title))]
      .map((t) => history.find((x) => x.title === t)!)
      .sort(
        (a, b) =>
          Number(!!b.saved) - Number(!!a.saved) ||
          history.filter((x) => x.title === b.title).length -
            history.filter((x) => x.title === a.title).length,
      )
  function useMeal(m: Partial<Entry>) {
    const { title, calories, protein, carbs, fat, fibre, source, servings } = m
    patch({ title, calories, protein, carbs, fat, fibre, source, servings })
    search('')
    setError('')
  }
  async function estimateMeal() {
    if (!description.trim() || estimating) return
    setError('')
    setEstimating(true)
    try {
      const reply = await requestAssistant(
        'Log the described food as exactly one meal proposal. Combine all ingredients including oil into a single total for the whole amount eaten. Include numeric calories in kcal and protein in grams. State portion assumptions concisely. If no food is described return no proposals.',
        r.day,
        description,
      )
      const [meal] = reply.proposals
      if (
        reply.proposals.length !== 1 ||
        meal.kind !== 'meal' ||
        meal.calories == null ||
        meal.protein == null
      )
        throw Error('Try adding portion sizes or estimate locally.')
      useMeal({ ...meal, servings: 1, source: ('AI estimate · ' + reply.answer).slice(0, 1000) })
    } catch (err) {
      setError((err as Error).message + ' You can also estimate locally.')
    } finally {
      setEstimating(false)
    }
  }
  const parent = rows.find((t) => t.id === r.parent)
  return (
    <Pop
      title={
        (existing ? 'Edit ' : k === 'goal' && parent ? 'Add subgoal' : 'Add ') +
        (k === 'goal' && parent ? '' : labels[k].toLowerCase())
      }
      wide={['workout', 'meal', 'goal'].includes(k)}
    >
      <form
        className="stack"
        aria-busy={estimating}
        inert={estimating}
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        {k === 'meal' && (
          <>
            <div className="stack">
              <Field label="Describe your meal for an estimate">
                <textarea
                  maxLength={2000}
                  value={description}
                  onChange={(e) => describe(e.target.value)}
                  placeholder="250 g cooked chicken breast, 1 tsp oil and a bowl of rice"
                />
              </Field>
              <div className="actions">
                {cloud && (
                  <Button disabled={!description.trim()} onClick={estimateMeal}>
                    {estimating ? 'Estimating…' : 'Estimate with AI'}
                  </Button>
                )}
                <Button
                  variant={cloud ? 'outline' : 'default'}
                  disabled={!description.trim()}
                  onClick={() => {
                    const meal = estimate(description)
                    if (meal) useMeal(meal)
                    else setError('No known foods found. Enter values manually.')
                  }}
                >
                  Estimate locally
                </Button>
              </div>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              {r.source && (
                <div className="mealResult" key={r.source}>
                  <strong>
                    {r.calories == null ? '—' : pretty(r.calories * (r.servings || 1))} kcal ·{' '}
                    {r.protein == null ? '—' : pretty(r.protein * (r.servings || 1))} g protein
                  </strong>
                  <small>{r.source}</small>
                  {!r.source.startsWith('AI estimate') && (
                    <small>Only recognized ingredients are counted.</small>
                  )}
                </div>
              )}
              <details>
                <summary>Saved meals & food search</summary>
                <Field label="Search foods, saved meals and frequent foods">
                  <input
                    placeholder="Search roti, dal, eggs…"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </Field>
                <div className="actions">
                  {unique
                    .filter((m) => m.title.toLowerCase().includes(query.toLowerCase()))
                    .slice(0, 4)
                    .map((m) => (
                      <Button key={m.id} size="sm" variant="secondary" onClick={() => useMeal(m)}>
                        {m.saved ? '★ ' : ''}
                        {m.title.slice(0, 23)}
                      </Button>
                    ))}
                  {foods
                    .filter((f) => f[0].toLowerCase().includes(query.toLowerCase()))
                    .slice(0, 6)
                    .map((f) => (
                      <Button key={f[0]} size="sm" variant="outline" onClick={() => useMeal(estimate(f[0])!)}>
                        {f[0]}
                      </Button>
                    ))}
                </div>
              </details>
            </div>
          </>
        )}
        <div className="fields">
          {!auto && (
            <div className="full">
              {text(
                'title',
                k === 'workout'
                  ? 'Split or workout name'
                  : k === 'study'
                    ? 'Topic or subject'
                    : k === 'budget'
                      ? 'Budget category'
                      : k === 'journal'
                        ? 'Entry title'
                        : 'Title',
                true,
                k === 'workout'
                  ? 'Select or type a split'
                  : k === 'book'
                    ? 'e.g. The Alchemist'
                    : k === 'goal'
                      ? 'e.g. Read 500 pages'
                      : k === 'task'
                        ? 'e.g. Review chapter 3'
                        : '',
                'text',
                k === 'workout' ? 'splits' : undefined,
              )}
            </div>
          )}
          {k === 'book' ? (
            <>
              {num('amount', existing ? 'Starting page' : 'Pages already read')}
              {num('target', 'Total pages (optional)', false, 1)}
            </>
          ) : weekly ? (
            <>
              <div className="full">
                <small>Days this week · completed days are locked</small>
                <WeekDays
                  week={week}
                  skip={r.skip || []}
                  locked={rows.filter((x) => x.kind === 'check' && x.parent === r.id).map((x) => x.day)}
                  onChange={(skip) => patch({ skip, day: week.find((d) => !skip.includes(d)) || r.day })}
                />
              </div>
              {text('time', 'Time', false, '', 'time')}
            </>
          ) : (
            <>
              {text(
                'day',
                ['habit', 'goal', 'subscription'].includes(k)
                  ? 'Start date'
                  : k === 'task'
                    ? 'Due date'
                    : 'Date',
                true,
                '',
                'date',
              )}
              {['goal', 'saving'].includes(k)
                ? text('end', 'Deadline', true, '', 'date')
                : text('time', 'Time', false, '', 'time')}
            </>
          )}
          {annual && !existing && r.day < today && r.end && today <= r.end && (
            <small className="full">
              Earlier entries count toward your goal. Pace tracking starts today.
            </small>
          )}
          {k === 'water' && num('amount', 'Amount (ml)', true, 1)}
          {k === 'sleep' && num('amount', 'Hours slept', true, 0.01)}
          {k === 'progress' && num('amount', 'Units completed', true, 0.01)}
          {k === 'workout' && (
            <>
              <datalist id="splits">
                {prefs.splits.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </datalist>
              {num('amount', 'Duration (minutes)', true, 1)}
              <div className="full stack">
                <div className="actions">
                  <h3>Exercises</h3>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => patch({ exercises: [...list, { ...freshExercise }] })}
                  >
                    <Plus />
                    Exercise
                  </Button>
                </div>
                <datalist id="exercise">
                  {Object.entries(exercises).map(([name, m]) => (
                    <option key={name} value={name}>
                      {m}
                    </option>
                  ))}
                </datalist>
                {list.map((ex, i) => (
                  <div className="fields exerciseEntry" key={i}>
                    <Field label="Exercise">
                      <input
                        required
                        list="exercise"
                        placeholder="Bench press"
                        value={ex.name}
                        onChange={(e) =>
                          exercise(i, {
                            name: e.target.value,
                            muscle: exercises[e.target.value] || ex.muscle,
                          })
                        }
                      />
                    </Field>
                    <Field label="Muscle group">
                      <input
                        required
                        value={ex.muscle}
                        onChange={(e) => exercise(i, { muscle: e.target.value })}
                      />
                    </Field>
                    <div className="full flex gap-2 items-end">
                      {(['sets', 'reps', 'weight'] as const).map((x) => (
                        <Field key={x} label={x === 'weight' ? 'kg' : x}>
                          <input
                            type="number"
                            required
                            min={x === 'weight' ? 0 : 1}
                            step={x === 'weight' ? 'any' : 1}
                            defaultValue={ex[x]}
                            onChange={(e) => exercise(i, { [x]: Number(e.target.value) })}
                          />
                        </Field>
                      ))}
                      <Icon
                        label="Remove exercise"
                        onClick={() => patch({ exercises: list.filter((_, j) => j !== i) })}
                      >
                        <X />
                      </Icon>
                    </div>
                  </div>
                ))}
                <p>Training volume · {pretty(volume(r))} kg</p>
              </div>
            </>
          )}
          {k === 'body' && (
            <>
              {num('weight', 'Bodyweight (kg)')}
              {num('waist', 'Waist (cm)')}
              {num('chest', 'Chest (cm)')}
              {num('arm', 'Arm (cm)')}
              <Field label="Optional private photo • JPEG, PNG or WebP up to 3 MB" full>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    if (f.size > 3000000) return setError('Please use a photo under 3 MB.')
                    const reader = new FileReader()
                    reader.onload = () => patch({ photo: String(reader.result) })
                    reader.readAsDataURL(f)
                  }}
                />
              </Field>
              {r.photo && (
                <div className="full">
                  <img className="max-h-56 rounded-xl" alt="Progress" src={r.photo} />
                  <Button variant="ghost" onClick={() => patch({ photo: undefined })}>
                    Remove photo
                  </Button>
                </div>
              )}
            </>
          )}
          {k === 'meal' && (
            <>
              {options('category', 'Meal', ['Breakfast', 'Lunch', 'Snacks', 'Dinner', 'Custom'])}
              {num('servings', 'Servings', true, 0.01)}
              {macros.map((key) => num(key, key + ' per serving (' + units[key] + ')'))}
              {check('saved', 'Save meal for reuse')}
              <p className="full">
                Total ·{' '}
                {macros
                  .filter((m) => r[m] != null)
                  .map((m) => pretty(r[m]! * (r.servings || 1)) + ' ' + units[m] + ' ' + m)
                  .join(' · ')}
              </p>
            </>
          )}
          {['task', 'event'].includes(k) && check('locked', 'Lock time in planner')}
          {k === 'task' && num('amount', 'Duration (minutes)')}
          {k === 'task' && text('due', 'Deadline', false, '', 'date')}
          {k === 'task' && (
            <>
              {options('priority', 'Priority', ['Medium', 'High', 'Low'])}
              {text('category', 'Category')}
              {text('tags', 'Tags')}
              <Field label="Subtasks • one per line" full>
                <textarea
                  value={r.subtasks?.join('\n') || ''}
                  onChange={(e) => patch({ subtasks: e.target.value.split('\n') })}
                />
              </Field>
            </>
          )}
          {k === 'event' && (
            <>
              {options('category', 'Activity', ['Personal', 'Workout', 'Study', 'Task'])}
              {num('amount', 'Duration (minutes)')}
            </>
          )}
          {!weekly && ['event', 'habit', 'task', 'subscription'].includes(k) && (
            <>
              {options(
                'repeat',
                'Repeat',
                k === 'habit'
                  ? ['Daily', 'Weekdays', 'Weekly', 'Monthly']
                  : k === 'subscription'
                    ? ['Monthly', 'Weekly']
                    : ['Once', 'Daily', 'Weekdays', 'Weekly', 'Monthly'],
              )}
              {r.repeat && r.repeat !== 'Once' && text('end', 'Repeat until', false, '', 'date')}
            </>
          )}
          {['event', 'habit', 'task', 'academic'].includes(k) && check('remind', 'Remind at this time')}
          {['study', 'academic'].includes(k) && (
            <Field label="Subject">
              <select value={r.parent || ''} onChange={(e) => patch({ parent: e.target.value || undefined })}>
                <option value="">General</option>
                {subjects.map((s) => (
                  <option value={s.id} key={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {k === 'study' && num('amount', 'Minutes', true, 1)}
          {k === 'academic' &&
            options('category', 'Type', [
              'Topic',
              'Chapter',
              'Exam',
              'Assignment',
              'DSA problem',
              'Coding practice',
              'Project milestone',
              'Certification',
              'Revision',
              'Study note',
            ])}
          {k === 'goal' && (
            <>
              <Field label="Goal type">
                <select
                  value={r.category}
                  onChange={(e) => {
                    const type = e.target.value
                    patch({
                      category: type,
                      related: undefined,
                      metric:
                        type === 'Habit-based'
                          ? 'habit'
                          : type === 'Milestone-based'
                            ? 'children'
                            : type === 'Cumulative'
                              ? 'workout'
                              : 'manual',
                      target: type === 'Deadline-based' ? 1 : r.target,
                    })
                  }}
                >
                  {['Cumulative', 'Habit-based', 'Milestone-based', 'Numerical', 'Deadline-based']
                    .filter((t) => !annual || t !== 'Habit-based' || r.category === t)
                    .map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                </select>
              </Field>
              <Field label="Measure automatically">
                <select
                  value={r.metric}
                  onChange={(e) => patch({ metric: e.target.value as Entry['metric'], related: undefined })}
                >
                  {Object.entries(metrics)
                    .filter(([key]) => !annual || annualArea(key as Entry['metric']) || r.metric === key)
                    .map(([v, l]) => (
                      <option value={v} key={v}>
                        {l}
                      </option>
                    ))}
                </select>
              </Field>
              {num('target', 'Target', true, 0.01)}
              <Field label="Level">
                <select
                  value={r.tags || stages[0]}
                  onChange={(e) => {
                    const tags = e.target.value
                    if (tags === stages[0] && !annualArea(r.metric))
                      patch({ tags, metric: 'manual', related: undefined })
                    else patch({ tags })
                  }}
                >
                  {stages.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
              {['habit', 'task', 'study', 'academic'].includes(r.metric!) && (
                <Field label="Limit to a subject or item" full>
                  <select
                    value={r.related || ''}
                    onChange={(e) => patch({ related: e.target.value || undefined })}
                  >
                    <option value="">All matching activity</option>
                    {rows
                      .filter((x) =>
                        ['study', 'academic'].includes(r.metric!)
                          ? x.kind === 'subject'
                          : x.kind === r.metric,
                      )
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                  </select>
                </Field>
              )}
              {r.metric === 'children' && (
                <small className="full">
                  Set the target to the number of milestones. Each completed child counts once.
                </small>
              )}
              {parent && <small className="full">Part of {parent.title}</small>}
            </>
          )}
          {k === 'money' && (
            <>
              {options('category', 'Type', ['Expense', 'Income', 'Savings'])}
              {text('tags', 'Category', true, 'Food, Travel…')}
              {r.category === 'Savings' && (
                <Field label="Savings goal">
                  <select
                    value={r.related || ''}
                    onChange={(e) => patch({ related: e.target.value || undefined })}
                  >
                    <option value="">None</option>
                    {kind(
                      data.records.filter((x) => !x.deleted),
                      'saving',
                    ).map((s) => (
                      <option value={s.id} key={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
            </>
          )}
          {['budget', 'money', 'saving', 'subscription'].includes(k) &&
            num('amount', 'Amount (' + prefs.currency + ')', true, 0.01)}
          {k === 'subscription' && text('tags', 'Category')}
          {k !== 'book' && (
            <Field label={k === 'journal' ? 'Reflection' : 'Notes'} full>
              <textarea
                required={k === 'journal'}
                value={r.note || ''}
                maxLength={12000}
                onChange={(e) => patch({ note: e.target.value })}
              />
            </Field>
          )}
        </div>
        {error && k !== 'meal' && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {confirm ? (
          <>
            <p>Move this record and any linked child records to Recently deleted?</p>
            <div className="actions dialogFooter">
              <Button
                variant="danger"
                onClick={() => {
                  remove(item)
                  show(null)
                }}
              >
                Confirm delete
              </Button>
              <Button variant="ghost" onClick={() => ask(false)}>
                Cancel
              </Button>
            </div>
          </>
        ) : (
          <div className="actions dialogFooter">
            {existing && (
              <Icon label="Delete" onClick={() => ask(true)}>
                <Trash2 />
              </Icon>
            )}
            <Button className="ml-auto" variant="ghost" onClick={() => show(null)}>
              Cancel
            </Button>
            <Button disabled={estimating} type="submit">
              {r.source ? 'Confirm and save' : existing ? 'Save changes' : 'Save ' + labels[k].toLowerCase()}
            </Button>
          </div>
        )}
      </form>
    </Pop>
  )
}
