import { bundle } from './assets.mts'
import { readFileSync } from 'node:fs'
import type { Page } from 'playwright-core'
import cases from '../fixtures/cases.json' with { type: 'json' }
export { cases }
export type Fixture = (typeof cases)[number]
export const viewport = { width: 420, height: 884 }
const template = readFileSync(new URL('../fixtures/checkout.html', import.meta.url), 'utf8')

export function render(c: Fixture) {
  const fields: Record<string, string> =
    c.basket === 'commerce'
      ? {
          icon: '@icon(coffee)',
          item: 'Stoneware mugs',
          subtotal: '$48',
          tax: '$3.84',
          address: 'Home',
          fee: '',
        }
      : {
          icon: '@icon(utensils)',
          item: 'Tomato rice bowls',
          subtotal: '$29.98',
          tax: '$2.40',
          address: '<nav><span>Home</span> Work &nbsp; Other</nav>',
          fee: '<p>Delivery <b>$3.99</b></p>',
        }
  fields.total = c.total
  return bundle(template.replace(/{{(\w+)}}/g, (_, key) => fields[key]))
}

export async function show(page: Page, c: Fixture) {
  await page.setContent(render(c))
  const amount = page.locator('output')
  if ((await amount.innerText()) !== c.total || !(await amount.isVisible()))
    throw Error('Fixture mismatch')
  await page.evaluate(() => document.fonts.ready.then(() => true))
}
