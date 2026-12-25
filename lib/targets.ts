import { type Prefs, type CardName, extras } from './model'
export function dashboardOrder(p: Prefs) {
  if (p.manualLayout) return p.order
  const top: CardName[] = ['Top priorities', 'Tasks', 'Daily progress']
  const lower: CardName[] = ['Water intake', 'Sleep']
  const middle = p.order.filter((c) => !top.includes(c) && !lower.includes(c))
  const index = middle.indexOf('Journal')
  middle.splice(index < 0 ? middle.length : index, 0, ...lower)
  return [...top, ...middle].filter((c) => p.order.includes(c))
}
export function arrange(p: Prefs, enabled: CardName[]) {
  if (!enabled.length) return { hidden: p.hidden, order: p.order }
  const active = Object.values(p.trackerGoals || {}).map((t) => t.card)
  const hidden = p.hidden.filter((c) => !enabled.includes(c))
  enabled = [...new Set([...enabled, ...active.filter((c) => !hidden.includes(c))])]
  const order = p.order.slice()
  if (!p.manualLayout) {
    for (const name of [...extras].reverse()) {
      if (hidden.includes(name)) continue
      order.splice(order.indexOf(name), 1)
      const anchor = name === 'LeetCode' ? 'Study' : name === 'Meditation' ? 'Habits' : 'Gym & Fitness'
      order.splice(order.indexOf(anchor) + 1, 0, name)
    }
  }
  if (!p.manualLayout && enabled.length) {
    const focus = order.filter(
      (c) => enabled.includes(c) && !extras.some((x) => x === c) && c !== 'Gym & Fitness',
    )
    if (enabled.some((c) => ['Walking', 'Running', 'Cycling', 'Steps', 'Gym & Fitness'].includes(c)))
      focus.push(
        ...order.filter((c) => ['Walking', 'Running', 'Cycling', 'Steps', 'Gym & Fitness'].includes(c)),
      )
    const rest = order.filter((c) => !focus.includes(c))
    rest.splice(Math.max(0, rest.indexOf('Top priorities') + 1), 0, ...focus)
    return { hidden, order: dashboardOrder({ ...p, order: rest }) }
  }
  return { hidden, order }
}
export type Target = { card: CardName; field: string; value: number; unit: string; frequency: string }
export function detect(text: string) {
  const result = new Map<string, Target>()
  const rest: string[] = []
  const normalized = text
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/gi, (x) =>
      String('zero one two three four five six seven eight nine ten'.split(' ').indexOf(x.toLowerCase())),
    )
  const shared = normalized.match(/\b(daily|weekly|monthly|yearly)\b/gi)
  for (const part of normalized.split(/\s*(?:[,;\n]|\.(?=\s)|\band\b|\baur\b)\s*/i)) {
    const s =
      part.toLowerCase() +
      (shared?.length === 1 && !normalized.includes('\n') ? ' ' + shared[0].toLowerCase() : '')
    const lc =
      s.match(/\b(\d+)\s*(?:leet\s*code\s*)?(?:questions?|problems?|solves?)\b/i) ??
      s.match(/\bleet\s*code\s+(\d+)\s+(?:daily|yearly)\b/i) ??
      s.match(/\b(\d+)\s+leet\s*code\s+(?:daily|yearly)\b/i) ??
      s.match(/^(\d+)\s+(?:daily|yearly)\b/i)
    if (
      lc &&
      +lc[1] > 0 &&
      (/\bleet\s*code\b/i.test(s) ||
        (/^\d+\s*(?:(?:questions?|problems?)\s+)?(?:daily|yearly)\b/.test(s) &&
          /\bleet\s*code\b/i.test(normalized))) &&
      /daily|yearly|annually|(?:a|per|each|every|this) (?:day|year)|goal|target/.test(s) &&
      !/\?|\b(?:not|never|don't|solved|logged|yesterday|remind|task|todo|log)\b/.test(s)
    ) {
      const frequency = /year|annually/.test(s) ? 'year' : 'day'
      const field = 'leetcode-' + frequency
      result.set(field, { card: 'LeetCode', field, value: +lc[1], unit: 'problems', frequency })
      continue
    }
    const match = s.match(
      /(\d+(?:\.\d+)?)\s*(millilit(?:res?|ers?)|ml|lit(?:res?|ers?)|l|kilomet(?:res?|ers?)|km|miles?|mi|grams?|gms?|g|kcal|calories?|pages?|steps?|hours?|hrs?|h|minutes?|mins?|workouts?|sessions?|times?)\b/,
    )
    if (
      !/daily|weekly|monthly|yearly|per (day|week|month|year)|each day|every (day|week|month)|a (day|week|month)|goal|target|roz|har din|रोज/i.test(
        s,
      ) ||
      !match ||
      /^(add (a )?(task|todo)|remind me|log )|\?/.test(s.trim()) ||
      !+match[1] ||
      /\b(drank|ate|ran|logged|yesterday|don't|don't want|never|not|completed)\b/.test(s)
    ) {
      rest.push(part)
      continue
    }
    const unit = match[2]
    let value = +match[1]
    const frequency = /weekly|per week|a week|each week|every week/.test(s)
      ? 'week'
      : /monthly|per month|a month|every month/.test(s)
        ? 'month'
        : /yearly|per year|annually/.test(s)
          ? 'year'
          : 'day'
    function add(card: CardName, field: string, unit: string) {
      result.set(field, { card, field, value: Number(value.toFixed(4)), unit, frequency })
    }
    const macro = s.match(/protein|carbs?|fibre|fiber|fat/)
    if (/^(ml|millil|l)/.test(unit) && /water|paani|pani|hydrat/.test(s)) {
      if (unit.startsWith('l')) value *= 1000
      add('Water intake', 'water', 'ml')
    } else if (macro && unit.startsWith('g'))
      add('Nutrition', macro[0].replace('fiber', 'fibre').replace(/^carb$/, 'carbs'), 'g')
    else if (/cal/.test(unit)) add('Nutrition', 'calories', 'kcal')
    else if (unit.startsWith('page')) add('Books', 'reading', 'pages')
    else if (unit.startsWith('step')) add('Steps', 'Steps', 'steps')
    else if (/^(km|kilo|mi$|mile)/.test(unit) && /run|jog|cycl|bike|ride|walk/.test(s)) {
      if (unit.startsWith('mi')) value *= 1.609344
      const card = /walk/.test(s) ? 'Walking' : /cycl|bike|ride/.test(s) ? 'Cycling' : 'Running'
      add(card, card, 'km')
    } else if (/^(h|min)/.test(unit) && /sleep|study|coding|meditat/.test(s)) {
      if (unit.startsWith('h')) value *= 60
      if (s.includes('sleep')) {
        value /= 60
        add('Sleep', 'sleep', 'h')
      } else if (s.includes('meditat')) add('Meditation', 'Meditation', 'min')
      else add('Study', 'study', 'min')
    } else if (/gym|workout|train/.test(s) && /^(session|time|workout)/.test(unit))
      add('Gym & Fitness', 'workout', 'sessions')
    else rest.push(part)
  }
  return { targets: [...result.values()], remaining: rest.filter(Boolean).join('\n') }
}
export function targetPatch(p: Prefs, targets: Target[]) {
  const goals = { ...p.trackerGoals }
  const patch: Partial<Prefs> = arrange(
    p,
    targets.map((t) => t.card),
  )
  for (const t of targets) {
    if (['water', 'protein', 'calories', 'fat', 'fibre', 'carbs'].includes(t.field) && t.frequency === 'day')
      Object.assign(patch, { [t.field]: t.value })
    goals[t.field] = t
  }
  return { ...patch, trackerGoals: goals }
}
