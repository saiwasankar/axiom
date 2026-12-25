import { TargetLabel } from './TargetsReview'
import { BookOpen, Check, Library, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { add, days, fmt, monday } from '@/lib/dates'
import { kind, pretty, ratio, sum } from '@/lib/engine'
import { make, type Entry } from '@/lib/model'
import { Add, Button, Head, Meter, Panel, useApp } from './ui'

function PageTurn({ turns }: { turns: number }) {
  return (
    <span className="studyBook" aria-hidden="true">
      <BookOpen />
      {turns > 0 && (
        <svg key={turns} viewBox="0 0 24 24" className="turningPage">
          <path d="M12 7 Q14 2 21 2 L21 17 Q14 17 12 21 Z" />
        </svg>
      )}
    </span>
  )
}

function useLibrary() {
  const { rows, prefs, day, time, save, message, edit, remove } = useApp()
  const [turns, flip] = useState(0)
  const books = kind(rows, 'book').sort((a, b) => b.created.localeCompare(a.created))
  const logs = kind(rows, 'reading')
  const current = books.find((b) => b.id === prefs.currentBook) ?? books[0]
  const count = (book: Entry) => (book.amount || 0) + sum(logs.filter((r) => r.parent === book.id))
  const pages = current ? count(current) : 0
  const last = logs
    .filter((r) => r.parent === current?.id && r.day === day)
    .sort((a, b) => b.created.localeCompare(a.created))[0]
  const done = !!current?.target && pages >= current.target
  function turn() {
    if (!current || done) return edit('book')
    flip((n) => n + 1)
    save(make('reading', day, { title: current.title, amount: 1, parent: current.id, time }))
    if (pages + 1 === current.target) message('Book finished · ' + current.title)
  }
  return { books, current, pages, count, logs, done, turn, turns, undo: last && (() => remove(last)) }
}

export function ReadingTile() {
  const { go, day, period, selected } = useApp()
  const { current, pages, done, turn, turns, undo } = useLibrary()
  const read = sum(kind(selected, 'reading').filter((r) => r.parent === current?.id))
  return (
    <section className="panel tile compact tapCard readingCard" data-card="Books">
      <TargetLabel card="Books" />
      <div className="sectionTitle">
        <h3>
          <button onClick={turn}>
            <BookOpen />
            Books
          </button>
        </h3>
        <button className="tapOption" aria-label="Open library" onClick={() => go('Books')}>
          <Library size={17} />
        </button>
      </div>
      <button
        className="tapSurface"
        onClick={turn}
        aria-label={current && !done ? 'Read one page of ' + current.title : 'Add a book'}
      >
        {current ? (
          <>
            <span className="bookInfo">
              <PageTurn turns={turns} />
              <span>
                <small>{done ? 'Finished' : 'Currently reading'}</small>
                <b>{current.title}</b>
              </span>
            </span>
            <span className="pageCount">
              <strong key={pages}>{pretty(pages)}</strong>
              {current.target ? ' / ' + pretty(current.target) : ''} pages read
            </span>
            {current.target && (
              <span className="pageLine">
                <i style={{ width: ratio(pages, current.target) + '%' }} />
              </span>
            )}
          </>
        ) : (
          <span className="bookInfo">
            <PageTurn turns={0} />
            What are you reading?
          </span>
        )}
        <span className="tileAction">{!current || done ? 'Start a book' : '+1 page'}</span>
      </button>
      {current && (
        <div className="tapFooter">
          <small>
            {read} read · {period === 'Today' ? fmt(day) : period}
          </small>
          {undo && (
            <button className="tapOption" onClick={undo} aria-label="Undo last page">
              <Undo2 size={14} />
            </button>
          )}
        </div>
      )}
    </section>
  )
}

export function Books() {
  const { day, today, show, update, selected } = useApp()
  const { books, current, count, logs, done, turn, turns, undo } = useLibrary()
  const end = day > today ? today : day
  const dates = days(add(monday(end), -77), add(monday(end), 6))
  const totals = new Map<string, number>()
  for (const log of logs) totals.set(log.day, (totals.get(log.day) || 0) + log.amount!)
  const [highlight, pick] = useState('')
  const active = dates.includes(highlight) ? highlight : end
  const values = dates.map((d) => (d > end ? 0 : totals.get(d) || 0))
  const peak = Math.max(1, ...values)
  return (
    <>
      <Head title="Books" subtitle={pretty(sum(kind(selected, 'reading'))) + ' pages read this period'}>
        <Add k="book" text="New book" />
      </Head>
      {books.length > 1 && (
        <div className="bookShelf" aria-label="Switch books">
          {books.map((book, i) => (
            <button
              key={book.id}
              aria-pressed={book.id === current?.id}
              style={{ height: 116 + (i % 3) * 10 }}
              onClick={() => (book.id === current?.id ? turn() : update({ currentBook: book.id }))}
            >
              {book.title}
            </button>
          ))}
        </div>
      )}
      <div className="two">
        <Panel title="My library">
          {current ? (
            <>
              <div className="shelfLabels">
                <span>Book</span>
                <span>Pages read</span>
              </div>
              {books.map((book) => {
                const reading = current.id === book.id
                return (
                  <div key={book.id} className="shelfRow">
                    <button onClick={reading ? turn : () => update({ currentBook: book.id })}>
                      {reading && <PageTurn turns={turns} />}
                      <span>
                        <strong>{book.title}</strong>
                        <small>
                          {reading
                            ? done
                              ? 'Finished · Start a new book'
                              : 'Reading · Tap for +1 page'
                            : 'Make current'}
                        </small>
                      </span>
                      <b>
                        {count(book)}
                        {book.target ? ' / ' + book.target : ''}
                      </b>
                    </button>
                    {book.target && <Meter value={ratio(count(book), book.target)} />}
                    <button className="link" onClick={() => show({ view: 'edit', item: book })}>
                      Edit
                    </button>
                  </div>
                )
              })}
              {undo && (
                <Button variant="ghost" onClick={undo}>
                  <Undo2 /> Undo last page on {fmt(day)}
                </Button>
              )}
            </>
          ) : (
            <p>Add your current book to start counting pages.</p>
          )}
        </Panel>
        <Panel title="Last 12 weeks">
          <div className="readingGrid">
            {dates.map((d, i) => (
              <button
                key={d}
                disabled={d > end}
                aria-pressed={d === active}
                aria-label={fmt(d) + ' · ' + values[i] + ' pages'}
                onClick={() => pick(d)}
                style={{
                  background: values[i]
                    ? 'color-mix(in srgb, var(--blue) ' + (30 + (70 * values[i]) / peak) + '%,var(--surface))'
                    : 'var(--surface)',
                }}
              />
            ))}
          </div>
          <div className="weekFoot">
            <span>
              {fmt(active)} · {totals.get(active) || 0} pages
            </span>
            <span>
              <Check size={14} />
              {values.filter(Boolean).length} reading days
            </span>
          </div>
        </Panel>
      </div>
    </>
  )
}
