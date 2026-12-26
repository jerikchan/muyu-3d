/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PLATFORM?:
    | 'web'
    | 'taptap-play'
    | 'douyin-xiaozhan'
    | 'xhs-minitool'
    | 'bilibili-toy'
    | 'taptap-cn'
}

declare module 'virtual:muyu-glb' {
  const bytes: Uint8Array
  export default bytes
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
