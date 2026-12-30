import { readFileSync } from 'node:fs'

const font = readFileSync(
  'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
)
const face =
  '@font-face{font-family:Inter; font-weight:100 900;src:url(data:font/woff2;base64,' +
  font.toString('base64') +
  ')}'
export function bundle(html: string) {
  return html.replace('/*face*/', face).replace(/@icon\(([a-z0-9-]+)\)/g, (_, name) =>
    readFileSync('node_modules/lucide-static/icons/' + name + '.svg', 'utf8')
      .trim()
      .replace(/<!--[\s\S]*?-->/, '')
      .replace(/\s+/g, ' ')
      .replace('<svg ', '<svg aria-hidden="true" '),
  )
}
