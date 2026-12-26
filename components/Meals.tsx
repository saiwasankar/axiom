import { useState } from 'react'
import { Button, useApp } from './ui'
import { menu, remaining } from '@/lib/meals'
import { make, macros } from '@/lib/model'
import { cloud } from '@/lib/storage'
import { requestAssistant } from '@/lib/provider'
const slot = (time: string) =>
  time < '11:00' ? 'Breakfast' : time < '15:00' ? 'Lunch' : time < '18:30' ? 'Snacks' : 'Dinner'
export function MealHint({ breakfast = false }) {
  const { rows, prefs, today, time, go } = useApp()
  const category = breakfast ? 'Breakfast' : slot(time)
  const meal = menu(rows, prefs, today, category)[0]
  return meal ? (
    <button className="link" onClick={() => go('Diet & Nutrition')}>
      {category} · {meal.title} ↗
    </button>
  ) : null
}
export function Meals() {
  const { rows, prefs, today, time, update, save, message } = useApp()
  const [category, pick] = useState(slot(time)),
    [portion, size] = useState(1),
    [choice, choose] = useState(''),
    [busy, wait] = useState(false)
  const [f, edit] = useState(prefs.foodPrefs || {})
  const items = menu(rows, prefs, today, category),
    meal = items.find((x) => x.title === choice) || items[0]
  const left = remaining(rows, prefs, today),
    fav = prefs.favourites || []
  async function rank() {
    wait(true)
    try {
      const response = await requestAssistant(
        'Choose one ' +
          category +
          ' from this list matching my preferences and remaining targets. Return only the exact title as answer. No proposals.',
        today,
        JSON.stringify({
          preferences: prefs.foodPrefs,
          left,
          options: items.map((m) => [
            m.title,
            m.ingredients,
            m.values.protein,
            m.values.calories,
            m.cost,
            m.time,
          ]),
        }),
      )
      if (!items.some((m) => m.title === response.answer)) throw Error()
      choose(response.answer)
    } catch {
      message('AI unavailable · Showing local suggestions')
    } finally {
      wait(false)
    }
  }
  return (
    <section className="panel stack daily">
      <div className="dayActions">
        <h3>Meal ideas · Today</h3>
        {['Breakfast', 'Lunch', 'Snacks', 'Dinner'].map((c) => (
          <Button
            size="sm"
            variant={category === c ? 'default' : 'ghost'}
            key={c}
            onClick={() => {
              pick(c)
              choose('')
              size(1)
            }}
          >
            {c}
          </Button>
        ))}
      </div>
      <details>
        <summary>Food preferences & restrictions</summary>
        <div className="dayFields">
          <label>
            Diet
            <select value={f.Diet || 'Vegetarian'} onChange={(e) => edit({ ...f, Diet: e.target.value })}>
              {['Vegetarian', 'Eggitarian', 'Non-vegetarian', 'Vegan'].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          {Object.entries({
            Restrictions: 'Allergies & restrictions',
            Cuisine: 'Cuisine',
            Ingredients: 'Available ingredients',
            Missing: 'Missing ingredients',
            Budget: 'Daily budget (₹)',
            Minutes: 'Cooking minutes',
            Lifestyle: 'Hostel, mess, home or college',
            Objective: 'Fitness objective',
          }).map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                maxLength={300}
                type={['Budget', 'Minutes'].includes(k) ? 'number' : 'text'}
                value={f[k] || ''}
                onChange={(e) => edit({ ...f, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <Button
          size="sm"
          onClick={() => {
            update({ foodPrefs: f })
            choose('')
            message('Food preferences saved')
          }}
        >
          Save food preferences
        </Button>
      </details>
      <small>
        Ingredient filters cannot guarantee allergy safety. Check labels and preparation before eating.
      </small>
      {!!Object.keys(left).length && (
        <p>
          Remaining ·{' '}
          {Object.entries(left)
            .map(([m, n]) => m + ' ' + n + (m === 'calories' ? ' kcal' : ' g'))
            .join(' · ')}
        </p>
      )}
      {meal ? (
        <>
          <b>
            {meal.title} · {portion} × {meal.ingredients}
          </b>
          <p>
            Estimates ·{' '}
            {macros
              .map(
                (m) =>
                  Math.round(meal.values[m]! * portion * 10) / 10 + (m === 'calories' ? ' kcal' : ' g ' + m),
              )
              .join(' · ')}{' '}
            · {meal.time} min · ₹{Math.round(meal.cost * portion)}
          </p>
          <div className="dayActions">
            <Button
              size="sm"
              onClick={() => {
                if (!confirm('Log ' + portion + ' × ' + meal.title + ' for ' + category + ' today?')) return
                save(
                  make('meal', today, {
                    ...meal.values,
                    title: meal.title,
                    category,
                    time,
                    servings: portion,
                  }),
                )
                choose('')
                size(1)
                message('Meal logged')
              }}
            >
              Ate this
            </Button>
            {items.length > 1 && (
              <button
                className="link"
                onClick={() => {
                  choose(items[(items.indexOf(meal) + 1) % items.length].title)
                  update({ rejected: [...new Set([...(prefs.rejected || []), meal.title])].slice(-6) })
                }}
              >
                Suggest another
              </button>
            )}
            {cloud && (
              <button className="link" disabled={busy} onClick={rank}>
                {busy ? 'Choosing…' : 'AI meal pick'}
              </button>
            )}
            <button
              className="link"
              onClick={() =>
                update({
                  favourites: fav.includes(meal.title)
                    ? fav.filter((t) => t !== meal.title)
                    : [...fav, meal.title],
                })
              }
            >
              {fav.includes(meal.title) ? 'Remove favourite' : 'Save favourite'}
            </button>
            <label>
              Adjust portion{' '}
              <select value={portion} onChange={(e) => size(+e.target.value)}>
                {[0.5, 0.75, 1, 1.25, 1.5, 2].map((n) => (
                  <option key={n} value={n}>
                    {n}×
                  </option>
                ))}
              </select>
            </label>
          </div>
          <details>
            <summary>Show recipe</summary>
            {meal.recipe}
          </details>
          <details>
            <summary>I don’t have this ingredient</summary>
            <div className="dayActions">
              {meal.ingredients.split(', ').map((x) => (
                <button
                  key={x}
                  className="link"
                  onClick={() => {
                    const next = {
                      ...prefs.foodPrefs,
                      Missing: [prefs.foodPrefs?.Missing, x.split(' ').at(-1)].filter(Boolean).join(', '),
                    }
                    edit(next)
                    update({ foodPrefs: next })
                    choose('')
                  }}
                >
                  {x}
                </button>
              ))}
            </div>
          </details>
        </>
      ) : (
        <p>No match. Check your time, budget or missing ingredients.</p>
      )}
    </section>
  )
}
