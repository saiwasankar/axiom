import { useState } from 'react'
import { Lock, Download } from 'lucide-react'
import { useApp, Head, Button, Panel, Add, Stats, Meter, Empty } from './ui'
import { download, pinHash } from '@/lib/storage'
import { kind, occurrences, sum, ratio } from '@/lib/engine'
import { between, span, fmt } from '@/lib/dates'
import { isFinance, Entry } from '@/lib/model'
import { Distribution } from './Charts'
export default function Finance() {
  const { prefs, unlocked, unlock, show, data, range, day, message } = useApp()
  const [code, set] = useState('')
  if (prefs.pin && !unlocked)
    return (
      <Panel title="Finance locked">
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault()
            if ((await pinHash(code, prefs.pin!.split(':')[0])) === prefs.pin) {
              unlock(true)
              set('')
            } else message('Incorrect PIN')
          }}
        >
          <input
            type="password"
            value={code}
            onChange={(e) => set(e.target.value)}
            inputMode="numeric"
            placeholder="Finance PIN"
          />
          <Button type="submit">Unlock</Button>
        </form>
      </Panel>
    )
  const all = data.records.filter((x) => isFinance(x.kind) && !x.deleted),
    records = kind(all, 'money').filter((r) => between(r.day, range))
  const money = (n: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: prefs.currency }).format(n)
  const expenses = records.filter((r) => r.category === 'Expense'),
    income = records.filter((r) => r.category === 'Income'),
    savings = records.filter((r) => r.category === 'Savings')
  const groups: Record<string, number> = Object.create(null)
  expenses.forEach((x) => {
    const tag = x.tags || 'Other'
    groups[tag] = (groups[tag] || 0) + x.amount!
  })
  function csv() {
    const cell = (x: string | number) =>
      '"' +
      String(x)
        .replace(/^([=+@-])/, "'$1")
        .replaceAll('"', '""') +
      '"'
    download(
      'transactions.csv',
      [
        ['Date', 'Title', 'Type', 'Category', 'Amount', 'Currency'],
        ...records.map((r) => [r.day, r.title, r.category!, r.tags || '', r.amount!, prefs.currency]),
      ]
        .map((row) => row.map(cell).join(','))
        .join('\n'),
      'text/csv',
    )
  }
  function row(r: Entry) {
    return (
      <button key={r.id + r.day} className="row w-full" onClick={() => show({ view: 'edit', item: r })}>
        <div>
          {r.title}
          <small>
            {fmt(r.day)} · {r.category || r.repeat || 'Target'} {r.tags}
          </small>
        </div>
        <b>{money(r.amount!)}</b>
      </button>
    )
  }
  const budgets = kind(all, 'budget').filter((x) => between(x.day, span(day, 'Monthly')))
  return (
    <>
      <Head title="Finance" subtitle="Private • excluded from shared scores and AI">
        <Button variant="outline" onClick={() => show({ view: 'pin' })}>
          <Lock />
          {prefs.pin ? 'Change PIN' : 'Set PIN'}
        </Button>
        {prefs.pin && (
          <Button variant="outline" onClick={() => unlock(false)}>
            Lock
          </Button>
        )}
        <Button variant="outline" onClick={csv}>
          <Download />
          CSV
        </Button>
        <Add text="Transaction" k="money" />
      </Head>
      <div className="stack">
        <Stats
          items={[
            ['Income', income.length ? money(sum(income)) : '—'],
            ['Expenses', expenses.length ? money(sum(expenses)) : '—'],
            ['Savings', savings.length ? money(sum(savings)) : '—'],
            ['Unallocated', records.length ? money(sum(income) - sum(expenses) - sum(savings)) : '—'],
          ]}
        />
        <div className="two">
          <Panel title={'Expenses · ' + prefs.currency}>
            <Distribution values={groups} />
          </Panel>
          <Panel title="Monthly budgets" action={<Add k="budget" />}>
            <div className="stack">
              <small>Use “Overall” or match a transaction category.</small>
              {budgets.map((b) => {
                const spent = sum(
                  kind(all, 'money').filter(
                    (x) =>
                      x.category === 'Expense' &&
                      between(x.day, span(day, 'Monthly')) &&
                      (b.title.toLowerCase() === 'overall' ||
                        x.tags?.toLowerCase() === b.title.toLowerCase()),
                  ),
                )
                return (
                  <div key={b.id}>
                    {row(b)}
                    <p>{money(spent)} spent</p>
                    <Meter value={ratio(spent, b.amount!)} />
                  </div>
                )
              })}
            </div>
          </Panel>
          <Panel title="Savings goals" action={<Add k="saving" />}>
            <div className="stack">
              {!kind(all, 'saving').length && <Empty />}
              {kind(all, 'saving').map((s) => {
                const total = sum(
                  kind(all, 'money').filter(
                    (x) => x.related === s.id && x.day <= range[1] && x.category === 'Savings',
                  ),
                )
                return (
                  <div key={s.id}>
                    {row(s)}
                    <p>{money(total)} saved</p>
                    <Meter value={ratio(total, s.amount!)} />
                  </div>
                )
              })}
            </div>
          </Panel>
          <Panel title="Subscriptions" action={<Add k="subscription" />}>
            <div className="stack">
              <small>Upcoming charges are separate from posted expenses.</small>
              {kind(all, 'subscription').map(row)}
              {occurrences(kind(all, 'subscription'), range).map((x) => (
                <p key={x.id + x.day}>
                  {fmt(x.day)} · {x.title} due
                </p>
              ))}
            </div>
          </Panel>
        </div>
        <Panel title="Transaction history">
          <div className="stack">
            {!records.length && <Empty />}
            {records.map(row)}
          </div>
        </Panel>
      </div>
    </>
  )
}
