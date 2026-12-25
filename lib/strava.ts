import { make, type Entry } from './model'
export function mapActivity(
  item: {
    id: number
    sport_type: string
    start_date_local: string
    calories?: number
    elapsed_time?: number
    distance: number
    moving_time: number
    total_elevation_gain: number
  },
  athlete: number,
) {
  const category = ['Run', 'TrailRun', 'VirtualRun'].includes(item.sport_type)
    ? 'Running'
    : [
          'Ride',
          'VirtualRide',
          'MountainBikeRide',
          'GravelRide',
          'EBikeRide',
          'EMountainBikeRide',
          'Handcycle',
          'Velomobile',
        ].includes(item.sport_type)
      ? 'Cycling'
      : ['Walk', 'Hike'].includes(item.sport_type)
        ? 'Walking'
        : [
              'Workout',
              'WeightTraining',
              'Crossfit',
              'HighIntensityIntervalTraining',
              'Yoga',
              'Pilates',
              'CircuitTraining',
            ].includes(item.sport_type)
          ? 'Gym & Fitness'
          : undefined
  if (!category || !Number.isSafeInteger(item.id) || !Number.isFinite(item.distance) || item.distance < 0)
    return
  return {
    category,
    day: item.start_date_local.slice(0, 10),
    time: item.start_date_local.slice(11, 16),
    kind: category === 'Gym & Fitness' ? ('workout' as const) : ('activity' as const),
    amount:
      category === 'Gym & Fitness'
        ? Math.round((item.moving_time || item.elapsed_time || 0) / 60)
        : item.distance / 1000,
    distanceKm: item.distance / 1000,
    ...(typeof item.calories === 'number' ? { calories: item.calories } : {}),
    stravaId: athlete + '-' + item.id,
    movingSeconds: item.moving_time,
    elevation: item.total_elevation_gain,
  }
}
export function imports(rows: Entry[], activities: NonNullable<ReturnType<typeof mapActivity>>[]) {
  const existing = new Map(rows.filter((r) => r.stravaId).map((r) => [r.stravaId, r]))
  const changes: Entry[] = []
  for (const activity of activities) {
    const old = existing.get(activity.stravaId)
    if (
      old?.deleted ||
      (old && Object.entries(activity).every(([key, value]) => old[key as keyof Entry] === value))
    )
      continue
    const row = {
      ...(old ?? make('activity', activity.day)),
      ...activity,
      title: 'Strava · ' + activity.category,
      tags: activity.kind === 'workout' ? 'min' : 'km',
    }
    existing.set(activity.stravaId, row)
    changes.push(row)
  }
  return changes
}
