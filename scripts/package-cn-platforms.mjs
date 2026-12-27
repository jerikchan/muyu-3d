import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, extname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const targetIndex = process.argv.indexOf('--target')
const target = targetIndex >= 0 ? process.argv[targetIndex + 1] : ''

const TARGETS = {
  xhs: {
    label: '小红书小工具（Builder Hub）',
    distDir: 'dist-xhs',
    zipName: 'muyu-3d-xhs-minitool.zip',
    maxZipBytes: 10 * 1024 * 1024,
    maxUnzippedBytes: 30 * 1024 * 1024,
    maxEntries: 2000,
    classicScript: true,
    encodeGlbToJson: true,
    whitelistExts: new Set([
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
    ]),
  },
  'bilibili-toy': {
    label: 'B 站 Toy',
    distDir: 'dist-bilibili-toy',
    zipName: 'muyu-3d-bilibili-toy.zip',
    maxZipBytes: 50 * 1024 * 1024,
    maxUnzippedBytes: 100 * 1024 * 1024,
    maxEntries: 5000,
    classicScript: false,
    encodeGlbToJson: false,
    whitelistExts: null,
  },
  'douyin-card': {
    label: '抖音兴趣卡',
    distDir: 'dist-douyin-card',
    zipName: 'muyu-3d-douyin-interest-card.zip',
    maxZipBytes: 20 * 1024 * 1024,
    maxUnzippedBytes: 50 * 1024 * 1024,
    maxEntries: 2000,
    classicScript: false,
    encodeGlbToJson: false,
    whitelistExts: null,
  },
  'taptap-cn': {
    label: '国内 TapTap 小游戏（H5）',
    distDir: 'dist-taptap-cn',
    zipName: 'muyu-3d-taptap-cn-h5.zip',
    maxZipBytes: 30 * 1024 * 1024,
    maxUnzippedBytes: 80 * 1024 * 1024,
    maxEntries: 5000,
    classicScript: false,
    encodeGlbToJson: false,
    whitelistExts: null,
  },
}

const config = TARGETS[target]
if (!config) {
  throw new Error(`Unsupported --target "${target}". Expected one of: ${Object.keys(TARGETS).join(', ')}`)
}

const dist = join(root, config.distDir)
const htmlPath = join(dist, 'index.html')
if (!existsSync(htmlPath)) {
  throw new Error(`${config.distDir}/index.html is missing. Run Vite build first.`)
}

// 1. Keep only zh-CN and en locale JSONs to reduce package size and entry count.
const localesDir = join(dist, 'locales')
if (existsSync(localesDir)) {
  rmSync(localesDir, { recursive: true, force: true })
}
mkdirSync(localesDir, { recursive: true })
for (const locale of ['zh-CN', 'en']) {
  const fromPublic = join(root, 'public/locales', `${locale}.json`)
  if (existsSync(fromPublic)) {
    cpSync(fromPublic, join(localesDir, `${locale}.json`))
  }
}

// 2. Remove web-only SEO, manifest, and unused large social preview files.
const webOnlyFiles = [
  'site.webmanifest',
  'robots.txt',
  'sitemap.xml',
  'llms.txt',
  'og-image.png',
  'icon-512.png',
  'icon-192.png',
  'apple-touch-icon.png',
  'favicon.ico',
]
for (const file of webOnlyFiles) {
  rmSync(join(dist, file), { force: true })
}

// 3. For Xiaohongshu Minitool: encode muyu.glb into a whitelisted JSON file and remove .glb.
if (config.encodeGlbToJson) {
  const glbPath = join(dist, 'models', 'muyu.glb')
  if (!existsSync(glbPath)) {
    throw new Error(`Expected ${glbPath} to exist before encoding for xhs-minitool.`)
  }
  const glbBytes = readFileSync(glbPath)
  const encodedPath = join(dist, 'models', 'muyu-glb.json')
  writeFileSync(
    encodedPath,
    JSON.stringify({
      encoding: 'base64',
      data: glbBytes.toString('base64'),
    }),
  )
  rmSync(glbPath, { force: true })
}

