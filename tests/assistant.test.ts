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
