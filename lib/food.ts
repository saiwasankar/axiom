import { Entry, macros } from './model'
export const foods: [string, number, number, number, number, number, number, string][] = [
  ['Roti', 30, 102, 4, 22, 0.8, 3.2, '30 g whole wheat flour, no oil'],
  ['Paneer', 100, 170, 25, 4, 6, 0, '100 g Amul high protein paneer, carbs by energy difference'],
  ['Milk', 250, 153, 7.9, 12, 8.1, 0, '250 ml whole milk'],
  ['Rice', 150, 195, 4, 42, 0.4, 0.6, '150 g cooked white rice'],
  ['Dal', 150, 174, 13.5, 30, 0.6, 12, '150 g cooked lentils, no tempering'],
  ['Chana', 100, 164, 8.9, 27, 2.6, 7.6, '100 g cooked chickpeas'],
  ['Rajma', 100, 127, 8.7, 23, 0.5, 6.4, '100 g cooked kidney beans'],
  ['Curd', 100, 61, 3.5, 4.7, 3.3, 0, '100 g plain whole milk yogurt'],
  ['Egg', 50, 78, 6.3, 0.6, 5.3, 0, 'One large boiled egg'],
  ['Oil', 4.5, 40, 0, 0, 4.5, 0, '1 tsp cooking oil (4.5 g)'],
  ['Chicken', 100, 165, 31, 0, 3.6, 0, '100 g roasted breast'],
  ['Banana', 118, 105, 1.3, 27, 0.4, 3.1, 'One medium banana'],
  ['Oats', 40, 152, 5.3, 27, 2.6, 4, '40 g dry oats'],
  ['Apple', 182, 95, 0.5, 25, 0.3, 4.4, 'One medium apple'],
  ['Almond', 1.2, 7, 0.25, 0.26, 0.6, 0.15, 'One almond'],
  ['Tofu', 100, 144, 17, 2.8, 8.7, 2.3, '100 g firm tofu'],
  ['Bread', 28, 70, 3.5, 12, 1, 1.7, 'One slice whole wheat bread'],
]
export function estimate(input: string): Partial<Entry> | null {
  const clean = input
    .toLowerCase()
    .replace(/\b(?:cooked|grilled|roasted|steamed|white|olive|vegetable|cooking)\s+/g, '')
    .replace(/\b(?:tbsp|tablespoons?)\b/g, 'tbsp')
    .replace(/\b(?:tsp|teaspoons?)\b/g, 'tsp')
    .replace(/chapati|phulka/g, 'roti')
    .replace(/dahi|yogu?rt/g, 'curd')
    .replace(/chickpeas?/g, 'chana')
    .replace(/lentils?/g, 'dal')
    .replace(/\b(a|one|two|three|four|five|six)\b/g, (x) =>
      String(['', 'one', 'two', 'three', 'four', 'five', 'six'].indexOf(x === 'a' ? 'one' : x)),
    )
  const values = [0, 0, 0, 0, 0],
    sources: string[] = [],
    names: string[] = []
  for (const [name, size, ...rest] of foods) {
    const re = new RegExp(
      '(?:(\\d+(?:\\.\\d+)?)\\s*(g|grams?|ml|kg|litres?|glasses|glass|cups?|bowls?|slices?|tbsp|tsp)?\\s*(?:of\\s*)?)?\\b' +
        name.toLowerCase() +
        's?\\b',
      'g',
    )
    for (const match of clean.matchAll(re)) {
      const n = Number(match[1] || 1),
        unit = match[2] || ''
      const servings =
        n *
        (/^(g|grams?|ml)$/.test(unit)
          ? 1 / size
          : /^(kg|litres?)$/.test(unit)
            ? 1000 / size
            : name === 'Oil' && unit === 'tbsp'
              ? 3
              : 1)
      if (!servings) continue
      names.push(name)
      sources.push(
        Number(servings.toFixed(2)) + ' × ' + rest[5] + ' (' + (name === 'Paneer' ? 'Amul' : 'USDA') + ')',
      )
      macros.forEach((_, i) => (values[i] += Number(rest[i]) * servings))
    }
  }
  if (!names.length) return null
  return {
    title: names.join(' + '),
    source: 'Estimate • ' + sources.join(' • '),
    servings: 1,
    ...Object.fromEntries(macros.map((m, i) => [m, Number(values[i].toFixed(1))])),
  }
}
