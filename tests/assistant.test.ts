import { test } from 'node:test'
import assert from 'node:assert/strict'
import { POST } from '../app/api/assistant/route'
import { answerSchema } from '../lib/assistant'
test('server rejects absent credentials and untrusted AI changes', async () => {
  delete process.env.AI_API_KEY
  const req = () => new Request('http://localhost/api/assistant', { method: 'POST', body: '{}' })
  assert.equal((await POST(req())).status, 503)
  process.env.AI_API_KEY = 'test-value'
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.invalid'
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'value'
  assert.equal((await POST(req())).status, 401)
  assert.equal(
    answerSchema.safeParse({
      answer: 'draft',
      proposals: [{ kind: 'money', day: '2027-01-01', title: 'Payment' }],
    }).success,
    false,
  )
  assert.equal(
    answerSchema.safeParse({
      answer: 'draft',
      proposals: [{ kind: 'water', day: '2027-01-01', title: 'Drink', amount: -10 }],
    }).success,
    false,
  )
})

test('planner keeps manual targets, validates the full calendar and schedules eligible days', async (t) => {
  const { schedule, planEntries } = await import('../lib/year-plan')
  const { initial } = await import('../lib/model')
  const { occurs } = await import('../lib/engine')
  const goal = { title: 'Read', target: 11, unit: 'books', end: '2028-02-29' }
  const phase = { milestone: 'Finish a book', action: 'Read a chapter', weight: 1, daysPerWeek: 7 }
  const generated = { ...goal, target: 99, months: [phase, { ...phase, weight: 2 }] }
  process.env.AI_API_KEY = 'test-key'
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.invalid'
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-key'
  t.mock.method(globalThis, 'fetch', async (url: string) =>
    url.includes('/auth/v1/user')
      ? Response.json({ id: 'test', email: 'test@example.com', email_confirmed_at: '2026-01-01T00:00:00Z' })
      : Response.json({ choices: [{ message: { content: JSON.stringify({ goals: [generated] }) } }] }),
  )
  const start = '2028-01-15'
  const request = () =>
    new Request('http://localhost/api/assistant?mode=plan', {
      method: 'POST',
      headers: { authorization: 'Bearer test' },
      body: JSON.stringify({ start, end: '2028-12-31', goals: [goal], message: '' }),
    })
  const result = await POST(request())
  assert.equal(result.status, 200)
  const draft = (await result.json()).goals[0]
  const prefs = { ...initial, holidays: ['2028-01-17'], rest: [0] }
  const months = schedule(draft, start, prefs)
  assert.deepEqual(
    months.map((m) => m.amount),
    [3, 8],
  )
  const tasks = planEntries(draft, start, prefs).filter((r) => r.kind === 'task')
  assert.equal(tasks.length, 2)
  assert.equal(occurs(tasks[0], '2028-01-16'), false)
  assert.equal(occurs(tasks[0], '2028-01-17'), false)
  assert.equal(occurs(tasks[1], '2028-02-29'), true)
  generated.months.pop()
  assert.equal((await POST(request())).status, 502)
})

test('Gemini runs behind Supabase authentication and returns validated JSON', async (t) => {
  const previousKey = process.env.GEMINI_API_KEY
  process.env.GEMINI_API_KEY = 'test-gemini-key'
  t.after(() => {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = previousKey
  })
  const provider = t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.includes('/auth/v1/user'))
      return Response.json({
        id: 'test',
        email: 'test@example.com',
        email_confirmed_at: '2026-01-01T00:00:00Z',
      })
    assert.equal(new URL(url).hostname, 'generativelanguage.googleapis.com')
    assert.equal(new Headers(init.headers).get('x-goog-api-key'), 'test-gemini-key')
    assert.equal(JSON.parse(String(init.body)).generationConfig.responseMimeType, 'application/json')
    return Response.json({
      candidates: [{ content: { parts: [{ text: '{"answer":"A study plan","proposals":[]}' }] } }],
    })
  })
  const req = (headers?: Record<string, string>) =>
    new Request('http://localhost/api/assistant', {
      method: 'POST',
      headers,
      body: JSON.stringify({ message: 'Plan my study schedule', day: '2027-01-01', summary: '' }),
    })
  assert.equal((await POST(req())).status, 401)
  assert.equal(provider.mock.calls.length, 0)
  const reply = await POST(req({ authorization: 'Bearer test' }))
  assert.equal(reply.status, 200)
  assert.equal((await reply.json()).answer, 'A study plan')
})
