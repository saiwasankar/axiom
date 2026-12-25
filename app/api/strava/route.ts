import { stravaEnabled } from '@/lib/features'
import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { mapActivity } from '@/lib/strava'

const origin = 'https://axiom-gcs5.vercel.app'
const callback = origin + '/api/strava'
const client_id = process.env.STRAVA_CLIENT_ID
const client_secret = process.env.STRAVA_CLIENT_SECRET
const key = createHash('sha256')
  .update('axiom-strava-v1:' + client_secret)
  .digest()
const options = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/api/strava' }
type Session = {
  user: string
  state?: string
  until?: number
  access_token?: string
  refresh_token?: string
  expires_at?: number
  athlete?: number
}
function seal(value: Session) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const body = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')
}
function read(req: NextRequest, name: string): Session | undefined {
  try {
    const buf = Buffer.from(req.cookies.get(name)?.value || '', 'base64url')
    const cipher = createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12))
    cipher.setAuthTag(buf.subarray(12, 28))
    return JSON.parse(Buffer.concat([cipher.update(buf.subarray(28)), cipher.final()]).toString())
  } catch {
    return undefined
  }
}
async function exchange(user: string, fields: Record<string, string>, athlete?: number): Promise<Session> {
  const response = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: client_id!, client_secret: client_secret!, ...fields }),
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) throw Error()
  const { access_token, refresh_token, expires_at, athlete: profile } = await response.json()
  if (!access_token || !refresh_token || !expires_at || !(athlete || profile?.id)) throw Error()
  return { user, access_token, refresh_token, expires_at, athlete: athlete || profile.id }
}
function remember(response: NextResponse, session: Session) {
  response.cookies.set('strava', seal(session), { ...options, maxAge: 15552000 })
  return response
}
export async function GET(req: NextRequest) {
  if (!stravaEnabled) return new Response(null, { status: 404 })
  const pending = read(req, 'stravaState')
  const query = req.nextUrl.searchParams
  const code = query.get('code')
  const failed = NextResponse.redirect(origin + '/?strava=failed#settings')
  if (
    !client_id ||
    !client_secret ||
    !pending?.state ||
    pending.state !== query.get('state') ||
    !pending.until ||
    pending.until < Date.now() ||
    !code ||
    !query.get('scope')?.split(',').includes('activity:read_all')
  )
    return failed
  try {
    const session = await exchange(pending.user, { code, grant_type: 'authorization_code' })
    const response = NextResponse.redirect(origin + '/?strava=linked#settings')
    response.cookies.set('stravaState', '', { ...options, maxAge: 0 })
    return remember(response, session)
  } catch {
    return failed
  }
}
export async function POST(req: NextRequest) {
  if (!stravaEnabled) return new Response(null, { status: 404 })
  const json = (body: object) => NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } })
  if (!client_id || !client_secret)
    return json({ error: 'Set STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET in Vercel to enable Strava.' })
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
  if (!token) return json({ error: 'Sign in again.' })
  const { data } = await createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  ).auth.getUser(token)
  if (!data.user) return json({ error: 'Sign in again.' })
  const user = data.user.id
  const action = req.nextUrl.searchParams.get('action')
  if (action === 'connect') {
    const state = randomBytes(24).toString('hex')
    const params = new URLSearchParams({
      state,
      redirect_uri: callback,
      client_id,
      response_type: 'code',
      scope: 'activity:read_all',
      approval_prompt: 'force',
    })
    const response = json({ url: 'https://www.strava.com/oauth/authorize?' + params })
    response.cookies.set('stravaState', seal({ user, state, until: Date.now() + 600000 }), {
      ...options,
      maxAge: 600,
    })
    return response
  }
  let session = read(req, 'strava')
  if (session?.user !== user || !session.refresh_token) return json({ connected: false })
  if (action === 'status') return json({ connected: true })
  try {
    if ((session.expires_at || 0) < Date.now() / 1000 + 300)
      session = await exchange(
        user,
        { grant_type: 'refresh_token', refresh_token: session.refresh_token },
        session.athlete,
      )
    const headers = { Authorization: 'Bearer ' + session.access_token }
    if (action === 'disconnect') {
      const result = await fetch('https://www.strava.com/oauth/deauthorize', {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(10000),
      })
      if (!result.ok && result.status !== 401) throw Error()
      const response = json({ connected: false })
      response.cookies.set('strava', '', { ...options, maxAge: 0 })
      return response
    }
    const after = Math.floor(Date.now() / 1000) - 30 * 86400
    const known = await req.json().catch(() => null)
    const detailed = new Set<string>(Array.isArray(known?.detailed) ? known.detailed : [])
    const activities = []
    for (let page = 1; page <= 10; page++) {
      const result = await fetch(
        'https://www.strava.com/api/v3/athlete/activities?after=' + after + '&per_page=200&page=' + page,
        { headers, cache: 'no-store', signal: AbortSignal.timeout(12000) },
      )
      if (!result.ok) throw Error()
      const list = await result.json()
      for (const item of list) {
        const row = mapActivity(item, session.athlete!)
        if (row) activities.push(row)
      }
      if (list.length < 200) break
    }
    // Keep detail requests bounded and retry missing calories on later syncs.
    const pending = activities.filter((a) => a.calories == null && !detailed.has(a.stravaId)).slice(0, 5)
    await Promise.allSettled(
      pending.map(async (activity) => {
        const id = activity.stravaId.split('-')[1]
        const response = await fetch('https://www.strava.com/api/v3/activities/' + id, {
          headers,
          cache: 'no-store',
          signal: AbortSignal.timeout(6000),
        })
        if (response.ok) {
          const detail = await response.json()
          if (typeof detail.calories === 'number') activity.calories = detail.calories
        }
      }),
    )
    return remember(json({ connected: true, activities }), session)
  } catch {
    return remember(
      json({ connected: true, error: 'Strava sync failed. Retry later or reconnect.' }),
      session,
    )
  }
}
