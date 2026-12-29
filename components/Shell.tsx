import { useState, useEffect } from 'react'
import {
  LayoutDashboard,
  Flag,
  CalendarDays,
  Target,
  Dumbbell,
  Salad,
  CodeXml,
  Library,
  SquareCheckBig,
  Wallet,
  Sparkles,
  ChartNoAxesCombined,
  Trophy,
  Settings,
  Search,
  PanelLeft,
  Plus,
  SlidersHorizontal,
  Bell,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
} from 'lucide-react'
import { useApp, Button, Icon, routes, type Page } from './ui'
import TodoDock from './TodoDock'
import MountainSketch from './MountainSketch'
import { ThemePicker } from './ThemePicker'
import { periods } from '@/lib/model'
import { fmt, shift, add } from '@/lib/dates'
const icons = [
  LayoutDashboard,
  CalendarDays,
  Target,
  Dumbbell,
  Salad,
  CodeXml,
  Library,
  SquareCheckBig,
  Wallet,
  Sparkles,
  ChartNoAxesCombined,
  Trophy,
  Settings,
]
const principles: Record<Page, string> = {
  Dashboard: 'Small actions compound.',
  Goals: 'Begin with the outcome.',
  Calendar: 'Make time for what matters.',
  'Gym & Fitness': 'Strength builds through repetition.',
  Study: 'Learn by doing.',
  Books: 'One page at a time.',
  'Diet & Nutrition': 'Look for patterns over time.',
  'Tasks & Habits': 'Start with one repeatable action.',
  Finance: 'Spend with intention.',
  Analytics: 'Measure what matters.',
  'AI Assistant': 'Ask a better question.',
  Leaderboard: 'Compare against your past self.',
  Settings: 'Define your own rules.',
  'Water intake': 'One glass at a time.',
  Sleep: 'Recovery matters.',
  Journal: 'Notice what changed.',
}
export function Shell({ children }: { children: React.ReactNode }) {
  const { page, go, show, prefs, period, setPeriod, day, setDay, today, range } = useApp()
  const [mini, setMini] = useState(false),
    [drawer, setDrawer] = useState(false)
  useEffect(() => {
    setMini(localStorage.getItem('p27.sidebar') === 'true')
  }, [])
  const collapse = () => {
    localStorage.setItem('p27.sidebar', String(!mini))
    setMini(!mini)
  }
  const nav = (p: Page) => {
    setDrawer(false)
    go(p)
  }
  const home = () => {
    setDay(today)
    setPeriod('Today')
    nav('Dashboard')
    window.scrollTo(0, 0)
  }
  const yearly = page === 'Dashboard' && period === 'Yearly'
  function navItem(p: Page) {
    const Item = icons[routes.indexOf(p)]
    return (
      <button key={p} title={p} className={'navItem ' + (p === page ? 'active' : '')} onClick={() => nav(p)}>
        <Item />
        <span>{p}</span>
      </button>
    )
  }
  return (
    <div className={'shell ' + (mini ? 'mini ' : '') + (drawer ? 'drawer' : '')}>
      {drawer && <button className="scrim" aria-label="Close navigation" onClick={() => setDrawer(false)} />}
      <aside>
        <div className="brand">
          <button onClick={home} aria-label="AXIOM">
            <img src="/icon.svg" alt="" />
            <strong>AXIOM</strong>
          </button>
          <Icon className="mobile" label="Close menu" onClick={() => setDrawer(false)}>
            <X />
          </Icon>
        </div>
        <nav>
          {[
            ['Workspace', 0, 3],
            ['Trackers', 3, 9],
            ['Insights', 9, 12],
          ].map(([title, start, end]) => (
            <div key={title}>
              <h5>{title}</h5>
              {routes
                .slice(+start, +end)
                .filter((p) => p !== 'AI Assistant')
                .map(navItem)}
              {title === 'Workspace' && (
                <>
                  <button
                    className="navItem"
                    title="My plan"
                    onClick={() => {
                      setDrawer(false)
                      show({ view: 'plan' })
                    }}
                  >
                    <Flag />
                    <span>My plan</span>
                  </button>
                  {navItem('AI Assistant')}
                </>
              )}
            </div>
          ))}
        </nav>
        <div className="sideBottom">
          {navItem('Settings')}
          <button className="profile" onClick={() => show({ view: 'menu' })} title="Profile">
            <b>{prefs.name.slice(0, 1).toUpperCase()}</b>
            <span>
              <strong>{prefs.name}</strong>
              <small>Personal space</small>
            </span>
            <ChevronsUpDown size={16} />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <Icon label="Toggle sidebar" className="desktop" onClick={collapse}>
            <PanelLeft />
          </Icon>
          <Icon label="Open menu" className="mobile" onClick={() => setDrawer(true)}>
            <Menu />
          </Icon>
          <div className="divider" />
          <strong>
            {page === 'Dashboard' ? (
              <>
                <span className="overviewName">Overview</span>
                <button className="smallBrand" onClick={home}>
                  AXIOM
                </button>
              </>
            ) : (
              page
            )}
          </strong>
          <span className="principle">{principles[page]}</span>
          <button className="search" aria-label="Search" onClick={() => show({ view: 'search' })}>
            <Search />
            <span>Search anything...</span>
            <kbd>⌘ K</kbd>
          </button>
          <ThemePicker />
          <TodoDock />
          <Icon label="Notifications" onClick={() => show({ view: 'alerts' })}>
            <Bell />
          </Icon>
          <Button className="quick" aria-label="Quick add" onClick={() => show({ view: 'quick' })}>
            <Plus />
            <span>Quick add</span>
          </Button>
        </header>
        <main>
          {page === 'Dashboard' && !yearly && <Hero />}
          {page !== 'Calendar' && (
            <div className={yearly ? 'toolbar yearToolbar' : 'toolbar'}>
              <div className="tabs periods">
                {periods.map((p) => (
                  <button
                    aria-pressed={p === period}
                    key={p}
                    onClick={() => {
                      setPeriod(p)
                      if (p === 'Today') setDay(today)
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
              {page === 'Dashboard' && !yearly ? (
                <Button variant="outline" aria-label="Customize" onClick={() => show({ view: 'customize' })}>
                  <SlidersHorizontal />
                  Customize
                </Button>
              ) : (
                <div className="dateChoice">
                  <Icon label="Previous period" onClick={() => setDay(shift(day, period, -1))}>
                    <ChevronLeft />
                  </Icon>
                  <label>
                    {period === 'Today'
                      ? fmt(day, { day: 'numeric', month: 'short', year: 'numeric' })
                      : period === 'Yearly'
                        ? day.slice(0, 4)
                        : fmt(range[0]) + ' – ' + fmt(range[1])}
                    <input
                      type="date"
                      value={day}
                      onChange={(e) => e.target.value && setDay(e.target.value)}
                    />
                  </label>
                  <Icon label="Next period" onClick={() => setDay(shift(day, period, 1))}>
                    <ChevronRight />
                  </Icon>
                </div>
              )}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  )
}
function Hero() {
  const { day, setDay, prefs, time, show, today, go } = useApp()
  const h = Number(time.slice(0, 2))
  return (
    <section className="hero axIntro">
      <MountainSketch />
      <div className="skyFlock" aria-hidden="true">
        {[0, 1, 2, 3].map((bird) => (
          <svg key={bird} viewBox="0 0 24 14">
            <path d="M12 9Q8 3 0 5Q7 5 11 11L14 10Z" />
            <path d="M12 9Q16 3 24 5Q17 5 13 11L10 10Z" />
          </svg>
        ))}
      </div>
      <div className="heroDate">
        <label>
          <CalendarDays size={15} />
          {fmt(day, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          <input
            aria-label="Dashboard date"
            type="date"
            value={day}
            onChange={(e) => e.target.value && setDay(e.target.value)}
          />
        </label>
        <Icon label="Previous day" onClick={() => setDay(add(day, -1))}>
          <ChevronLeft />
        </Icon>
        <Icon label="Next day" onClick={() => setDay(add(day, 1))}>
          <ChevronRight />
        </Icon>
      </div>
      <h1>
        {`Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}, `}
        <span>{prefs.name.trim()}</span>
      </h1>
      {prefs.intention && <p className="intention">{prefs.intention}</p>}
      {!prefs.setup ? (
        <button className="heroAction" onClick={() => show({ view: 'setup' })}>
          <Sparkles size={16} />
          Set up your space
          <ChevronRight size={15} />
        </button>
      ) : day === today ? (
        <button className="heroAction" onClick={() => go('AI Assistant')}>
          <Sparkles size={16} />
          Ask your assistant
          <ChevronRight size={15} />
        </button>
      ) : (
        <button className="heroAction" onClick={() => setDay(today)}>
          Back to today
          <ChevronRight size={15} />
        </button>
      )}
    </section>
  )
}
