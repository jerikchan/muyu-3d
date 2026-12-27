import { defineConfig } from 'vite'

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

const outDirMap: Record<string, string> = {
  'taptap-play': 'dist-taptap',
  'taptap-cn': 'dist-taptap-cn',
  'douyin-xiaozhan': 'dist-douyin',
  'douyin-interest-card': 'dist-douyin-card',
  'xhs-minitool': 'dist-xhs',
  'bilibili-toy': 'dist-bilibili-toy',
}

const isClassicScriptTarget = platform === 'xhs-minitool'

export default defineConfig({
  base: hosted ? './' : '/',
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
    ...(isClassicScriptTarget
      ? {
          modulePreload: false,
          cssCodeSplit: false,
          rollupOptions: {
            output: {
              format: 'iife',
              name: 'CyberMuyu',
              inlineDynamicImports: true,
              entryFileNames: 'assets/app.js',
              assetFileNames: 'assets/[name][extname]',
            },
          },
        }
      : {}),
  },
})
