import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist-taptap')
const locales = ['zh-CN', 'en', 'zh-TW', 'ja', 'ko', 'es', 'fr', 'de', 'pt-BR', 'ru', 'id', 'th', 'vi', 'ar']

if (!existsSync(join(dist, 'index.html'))) {
  throw new Error('dist-taptap/index.html is missing. Run the TapTap Vite build first.')
}

mkdirSync(join(dist, 'locales'), { recursive: true })
cpSync(join(root, 'platforms/taptap-play/game.json'), join(dist, 'game.json'))

for (const locale of locales) {
  const fromPublic = join(root, 'public/locales', `${locale}.json`)
  if (existsSync(fromPublic)) {
    cpSync(fromPublic, join(dist, 'locales', `${locale}.json`))
  }
}

const cover = join(dist, 'cover.webp')
if (!existsSync(cover)) {
  const generated = spawnSync(process.execPath, [join(root, 'scripts/generate-cover.mjs')], {
    cwd: root,
    stdio: 'inherit',
  })
  if (generated.status !== 0) {
    throw new Error('Failed to generate dist-taptap/cover.webp')
  }
}

const htmlPath = join(dist, 'index.html')
let html = readFileSync(htmlPath, 'utf8')
html = html.replace(/(src|href)="\/(?!\/)/g, '$1="./')
// TapTap Play blocks off-site URLs and does not allow .webmanifest packages.
html = html.replace(/\s*<link rel="canonical"[^>]*>/g, '')
html = html.replace(/\s*<link rel="manifest"[^>]*>/g, '')
writeFileSync(htmlPath, html)

for (const extra of ['site.webmanifest', 'robots.txt', 'sitemap.xml', 'llms.txt']) {
  rmSync(join(dist, extra), { force: true })
}

const cliCandidates = [
  process.env.TAPTAP_PLAY_CLI,
  join(root, 'taptap-play.mjs'),
  '/tmp/taptap-cli/taptap-play.mjs',
].filter(Boolean)

const cli = cliCandidates.find((path) => existsSync(path))
if (cli) {
  const check = spawnSync(process.execPath, [cli, 'check', dist], {
    cwd: root,
    stdio: 'inherit',
  })
  if (check.status !== 0) {
    process.exit(check.status ?? 1)
  }
} else {
  console.log('taptap-play CLI not found; skipped check. Download https://play.taptap.com/create/taptap-play.mjs to run it.')
}
