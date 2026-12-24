'use client'
import { useState, useEffect, useRef } from 'react'
import { MotionConfig, motion } from 'motion/react'
import { Context, Button, routes, type Page, type Modal, type Store } from '@/components/ui'
import { Dashboard } from '@/components/Dashboard'
import { Shell } from '@/components/Shell'
import { local, span, between } from '@/lib/dates'
import { isFinance, empty, make, dataSchema, periods, type Period, type Entry, type Data } from '@/lib/model'
import { completed, occurs } from '@/lib/engine'
import { cloud, misconfigured, readData, writeData } from '@/lib/storage'
import dynamic from 'next/dynamic'
const loading = () => <p className="empty">Loading…</p>
const Modals = dynamic(() => import('@/components/Modals'), { loading })
const Views = dynamic(() => import('@/components/Views'), { loading })
const Settings = dynamic(() => import('@/components/Settings'), { loading })
const Assistant = dynamic(() => import('@/components/Assistant'), { loading })
const YearPlan = dynamic(() => import('@/components/YearPlan'))
const hash = async (text: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), (b) => b.toString(16)).join('-')
const slug = (p: Page) => p.toLowerCase().replaceAll(' & ', '-').replaceAll(' ', '-')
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
setUser(sessionStorage.getItem('axiom.unlocked') ? 'device' : '')
      return
    }
    const { data } = cloud.auth.onAuthStateChange((_, s) => setUser(s?.user.id || ''))
    return () => data.subscription.unsubscribe()
  }, [])
  if (error) return <p className="center">{error}</p>
  if (user === null) return <p className="center">Opening AXIOM…</p>
  return user ? (
    <Workspace key={user} autoSetup={!!cloud || sessionStorage.getItem('axiom.first-setup') === 'true'} />
  ) : (
    <Auth
      onDeviceAccess={() => {
        localStorage.setItem('axiom.device-access', 'true')
        sessionStorage.setItem('axiom.first-setup', 'true')
        setUser('device')
      }}
    />
  )
}
function Auth({ onDeviceAccess }: { onDeviceAccess: () => void }) {
  const [signup, setSignup] = useState(false),
    [msg, setMsg] = useState(''),
    [busy, setBusy] = useState(false)
  return (
    <main className="accessPage">
      <div className="accessArt" aria-hidden="true" />
      <form
        className="panel stack accessForm"
        onSubmit={async (e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          if (!cloud) {
            const pass = String(form.get('pass')),
              saved = localStorage.getItem('axiom.pass')
            const given = pass ? await hash(pass) : ''
            if (saved && given !== saved) return setMsg('That passcode does not match. Try again.')
            if (given) localStorage.setItem('axiom.pass', given)
            sessionStorage.setItem('axiom.unlocked', 'true')
            return onDeviceAccess()
          }
          const credentials = {
            email: String(form.get('email')).trim(),
            password: String(form.get('password')),
          }
          setBusy(true)
          setMsg('')
          try {
            const { data, error } = await (signup
              ? cloud.auth.signUp(credentials)
              : cloud.auth.signInWithPassword(credentials))
            if (error) setMsg(error.message)
            else if (!data.session) setMsg('Check your email to confirm your account, then sign in.')
          } catch {
            setMsg('Could not reach the sign-in service. Please try again.')
          } finally {
            setBusy(false)
          }
        }}
      >
        <img src="/icon.svg" alt="" width="36" height="36" />
        <h1>AXIOM</h1>
        {cloud ? (
          <>
            <h2>{signup ? 'Create your account' : 'Sign in to your workspace'}</h2>
            <label className="field">
              Email
              <input name="email" required type="email" autoComplete="email" />
            </label>
            <label className="field">
              Password
              <input
                name="password"
                required
                type="password"
                minLength={signup ? 8 : undefined}
                autoComplete={signup ? 'new-password' : 'current-password'}
              />
            </label>
            <Button type="submit" disabled={busy}>
              {busy ? 'Connecting…' : signup ? 'Create account' : 'Sign in'}
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setSignup(!signup)
                setMsg('')
              }}
            >
              {signup ? 'Back to sign in' : 'Create an account'}
            </Button>
          </>
        ) : (
          <>
            <h2>Your workspace</h2>
            <p>Set a passcode to lock the screen, or leave it empty. Your data stays in this browser.</p>
            <label className="field">
              Passcode
              <input name="pass" type="password" minLength={4} autoComplete="current-password" />
            </label>
            <Button type="submit">Continue on this device</Button>
          </>
        )}
        {msg && <p role="status">{msg}</p>}
      </form>
    </main>
  )
}
function Workspace({ autoSetup }: { autoSetup: boolean }) {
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
    if (data?.prefs.setup) sessionStorage.removeItem('axiom.first-setup')
  }, [data?.prefs.setup])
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
  const prefs = data.prefs,
    actual = day || today,
    range = span(actual, period)
  const all = data.records.filter((x) => !x.deleted),
    rows = all.filter((x) => !isFinance(x.kind)),
    selected = rows.filter((r) => between(r.day, range))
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
