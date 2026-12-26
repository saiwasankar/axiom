import { Meals } from './Meals'
import { Head, Button, Panel, Add, Meter, Stats, useApp } from './ui'
import { Distribution, Trend } from './Charts'
import { macros } from '@/lib/model'
import { kind, sum, ratio, pretty, chartSeries } from '@/lib/engine'
import { diff } from '@/lib/dates'
import { History, periodChart } from './Tracking'
export default function Nutrition() {
  const { rows, selected, prefs, show, range, day } = useApp(),
    meals = kind(selected, 'meal')
  const count = diff(...range) + 1
  const total = (m: (typeof macros)[number], rs = meals) => sum(rs, (r) => (r[m] || 0) * (r.servings || 1))
  const targets = macros.filter((m) => prefs[m])
  const logged = [...new Set(meals.map((x) => x.day))]
  return (
    <>
      <Head title="Diet & Nutrition">
        <Button variant="outline" onClick={() => show({ view: 'targets' })}>
          Daily targets
        </Button>
        <Add k="meal" text="Log meal" />
      </Head>
      <div className="stack">
        <Meals />
        <Stats
          items={macros.map((m) => [
            m[0].toUpperCase() + m.slice(1),
            meals.some((r) => r[m] != null) ? pretty(total(m)) + (m === 'calories' ? ' kcal' : ' g') : '—',
          ])}
        />
        <div className="two">
          <Panel title="Macros · kcal">
            <Distribution
              values={{ Protein: total('protein') * 4, Carbs: total('carbs') * 4, Fat: total('fat') * 9 }}
            />
          </Panel>
          <Panel title="Protein · grams">
            <Trend
              color="#81c995"
              data={chartSeries(
                kind(rows, 'meal').filter((x) => x.protein != null),
                periodChart(range, day),
                (rs) => total('protein', rs),
              )}
            />
          </Panel>
        </div>
        <Panel title="Nutrition consistency">
          <p>{logged.length ? logged.length + ' of ' + count + ' days logged' : 'No days logged'}</p>
          {targets.map((m) => (
            <div key={m}>
              <div className="lineRow">
                {m} · {pretty(total(m))} / {pretty(prefs[m]! * count)}
                <b>
                  {logged.length
                    ? logged.filter(
                        (d) =>
                          total(
                            m,
                            meals.filter((x) => x.day === d),
                          ) >= prefs[m]!,
                      ).length + ' days met'
                    : '—'}
                </b>
              </div>
              <Meter value={ratio(total(m), prefs[m]! * count)} color="#81c995" />
            </div>
          ))}
        </Panel>
        <div className="two">
          {['Breakfast', 'Lunch', 'Snacks', 'Dinner', 'Custom'].map((category) => (
            <Panel key={category} title={category} action={<Add k="meal" fields={{ category }} />}>
              <History list={meals.filter((m) => m.category === category)} />
            </Panel>
          ))}
        </div>
      </div>
    </>
  )
}
