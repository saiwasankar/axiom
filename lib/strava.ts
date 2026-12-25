import { make, type Entry } from './model'
export function mapActivity(
  item: {
    id: number
    sport_type: string
    start_date_local: string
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
      : undefined
  if (!category || !Number.isSafeInteger(item.id) || !Number.isFinite(item.distance) || item.distance < 0)
    return
  return {
    category,
    day: item.start_date_local.slice(0, 10),
    time: item.start_date_local.slice(11, 16),
    amount: item.distance / 1000,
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
      tags: 'km',
    }
    existing.set(activity.stravaId, row)
    changes.push(row)
  }
  return changes
}
