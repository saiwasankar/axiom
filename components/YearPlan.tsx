'use client'
import { useState } from 'react'
import { useApp } from '@/components/ui'
import { make, type Entry } from '@/lib/model'
import { completed } from '@/lib/engine'

const choices = {
  field: ['AI / ML', 'Web development'],
  time: ['1 hour', '2–3 hours', '4+ hours'],
  exercise: ['Gym', 'Walk or sport', 'Not now'],
}
const labels = { field: 'Which field do you like?', time: 'Free time on a college day?', exercise: 'How do you stay fit?' }
const career = {
  'AI / ML': ['Learn Python basics', 'Practise NumPy and pandas', 'Build one small ML project', 'Improve the ML project and put it on GitHub', 'List your skills and projects on LinkedIn', 'Learn deep learning basics', 'Build a second project with a demo', 'Build a small AI app', 'Practise mock interviews', 'Apply for off-campus roles', 'Explain your projects out loud', 'Plan your final semester'],
  'Web development': ['Revise HTML, CSS and JavaScript', 'Learn React', 'Build one full website', 'Add login and put it online', 'List your skills and projects on LinkedIn', 'Learn databases and APIs', 'Build a second project with a demo', 'Make your apps faster on mobile', 'Practise mock interviews', 'Apply for off-campus roles', 'Explain your projects out loud', 'Plan your final semester'],
}
const life = ['Make a 1-page resume', 'Ask a senior how they got an internship', 'Send 10 internship applications', 'Send 10 more internship applications', 'Collect notes and past papers before exams', 'Do an internship or a personal project', 'Update your resume', 'Prepare aptitude questions for placements', 'Check attendance and pending assignments', 'Follow up on applications', 'Collect notes and past papers before exams', 'Review the year and set new goals']
const names = 'January February March April May June July August September October November December'.split(' ')

export default function YearPlan() {
  const { rows, prefs, today, toggle, remove, update, modal, show } = useApp()
  const plan = rows.filter((r) => r.kind === 'task' && r.tags === 'Year plan').sort((a, b) => a.day.localeCompare(b.day))
  const routine = rows.filter((r) => r.kind === 'habit' && r.tags === 'Daily routine')
  const [open, setOpen] = useState(!plan.length),
    [redo, setRedo] = useState(false),
    [name, setName] = useState(prefs.name),
    [pick, setPick] = useState({ field: 'AI / ML', time: '2–3 hours', exercise: 'Gym' })
  const forced = modal?.view === 'setup'
  const asking = forced || redo || !plan.length
  function close() {
    setOpen(false)
    setRedo(false)
    if (forced) show(null)
  }
  function build() {
    const month = Number(today.slice(5, 7))
    const year = Number(today.slice(0, 4)) + (month === 12 ? 1 : 0)
    const dsa = pick.time === '1 hour' ? 10 : pick.time === '2–3 hours' ? 20 : 30
    const tasks = names.flatMap((_, i) => {
      if (month !== 12 && i + 1 < month) return []
      const exam = [4, 5, 11, 12].includes(i + 1)
      return [career[pick.field as keyof typeof career][i], life[i], `Solve ${exam ? dsa / 2 : dsa} coding problems`].map((title) =>
        make('task', `${year}-${String(i + 1).padStart(2, '0')}-28`, { title, tags: 'Year plan' }),
      )
    })
    const habits = [
      'Revise today’s classes (20 min)',
      'Practise coding (30 min)',
      pick.exercise === 'Gym' ? 'Gym or rest day' : pick.exercise === 'Walk or sport' ? 'Walk or play (30 min)' : '',
      'Sleep by 11:30 pm',
    ]
      .filter(Boolean)
      .map((title) => make('habit', today, { title, repeat: 'Daily', tags: 'Daily routine' }))
    const deleted = new Date().toISOString()
    update({ name: name.trim() || prefs.name, setup: true }, [...[...plan, ...routine].map((r) => ({ ...r, deleted })), ...tasks, ...habits])
    setRedo(false)
    if (forced) show(null)
  }
  const item = (r: Entry) => (
    <div key={r.id} style={{ display: 'flex', gap: 8, alignItems: 'start' }}>
      <label style={{ flex: 1 }}>
        <input type="checkbox" checked={!!completed(rows, r)} onChange={() => toggle(r)} />
        {r.title}
      </label>
      <button aria-label={'Delete ' + r.title} onClick={() => remove(r)}>✕</button>
    </div>
  )
  if (modal && !forced) return null
  if (!open && !forced) return <button className="planTab" onClick={() => setOpen(true)}>My plan</button>
  const months = [...new Set(plan.map((r) => r.day.slice(0, 7)))]
  const current = months.find((m) => m >= today.slice(0, 7)) || months.at(-1)
  return (
    <div className="plan" role="dialog" aria-label="My plan">
      <div>
        <button onClick={close}>{asking ? 'Skip for now' : 'Go to dashboard'}</button>
        {asking ? (
          <section>
            <h2>Set up in 30 seconds</h2>
            <label>
              Your name
              <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
            </label>
            {(Object.keys(choices) as (keyof typeof choices)[]).map((k) => (
              <div key={k}>
                <p>{labels[k]}</p>
                {choices[k].map((o) => (
                  <button key={o} aria-pressed={pick[k] === o} onClick={() => setPick({ ...pick, [k]: o })}>{o}</button>
                ))}
              </div>
            ))}
            <p><button aria-pressed="true" onClick={build}>Make my plan</button></p>
          </section>
        ) : (
          <>
            <section>
              <h2>Today</h2>
              {routine.map((r) => item({ ...r, day: today }))}
              <p><button onClick={() => setRedo(true)}>Make a new plan</button></p>
            </section>
            <div className="months">
              {months.map((m) => (
                <section key={m}>
                  <h3>{names[Number(m.slice(5)) - 1]} {m.slice(0, 4)}{m === current ? ' (now)' : ''}</h3>
                  {plan.filter((r) => r.day.startsWith(m)).map(item)}
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