// 4. Sanitize index.html for offline/hosted containers.
let html = readFileSync(htmlPath, 'utf8')
// Convert root-relative asset paths to relative ./ paths.
html = html.replace(/(src|href)="\/(?!\/)/g, '$1="./')
// Strip external SEO/social links, canonical, manifest, and removed icon references.
html = html.replace(/\s*<link rel="canonical"[^>]*>/g, '')
html = html.replace(/\s*<link rel="manifest"[^>]*>/g, '')
html = html.replace(/\s*<link rel="apple-touch-icon"[^>]*>/g, '')
html = html.replace(/\s*<link rel="icon"[^>]*favicon\.ico[^>]*>/g, '')
html = html.replace(/\s*<meta\s+(?:property="og:|name="twitter:)[^>]*>/g, '')
// Strip inline JSON-LD <script> (required for strict CSP / Xiaohongshu no-inline-script policy).
html = html.replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
// Remove hardcoded external domain references from sr-only / noscript text.
html = html.replace(/https:\/\/muyu-3d\.pages\.dev\/?/g, '')

if (config.classicScript) {
  // Xiaohongshu requires classic <script src="./..."> without type="module" or crossorigin.
  html = html.replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
  html = html.replace(
    /<script\s+type="module"(?:\s+crossorigin)?\s+src="([^"]+)"><\/script>/g,
    '<script defer src="$1"></script>',
  )
}

writeFileSync(htmlPath, html)

// 5. Walk dist directory to verify constraints and collect stats.
function walkFiles(dir) {
  const results = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkFiles(full))
    } else if (entry.isFile()) {
      results.push(full)
    }
  }
  return results
}

const files = walkFiles(dist)
let unzippedBytes = 0
let htmlCount = 0
const invalidExts = []

for (const file of files) {
  const rel = relative(dist, file)
  const ext = extname(file).toLowerCase()
  unzippedBytes += statSync(file).size
  if (ext === '.html') {
    htmlCount += 1
  }
  if (config.whitelistExts && !config.whitelistExts.has(ext)) {
    invalidExts.push(rel)
  }
}

if (htmlCount !== 1) {
  throw new Error(`[${target}] Expected exactly 1 .html file at root, found ${htmlCount}.`)
}
if (invalidExts.length > 0) {
  throw new Error(`[${target}] Non-whitelisted files found: ${invalidExts.join(', ')}`)
}
if (files.length > config.maxEntries) {
  throw new Error(`[${target}] Entry count ${files.length} exceeds limit ${config.maxEntries}.`)
}
if (unzippedBytes > config.maxUnzippedBytes) {
  throw new Error(`[${target}] Unzipped size ${unzippedBytes} exceeds limit ${config.maxUnzippedBytes}.`)
}

// Verify sanitized HTML constraints.
const finalHtml = readFileSync(htmlPath, 'utf8')
if (/https?:\/\//i.test(finalHtml)) {
  throw new Error(`[${target}] External http(s) URL still present in index.html.`)
}
if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(finalHtml)) {
  throw new Error(`[${target}] Inline <script> tag still present in index.html.`)
}
if (config.classicScript && /<script[^>]*type="module"/i.test(finalHtml)) {
  throw new Error(`[${target}] Module <script> still present in index.html for classic-script target.`)
}

// 6. Build ZIP archive under releases/.
const releasesDir = join(root, 'releases')
mkdirSync(releasesDir, { recursive: true })
const zipPath = join(releasesDir, config.zipName)
rmSync(zipPath, { force: true })

let zipped = false
const zipResult = spawnSync('zip', ['-r', '-q', zipPath, '.', '-x', '.DS_Store', '*/.DS_Store'], {
  cwd: dist,
  stdio: 'inherit',
})
if (zipResult.status === 0) {
  zipped = true
} else {
  const pyZip = spawnSync(
    'python3',
    [
      '-c',
      `import os, sys, zipfile
src, dst = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as zf:
    for base, _, names in os.walk(src):
        for name in sorted(names):
            if name == '.DS_Store':
                continue
            full = os.path.join(base, name)
            zf.write(full, os.path.relpath(full, src))`,
      dist,
      zipPath,
    ],
    { cwd: root, stdio: 'inherit' },
  )
  zipped = pyZip.status === 0
}
if (!zipped) {
  throw new Error(`[${target}] Failed to create ZIP archive ${zipPath}`)
}

const zipBytes = statSync(zipPath).size
if (zipBytes > config.maxZipBytes) {
  throw new Error(`[${target}] ZIP size ${zipBytes} exceeds limit ${config.maxZipBytes}.`)
}

const kb = (n) => `${(n / 1024).toFixed(1)} KB`
const mb = (n) => `${(n / (1024 * 1024)).toFixed(2)} MB`
console.log(
  `[OK] ${config.label} -> releases/${config.zipName} (ZIP: ${mb(zipBytes)} / ${kb(zipBytes)}, unzipped: ${mb(unzippedBytes)}, files: ${files.length})`,
)
