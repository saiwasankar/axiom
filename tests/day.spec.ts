import { test, expect } from '@playwright/test'
import { mockWorkspace, enterCode } from './auth'
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-28T01:00Z'))
  await mockWorkspace(page, false)
})
test('voice planning fallback, approval, responsive layouts, undo, journal and once per day', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined })
    class Speech {
      onresult!: (e: unknown) => void
      start() {
        this.onresult({
          results: [
            [{ transcript: 'College from 9 AM to 6 PM, finish assignment, drink four litres of water' }],
          ],
        })
      }
      stop() {}
      abort() {}
    }
    Object.assign(window, { SpeechRecognition: Speech })
  })
  await page.route('**/api/assistant?mode=daily', (route) => route.abort())
  await enterCode(page)
  const b = (name: string) => page.getByRole('button', { name, exact: true }).first()
  await expect(b('Dismiss briefing')).toBeVisible()
  await b('Plan my day').click()
  await page.locator('.daily').getByText('Dictate', { exact: true }).click()
  await b('Stop listening').click()
  await expect(page.locator('.daily textarea')).toHaveValue(/College/)
  await b('Preview day').click()
  await expect(page.locator('.daily')).toContainText('4000 ml')
  for (const width of [1440, 820, 390]) {
    await page.setViewportSize({ width, height: 880 })
    await page.waitForTimeout(350)
    await page.screenshot({ path: 'test-results/day-' + width + '.png' })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await b('Approve day').click()
  await expect(page.locator('[data-card="Schedule"]')).toContainText('College')
  await b('Undo plan').click()
  await expect(page.locator('[data-card="Schedule"]')).not.toContainText('College')
  await b('Evening review').click()
  await page.locator('.daily textarea').fill('A productive morning')
  await b('Save review').click()
  await expect(page.getByText('Saved in Journal')).toBeVisible()
  await page.reload()
  await expect(b('Morning briefing')).toBeVisible()
  await b('Evening review').click()
  await expect(page.locator('.daily textarea')).toHaveValue('A productive morning')
})
test('meal confirmation and timetable import (simulated AI)', async ({ page }) => {
  await enterCode(page)
  const nav = (name: string) => page.locator('aside').getByText(name, { exact: true }).click()
  await nav('Diet & Nutrition')
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Ate this' }).click()
  await expect(page.getByText('Meal logged')).toBeVisible()
  await nav('Calendar')
  await page.getByText('Weekly timetable', { exact: true }).click()
  await page.route('**/api/assistant?mode=timetable', (route) =>
    route.fulfill({ json: { items: [{ title: 'Practical', time: '09:00', minutes: 60, weekday: 1 }] } }),
  )
  await page
    .getByLabel(/Screenshot or PDF/)
    .setInputFiles({ name: 'demo.pdf', mimeType: 'application/pdf', buffer: Buffer.from('sample timetable') })
  await page.getByRole('button', { name: 'Preview timetable' }).click()
  await page.getByRole('button', { name: 'Import weekly events' }).click()
  await expect(page.getByText('Cancel occurrence')).toBeVisible()
  page.once('dialog', (d) => d.accept())
  await page.getByText('Cancel occurrence').click()
  await expect(page.getByText('Cancel occurrence')).toHaveCount(0)
})
test('energy preview, revision ratings, and saved planning preferences', async ({ page }) => {
  await enterCode(page)
  const b = (name: string) => page.getByRole('button', { name, exact: true }).first()
  await page.getByLabel('Quick capture').fill('Revise notes')
  await b('Add tasks').click()
  await b('Energy').click()
  await b('Exhausted').click()
  await expect(page.locator('.draftRow')).toContainText('29 Dec')
  await b('Approve day').click()
  await expect(page.locator('[data-card="Tasks"]')).not.toContainText('Revise notes')
  await b('Undo plan').click()
  await expect(page.locator('[data-card="Tasks"]')).toContainText('Revise notes')
  await b('Customize').click()
  await page.getByRole('checkbox', { name: 'LeetCode', exact: true }).check()
  await b('Save changes').click()
  await b('Manage LeetCode').click()
  await page.locator('summary').filter({ hasText: 'Practice history' }).click()
  await page.getByPlaceholder('Problem slug or link').fill('two-sum')
  await b("Couldn't solve").click()
  await expect(page.getByRole('dialog')).toContainText('0 solved · 1 attempted')
  await expect(page.getByRole('dialog')).toContainText('2026-12-29')
  await page.getByRole('dialog').getByLabel('Close').click()
  await page.locator('aside').getByText('Settings', { exact: true }).click()
  await page.getByText('Planning, personalization & reminders').click()
  await page.getByLabel('Learn from activity').check()
  await page.getByLabel('Focus starts').fill('10:30')
  await b('Save preferences').click()
  await expect(page.getByText('Preferences saved')).toBeVisible()
  await page.reload()
  await page.getByText('Planning, personalization & reminders').click()
  await expect(page.getByLabel('Focus starts')).toHaveValue('10:30')
})

test('open tab holds a pending cloud save until reconnect', async ({ page, context }) => {
  await enterCode(page)
  await expect(page.getByLabel('Quick capture')).toBeVisible()
  await context.setOffline(true)
  await page.getByLabel('Quick capture').fill('Reconnect task')
  await page.getByRole('button', { name: 'Add tasks', exact: true }).click()
  await expect(page.getByText(/Offline · Keep/)).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByText(/Offline · Keep|Saving…/)).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Complete Reconnect task' }).first()).toBeVisible()
})
