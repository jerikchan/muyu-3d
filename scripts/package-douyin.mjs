import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stripHostedDir } from './strip-hosted.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist-douyin')

if (!existsSync(join(dist, 'index.html'))) {
  throw new Error('dist-douyin/index.html is missing. Run the Douyin Vite build first.')
}

mkdirSync(join(dist, 'locales'), { recursive: true })
for (const locale of ['zh-CN', 'en']) {
  const fromPublic = join(root, 'public/locales', `${locale}.json`)
  if (existsSync(fromPublic)) {
    cpSync(fromPublic, join(dist, 'locales', `${locale}.json`))
  }
}

stripHostedDir(dist)

console.log('Douyin Xiaozhan web package is ready in dist-douyin/.')
