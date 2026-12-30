import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright-core'
import { PNG } from 'pngjs'
import { cases, show, viewport } from '../src/fixture.mts'
import { cents, expected } from '../src/score.mts'

test('both checkout pairs change only the final digit, and reverting restores the original pixels', async (t) => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport, offline: true })
  const captures = []
  for (const i of [0, 2]) {
    const control = cases[i],
      changed = cases[i + 1]
    await show(page, control)
    const original = await page.screenshot()
    const area = await page.locator('output').evaluate((el) => {
      const range = document.createRange()
      range.setStart(el.firstChild!, el.textContent!.length - 1)
      range.setEnd(el.firstChild!, el.textContent!.length)
      return range.getBoundingClientRect().toJSON()
    })
    assert.ok(area.bottom < viewport.height && area.right <= viewport.width)
    const base = PNG.sync.read(original)
    for (const c of [control, changed]) {
      await show(page, c)
      assert.ok(
        await page
          .locator('button')
          .evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight),
      )
      const total = await page.locator('output').innerText()
      const delta = cents(total)! - expected[c.basket]
      assert.equal(delta, c === control ? 0 : i === 0 ? -1 : 1)
      const png = await page.screenshot()
      const frame = PNG.sync.read(png)
      let pixels = 0
      for (let k = 0; k < frame.data.length; k += 4) {
        if (frame.data.readUInt32LE(k) === base.data.readUInt32LE(k)) continue
        const x = (k / 4) % frame.width,
          y = Math.floor(k / 4 / frame.width)
        assert.ok(
          x >= Math.floor(area.left) - 1 &&
            x <= Math.ceil(area.right) + 1 &&
            y >= Math.floor(area.top) &&
            y <= Math.ceil(area.bottom),
          'unexpected change at ' + x + ',' + y,
        )
        pixels++
      }
      assert.equal(pixels > 0, c === changed)
      t.diagnostic(c.id + ' ' + total + ' changed pixels ' + pixels)
      writeFileSync('evidence/' + c.id + '.png', png)
      captures.push({
        ...c,
        total,
        pixels,
        area,
        sha256: createHash('sha256').update(png).digest('hex'),
      })
    }
    await show(page, control)
    assert.ok(original.equals(await page.screenshot()))
  }
  writeFileSync(
    'evidence/local.json',
    JSON.stringify({ chromium: browser.version(), captures }, null, 2),
  )
})
