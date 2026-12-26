import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

const root = dirname(fileURLToPath(import.meta.url))
const platform = process.env.VITE_PLATFORM ?? 'web'
const hosted =
  platform === 'taptap-play' ||
  platform === 'douyin-xiaozhan' ||
  platform === 'xhs-minitool' ||
  platform === 'bilibili-toy' ||
  platform === 'taptap-cn'
const xhs = platform === 'xhs-minitool'

function embedMuyuGlbPlugin(): Plugin {
  const virtualId = '\0virtual:muyu-glb'
  return {
    name: 'embed-muyu-glb',
    resolveId(id) {
      if (id === 'virtual:muyu-glb') {
        return virtualId
      }
      return undefined
    },
    load(id) {
      if (id !== virtualId) {
        return undefined
      }
      const bytes = readFileSync(join(root, 'public/models/muyu.glb'))
      const base64 = bytes.toString('base64')
      return `
const b64 = ${JSON.stringify(base64)};
const raw = atob(b64);
const bytes = new Uint8Array(raw.length);
for (let i = 0; i < raw.length; i += 1) {
  bytes[i] = raw.charCodeAt(i);
}
export default bytes;
`
    },
  }
}

function outDirFor(id: string): string {
  if (id === 'taptap-play') return 'dist-taptap'
  if (id === 'douyin-xiaozhan') return 'dist-douyin'
  if (id === 'xhs-minitool') return 'dist-xhs'
  if (id === 'bilibili-toy') return 'dist-bilibili-toy'
  if (id === 'taptap-cn') return 'dist-taptap-cn'
  return 'dist'
}

export default defineConfig({
  base: hosted ? './' : '/',
  publicDir: xhs ? false : 'public',
  plugins: [embedMuyuGlbPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
  define: {
    'import.meta.env.VITE_PLATFORM': JSON.stringify(platform),
  },
  build: {
    outDir: outDirFor(platform),
    emptyOutDir: true,
    assetsInlineLimit: 0,
    sourcemap: false,
    modulePreload: xhs ? false : undefined,
    target: xhs ? ['es2017', 'chrome61'] : undefined,
    cssTarget: xhs ? 'chrome61' : undefined,
    ...(xhs
      ? {
          lib: {
            entry: join(root, 'src/main.ts'),
            name: 'MuyuXhs',
            formats: ['iife'],
            fileName: () => 'assets/app.js',
            cssFileName: 'assets/app',
          },
          rollupOptions: {
            output: {
              inlineDynamicImports: true,
            },
          },
        }
      : {}),
  },
})
