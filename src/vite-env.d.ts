/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PLATFORM?: 'web' | 'taptap-play' | 'douyin-xiaozhan'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
