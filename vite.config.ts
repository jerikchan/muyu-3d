import { defineConfig } from 'vite'

const platform = process.env.VITE_PLATFORM ?? 'web'
const hosted = platform === 'taptap-play' || platform === 'douyin-xiaozhan'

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
    outDir:
      platform === 'taptap-play'
        ? 'dist-taptap'
        : platform === 'douyin-xiaozhan'
          ? 'dist-douyin'
          : 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 0,
  },
})
