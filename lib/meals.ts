import { estimate } from './food'
import { macros, type Entry, type Prefs } from './model'
import { add } from './dates'
const recipes: [string, string, string, number, number, string][] = [
  [
    'Breakfast Snacks',
    'Banana oats',
    '40g oats, 250ml milk, 1 banana',
    8,
    32,
    'Simmer oats in milk until soft. Slice the banana over the bowl.',
  ],
  [
    'Breakfast Snacks',
    'Tofu toast',
    '100g tofu, 2 slices bread, 1 tsp oil',
    10,
    48,
    'Crumble and pan-fry tofu in oil. Serve on toast.',
  ],
  [
    'Breakfast Snacks',
    'Eggs with toast',
    '2 eggs, 2 slices bread',
    12,
    25,
    'Boil eggs until firm. Slice over toast.',
  ],
  [
    'Breakfast Snacks',
    'Banana porridge',
    '50g oats, 1 banana',
    8,
    20,
    'Simmer oats in water. Mash in the banana.',
  ],
  [
    'Breakfast Snacks',
    'Apple and curd',
    '1 apple, 200g curd',
    3,
    45,
    'Wash and dice the apple. Fold into curd.',
  ],
  [
    'Lunch Dinner Breakfast',
    'Paneer bhurji with roti',
    '100g high protein paneer, 2 roti, 1 tsp oil',
    15,
    85,
    'Crumble paneer into hot oil. Stir until heated through. Serve with warm roti.',
  ],
  [
    'Lunch Dinner',
    'Dal and rice',
    '200g cooked dal, 150g cooked rice',
    10,
    35,
    'Heat the cooked lentils thoroughly with water. Serve over hot rice.',
  ],
  [
    'Lunch Dinner',
    'Rajma bowl',
    '150g cooked rajma, 150g cooked rice, 100g curd',
    10,
    45,
    'Warm fully cooked kidney beans and rice. Serve with curd.',
  ],
  [
    'Lunch Dinner Snacks',
    'Chana wrap',
    '120g cooked chana, 2 roti',
    8,
    28,
    'Warm and mash chickpeas. Roll inside warm roti.',
  ],
  [
    'Lunch Dinner',
    'Chicken rice bowl',
    '100g roasted chicken, 150g cooked rice',
    10,
    95,
    'Slice fully cooked chicken. Warm thoroughly and serve over rice.',
  ],
  [
    'Lunch Dinner',
    'Tofu fried rice',
    '100g tofu, 150g cooked rice, 1 tsp oil',
    12,
    60,
    'Brown diced tofu in oil. Stir in rice and heat thoroughly.',
  ],
  [
    'Snacks Breakfast',
    'Chickpea bowl',
    '120g cooked chana, 100g curd',
    5,
    26,
    'Drain cooked chickpeas and fold into chilled curd.',
  ],
]
export const remaining = (rows: Entry[], p: Prefs, day: string) =>
  Object.fromEntries(
    macros
      .filter((k) => p[k])
      .map((k) => [
        k,
        Math.max(
          0,
          Math.round(
            p[k]! -
              rows
                .filter((r) => r.day === day && r.kind === 'meal')
                .reduce((s, r) => s + (r[k] || 0) * (r.servings || 1), 0),
          ),
        ),
      ]),
  )
export function menu(rows: Entry[], p: Prefs, day: string, category: string) {
  const f = p.foodPrefs || {},
    left = remaining(rows, p, day)
  const aliases: Record<string, string> = {
    dairy: 'milk curd paneer',
    milk: 'milk curd paneer',
    lactose: 'milk curd paneer',
    wheat: 'roti bread',
    gluten: 'bread roti oats',
    soy: 'tofu',
    soya: 'tofu',
    lentils: 'dal',
    chickpeas: 'chana',
    beans: 'rajma',
    eggs: 'egg',
  }
  const avoid = [f.Restrictions, f.Missing]
    .filter(Boolean)
    .join(',')
    .toLowerCase()
    .split(/[,;\s]+/)
    .filter(Boolean)
    .flatMap((x) => (Object.hasOwn(aliases, x) ? aliases[x] : x).split(' '))
  const pantry = (f.Ingredients || '')
    .toLowerCase()
    .split(/[,\s]+/)
    .filter(Boolean)
  return recipes
    .filter(
      ([slots, title, ingredients, time, cost]) =>
        slots.includes(category) &&
        !avoid.some((x) => ingredients.includes(x)) &&
        (!+f.Minutes || time <= +f.Minutes) &&
        (!+f.Budget || cost <= +f.Budget * (category === 'Snacks' ? 0.2 : 0.35)) &&
        (!/chicken/.test(ingredients) || f.Diet === 'Non-vegetarian') &&
        (!/egg/.test(ingredients) || ['Eggitarian', 'Non-vegetarian'].includes(f.Diet)) &&
        (f.Diet !== 'Vegan' || !/milk|curd|paneer/.test(ingredients)),
    )
    .map(([, title, ingredients, time, cost, recipe]) => {
      const values = estimate(ingredients)!
      let rank =
        pantry.filter((x) => ingredients.includes(x)).length * 3 + (p.favourites?.includes(title) ? 3 : 0)
      if (/indian/i.test(f.Cuisine) && /roti|rajma|dal|chana|paneer/.test(ingredients)) rank += 2
      if (p.learn) rank += Math.min(2, Number(p.memory?.['Meal · ' + title]) || 0)
      if (p.rejected?.includes(title)) rank -= 10
      if (rows.some((r) => r.kind === 'meal' && r.title === title && r.day >= add(day, -2) && r.day <= day))
        rank -= 15
      if (left.protein) rank += Math.min(left.protein, values.protein!) / 8
      if (left.calories != null && values.calories! > left.calories) rank -= 4
      if (/hostel|college|mess/i.test(f.Lifestyle)) rank -= time / 5
      return { title, ingredients, time, cost, recipe, values, rank }
    })
    .sort((a, b) => b.rank - a.rank)
}
