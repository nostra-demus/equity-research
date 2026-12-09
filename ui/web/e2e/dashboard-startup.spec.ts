import { expect, test } from '@playwright/test'

test('desktop startup stays readable if the entry module fails and can recover on reload', async ({ page }) => {
  await page.route('**/src/main.tsx', route => route.abort('failed'), { times: 1 })
  await page.goto('/')
  const startup = page.getByRole('main', { name: 'Dashboard startup' })
  await expect(startup.getByRole('status')).toHaveText('Loading the research dashboard…')
  await startup.getByRole('link', { name: 'reload the dashboard' }).click()
  await expect(page.locator('.topbar')).toBeVisible()
  await expect(startup).toHaveCount(0)
})
