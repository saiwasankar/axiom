import { CalendarSelection, slotTime } from './CalendarActions'
import { useContext, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { Plus } from 'lucide-react'
import { fmt } from '@/lib/dates'
import { completed } from '@/lib/engine'
import type { Entry } from '@/lib/model'
import { useApp } from './ui'

const hourHeight = 72
const percentOfDay = (minutes: number) => (minutes * 100) / 1440 + '%'
const minute = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
const pad = (value: number) => String(value).padStart(2, '0')

function position(entries: Entry[]) {
  const ends: number[] = []
  const blocks = entries.map((item) => {
    const start = minute(item.time!)
    const duration = ['event', 'study', 'workout', 'task'].includes(item.kind) ? item.amount : undefined
    const end = Math.min(1440, start + Math.max(30, duration || 30))
    const free = ends.findIndex((value) => value <= start)
    const lane = free < 0 ? ends.length : free
    ends[lane] = end
    return { item, start, end, lane }
  })
  return blocks.map((block) => {
    const lanes = Math.max(
      ...blocks
        .filter((other) => other.start < block.end && other.end > block.start)
        .map((other) => other.lane + 1),
    )
    return { ...block, lanes }
  })
}

type Slot = { day: string; time: string }
type Drag = { item: Entry; x: number; y: number; offset: number; moved: boolean }
export function Timeline({
  dates,
  entries,
  move,
  openDay,
}: {
  dates: string[]
  entries: Entry[]
  move: (item: Entry, day: string, time: string) => void
  openDay: (day: string) => void
}) {
  const { rows, today, day, time, edit, show, message } = useApp()
  const selectedItem = useContext(CalendarSelection)
  const viewport = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [target, setTarget] = useState<Slot>()
  useLayoutEffect(() => {
    const el = viewport.current!
    const first = entries.find((item) => item.time)?.time
    el.scrollTop = Math.max(0, Math.min(7, first ? Math.floor(minute(first) / 60) - 1 : 7)) * hourHeight
    const selected = el.querySelector<HTMLElement>('[aria-current="date"]')
    if (selected) el.scrollLeft = selected.offsetLeft - el.clientWidth / 2
  }, [])
  function slot(x: number, y: number, offset = 0) {
    const column = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-slot]')
    if (!column?.dataset.slot || !viewport.current?.contains(column)) return
    return {
      day: column.dataset.slot,
      time: column.classList.contains('timeLane') ? slotTime(column, y, offset) : '',
    }
  }
  function track(e: PointerEvent<HTMLButtonElement>) {
    const active = drag.current
    if (!active || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    if (Math.hypot(e.clientX - active.x, e.clientY - active.y) < 5 && !active.moved) return
    active.moved = true
    const el = viewport.current!
    const rect = el.getBoundingClientRect()
    if (e.clientX > rect.right - 28) el.scrollLeft += 16
    if (e.clientX < rect.left + 65) el.scrollLeft -= 16
    if (e.clientY > rect.bottom - 24) el.scrollTop += 16
    if (e.clientY < rect.top + 18) el.scrollTop -= 16
    setTarget(slot(e.clientX, e.clientY, active.offset))
  }
  function block(item: Entry) {
    const done = completed(rows, item) || rows.some((x) => x.related === item.id && x.day === item.day)
    return (
      <button
        key={item.id}
        className="timeBlock"
        data-kind={item.kind}
        data-entry={item.id}
        aria-pressed={selectedItem?.item?.id === item.id && selectedItem.day === item.day}
        title={item.title}
        aria-label={item.title + ' · ' + item.day + ' ' + (item.time || 'Any time')}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = {
            item,
            x: e.clientX,
            y: e.clientY,
            moved: false,
            offset: item.time ? e.clientY - e.currentTarget.getBoundingClientRect().top : 0,
          }
        }}
        onPointerMove={track}
        onPointerCancel={() => {
          drag.current = null
          setTarget(undefined)
        }}
        onPointerUp={(e) => {
          const active = drag.current
          if (!active?.moved) return
          const to = slot(e.clientX, e.clientY, active.offset)
          if (to) {
            move(item, to.day, to.time)
            message(fmt(to.day) + ' · ' + (to.time || 'Any time'))
          }
          setTarget(undefined)
        }}
        onClick={(e) => {
          if (!drag.current?.moved || e.detail === 0)
            show({ view: 'edit', item: rows.find((x) => x.id === item.id) })
          drag.current = null
        }}
      >
        <strong>
          {done ? '✓ ' : ''}
          {item.title}
        </strong>
        {item.time && <span>{item.time}</span>}
      </button>
    )
  }
  return (
    <>
      <small>
        Drag to move one occurrence in 15-minute steps. Right-click for actions. Double-click or tap to edit.
      </small>
      <div className="timeViewport" ref={viewport}>
        <div
          className="timeGrid"
          style={{ gridTemplateColumns: '56px repeat(' + dates.length + ', minmax(114px, 1fr))' }}
        >
          <div className="timeHeader">
            <small>Any time</small>
            {dates.map((date) => (
              <div
                key={date}
                data-slot={date}
                aria-current={day === date ? 'date' : undefined}
                className={target?.day === date && !target.time ? 'dropDay' : ''}
              >
                <div className="timeDate">
                  <button onClick={() => openDay(date)}>
                    {fmt(date, { weekday: 'short', day: 'numeric' })}
                  </button>
                  <button
                    aria-label={'Schedule on ' + date}
                    onClick={() => edit('event', { day: date, time: undefined })}
                  >
                    <Plus size={15} />
                  </button>
                </div>
                {entries.filter((item) => item.day === date && !item.time).map(block)}
              </div>
            ))}
          </div>
          <div className="timeScale">
            {Array.from({ length: 24 }, (_, i) => (
              <small key={i}>{pad(i)}:00</small>
            ))}
          </div>
          {dates.map((date) => (
            <div
              className="timeLane"
              key={date}
              data-slot={date}
              data-today={date === today}
              onClick={(e) => {
                if (e.target !== e.currentTarget) return
                const to = slot(e.clientX, e.clientY)
                if (to) edit('event', to)
              }}
            >
              {position(entries.filter((item) => item.day === date && item.time)).map(
                ({ item, start, end, lane, lanes }) => (
                  <div
                    className="timePosition"
                    key={item.id}
                    style={{
                      top: percentOfDay(start),
                      height: percentOfDay(end - start),
                      left: (lane * 100) / lanes + '%',
                      width: 100 / lanes + '%',
                    }}
                  >
                    {block(item)}
                  </div>
                ),
              )}
              {date === today && <i className="timeNow" style={{ top: percentOfDay(minute(time)) }} />}
              {target?.day === date && target.time && (
                <div className="timeDrop" style={{ top: percentOfDay(minute(target.time)) }}>
                  {target.time} · {drag.current?.item.title}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
