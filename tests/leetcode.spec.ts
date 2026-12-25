import { test, expect } from '@playwright/test'
import { enterCode, mockWorkspace } from './auth'
test('LeetCode goals and solves persist on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
  await mockWorkspace(page, true)
  await page.goto('/')
  await button('Continue on this device').or(button('Email me a code')).first().waitFor()
  if (await button('Continue on this device').isVisible()) await button('Continue on this device').click()
  else await enterCode(page)
  await button('Skip for now').click()
  await button('Use this theme').click()
  await page.getByRole('checkbox', { name: 'LeetCode', exact: true }).check()
  await button('Save changes').click()
  const tile = page.locator('[data-card="LeetCode"]')
  await button('Manage LeetCode').click()
  await page.getByLabel('Problems per day').fill('2')
  await page.getByLabel('Problems per year').fill('10')
  await button('Save goals').click()
  await button('Manage LeetCode').click()
  await page
    .getByLabel('Solved problems')
    .fill('two-sum\nhttps://leetcode.com/problems/two-sum/\nreverse-integer')
  await button('Log solved problems').click()
  await expect(page.getByText('Saved · Progress updated')).toBeVisible()
  await page.getByRole('dialog').getByLabel('Close').click()
  await expect(tile).toContainText('2 / 2')
  await expect(page.getByText('Saving…', { exact: true })).toHaveCount(0)
  await page.reload()
  await expect(tile).toContainText('2 / 10')
  await expect(tile).toContainText('2 / 2')
  await button('Manage LeetCode').click()
  await page.getByRole('dialog').getByText('Undo').first().click()
  await page.getByRole('dialog').getByLabel('Close').click()
  await expect(tile).toContainText('1 / 10')
})
test('AI picks only listed problems and GitHub sync completes a matching task', async ({ page }) => {
  await mockWorkspace(page, true)
  await enterCode(page)
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('Skip for now')
  await click('Use this theme')
  await page.getByRole('checkbox', { name: 'LeetCode', exact: true }).check()
  await click('Save changes')
  const date = await page.getByLabel('Dashboard date').inputValue()
  await page.getByLabel('Quick capture').fill('Solve 2 array questions on LeetCode')
  await click('Add tasks')
  await page.route('**/api/assistant?mode=practice', (route) =>
    route.fulfill({ json: { picks: ['https://invalid.example', 'move-zeroes', 'two-sum'] } }),
  )
  await click('Choose with AI')
  await expect(page.locator('.pick a').first()).toHaveAttribute(
    'href',
    'https://leetcode.com/problems/move-zeroes/',
  )
  await click('Mark solved move-zeroes')
  let changed = false
  await page.route('https://api.github.com/repos/demo/solutions/commits**', (route) => {
    const url = new URL(route.request().url())
    const commit = (sha: string) => ({ sha, commit: { author: { date: date + 'T08:00:00Z' } } })
    return route.fulfill({
      json: url.search
        ? changed
          ? [commit('second'), commit('first')]
          : [commit('first')]
        : {
            files: url.pathname.endsWith('second')
              ? [{ filename: '0001-two-sum/solution.cpp', status: 'added' }]
              : [],
          },
    })
  })
  await click('Manage LeetCode')
  await page.getByText('Import from GitHub').click()
  await page.getByLabel('Public repository').fill('demo/solutions')
  await click('Preview solutions')
  await click('Sync new commits')
  await page.getByRole('dialog').getByLabel('Close').click()
  await expect(page.getByText('GitHub sync on')).toBeVisible()
  changed = true
  await page.reload()
  await expect(
    page.getByRole('button', { name: 'Reopen Solve 2 array questions on LeetCode' }).first(),
  ).toBeVisible()
  await expect(page.locator('.pick').filter({ hasText: 'Arrays' })).toHaveCount(2)
})
