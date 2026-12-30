import { expect, test, type Page } from '@playwright/test'

// The globe view of the map of checks. It once was a separate 819 KB download, and a stalled download left
// "Spinning up the globe…" on the stage for good. It now ships with the app and draws at once.

const stage = (page: Page) => page.locator('.globe')
const drawn = (page: Page) => page.locator('.globe[data-drawn="true"]')
const name = (page: Page, module: string) => stage(page).getByRole('button', { name: module, exact: true })
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Move around the globe' })
const switchTo = (page: Page, view: 'Flat' | 'Globe') => page.getByRole('radio', { name: view, exact: true })
type Run = Window['__globe']['run']
const run = (page: Page, ...args: Parameters<Run>) => page.evaluate((a) => window.__globe.run(...a), args)

const errors: string[] = []
async function open(page: Page, reduced = true) {
  errors.length = 0
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/api/**', (route) => route.fulfill({ status: 503, json: { error: 'Fixture: service unavailable' } }))
  if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/e2e/globe.html')
  await expect(switchTo(page, 'Flat')).toBeChecked()
}
test.afterEach(() => expect(errors).toEqual([]))

test('the globe draws at once, with nothing left to download, and goes back to flat', async ({ page }) => {
  await open(page, false)
  const asked: string[] = []
  page.on('request', (r) => { if (r.resourceType() === 'script' || r.resourceType() === 'fetch' && !r.url().includes('/api/')) asked.push(r.url()) })
  await page.route(/\.(?:js|tsx?)(?:\?|$)/, (route) => route.abort()) // from here on no code can arrive
  await switchTo(page, 'Globe').click()
  await expect(drawn(page)).toBeVisible({ timeout: 3_000 })
  expect(asked).toEqual([])
  await expect(page.getByText(/spinning up/i)).toHaveCount(0)
  await expect(name(page, 'alpha')).toBeVisible()
  await expect(stage(page).getByText('Verdict of alpha')).toBeVisible()

  await switchTo(page, 'Flat').click()
  await expect(stage(page)).toHaveCount(0)
  await expect(page.locator('.cluster__name')).toHaveCount(5)
})

test('fly into a module, read its checks, open one, and come back', async ({ page }) => {
  await open(page)
  await switchTo(page, 'Globe').click()
  await expect(drawn(page)).toBeVisible()

  await name(page, 'alpha').click()
  await expect(name(page, 'alpha')).toHaveAttribute('aria-expanded', 'true')
  await expect(stage(page).locator('.globename')).toHaveCount(13)
  await expect(stage(page).getByRole('button', { name: 'check 1 Says alpha', exact: true })).toBeVisible()
  // No name sits on another.
  const boxes = (await Promise.all((await stage(page).locator('.globename').all()).map((el) => el.boundingBox()))).map((b) => b!)
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height).toBe(false)))

  // The module's summary is drawn in the middle of the stage: a click on the drawing opens it.
  const picked = () => page.evaluate(() => { const s = window.__globe.store.getState(); return s.selectedNodeKey ?? s.openOutput?.nodeKey })
  await run(page, { alpha: 'done', 'alpha/99_alpha-synthesis': 'failed' })
  const hub = (await stage(page).getByRole('button', { name: 'summary', exact: true }).boundingBox())!
  await page.mouse.click(hub.x + hub.width / 2, hub.y - 14)
  await expect.poll(picked).toBe('alpha/99_alpha-synthesis')

  // Reading a report hides the stage on a narrow screen. Closing it puts you back in the same module.
  await page.getByRole('button', { name: 'Close report', exact: true }).click()
  await expect(name(page, 'alpha')).toHaveAttribute('aria-expanded', 'true')

  await bar(page).getByRole('button', { name: 'Next module' }).click()
  await expect(name(page, 'bravo')).toHaveAttribute('aria-expanded', 'true')
  await stage(page).focus()
  await page.keyboard.press('Escape')
  await expect(stage(page).locator('.globename')).toHaveCount(0)
  await expect(bar(page).getByRole('button', { name: 'Whole globe' })).toHaveCount(0)
})

test('turn it by dragging and with the arrow keys', async ({ page }) => {
  await open(page)
  await switchTo(page, 'Globe').click()
  await expect(drawn(page)).toBeVisible()
  const x = async () => (await name(page, 'alpha').boundingBox())!.x
  const start = await x()
  const box = (await stage(page).boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.55)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height * 0.55, { steps: 5 })
  await page.mouse.up()
  await expect.poll(x).toBeGreaterThan(start + 40)
  await expect(stage(page).locator('.globename')).toHaveCount(0) // a drag is not a click
  const dragged = await x()
  await stage(page).focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(x).toBeLessThan(dragged - 20)
})

test('the keyboard moves at once and never lands on a name that is not in sight', async ({ page }) => {
  await open(page, false) // with motion on: the jump must not depend on the reduced-motion setting
  await switchTo(page, 'Globe').click()
  await expect(drawn(page)).toBeVisible()
  await page.waitForTimeout(2_000) // the opening has played
  const settled = async (press: () => Promise<void>, module: string) => {
    await press()
    await expect(name(page, module)).toHaveAttribute('aria-expanded', 'true')
    const at = () => page.evaluate(async (m) => {
      for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r))
      const r = [...document.querySelectorAll('.globelabel')].find((e) => e.textContent!.startsWith(m))!.getBoundingClientRect()
      return [r.x + r.width / 2, r.bottom]
    }, module)
    const now = await at()
    await page.waitForTimeout(700)
    const later = await at()
    expect(Math.hypot(now[0] - later[0], now[1] - later[1])).toBeLessThan(3)
  }
  await settled(() => name(page, 'alpha').press('Enter'), 'alpha')
  await settled(() => bar(page).getByRole('button', { name: 'Next module' }).press('Enter'), 'bravo')

  await stage(page).focus()
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    const seen = await page.evaluate(() => { const el = document.activeElement!; return { inGlobe: !!el.closest('.globe'), shown: Number(getComputedStyle(el.closest('.globelabel, .globename') ?? el).opacity), text: el.textContent } })
    if (seen.inGlobe) expect(seen.shown, `focus is on "${seen.text}"`).toBeGreaterThan(0.9)
  }
})

test('closing the report chooser does not press the check behind it', async ({ page }) => {
  await open(page)
  await page.evaluate(() => window.__globe.store.setState({ moduleReports: { alpha: { synthesis: 'a.md', memo: 'b.md' } } }))
  await switchTo(page, 'Globe').click()
  await expect(drawn(page)).toBeVisible()
  await name(page, 'alpha').click()
  await expect(name(page, 'alpha')).toHaveAttribute('aria-expanded', 'true')
  // Where a mark is once the drawing holds still: a place read while the globe is still turning is a miss.
  const spot = async (label: string) => {
    const mark = stage(page).getByRole('button', { name: label, exact: true })
    let last = ''
    await expect.poll(async () => { const was = last; last = JSON.stringify(await mark.boundingBox()); return last !== 'null' && last === was }).toBe(true)
    return JSON.parse(last) as { x: number; y: number; width: number; height: number }
  }
  const check = await spot('check 1 Says alpha')
  const hub = await spot('summary')
  await page.mouse.click(hub.x + hub.width / 2, hub.y - 14)
  await expect(page.locator('.reportpop')).toBeVisible()
  await page.mouse.click(check.x - 12, check.y + check.height / 2) // the mark of check 1, under the scrim
  await expect(page.locator('.reportpop')).toHaveCount(0)
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => { const s = window.__globe.store.getState(); return [s.selectedNodeKey, s.openOutput?.nodeKey ?? null] })).toEqual([null, null])
  await expect(name(page, 'alpha')).toHaveAttribute('aria-expanded', 'true')
})

test('land is lit only by checks that finished, and a live run never restarts the drawing', async ({ page }) => {
  // Keep what the drawing was told about each check, and how much of the picture is bright once it is drawn.
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype
    const [tell, paint] = [gl.texSubImage2D, gl.drawArraysInstanced]
    gl.texSubImage2D = function (this: WebGL2RenderingContext, ...a: unknown[]) { (window as never as { told: number[] }).told = [...(a.at(-1) as Uint8Array)]; return (tell as (...x: unknown[]) => void).apply(this, a) } as never
    gl.drawArraysInstanced = function (this: WebGL2RenderingContext, ...a: Parameters<typeof paint>) {
      paint.apply(this, a)
      const [w, h] = [this.drawingBufferWidth, this.drawingBufferHeight]
      const px = new Uint8Array(w * h * 4)
      this.readPixels(0, 0, w, h, this.RGBA, this.UNSIGNED_BYTE, px)
      let bright = 0
      for (let i = 0; i < px.length; i += 4) if (px[i] > 200) bright++
      ;(window as never as { bright: number }).bright = bright / (w * h)
    }
  })
  await open(page)
  const told = () => page.evaluate(() => {
    const { told, bright, __globe } = window as never as { told: number[]; bright: number; __globe: Window['__globe'] }
    const keys = __globe.store.getState().graph!.modules.flatMap((m) => Object.values(m.layers).flat().map((n) => n.key))
    const at = (key: string) => told.slice(keys.indexOf(key) * 4)
    return { lit: keys.filter((k) => at(k)[0] === 255), mark: at('bravo/00_check-1')[1], bright }
  })
  await run(page, {})
  await switchTo(page, 'Globe').click()
  await expect(drawn(page)).toBeVisible()
  const before = await told()
  expect(before.lit).toEqual([])

  // The document scan finishes: a check that can't run looks different from one that has not been looked at.
  await page.evaluate(() => window.__globe.store.setState({ dataStatus: { hasAnyData: true, files: [], modules: { bravo: { status: 'Insufficient' } } } as never }))
  await expect.poll(async () => (await told()).mark).not.toBe(before.mark)

  await run(page, { alpha: 'done', 'alpha/03_check-4': 'failed' })
  await expect.poll(async () => (await told()).lit.length).toBe(12)
  const after = await told()
  expect(after.lit.every((key) => key.startsWith('alpha/') && key !== 'alpha/03_check-4')).toBe(true)
  expect(after.bright).toBeGreaterThan(before.bright * 1.2)

  await page.locator('.globe canvas').evaluate((el) => { el.dataset.first = 'yes' })
  await run(page, { alpha: 'done', bravo: 'running', 'bravo/00_check-1': 'done' }, true)
  for (let i = 0; i < 3; i++) await page.evaluate(() => window.__globe.regraph())
  await expect(page.locator('.globe canvas[data-first="yes"]')).toHaveCount(1)
  await expect(stage(page).locator('.cluster__label--live')).toContainText('1/8')
})

test('if the browser cannot draw it after all, the flat map takes over and the switch goes off', async ({ page, context }) => {
  await context.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext as (...a: unknown[]) => unknown
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      // The probe gets its context and the globe does not: a browser that promised more than it could do.
      if (kind === 'webgl2' && this.getAttribute('aria-hidden')) return null
      return real.call(this, kind, ...rest)
    } as never
  })
  await open(page)
  await switchTo(page, 'Globe').click()
  await expect(switchTo(page, 'Flat')).toBeChecked()
  await expect(switchTo(page, 'Globe')).toBeDisabled()
  await expect(page.locator('.cluster__name')).toHaveCount(5)

})

test('a graphics card that drops the picture gets it back; one that keeps failing gets the flat map', async ({ page }) => {
  await open(page)
  await switchTo(page, 'Globe').click()
  const drop = () => page.locator('.globe canvas').evaluate((el) => (el as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext())
  for (let i = 0; i < 3; i++) {
    await expect(drawn(page)).toBeVisible()
    await page.locator('.globe canvas').evaluate((el) => { el.dataset.old = 'yes' })
    await drop()
    await expect(page.locator('.globe canvas[data-old]')).toHaveCount(0)
  }
  await expect(drawn(page)).toBeVisible()
  await drop()
  await expect(switchTo(page, 'Flat')).toBeChecked()
  await expect(page.locator('.cluster__name')).toHaveCount(5)
})
