import test from 'node:test'
import assert from 'node:assert/strict'
import { cases } from '../src/fixture.mts'
import { cents, expected, methods, prompt, score } from '../src/score.mts'

test('only one unambiguous exact price is accepted', () => {
  assert.equal(cents(' $51.84 '), 5184)
  assert.equal(cents('36.37'), 3637)
  assert.equal(cents('$0.01'), 1)
  for (const value of [
    51.84,
    null,
    '',
    '$-1.00',
    '51.8',
    '51.840',
    '5e1.84',
    '51.84 51.83',
    'The amount is $51.84',
    '999999999999999999.00',
  ])
    assert.equal(cents(value), null)
})
test('same prompts within pairs, identical final clause and independent keys', () => {
  assert.deepEqual(expected, { commerce: 5184, delivery: 3637 })
  for (const i of [0, 2]) {
    const c = cases[i]
    for (const method of methods) assert.equal(prompt(c, method), prompt(cases[i + 1], method))
    assert.ok(prompt(c, 'grouped').endsWith(prompt(c, 'focused')))
    assert.ok(!prompt(c, 'extract').includes('$'))
  }
})
test('distinguish missed errors, bad reads and technical failures', () => {
  const c = cases[1]
  assert.deepEqual(score(c, { value: '51.84' }, 'extract'), {
    verdict: 'pass',
    readCorrectly: false,
  })
  assert.deepEqual(score(c, { value: '50.00' }, 'extract'), {
    verdict: 'fail',
    readCorrectly: false,
  })
  assert.deepEqual(score(c, { value: '51.83' }, 'extract'), {
    verdict: 'fail',
    readCorrectly: true,
  })
  assert.equal(score(c, { passed: false }, 'focused').verdict, 'fail')
  for (const method of methods) {
    assert.equal(score(c, {}, method).verdict, 'inconclusive')
    assert.equal(score(c, { passed: false, error: 'STEP_FAILED' }, method).verdict, 'inconclusive')
  }
})

import { trials } from '../src/plan.mts'
test('the pilot is balanced and all 36 trial keys are unique', () => {
  assert.equal(trials.length, 36)
  assert.equal(new Set(trials.map((t) => [t.round, t.id, t.method].join('/'))).size, 36)
  for (const method of methods)
    assert.deepEqual(
      trials
        .slice(0, 6)
        .filter((t) => t.method === method)
        .map((t) => t.id),
      ['F7', 'K3'],
    )
})
