import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dirSize, formatBytes, stripHostedDir } from './strip-hosted.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist-bilibili-toy')
const releaseDir = join(root, 'release')
const zipPath = join(releaseDir, 'bilibili-toy-muyu.zip')

if (!existsSync(join(dist, 'index.html'))) {
  throw new Error('dist-bilibili-toy/index.html is missing. Run the Bilibili Toy Vite build first.')
}

stripHostedDir(dist)

const htmlSize = statSync(join(dist, 'index.html')).size
const unpacked = dirSize(dist)
if (htmlSize > 1024 * 1024) {
  throw new Error(`index.html is ${formatBytes(htmlSize)}; Bilibili Toy limit is 1 MB`)
}
if (unpacked > 50 * 1024 * 1024) {
  throw new Error(`Package is ${formatBytes(unpacked)}; Bilibili Toy limit is 50 MB`)
}

mkdirSync(releaseDir, { recursive: true })
rmSync(zipPath, { force: true })
const zipped = spawnSync('zip', ['-r', zipPath, '.', '-x', '.DS_Store', '*/.DS_Store'], {
  cwd: dist,
  stdio: 'inherit',
})
if (zipped.status !== 0) {
  throw new Error('Failed to create release/bilibili-toy-muyu.zip')
}

console.log(`Bilibili Toy package ready in dist-bilibili-toy/`)
console.log(`Optional ZIP: ${zipPath}`)
console.log(`index.html: ${formatBytes(htmlSize)}; unpacked: ${formatBytes(unpacked)}; zip: ${formatBytes(statSync(zipPath).size)}`)
