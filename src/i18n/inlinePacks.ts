import en from '../../public/locales/en.json'
import zhCN from '../../public/locales/zh-CN.json'
import type { LocaleId } from '../sdk-bridge'

export type InlineLocalePack = {
  _meta?: Record<string, unknown>
  ui?: Record<string, unknown>
}

export const INLINE_LOCALE_PACKS: Record<LocaleId, InlineLocalePack> = {
  'zh-CN': zhCN as InlineLocalePack,
  en: en as InlineLocalePack,
}
