import { test, expect } from '@playwright/test'
import { enterCode, mockWorkspace } from './auth'

test('calendar duplicates one occurrence and moves a pasted copy without touching the series', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
  await mockWorkspace(page, false)
  await page.goto('/')
  await button('Continue on this device').or(button('Email me a code')).first().waitFor()
  if (await button('Continue on this device').isVisible()) {
    await button('Continue on this device').click()
    await button('Skip for now').click()
    await button('Use this theme').click()
    await button('Save changes').click()
  } else {
    await enterCode(page)
  }
  await page.getByLabel('Quick capture').fill('Practice piano')
  await page.locator('.scopeTabs').getByText('Weekly').click()
  await button('Add tasks').click()
  await page.locator('aside').getByText('Calendar', { exact: true }).click()
  await button('Month').click()
  const items = page.locator('.cell .event').filter({ hasText: 'Practice piano' })
  await expect(items.first()).toBeVisible()
  const count = await items.count()
  await items.first().click({ button: 'right' })
  await button('Duplicate').click()
  await expect(items).toHaveCount(count + 1)

  const empty = page.locator('.cell:not(.outside)').filter({ hasNot: page.locator('.event') })
  const dates = await empty.evaluateAll((cells) =>
    cells.slice(0, 2).map((cell) => cell.getAttribute('data-slot')),
  )
  const [from, to] = dates.map((date) => page.locator(`.cell[data-slot="${date}"]`))
  await items.first().click()
  await page.keyboard.press('Meta+c')
  await from.click()
  await page.keyboard.press('Meta+v')
  await expect(items).toHaveCount(count + 2)
  await from.locator('.event').click()
  await page.keyboard.press('Control+x')
  await to.click()
  await page.keyboard.press('Control+v')
  await expect(to.locator('.event')).toContainText('Practice piano')
  await expect(from.locator('.event')).toHaveCount(0)
  await expect(items).toHaveCount(count + 2)
})
