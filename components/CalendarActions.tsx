import { createContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Copy, ClipboardPaste, Scissors, CopyPlus, Pencil, X } from 'lucide-react'
import { useApp } from './ui'
import { occurs } from '@/lib/engine'
import { fmt } from '@/lib/dates'
import type { Entry } from '@/lib/model'
export function slotTime(column: HTMLElement, y: number, offset = 0) {
  const fraction = (y - column.getBoundingClientRect().top - offset) / column.getBoundingClientRect().height
  const minutes = Math.max(0, Math.min(1425, Math.round(fraction * 96) * 15))
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
}

type Point = { day: string; time?: string; item?: Entry }
export const CalendarSelection = createContext<Point | undefined>(undefined)
type Menu = Point & { x: number; y: number }
type Clip = { item: Entry; cut: boolean }

export function CalendarActions({
  children,
  entries,
  move,
}: {
  children: ReactNode
  entries: Entry[]
  move: (item: Entry, day: string, time?: string) => void
}) {
  const { rows, save, show, message, modal } = useApp()
  const [menu, setMenu] = useState<Menu>()
  const [clip, setClip] = useState<Clip>()
  const [selected, setSelected] = useState<Point>()
  const hover = useRef<Point | undefined>(undefined)
  const popup = useRef<HTMLDivElement>(null)
  function point(element: Element, y: number): Point | undefined {
    const slot = element.closest<HTMLElement>('[data-slot]')
    const day = slot?.dataset.slot
    if (!slot || !day) return
    const id = element.closest<HTMLElement>('[data-entry]')?.dataset.entry
    const item = id ? entries.find((entry) => entry.id === id && entry.day === day) : undefined
    const time = slot.classList.contains('timeLane')
      ? slotTime(slot, y)
      : slot.classList.contains('cell')
        ? undefined
        : ''
    return { day, time: item?.time ?? time, item }
  }
  function capture(item: Entry, cut: boolean) {
    setClip({ item, cut })
    setSelected(undefined)
    setMenu(undefined)
  }
  function paste(source: Clip, to: Point) {
    const { item, cut } = source
    const time = to.time ?? item.time
    if (cut) {
      const original = rows.find((r) => r.id === item.id)
      if (!original || !occurs(original, item.day)) {
        setClip(undefined)
        message('This item changed. Select it again.')
        return
      }
      move({ ...original, day: item.day }, to.day, time)
      setClip(undefined)
    } else {
      save({
        ...item,
        id: crypto.randomUUID(),
        created: new Date().toISOString(),
        day: to.day,
        time: time || undefined,
        remind: !!time && item.remind,
        repeat: 'Once',
        skip: undefined,
        end: undefined,
        related: undefined,
        taskPeriod: item.kind === 'task' ? 'Today' : undefined,
      })
    }
    setMenu(undefined)
    setSelected(undefined)
    message((cut ? 'Moved to ' : 'Copied to ') + fmt(to.day) + (time ? ' · ' + time : ''))
  }
  useEffect(() => {
    function close(e: Event) {
      if (!popup.current?.contains(e.target as Node)) setMenu(undefined)
    }
    function key(e: KeyboardEvent) {
      if (modal || (e.target as Element)?.closest?.('input,textarea,select,[contenteditable=true]')) return
      if (e.key === 'Escape') {
        if (menu) setMenu(undefined)
        else {
          setClip(undefined)
          setSelected(undefined)
        }
        return
      }
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.repeat || window.getSelection()?.toString()) return
      const key = e.key.toLowerCase()
      const destination = menu ?? selected ?? hover.current
      if (key === 'v' && clip && destination) {
        e.preventDefault()
        paste(clip, destination)
      } else if ((key === 'c' || key === 'x') && destination?.item) {
        e.preventDefault()
        capture(destination.item, key === 'x')
      }
    }
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', close)
    window.addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('keydown', key)
      document.removeEventListener('pointerdown', close)
      window.removeEventListener('scroll', close, true)
    }
  })
  return (
    <div
      className="stack calendarBoard"
      onPointerMove={(e) => {
        hover.current = point(e.target as Element, e.clientY)
      }}
      onPointerLeave={() => {
        hover.current = undefined
      }}
      onFocus={(e) => {
        const el = e.target as HTMLElement
        if (el.matches(':focus-visible') && !popup.current?.contains(el))
          setSelected(point(el, el.getBoundingClientRect().top))
      }}
      onClickCapture={(e) => {
        if (popup.current?.contains(e.target as Node)) return
        const el = e.target as Element
        const to = point(el, e.clientY)
        if (!to) {
          setSelected(undefined)
          return
        }
        if (clip && (!el.closest('button') || (el.closest('.cell') && !to.item && !el.closest('.icon')))) {
          e.stopPropagation()
          setSelected(to)
          return
        }
        if (to.item && e.detail === 1 && window.matchMedia('(pointer:fine)').matches) {
          e.stopPropagation()
          setSelected(to)
          return
        }
        setSelected(undefined)
      }}
      onContextMenu={(e) => {
        const to = point(e.target as Element, e.clientY)
        if (!to || (!to.item && !clip)) return
        e.preventDefault()
        setSelected(to)
        setMenu({
          ...to,
          x: Math.min(e.clientX, window.innerWidth - 212),
          y: Math.min(e.clientY, window.innerHeight - 245),
        })
      }}
    >
      {clip && (
        <div className="clipNotice" role="status">
          <span>
            {clip.cut ? 'Move' : 'Copy'} “{clip.item.title}” ·{' '}
            {selected
              ? fmt(selected.day) + ' ' + (selected.time ?? clip.item.time ?? '')
              : 'Choose a date or time'}
          </span>
          <button disabled={!selected} onClick={() => selected && paste(clip, selected)}>
            Paste
          </button>
          <button
            aria-label="Cancel clipboard"
            onClick={() => {
              setClip(undefined)
              setSelected(undefined)
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}
      <CalendarSelection.Provider value={selected}>{children}</CalendarSelection.Provider>
      {menu &&
        createPortal(
          <div
            ref={popup}
            className="calendarMenu"
            role="group"
            aria-label="Calendar actions"
            style={{ left: menu.x, top: Math.max(6, menu.y) }}
            onClick={(e) => e.stopPropagation()}
          >
            {menu.item && (
              <>
                <button
                  autoFocus
                  onClick={() => {
                    show({ view: 'edit', item: rows.find((r) => r.id === menu.item?.id) })
                    setMenu(undefined)
                  }}
                >
                  <Pencil />
                  Edit
                </button>
                <button onClick={() => paste({ item: menu.item!, cut: false }, menu)}>
                  <CopyPlus />
                  Duplicate
                </button>
                <button onClick={() => capture(menu.item!, false)}>
                  <Copy />
                  Copy <kbd>⌘C</kbd>
                </button>
                <button onClick={() => capture(menu.item!, true)}>
                  <Scissors />
                  Cut <kbd>⌘X</kbd>
                </button>
              </>
            )}
            {clip && (
              <button onClick={() => paste(clip, menu)}>
                <ClipboardPaste />
                Paste here <kbd>⌘V</kbd>
              </button>
            )}
          </div>,
          document.body,
        )}
    </div>
  )
}
