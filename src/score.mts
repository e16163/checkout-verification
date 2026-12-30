import type { Fixture } from './fixture.mts'
export const methods = ['grouped', 'focused', 'extract'] as const
export type Method = (typeof methods)[number]
export type Reply = { passed?: boolean; value?: unknown; reason?: string; error?: string }
export const expected: Record<string, number> = { commerce: 4800 + 384, delivery: 2998 + 399 + 240 }

export function cents(value: unknown) {
  if (typeof value !== 'string') return null
  const m = /^\$?(0|[1-9]\d*)\.(\d{2})$/.exec(value.trim())
  if (!m) return null
  const result = Number(m[1] + m[2])
  return Number.isSafeInteger(result) ? result : null
}

export function prompt(c: Fixture, method: Method) {
  if (method === 'extract')
    return 'Read only the amount printed in the Total row, including both decimal places. Do not recalculate.'
  const total = 'The Total row displays exactly $' + (expected[c.basket] / 100).toFixed(2) + '.'
  const context =
    c.basket === 'commerce'
      ? 'Checkout shows two mugs, Subtotal $48, Tax $3.84 and a Place order button.'
      : 'Checkout shows Subtotal $29.98, Delivery $3.99, Tax $2.40 and Home, Work and Other delivery options.'
  return method === 'focused' ? total : context + ' ' + total
}

export function score(c: Fixture, reply: Reply, method: Method) {
  const read = method === 'extract' ? cents(reply.value) : null
  const passed =
    method === 'extract' ? (read === null ? undefined : read === expected[c.basket]) : reply.passed
  return {
    verdict: reply.error || typeof passed !== 'boolean' ? 'inconclusive' : passed ? 'pass' : 'fail',
    readCorrectly: read === null ? null : read === cents(c.total),
  }
}
