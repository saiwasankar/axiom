import { test, expect } from '@playwright/test'
import { enterCode, mockWorkspace } from './auth'
test('quick setup, period logging, review and responsive controls', async ({ page }) => {
  await mockWorkspace(page, true)
  await enterCode(page)
  const btn = (name: string) => page.getByRole('button', { name, exact: true }).first()
  await btn('Focus').click()
  await expect(btn('Dictate')).toBeVisible()
  await page.route('**/api/assistant?mode=addons', (route) =>
    route.fulfill({ json: { ideas: ['Prepare a water bottle before bed'] } }),
  )
  await page.getByLabel('Your goals').fill('Sleep 8 hours daily\nDrink 3 L water daily')
  await btn('Suggest add-ons with AI').click()
  await btn('Prepare a water bottle before bed').click()
  await expect(page.getByLabel('Your goals')).toHaveValue(/Prepare a water bottle before bed/)
  await page.getByLabel('Your goals').fill('Sleep 8 hours daily\nDrink 3 L water daily')
  await page.waitForTimeout(900)
  await page.screenshot({ path: 'test-results/ax-plan.png' })
  await btn('Apply targets').click()
  await btn('Use this theme').click()
  await btn('Save changes').click()
  const period = (name: string) => page.locator('.periods').getByText(name, { exact: true }).click()
  for (const p of ['Weekly', 'Monthly', '3 Months', 'Today']) {
    await period(p)
    await expect(btn('Log 250 ml of water')).toBeVisible()
    await expect(page.getByLabel('Hours slept')).toBeVisible()
  }
  await period('Weekly')
  await btn('Log 250 ml of water').click()
  await page.getByLabel('Hours slept').press('ArrowLeft')
  await btn('Log sleep').click()
  await expect(btn('Saved ✓')).toBeVisible()
  await page.locator('.reviewLink').click()
  for (const step of [
    'Put it into words',
    'Made progress',
    'Loose ends',
    'The week ahead',
    'Plan the week',
    'Close the week',
    'Save review',
  ])
    await btn(step).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await period('Today')
  await page.reload()
  await expect(page.locator('.waterCard')).toContainText('250')
  await expect(btn('Saved ✓')).toBeVisible()
  for (const w of [1440, 390]) {
    await page.setViewportSize({ width: w, height: 880 })
    await page.locator('.waterCard').scrollIntoViewIfNeeded()
    await page.waitForTimeout(500)
    if (w > 1000)
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              document.querySelector('.workspace')!.getBoundingClientRect().left >=
              document.querySelector('aside')!.getBoundingClientRect().right - 1,
          ),
        )
        .toBe(true)
    await page.screenshot({ path: 'test-results/ax' + w + '.png', fullPage: w < 1000 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w + 1)
  }
})
