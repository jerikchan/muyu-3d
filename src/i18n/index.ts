import { normalizeLocale, type LocaleId } from '../sdk-bridge'

type LocalePack = {
  _meta?: Record<string, unknown>
  ui?: Record<string, unknown>
}

const packs = new Map<LocaleId, LocalePack>()
let active: LocaleId = 'zh-CN'
const INLINE_LOCALES = import.meta.env.VITE_PLATFORM === 'xhs-minitool'

function lookup(pack: LocalePack | undefined, key: string): string | null {
  if (!pack) {
    return null
  }
  const parts = key.split('.')
  let node: unknown = pack
  for (const part of parts) {
    if (!node || typeof node !== 'object' || Array.isArray(node)) {
      return null
    }
    node = (node as Record<string, unknown>)[part]
  }
  return typeof node === 'string' ? node : null
}

async function loadInlinePack(locale: LocaleId): Promise<LocalePack> {
  const cached = packs.get(locale)
  if (cached) {
    return cached
  }
  const { INLINE_LOCALE_PACKS } = await import('./inlinePacks')
  const pack = INLINE_LOCALE_PACKS[locale] ?? INLINE_LOCALE_PACKS['zh-CN']
  packs.set(locale, pack)
  return pack
}

async function fetchPack(locale: LocaleId): Promise<LocalePack> {
  const cached = packs.get(locale)
  if (cached) {
    return cached
  }
  if (INLINE_LOCALES) {
    return loadInlinePack(locale)
  }
  const url = `${import.meta.env.BASE_URL}locales/${locale}.json`
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Missing locale pack: ${locale}`)
  }
  const pack = (await response.json()) as LocalePack
  packs.set(locale, pack)
  return pack
}

export async function loadLocale(locale: LocaleId): Promise<LocaleId> {
  const next = normalizeLocale(locale)
  try {
    await fetchPack(next)
    active = next
  } catch {
    if (next !== 'zh-CN') {
      await fetchPack('zh-CN')
      active = 'zh-CN'
    }
  }
  document.documentElement.lang = active
  return active
}

export function getActiveLocale(): LocaleId {
  return active
}

export function t(key: string, fallback = key): string {
  return (
    lookup(packs.get(active), key) ??
    lookup(packs.get('zh-CN'), key) ??
    fallback
  )
}

export function applyDomI18n(root: ParentNode = document): void {
  for (const node of root.querySelectorAll<HTMLElement>('[data-i18n]')) {
    const key = node.dataset.i18n
    if (key) {
      node.textContent = t(key, node.textContent ?? '')
    }
  }
  for (const node of root.querySelectorAll<HTMLElement>('[data-i18n-aria]')) {
    const key = node.dataset.i18nAria
    if (key) {
      const value = t(key)
      node.setAttribute('aria-label', value)
      node.setAttribute('title', value)
    }
  }
  const title = t('_meta.title', document.title)
  if (title) {
    document.title = title
  }
}
