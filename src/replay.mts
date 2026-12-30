import { bundle } from './assets.mts'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { cases } from './fixture.mts'
import { methods, cents, prompt, score, expected } from './score.mts'
import { trials } from './plan.mts'

function verified(file: string, hash: string) {
  const bytes = readFileSync(file)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), hash, 'Capture changed: ' + file)
  return bytes
}
const local = JSON.parse(readFileSync('evidence/local.json', 'utf8'))
const captures = cases.map((c, i) => {
  const r = local.captures[i]
  assert.equal(r.id, c.id)
  assert.equal(r.total, c.total)
  const png = verified('evidence/' + r.id + '.png', r.sha256)
  const observed = cents(r.total)
  assert.ok(observed !== null)
  const delta = observed - expected[c.basket]
  assert.equal(delta, [0, -1, 0, 1][i])
  console.log(c.id, c.total, delta === 0 ? 'PASS' : 'FAIL (intentional)', delta, '¢')
  return {
    ...r,
    delta,
    amount: expected[c.basket],
    prompts: methods.map((m) => prompt(c, m)),
    image: png.toString('base64'),
  }
})
const html = readFileSync('src/report.html', 'utf8').replace('/*data*/', () =>
  JSON.stringify({ ...local, captures }).replaceAll('<', '\\u003c'),
)
writeFileSync('replay.html', bundle(html))
console.log('Local evidence verified. Open replay.html.')
if (process.argv.includes('--live')) {
  const rows = readFileSync('private-runs/results.jsonl', 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
  const pairs = new Map<string, string[]>()
  for (const [i, r] of rows.entries()) {
    const { id, method, prompt, round } = r
    assert.deepEqual({ id, method, prompt, round }, trials[i])
    const c = cases.find((c) => c.id === id)!
    const file = [round, id, method].join('-') + '.png'
    verified('private-runs/' + file, r.sha256)
    const result = score(c, r.reply, method)
    console.log(file, prompt, r.reply, result, r.ms + 'ms')
    const key = [c.basket, round, method].join('/')
    const pair = pairs.get(key) ?? ['missing', 'missing']
    pair[cents(c.total) === expected[c.basket] ? 0 : 1] = result.verdict
    pairs.set(key, pair)
  }
  for (const [key, pair] of pairs) {
    const result = (
      {
        'pass/fail': 'distinguished',
        'pass/pass': 'missed defect',
        'fail/fail': 'false alarm',
        'fail/pass': 'both wrong',
      } as Record<string, string>
    )[pair.join('/')]
    console.log(key, result ?? 'incomplete', pair)
  }
} else console.log('No live results loaded. Use --live only with recorded SDK evidence.')
