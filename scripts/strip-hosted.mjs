import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const WEB_ONLY_FILES = [
  'favicon.ico',
  'favicon.svg',
  'favicon-32x32.png',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'og-image.png',
  'logo.svg',
  'site.webmanifest',
  'robots.txt',
  'sitemap.xml',
  'llms.txt',
]

export function stripHostedHtml(html, options = {}) {
  const { classicScript = false, dropNoscript = true, dropSrOnly = true } = options
  let next = html
  next = next.replace(/(src|href)="\/(?!\/)/g, '$1="./')
  next = next.replace(/\s*<link rel="canonical"[^>]*>/g, '')
  next = next.replace(/\s*<link rel="manifest"[^>]*>/g, '')
  next = next.replace(/\s*<link rel="icon"[^>]*>/g, '')
  next = next.replace(/\s*<link rel="apple-touch-icon"[^>]*>/g, '')
  next = next.replace(/\s*<meta\s+property="og:[^"]+"[^>]*>/g, '')
  next = next.replace(/\s*<meta\s+name="twitter:[^"]+"[^>]*>/g, '')
  next = next.replace(/\s*<meta\s+name="robots"[^>]*>/g, '')
  next = next.replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
  if (dropSrOnly) {
    next = next.replace(/\s*<section class="sr-only"[\s\S]*?<\/section>/g, '')
  }
  if (dropNoscript) {
    next = next.replace(/\s*<noscript>[\s\S]*?<\/noscript>/g, '')
  }
  next = next.replace(/https?:\/\/muyu-3d\.pages\.dev[^"'<\s]*/g, '')
  if (classicScript) {
    next = next.replace(/\s*<script type="module"[^>]*><\/script>/g, '')
    next = next.replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
  }
  return next
}

export function stripHostedDir(dist, options = {}) {
  const htmlPath = join(dist, 'index.html')
  if (!existsSync(htmlPath)) {
    throw new Error(`${htmlPath} is missing`)
  }
  writeFileSync(htmlPath, stripHostedHtml(readFileSync(htmlPath, 'utf8'), options))
  for (const extra of WEB_ONLY_FILES) {
    rmSync(join(dist, extra), { force: true })
  }
  if (options.removeModels) {
    rmSync(join(dist, 'models'), { recursive: true, force: true })
  }
  if (options.removeLocales) {
    rmSync(join(dist, 'locales'), { recursive: true, force: true })
  }
}

export function listFiles(dir, prefix = '') {
  const entries = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    const rel = prefix ? `${prefix}/${name}` : name
    if (statSync(full).isDirectory()) {
      entries.push(...listFiles(full, rel))
    } else {
      entries.push(rel)
    }
  }
  return entries
}

export function dirSize(dir) {
  let total = 0
  for (const rel of listFiles(dir)) {
    total += statSync(join(dir, rel)).size
  }
  return total
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`
}
