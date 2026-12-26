import { safeLocalGet, safeLocalSet } from '../sdk-bridge/storage'
import type { LocaleId } from '../sdk-bridge'

const MERIT_KEY = 'muyu.merit'
const BLESSING_KEY = 'muyu.blessing'
const AUTOTAP_SPEED_KEY = 'muyu.autotapSpeed'
const LOCALE_KEY = 'muyu.locale'

export const DEFAULT_BLESSING = '功德 +1'
export const BLESSING_MAX_CHARS = 16
export const AUTOTAP_UNLOCK_MERIT = 100

export const BLESSING_PRESETS = [
  '功德 +1',
  '暴富 +1',
  '平安喜乐',
  '烦恼 -1',
  '心想事成',
  '好运 +1',
] as const

export const AUTOTAP_SPEEDS = [
  { id: 'calm', name: '舒缓', intervalMs: 1100 },
  { id: 'zen', name: '禅意', intervalMs: 650 },
  { id: 'swift', name: '极速', intervalMs: 350 },
] as const

export type AutoTapSpeedId = (typeof AUTOTAP_SPEEDS)[number]['id']

export const DEFAULT_AUTOTAP_SPEED: AutoTapSpeedId = 'zen'

export interface PersistStore {
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<boolean>
}

const localStore: PersistStore = {
  async get(key) {
    return safeLocalGet(key)
  },
  async set(key, value) {
    return safeLocalSet(key, value)
  },
}

let store: PersistStore = localStore
let writesEnabled = true

export function bindPersistStore(next: PersistStore): void {
  store = next
}

export function setPersistWritesEnabled(enabled: boolean): void {
  writesEnabled = enabled
}

export function isAutoTapSpeedId(value: string): value is AutoTapSpeedId {
  return AUTOTAP_SPEEDS.some((item) => item.id === value)
}

export function autoTapIntervalMs(id: AutoTapSpeedId): number {
  return AUTOTAP_SPEEDS.find((item) => item.id === id)?.intervalMs ?? 650
}

export function blessingCharCount(text: string): number {
  return Array.from(text).length
}

export function clipBlessing(text: string): string {
  return Array.from(text).slice(0, BLESSING_MAX_CHARS).join('')
}

export function normalizeBlessing(text: string): string {
  const clipped = clipBlessing(text).trim()
  return clipped.length > 0 ? clipped : DEFAULT_BLESSING
}

async function readStorage(key: string): Promise<string | null> {
  try {
    return await store.get(key)
  } catch {
    return store === localStore ? safeLocalGet(key) : null
  }
}

function writeStorage(key: string, value: string): void {
  if (!writesEnabled) {
    return
  }
  void store.set(key, value).catch(() => {
    if (store === localStore) {
      safeLocalSet(key, value)
    }
  })
}

export async function loadMerit(): Promise<number> {
  const raw = await readStorage(MERIT_KEY)
  if (raw === null) {
    return 0
  }
  const value = Number(raw)
  if (!Number.isFinite(value) || value < 0) {
    return 0
  }
  return Math.floor(value)
}

export function saveMerit(count: number): void {
  writeStorage(MERIT_KEY, String(Math.max(0, Math.floor(count))))
}

export async function loadBlessing(): Promise<string> {
  const raw = await readStorage(BLESSING_KEY)
  return raw === null ? DEFAULT_BLESSING : normalizeBlessing(raw)
}

export function saveBlessing(text: string): void {
  writeStorage(BLESSING_KEY, normalizeBlessing(text))
}

export async function loadAutoTapSpeed(): Promise<AutoTapSpeedId> {
  const raw = await readStorage(AUTOTAP_SPEED_KEY)
  return raw && isAutoTapSpeedId(raw) ? raw : DEFAULT_AUTOTAP_SPEED
}

export function saveAutoTapSpeed(id: AutoTapSpeedId): void {
  writeStorage(AUTOTAP_SPEED_KEY, id)
}

export function isLocaleId(value: string): value is LocaleId {
  return value === 'zh-CN' || value === 'en'
}

export async function loadLocalePreference(): Promise<LocaleId | null> {
  const raw = await readStorage(LOCALE_KEY)
  return raw && isLocaleId(raw) ? raw : null
}

export function saveLocalePreference(locale: LocaleId): void {
  void store.set(LOCALE_KEY, locale).catch(() => {
    if (store === localStore) {
      safeLocalSet(LOCALE_KEY, locale)
    }
  })
}

export function readMeritOverride(search = window.location.search): number | null {
  const raw = new URLSearchParams(search).get('merit')
  if (raw === null || raw.trim() === '') {
    return null
  }
  const value = Number(raw)
  if (!Number.isFinite(value) || value < 0) {
    return null
  }
  return Math.floor(value)
}
