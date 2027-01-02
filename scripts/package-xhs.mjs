import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dirSize, formatBytes, listFiles, stripHostedHtml } from './strip-hosted.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist-xhs')
const releaseDir = join(root, 'release')
const zipPath = join(releaseDir, 'xhs-muyu.zip')
const WHITELIST = new Set([
  '.html',
  '.css',
  '.js',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.svg',
  '.woff',
  '.woff2',
  '.json',
])

if (!existsSync(join(dist, 'assets/app.js'))) {
  throw new Error('dist-xhs/assets/app.js is missing. Run the Xiaohongshu Vite IIFE build first.')
}

const cssHref = existsSync(join(dist, 'assets/app.css')) ? './assets/app.css' : null
let html = stripHostedHtml(readFileSync(join(root, 'index.html'), 'utf8'), {
  classicScript: true,
})
html = html.replace(/\s*<script type="module" src="[^"]*"><\/script>/g, '')
if (cssHref && !html.includes(cssHref)) {
  html = html.replace('</head>', `    <link rel="stylesheet" href="${cssHref}" />\n  </head>`)
}
html = html.replace(
  '</body>',
  '    <script src="./assets/app.js" defer></script>\n  </body>',
)
writeFileSync(join(dist, 'index.html'), html)

rmSync(join(dist, 'models'), { recursive: true, force: true })
rmSync(join(dist, 'locales'), { recursive: true, force: true })
rmSync(join(dist, 'temple'), { recursive: true, force: true })
mkdirSync(join(dist, 'temple'), { recursive: true })
for (const plate of ['dawn-v1.webp', 'rain-v1.webp', 'lanna-v1.webp', 'wide-v1.webp']) {
  const fromPublic = join(root, 'public/temple', plate)
  if (existsSync(fromPublic)) {
    cpSync(fromPublic, join(dist, 'temple', plate))
  }
}

const files = listFiles(dist)
const errors = []
if (!files.includes('index.html')) {
  errors.push('ZIP root must contain index.html')
}
for (const rel of files) {
  const ext = rel.slice(rel.lastIndexOf('.')).toLowerCase()
  if (!WHITELIST.has(ext)) {
    errors.push(`Disallowed file extension: ${rel}`)
  }
}

const builtHtml = readFileSync(join(dist, 'index.html'), 'utf8')
if (/<script[^>]*type=["']module["']/.test(builtHtml)) {
  errors.push('index.html still contains <script type="module">')
}
if (/<script(?![^>]*\ssrc=)[^>]*>[\s\S]*?<\/script>/i.test(builtHtml)) {
  errors.push('index.html contains an inline script')
}
if (/https?:\/\//i.test(builtHtml)) {
  errors.push('index.html still contains an external URL')
}
if (/\s(src|href)="\/(?!\/)/.test(builtHtml)) {
  errors.push('index.html still contains a root-absolute path')
}

const jsPath = join(dist, 'assets/app.js')
let js = readFileSync(jsPath, 'utf8')
js = `function __muyuDeniedFetch(){return Promise.reject(new Error("network disabled"))}\n${js.replace(/\bfetch\s*\(/g, '__muyuDeniedFetch(')}`
writeFileSync(jsPath, js)
if (/\bfetch\s*\(/.test(js) || /\bXMLHttpRequest\b/.test(js)) {
  errors.push('JS bundle still contains fetch or XMLHttpRequest')
}
if (/models\/muyu\.glb|locales\//.test(js)) {
  errors.push('JS bundle still references external model or locale files')
}

mkdirSync(releaseDir, { recursive: true })
rmSync(zipPath, { force: true })
const zipped = spawnSync('zip', ['-r', zipPath, '.', '-x', '.DS_Store', '*/.DS_Store'], {
  cwd: dist,
  stdio: 'inherit',
})
if (zipped.status !== 0) {
  throw new Error('Failed to create release/xhs-muyu.zip')
}

const zipSize = statSync(zipPath).size
const unpacked = dirSize(dist)
console.log(`Xiaohongshu Mini Tool package: ${zipPath}`)
console.log(`ZIP size: ${formatBytes(zipSize)} (${zipSize} bytes)`)
console.log(`Unpacked size: ${formatBytes(unpacked)} (${unpacked} bytes)`)
console.log(`Entries: ${files.length}`)
if (zipSize > 10 * 1024 * 1024) {
  errors.push(`ZIP exceeds 10 MiB: ${formatBytes(zipSize)}`)
}
if (unpacked > 30 * 1024 * 1024) {
  errors.push(`Unpacked package exceeds 30 MiB: ${formatBytes(unpacked)}`)
}
if (files.length > 2000) {
  errors.push(`Package has ${files.length} entries; limit is 2000`)
}
if (zipSize > 2 * 1024 * 1024) {
  console.log('Note: ZIP is above the 2 MiB performance target but within the 10 MiB hard limit if under that cap.')
}

if (errors.length) {
  throw new Error(`Xiaohongshu package check failed:\n- ${errors.join('\n- ')}`)
}
