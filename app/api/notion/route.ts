import { createClient } from '@supabase/supabase-js'

const fail = (error: string, status: number) => Response.json({ error }, { status })

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const userId = process.env.NOTION_USER_ID
  const secret = process.env.NOTION_API_KEY
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
  if (!token || !url || !key) return fail('Sign in to import a page.', 401)
  if (!secret || !userId)
    return fail('Notion isn’t connected. Paste your goals or choose a Markdown export.', 503)
  const { data, error } = await createClient(url, key).auth.getUser(token)
  if (error || data.user?.id !== userId)
    return fail('Notion isn’t connected for this account. Try a Markdown export.', 403)
  const body = await req.json().catch(() => null)
  if (typeof body?.page !== 'string' || body.page.length > 2048) return fail('Enter a Notion page link.', 400)
  // Only send requests to Notion. Extract the page ID, ignoring query strings and block anchors.
  const path = body.page.trim().split(/[?#]/)[0].replace(/\/$/, '')
  const id = path.match(/([\da-f]{8}-?(?:[\da-f]{4}-?){3}[\da-f]{12})$/i)?.[1]
  if (!id) return fail('Copy a Notion page link or page ID.', 400)
  try {
    const res = await fetch('https://api.notion.com/v1/pages/' + id + '/markdown', {
      headers: { Authorization: 'Bearer ' + secret, 'Notion-Version': '2026-12-01' },
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    })
    if (!res.ok) return fail('Could not read this page. Share it with the Notion connection and retry.', 502)
    const { markdown, truncated } = await res.json()
    if (typeof markdown !== 'string' || !markdown.trim())
      return fail('No text found. Choose a page containing your goals.', 422)
    if (truncated || markdown.length > 6000)
      return fail('This page is too long. Paste just the goals you want to plan.', 422)
    return Response.json({ markdown }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return fail('Notion did not respond. Try again or paste your goals.', 502)
  }
}
