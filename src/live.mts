import { mkdirSync, writeFileSync, readFileSync, appendFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { PNG } from 'pngjs'
import { open } from '@revyl/verify'
import { chromium } from 'playwright-core'
import { cases, show, viewport } from './fixture.mts'
import { trials } from './plan.mts'
import { score, type Reply } from './score.mts'

const sdk = JSON.parse(readFileSync('node_modules/@revyl/verify/package.json', 'utf8')).version
const appId = process.env.REVYL_APP_ID
const mode = process.argv[2]
if (
  (!appId && process.env.REVYL_START_URL !== 'https://example.com/') ||
  !['--pilot', '--continue'].includes(mode) ||
  process.env.ALLOW_REVYL_CLOUD !== 'yes'
) {
  console.error(
    'Live disabled. See README for permissions, billing checks and the six-attempt pilot.',
  )
  process.exit(1)
}
const dir = 'private-runs'
const log = dir + '/results.jsonl'
const prior = existsSync(log)
  ? readFileSync(log, 'utf8')
      .trim()
      .split('\n')
      .map((s) => JSON.parse(s))
  : []
if (
  mode === '--pilot'
    ? prior.length !== 0
    : prior.length !== 6 ||
      prior.some((r, i) => {
        const t = trials[i]
        return (
          t.id !== r.id ||
          t.method !== r.method ||
          t.prompt !== r.prompt ||
          t.round !== r.round ||
          score(cases.find((c) => c.id === r.id)!, r.reply, r.method).verdict === 'inconclusive'
        )
      })
)
  throw Error(
    'Use a fresh pilot or continue from exactly six conclusive attempts. Previous evidence retained.',
  )
mkdirSync(dir, { recursive: true, mode: 0o700 })
const session = await open({
  platform: 'web',
  app: appId ? { appId } : { url: 'https://example.com/' },
  viewport,
  startTimeout: 60000,
})
try {
  const browser = await chromium.connectOverCDP((await session.cdp()).url, { timeout: 20000 })
  try {
    const page = browser.contexts()[0].pages()[0]
    page.setDefaultTimeout(10000)
    await page.goto('about:blank')
    for (const trial of trials.slice(prior.length, mode === '--pilot' ? 6 : 36)) {
      const c = cases.find((c) => c.id === trial.id)!
      await show(page, c)
      const shot = await session.screenshot()
      const file = [trial.round, c.id, trial.method].join('-') + '.png'
      writeFileSync(dir + '/' + file, shot, { flag: 'wx' })
      const rendered = PNG.sync.read(await page.screenshot())
      const hosted = PNG.sync.read(Buffer.from(shot))
      if (
        rendered.width !== hosted.width ||
        rendered.height !== hosted.height ||
        !rendered.data.equals(hosted.data)
      )
        throw Error('Hosted screenshot differs from browser. Stopped before judgment.')
      const start = Date.now()
      const reply: Reply = {}
      let engine: string | undefined
      try {
        const result =
          trial.method === 'extract'
            ? await session.extract(trial.prompt, { timeout: 30000 })
            : await session.validation(trial.prompt, { soft: true, timeout: 30000 })
        engine = result.engine
        if (trial.method === 'extract') {
          if (result.passed) reply.value = result.value
          else reply.error = 'STEP_FAILED'
        } else reply.passed = result.passed
        reply.reason = result.reason?.replace(/https?:\/\/\S+/g, '[link]')
      } catch (error) {
        reply.error = String((error as { code?: string })?.code ?? 'SDK_ERROR')
      }
      const row = {
        ...trial,
        sdk,
        engine,
        reply,
        ms: Date.now() - start,
        file,
        sha256: createHash('sha256').update(shot).digest('hex'),
      }
      appendFileSync(log, JSON.stringify(row) + '\n')
      const { verdict } = score(c, reply, trial.method)
      console.log(c.id, trial.method, verdict)
      if (verdict === 'inconclusive')
        throw Error('Stopped on an inconclusive attempt. Inspect private-runs.')
    }
  } finally {
    await browser.close()
  }
} finally {
  await session.close()
}
