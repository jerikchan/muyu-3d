import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dirSize, formatBytes, stripHostedDir } from './strip-hosted.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist-taptap-cn')
const releaseDir = join(root, 'release')
const zipPath = join(releaseDir, 'taptap-cn-muyu.zip')

if (!existsSync(join(dist, 'index.html'))) {
  throw new Error('dist-taptap-cn/index.html is missing. Run the domestic TapTap Vite build first.')
}

stripHostedDir(dist)
rmSync(join(dist, 'game.json'), { force: true })

if (existsSync(join(dist, 'game.json'))) {
  throw new Error('Domestic TapTap H5 packages must not include game.json')
}

mkdirSync(releaseDir, { recursive: true })
rmSync(zipPath, { force: true })
const zipped = spawnSync('zip', ['-r', zipPath, '.', '-x', '.DS_Store', '*/.DS_Store'], {
  cwd: dist,
  stdio: 'inherit',
})
if (zipped.status !== 0) {
  throw new Error('Failed to create release/taptap-cn-muyu.zip')
}

console.log('Domestic TapTap H5 package ready in dist-taptap-cn/')
console.log(`Single-level ZIP for taptap-cli upload-h5-package: ${zipPath}`)
console.log(`Unpacked: ${formatBytes(dirSize(dist))}; zip: ${formatBytes(statSync(zipPath).size)}`)
