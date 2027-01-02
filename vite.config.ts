import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

const root = dirname(fileURLToPath(import.meta.url))
const platform = process.env.VITE_PLATFORM ?? 'web'
const hostedPlatforms = new Set([
  'taptap-play',
  'taptap-cn',
  'douyin-xiaozhan',
  'douyin-interest-card',
  'xhs-minitool',
  'bilibili-toy',
])
const hosted = hostedPlatforms.has(platform)
const xhs = platform === 'xhs-minitool'

function embedBinaryPlugin(virtualName: string, filePath: string): Plugin {
  const virtualId = `\0${virtualName}`
  return {
    name: `embed-${virtualName}`,
    resolveId(id) {
      if (id === virtualName) {
        return virtualId
      }
      return undefined
    },
    load(id) {
      if (id !== virtualId) {
        return undefined
      }
      const bytes = readFileSync(join(root, filePath))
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

const outDirMap: Record<string, string> = {
  'taptap-play': 'dist-taptap',
  'taptap-cn': 'dist-taptap-cn',
  'douyin-xiaozhan': 'dist-douyin',
  'douyin-interest-card': 'dist-douyin-card',
  'xhs-minitool': 'dist-xhs',
  'bilibili-toy': 'dist-bilibili-toy',
}

export default defineConfig({
  base: hosted ? './' : '/',
  publicDir: xhs ? false : 'public',
  plugins: [
    embedBinaryPlugin('virtual:muyu-glb', 'public/models/muyu.glb'),
    embedBinaryPlugin('virtual:temple-cushion-glb', 'public/temple/cushion-v1.glb'),
  ],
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
    outDir: outDirMap[platform] ?? 'dist',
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
