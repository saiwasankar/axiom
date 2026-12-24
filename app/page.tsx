'use client'
import { useState, useEffect, useRef } from 'react'
import { MotionConfig, motion } from 'motion/react'
import { Context, Button, routes, type Page, type Modal, type Store } from '@/components/ui'
import { Dashboard } from '@/components/Dashboard'
import { Shell } from '@/components/Shell'
import { local, span, between } from '@/lib/dates'
import { isFinance, empty, make, dataSchema, periods, type Period, type Entry, type Data } from '@/lib/model'
import { annualGoals } from '@/lib/annual'
import { completed, occurs } from '@/lib/engine'
import { cloud, misconfigured, readData, writeData } from '@/lib/storage'
import dynamic from 'next/dynamic'
import EmailLogin from '@/components/EmailLogin'
import { Walkthrough, WalkthroughScope } from '@/components/Walkthrough'
const loading = () => <p className="empty">Loading…</p>
const Modals = dynamic(() => import('@/components/Modals'), { loading })
const Views = dynamic(() => import('@/components/Views'), { loading })
const Settings = dynamic(() => import('@/components/Settings'), { loading })
const Assistant = dynamic(() => import('@/components/Assistant'), { loading })
const YearPlan = dynamic(() => import('@/components/YearPlan'))
const slug = (p: Page) => p.toLowerCase().replaceAll(' & ', '-').replaceAll(' ', '-')
const localSessionKey = 'axiom.local-session'
const auroraPalettes = ['teal', 'violet', 'blue'] as const

function applyAuroraPalette(newLogin = false) {
  const key = 'axiom.aurora-palette'
  const previous = auroraPalettes.findIndex((palette) => palette === localStorage.getItem(key))
  const active = auroraPalettes.find((palette) => palette === sessionStorage.getItem(key))
  const palette = newLogin
    ? auroraPalettes[(previous + 1) % auroraPalettes.length]
    : (active ?? auroraPalettes[Math.max(previous, 0)])
  document.documentElement.dataset.auroraPalette = palette
  sessionStorage.setItem(key, palette)
  if (newLogin || previous < 0) localStorage.setItem(key, palette)
}

