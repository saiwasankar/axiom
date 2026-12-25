import { createClient } from '@supabase/supabase-js'
import { notionItem, type NotionItem } from '@/lib/notion'
const fail = (error: string, status: number) => Response.json({ error }, { status })
type Property = {
  type: string
  title?: { plain_text: string }[]
  date?: { start: string }
  select?: { name: string }
  status?: { name: string }
  checkbox?: boolean
}
type Row = { id: string; type: string; properties?: Record<string, Property> } & Record<string, unknown>
export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
  if (!url || !key || !token) return fail('Sign in first.', 401)
  const { data } = await createClient(url, key).auth.getUser(token)
  if (!data.user) return fail('Sign in again.', 401)
  const body = await req.json().catch(() => null)
  const secret =
    (typeof body?.secret === 'string' && body.secret.trim()) ||
    (data.user.id === process.env.NOTION_USER_ID ? process.env.NOTION_API_KEY : null)
  if (!secret) return fail('Enter a Notion connection token and share the source with that connection.', 403)
  if (typeof body?.page !== 'string' || body.page.length > 1000)
    return fail('Enter a valid Notion link.', 400)
  const id = String(body?.page)
    .split(/[?#]/)[0]
    .replace(/\/$/, '')
    .match(/([\da-f]{8}-?(?:[\da-f]{4}-?){3}[\da-f]{12})$/i)?.[1]
  if (!id) return fail('Enter a Notion page or database URL.', 400)
  async function read(path: string, payload?: object) {
    const res = await fetch('https://api.notion.com/v1/' + path, {
      method: payload ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + secret,
        'Notion-Version': '2025-09-03',
        'Content-Type': 'application/json',
      },
      body: payload ? JSON.stringify(payload) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    })
    if (!res.ok) throw Error()
    return res.json()
  }
  try {
    if (body.database === undefined) {
      const res = await fetch('https://api.notion.com/v1/pages/' + id + '/markdown', {
        headers: { Authorization: 'Bearer ' + secret, 'Notion-Version': '2026-12-01' },
        cache: 'no-store',
        signal: AbortSignal.timeout(12000),
      })
      if (res.ok) {
        const { markdown, truncated } = await res.json()
        if (truncated || markdown?.length > 30000) return fail('Choose a shorter page.', 422)
        if (markdown?.trim()) return Response.json({ markdown }, { headers: { 'Cache-Control': 'no-store' } })
      }
    }
    const items: NotionItem[] = []
    const sources: string[] = body.database
      ? (await read('databases/' + id)).data_sources.map((s: { id: string }) => s.id)
      : ['']
    for (const source of sources) {
      let cursor: string | undefined
      do {
        const result = source
          ? await read('data_sources/' + source + '/query', { start_cursor: cursor })
          : await read(
              'blocks/' + id + '/children' + (cursor ? '?start_cursor=' + encodeURIComponent(cursor) : ''),
            )
        for (const row of result.results as Row[]) {
          let item
          if (row.properties) {
            const fields = Object.values(row.properties)
            if (
              fields.some((p) => /^(done|completed)$/i.test(p.status?.name || '')) ||
              row.properties.Done?.checkbox
            )
              continue
            item = notionItem(
              row.id,
              fields
                .find((p) => p.title)
                ?.title?.map((t) => t.plain_text)
                .join('') || '',
              row.properties.Type?.select?.name,
              (row.properties.Deadline || row.properties.Due || fields.find((p) => p.date))?.date?.start,
            )
          } else {
            const block = row[row.type] as { checked?: boolean; rich_text?: { plain_text: string }[] }
            if (block?.checked || row.type.startsWith('heading')) continue
            const title = block?.rich_text?.map((t) => t.plain_text).join('') || ''
            item = notionItem(
              row.id,
              title.replace(/\s*\d{4}-\d\d-\d\d\s*$/, ''),
              '',
              title.match(/\d{4}-\d\d-\d\d$/)?.[0],
            )
          }
          if (item) items.push(item)
        }
        cursor = result.next_cursor
        if (items.length > 500) return fail('Choose a source with at most 500 items.', 422)
      } while (cursor)
    }
    if (!items.length) return fail('No open items found. Check sharing and source type.', 422)
    return Response.json(
      { items, markdown: items.map((i) => i.title + (i.date ? ' by ' + i.date : '')).join('\n') },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch {
    return fail('Check the source type, token and Notion sharing permissions.', 502)
  }
}
