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

test('dictation drafts tasks alongside targets and opt-in daily extras', async ({ page }) => {
  await mockWorkspace(page, true)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined })
    class Speech {
      onresult!: (event: unknown) => void
      onend!: () => void
      start() {
        this.onresult({
          results: [
            [
              {
                transcript:
                  'Complete DSA, learn a new language and eat healthy. Drink 4 L of water daily. Also complete 90 g of protein intake daily.',
              },
            ],
          ],
        })
      }
      stop() {
        this.onend()
      }
      abort() {}
    }
    Object.assign(window, { SpeechRecognition: Speech, webkitSpeechRecognition: Speech })
  })
  await enterCode(page)
  await page.getByLabel('Plan year').selectOption({ index: 0 })
  let input = ''
  await page.route('**/api/assistant?mode=addons', (r) =>
    r.fulfill({ json: { ideas: ['Review yesterday’s mistakes'] } }),
  )
  await page.route('**/api/assistant?mode=plan', (r) => {
    const { start, end, message } = r.request().postDataJSON()
    input = message
    return r.fulfill({
      json: {
        goals: [
          {
            title: 'Learn DSA',
            unit: 'questions',
            target: 50,
            end,
            months: Array.from({ length: 13 - Number(start.slice(5, 7)) }, () => ({
              milestone: 'Learn arrays',
              action: 'Practice arrays',
              weight: 1,
              daysPerWeek: 7,
            })),
          },
        ],
      },
    })
  })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('Dictate')
  await click('Stop listening')
  await expect(page.getByText('Save plan', { exact: true })).toBeVisible()
  expect(input).toMatch(/DSA/)
  expect(input).not.toMatch(/water|protein/)
  await expect(page.getByText('4000 ml / day')).toBeVisible()
  await expect(page.getByText('90 g / day')).toBeVisible()
  await click('+ Review yesterday’s mistakes')
  await click('Save plan')
  await click('Use this theme')
  await click('Save changes')
  const board = page.locator('.packed')
  await expect(board.locator('[data-card]').first()).toHaveAttribute('data-card', 'Top priorities')
  await expect(board).toContainText('Practice arrays')
  await expect(board).toContainText('Review yesterday’s mistakes')
  await expect(board).not.toContainText('Go for a run')
})
