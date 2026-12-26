export {
  AUTOTAP_SPEEDS,
  AUTOTAP_UNLOCK_MERIT,
  BLESSING_MAX_CHARS,
  BLESSING_PRESETS,
  DEFAULT_AUTOTAP_SPEED,
  DEFAULT_BLESSING,
  autoTapIntervalMs,
  bindPersistStore,
  blessingCharCount,
  clipBlessing,
  isAutoTapSpeedId,
  loadAutoTapSpeed,
  loadBlessing,
  loadMerit,
  normalizeBlessing,
  readMeritOverride,
  saveAutoTapSpeed,
  saveBlessing,
  saveMerit,
  setPersistWritesEnabled,
} from './persist'
export type { AutoTapSpeedId } from './persist'
export { AutoTapLoop } from './autotap'
