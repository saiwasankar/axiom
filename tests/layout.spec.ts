import { test, expect } from '@playwright/test'
import { enterCode, mockWorkspace } from './auth'

test('first theme opens optional dashboard setup once and saves activity totals', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
  await mockWorkspace(page, true)
  await page.goto('/')
  await button('Continue on this device').or(button('Email me a code')).first().waitFor()
  if (await button('Continue on this device').isVisible()) await button('Continue on this device').click()
  else await enterCode(page)
  await button('Skip for now').click()
  await button('Use this theme').click()
  const dialog = page.getByRole('dialog', { name: 'Customize dashboard' })
  await expect(dialog).toBeVisible()
  const check = (name: string) => dialog.getByRole('checkbox', { name, exact: true })
  for (const name of ['Steps', 'Running', 'Cycling', 'Meditation'])
    await expect(check(name)).not.toBeChecked()
  await check('Steps').check()
  await check('Running').check()
  await check('Books').uncheck()
  await check('Tasks').uncheck()
  await button('Save changes').click()
  await expect(page.locator('[data-card="Books"]')).toHaveCount(0)
  await button('Log steps').click()
  await page.getByLabel('Steps in steps').fill('8000')
  await page.locator('.activityTile').getByText('Save', { exact: true }).click()
  await button('Log running').click()
  await page.getByLabel('Running in mi').fill('3.5')
  await page.locator('.activityTile').getByText('Save', { exact: true }).click()
  await expect(page.getByText('Saving…', { exact: true })).toHaveCount(0)
  await page.reload()
  await expect(page.locator('[data-card="Steps"]')).toContainText('6 km')
  await expect(page.locator('[data-card="Running"]')).toContainText('3.5 mi')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByLabel('Running distance unit').selectOption('km')
  await expect(page.locator('[data-card="Running"]')).toContainText('5.63 km')
  for (const width of [1440, 850, 390]) {
    await page.setViewportSize({ width, height: 844 })
    const gaps = await page.locator('.packed').evaluate((board) => {
      const bounds = board.getBoundingClientRect()
      const rows = new Map<number, number>()
      for (const child of board.children) {
        const rect = child.getBoundingClientRect()
        if (rect.width) rows.set(rect.top, rect.right)
      }
      return [...rows.values()].filter((right) => Math.abs(right - bounds.right) > 1)
    })
    expect(gaps).toEqual([])
  }

  await button('Customize').click()
  await button('Reset layout').click()
  await button('Save changes').click()
  await expect(page.locator('[data-card="Steps"]')).toHaveCount(0)
  const board = await page.locator('.packed').boundingBox()
  for (const name of ['Tasks', 'Top priorities']) {
    const tile = await page.locator(`[data-card="${name}"]`).boundingBox()
    expect(tile?.width).toEqual(board?.width)
  }
})
