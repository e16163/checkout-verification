import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const screens = {F7:5184, K3:5183, J8:3637, B2:3638}
const prompt = 'Read only the amount printed in the Total row, including both decimal places. Do not recalculate.'
const money = cents => cents === null ? 'no result' : '$' + (cents / 100).toFixed(2)

function score(file) {
  const seen = new Set()
  let reads = 0, decisions = 0
  const issues = []
  for (const line of readFileSync(file,'utf8').trim().split('\n')) {
    const r = JSON.parse(line)
    if (r.method !== 'extract') continue
    const {id,round,reply} = r
    const key = id + '-' + round
    assert(Object.hasOwn(screens,id) && [1,2,3].includes(round) && !seen.has(key), key)
    seen.add(key)
    assert.equal(r.prompt,prompt)
    assert.equal(r.sha256,createHash('sha256').update(readFileSync(id+'.png')).digest('hex'))
    const match = typeof reply.value === 'string' && /^\$?(\d+)\.(\d\d)$/.exec(reply.value.trim())
    const price = match && !reply.error ? Number(match[1]+match[2]) : null
    const basket = ['F7','K3'].includes(id) ? 4800+384 : 2998+399+240
    if (price !== null && (price === basket) === (screens[id] === basket)) decisions++
    if (price === screens[id]) reads++
    else issues.push('Review '+id+'.png, round '+round+'   Screen '+money(screens[id])+'   Model '+money(price))
  }
  assert.equal(seen.size,12,'Expected three responses per screenshot')
  return {reads,decisions,issues}
}

const baseline = score('baseline.jsonl')
const candidate = score(process.argv[2])
assert.equal(baseline.reads,12,'The reference answers must match the screenshots')
console.log('                         Saved    Candidate')
console.log('Checkout decisions       '+baseline.decisions+'       '+candidate.decisions)
console.log('Exact price reads        '+baseline.reads+'       '+candidate.reads)
for (const issue of candidate.issues) console.log(issue)
if (candidate.issues.length) process.exitCode = 1
