import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ offline: true })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(3000)
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 850 })
    await page.goto(new URL('../replay.html', import.meta.url).href)
    assert.equal(
      await page
        .locator('#screen')
        .evaluateAll((images) =>
          images.every((img) => (img as HTMLImageElement).naturalWidth === 420),
        ),
      true,
    )
    assert.match(await page.locator('#finding').innerText(), /51\.83/)
    if (process.env.PREVIEW)
      await page.screenshot({ path: 'evidence/preview-' + width + '.png', fullPage: true })
    await page.locator('#toggle').click()
    assert.match(await page.locator('#finding').innerText(), /51\.84/)
    await page.locator('#track button').last().click()
    assert.match(await page.locator('#finding').innerText(), /36\.38/)
    await page.locator('#eye').click()
    assert.ok(await page.locator('#highlight').isVisible())
    await page.getByRole('button', { name: 'Checks', exact: true }).click()
    assert.match(await page.locator('#panel').innerText(), /36\.37/)
    await page.keyboard.press('f')
    await page.locator('dialog input').fill('shortfall')
    await page.locator('dialog .step:visible').click()
    assert.match(await page.locator('#finding').innerText(), /51\.83/)
    await page.locator('#play').click()
    await page.locator('#play').click()
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
  }
  assert.deepEqual(errors, [])
  console.log('Offline replay passed at 1280px and 390px')
} finally {
  await browser.close()
}
