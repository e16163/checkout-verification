import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

for (const [file, decisions, reads, status] of [
  ['baseline', 12, 12, 0],
  ['misread', 12, 11, 1],
  ['simulated', 11, 11, 1],
] as const) {
  test('price comparison for ' + file, () => {
    const result = spawnSync(process.execPath, ['compare.mjs', file + '.jsonl'], {
      cwd: 'evaluation', encoding: 'utf8',
    })
    assert.equal(result.status, status, result.stderr)
    const lines = result.stdout.trim().split('\n')
    assert.equal(lines[1].trim().split(/\s+/).at(-1), String(decisions))
    assert.equal(lines[2].trim().split(/\s+/).at(-1), String(reads))
    if (status) assert.match(lines[3], /Review K3\.png, round 1/)
  })
}
