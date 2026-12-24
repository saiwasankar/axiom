import type { Page } from '@playwright/test'
import { initial, type Entry } from '../lib/model'

export async function mockWorkspace(page: Page, first: boolean) {
  let preferences = { ...initial, setup: !first }
  const records = new Map<string, Entry>()
  const user = {
    id: 'e712c641-82cc-4097-8045-27bbd5c46fcc',
    email: 'test@example.com',
    email_confirmed_at: new Date().toISOString(),
  }
  await page.route('https://axiom-test.invalid/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const send = (json: unknown, status = 200) => route.fulfill({ json, status })
    if (path.endsWith('/otp')) return send({})
    if (path.endsWith('/verify')) {
      if (request.postDataJSON().token !== '123456') return send({ message: 'Invalid code' }, 400)
      return send({
        user,
        access_token: 'test-token',
        refresh_token: 'test-refresh',
        expires_in: 3600,
        token_type: 'bearer',
      })
    }
    if (path.endsWith('/user')) return send(user)
    if (path.endsWith('/profiles')) return send([{ preferences, revision: 1 }])
    if (path.endsWith('/save_workspace')) {
      const body = request.postDataJSON()
      preferences = body.settings
      for (const entry of [...body.items, ...body.finances]) records.set(entry.id, entry)
      for (const id of body.removed) records.delete(id)
      return send(null)
    }
    if (path.endsWith('/records')) return send(Array.from(records.values(), (payload) => ({ payload })))
    return send([])
  })
}
export async function enterCode(page: Page) {
  await page.goto('/')
  await page.getByLabel('Email', { exact: true }).fill('test@example.com')
  await page.getByRole('button', { name: 'Email me a code' }).click()
  await page.getByLabel('One-time code').fill('123456')
  await page.getByRole('button', { name: 'Verify and continue' }).click()
}
