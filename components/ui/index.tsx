import { Walkthrough } from '../Walkthrough'
import * as Dialog from '@radix-ui/react-dialog'
import { X, ArrowUpRight, Plus, ChevronRight } from 'lucide-react'
import { cva, type VariantProps } from 'class-variance-authority'
import { twMerge } from 'tailwind-merge'
import { createContext, useContext, useId, type ComponentProps, type ReactNode } from 'react'
import { type Entry, type Kind, type Period, type Data, type Prefs } from '@/lib/model'
import { type Range, percent } from '@/lib/engine'
export const routes = [
  'Dashboard',
  'Calendar',
  'Goals',
  'Gym & Fitness',
  'Diet & Nutrition',
  'Study',
  'Tasks & Habits',
  'Finance',
  'AI Assistant',
  'Analytics',
  'Leaderboard',
  'Settings',
  'Water intake',
  'Sleep',
  'Journal',
] as const
export type Page = (typeof routes)[number]
export type Modal = {
  view:
    | 'setup'
    | 'plan'
    | 'quick'
    | 'search'
    | 'customize'
    | 'alerts'
    | 'targets'
    | 'food'
    | 'pin'
    | 'restore'
    | 'goalDetail'
    | 'edit'
    | 'menu'
  item?: Entry
  step?: number
}
export type Store = {
  data: Data
  prefs: Prefs
  rows: Entry[]
  selected: Entry[]
  range: Range
  period: Period
  setPeriod: (p: Period) => void
  today: string
  time: string
  day: string
  setDay: (d: string) => void
  page: Page
  go: (p: Page) => void
  show: (m: Modal | null) => void
  edit: (k: Kind, fields?: Partial<Entry>) => void
  save: (...items: Entry[]) => void
  update: (patch: Partial<Prefs>, items?: Entry[]) => void
  remove: (item: Entry) => void
  replace: (data: Data) => void
  toggle: (item: Entry, step?: string) => void
  message: (text: string) => void
  unlocked: boolean
  unlock: (v: boolean) => void
  modal: Modal | null
}
export const Context = createContext<Store | null>(null)
export function useApp() {
  return useContext(Context)!
}
const variants = cva('btn', {
  variants: {
    variant: {
      default: 'primary',
      secondary: 'secondary',
      ghost: 'ghost',
      danger: 'danger',
      outline: 'outlineBtn',
    },
    size: { default: '', sm: 'small', icon: 'icon' },
  },
  defaultVariants: { variant: 'default', size: 'default' },
})
export function Button({
  variant,
  size,
  className,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof variants>) {
  return <button type="button" className={twMerge(variants({ variant, size }), className)} {...props} />
}
export function Icon({ label, children, ...props }: ComponentProps<'button'> & { label: string }) {
  return (
    <Button size="icon" variant="ghost" aria-label={label} title={label} {...props}>
      {children}
    </Button>
  )
}
export function Pop({
  title,
  children,
  wide = false,
}: {
  title: string
  children: ReactNode
  wide?: boolean
}) {
  const { show, modal } = useApp()
  const tour = modal?.view === 'goalDetail' ? 'Goal details' : modal?.view === 'menu' ? 'Profile' : title
  return (
    <Dialog.Root
      open
      onOpenChange={(o) => {
        if (!o) show(null)
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className={'pop ' + (wide ? 'wide' : '')} aria-describedby={undefined}>
          <div className="popHead">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button size="icon" variant="ghost" aria-label="Close">
                <X />
              </Button>
            </Dialog.Close>
          </div>
          <Walkthrough screen={tour} />
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Field({
  label,
  children,
  full = false,
}: {
  label: string
  children: ReactNode
  full?: boolean
}) {
  return (
    <label className={full ? 'field full' : 'field'}>
      <span>{label}</span>
      {children}
    </label>
  )
}
export function Head({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children?: ReactNode
}) {
  return (
    <div className="head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="actions">{children}</div>
    </div>
  )
}
export function Panel({
  title,
  action,
  children,
  cls = '',
}: {
  title?: ReactNode
  action?: ReactNode
  children: ReactNode
  cls?: string
}) {
  return (
    <section className={'panel ' + cls}>
      {(title || action) && (
        <div className="sectionTitle">
          <h3>{title}</h3>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
export function Empty({ children = 'No entries for this period.' }: { children?: ReactNode }) {
  return <p className="empty">{children}</p>
}
export function Meter({ value, color = 'var(--blue)' }: { value?: number; color?: string }) {
  return (
    <div className="meter" title={percent(value)}>
      <div style={{ width: (value || 0) + '%', background: color }} />
    </div>
  )
}
export function Ring({ value }: { value?: number }) {
  const id = useId()
  return (
    <div className="completionRing">
      <svg viewBox="0 0 120 120">
        <defs>
          <linearGradient id={id} x1="0" x2=".8" y1="1" y2="0">
            <stop stopColor="#779bff" />
            <stop offset="1" stopColor="#c3a1ff" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="51" fill="none" stroke="#2a3040" strokeWidth="9" />
        <circle
          cx="60"
          cy="60"
          r="51"
          pathLength="100"
          fill="none"
          stroke={'url(#' + id + ')'}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={(value || 0) + ' 100'}
          style={{ transition: 'stroke-dasharray .7s' }}
        />
        <circle
          cx="60"
          cy="60"
          r="42"
          fill="none"
          stroke="#46516a"
          strokeWidth="2.5"
          pathLength="120"
          strokeDasharray=".46 1.54"
        />
      </svg>
      <div>
        <b>{percent(value)}</b>
        <small>{value == null ? 'No data' : 'Complete'}</small>
      </div>
    </div>
  )
}
export function Add({ k, text, fields }: { k: Kind; text?: string; fields?: Partial<Entry> }) {
  const { edit } = useApp()
  return text ? (
    <Button size="sm" variant="secondary" onClick={() => edit(k, fields)}>
      <Plus />
      {text}
    </Button>
  ) : (
    <Icon label={'Add ' + k} onClick={() => edit(k, fields)}>
      <Plus />
    </Icon>
  )
}
export function LinkButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button className="link" onClick={onClick}>
      {children}
      <ChevronRight size={15} />
    </button>
  )
}
export function Open({ page }: { page: Page }) {
  const { go } = useApp()
  return (
    <Icon label={'Open ' + page} onClick={() => go(page)}>
      <ArrowUpRight />
    </Icon>
  )
}
export function Stats({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="stats">
      {items.map(([label, value]) => (
        <div key={label}>
          <small>{label}</small>
          <b>{value}</b>
        </div>
      ))}
    </div>
  )
}