export default function App() {
  const [user, setUser] = useState<string | null>(null),
    [error, setError] = useState('')
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator)
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    if (misconfigured) {
      setError('Both Supabase environment variables are required.')
      return
    }
    if (!cloud) {
      const localSession = sessionStorage.getItem(localSessionKey) === 'true'
      if (localSession) applyAuroraPalette()
      setUser(localSession ? 'device' : '')
      return
    }
    let previousAccount: string | null = null
    const { data } = cloud.auth.onAuthStateChange((event, session) => {
      const account = session?.user
      const accountId = account?.email && account.email_confirmed_at ? account.id : ''
      if (accountId) {
        applyAuroraPalette(event === 'SIGNED_IN' && previousAccount !== null && accountId !== previousAccount)
      }
      previousAccount = accountId
      setUser(accountId)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  if (error) return <p className="center">{error}</p>
  if (user === null) return <p className="center">Opening AXIOM…</p>
  return user ? (
    <WalkthroughScope.Provider value={user}>
      <Workspace key={user} />
    </WalkthroughScope.Provider>
  ) : (
    <EmailLogin
      onLocalContinue={() => {
        if (cloud || misconfigured) return
        applyAuroraPalette(true)
        sessionStorage.setItem(localSessionKey, 'true')
        setUser('device')
      }}
    />
  )
}
function Workspace() {
  const snap = useRef({ data: empty, revision: 0 })
  const [data, setData] = useState<Data | null>(null),
    [problem, setProblem] = useState(''),
    [toast, message] = useState(''),
    [saving, setSaving] = useState(false)
  const [page, setPage] = useState<Page>('Dashboard'),
    [period, setPeriod] = useState<Period>('Today'),
    [day, setDay] = useState(''),
    [modal, show] = useState<Modal | null>(null),
    [unlocked, unlock] = useState(false)
  const [now, setNow] = useState(new Date())
  const queue = useRef(Promise.resolve()),
    failed = useRef(false),
    pending = useRef(0)
  useEffect(() => {
    const fromHash = () => {
      const next = routes.find((p) => slug(p) === location.hash.slice(1)) || 'Dashboard'
      setPage(next)
      show(null)
      unlock(false)
      window.scrollTo(0, 0)
    }
    fromHash()
    const remembered = localStorage.getItem('p27.range') as Period
    if (periods.includes(remembered)) setPeriod(remembered)
    else if (remembered) localStorage.removeItem('p27.range')
    readData()
      .then((s) => {
        snap.current = s
        setData(s.data)
        if (!s.data.prefs.setup) show({ view: 'setup' })
      })
      .catch((e) => setProblem(e.message))
    const interval = setInterval(() => setNow(new Date()), 15000)
    const keydown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        show({ view: 'search' })
      }
    }
    const guard = (e: BeforeUnloadEvent) => {
      if (pending.current) e.preventDefault()
    }
    const lock = () => {
      if (document.hidden && snap.current.data.prefs.pin) {
        unlock(false)
        show((m) => ((m?.item && isFinance(m.item.kind)) || m?.view === 'pin' ? null : m))
      }
    }
    window.addEventListener('hashchange', fromHash)
    window.addEventListener('keydown', keydown)
    window.addEventListener('beforeunload', guard)
    document.addEventListener('visibilitychange', lock)
    return () => {
      clearInterval(interval)
      window.removeEventListener('hashchange', fromHash)
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('beforeunload', guard)
      document.removeEventListener('visibilitychange', lock)
    }
  }, [])
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => message(''), 3000)
      return () => clearTimeout(id)
    }
  }, [toast])
  const { day: today, time } = local(data?.prefs.zone || 'Asia/Kolkata', now)
  const lastNotice = useRef(''),
    lastWater = useRef(Date.now())
  useEffect(() => {
    if (
      !data?.prefs.notify ||
      !('Notification' in window) ||
      Notification.permission !== 'granted' ||
      lastNotice.current === today + time
    )
      return
    lastNotice.current = today + time
    for (const r of data.records)
      if (!r.deleted && !isFinance(r.kind) && r.remind && r.time === time && occurs(r, today))
        new Notification('AXIOM', { body: r.title })
    if (data.prefs.waterInterval && Date.now() - lastWater.current >= data.prefs.waterInterval * 60000) {
      new Notification('AXIOM', { body: 'Water reminder' })
      lastWater.current = Date.now()
    }
  }, [time, today, data])
  if (problem)
    return (
      <div className="center">
        <div className="panel stack">
          <h2>Workspace unavailable</h2>
          <p>{problem}</p>
          <Button onClick={() => location.reload()}>Reload</Button>
        </div>
      </div>
    )
  if (!data) return loading()
  const prefs = data.prefs
  const all = data.records.filter((x) => !x.deleted)
  const rows = all.filter((x) => !isFinance(x.kind))
  const currentYear = today.slice(0, 4)
  const nextPlanYear =
    period === 'Yearly' && !day && !annualGoals(rows, today).length
      ? [...new Set(rows.filter((r) => r.kind === 'goal' && !r.parent).map((r) => r.day.slice(0, 4)))]
          .sort()
          .find((year) => year > currentYear && annualGoals(rows, year + '-01-01').length)
      : undefined
  const actual = day || (nextPlanYear ? nextPlanYear + '-01-01' : today)
  const range = span(actual, period)
  const selected = rows.filter((r) => between(r.day, range))
  function replace(next: Data) {
    const valid = dataSchema.safeParse(next)
    if (!valid.success) {
      message(valid.error.issues[0].message)
      return
    }
    setData(next)
    setSaving(true)
    pending.current++
    queue.current = queue.current.then(async () => {
      if (failed.current) return
      try {
        snap.current = await writeData(snap.current, next)
      } catch (e) {
        failed.current = true
        setProblem('Save failed. Unsaved changes will be lost on reload. ' + (e as Error).message)
      } finally {
        if (!--pending.current) setSaving(false)
      }
    })
  }
  const update: Store['update'] = (patch, items = []) => {
    const ids = new Set(items.map((x) => x.id))
    replace({
      prefs: { ...prefs, ...patch },
      records: [...items, ...data.records.filter((r) => !ids.has(r.id))],
    })
  }
  const save: Store['save'] = (...items) => update({}, items)
  const remove = (r: Entry) => {
    const deleted = new Date().toISOString()
    const ids = new Set([r.id])
    for (let i = 0; i < 8; i++)
      all.forEach((x) => {
        if (x.parent && ids.has(x.parent)) ids.add(x.id)
      })
    save(...all.filter((x) => ids.has(x.id)).map((x) => ({ ...x, deleted })))
  }
  const edit: Store['edit'] = (kind, fields = {}) =>
    show({
      view: 'edit',
      item: make(kind, kind === 'goal' && period === 'Yearly' ? range[0] : actual, {
        title: '',
        time,
        ...fields,
      }),
    })
  const toggle: Store['toggle'] = (r, step) => {
    const done = completed(rows, r, step)
    if (done) remove(done)
    else save(make('check', r.day, { title: r.title, parent: r.id, step, time }))
  }
  const go = (p: Page) => {
    show(null)
    if (p !== page) {
      location.hash = slug(p)
      setPage(p)
      unlock(false)
      window.scrollTo(0, 0)
    }
  }
  const store: Store = {
    data,
    prefs,
    rows,
    selected,
    range,
    period,
    setPeriod: (p) => {
      localStorage.setItem('p27.range', p)
      setPeriod(p)
    },
    day: actual,
    setDay: (d) => setDay(d === today ? '' : d),
    today,
    time,
    page,
    go,
    modal,
    show,
    edit,
    save,
    update,
    remove,
    replace,
    toggle,
    message,
    unlocked,
    unlock,
  }
  return (
    <Context.Provider value={store}>
      <MotionConfig reducedMotion="user">
        <Shell>
          <motion.div
            key={page}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24 }}
          >
            <Walkthrough screen={page === 'Dashboard' && period === 'Yearly' ? 'Yearly dashboard' : page} />
            {page === 'Dashboard' ? (
              <Dashboard />
            ) : page === 'Settings' ? (
              <Settings />
            ) : page === 'AI Assistant' ? (
              <Assistant />
            ) : (
              <Views />
            )}
          </motion.div>
        </Shell>
        <YearPlan />
        {modal && <Modals key={modal.view + modal.item?.id} />}
        {(toast || saving) && (
          <div role="status" className="toast">
            {saving ? 'Saving…' : toast}
          </div>
        )}
      </MotionConfig>
    </Context.Provider>
  )
}
