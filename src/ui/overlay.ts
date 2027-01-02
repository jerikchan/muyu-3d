import { isTemple } from '../styles/templeScenes'
import { getActiveLocale, t } from '../i18n'
import type { LocaleId } from '../sdk-bridge'
import { DEFAULT_MALLET_ID, listMallets, type MalletId } from '../muyu/mallets'
import {
  AUTOTAP_SPEEDS,
  AUTOTAP_UNLOCK_MERIT,
  BLESSING_MAX_CHARS,
  BLESSING_PRESETS,
  DEFAULT_BLESSING,
  blessingCharCount,
  clipBlessing,
  normalizeBlessing,
  saveBlessing,
  type AutoTapSpeedId,
} from '../game'
import {
  DEFAULT_STYLE_ID,
  getArtStyleInfo,
  listArtStyles,
  resolveStylePresentation,
  type StyleUiTheme,
} from '../styles'

export type SheetId = 'appearance' | 'blessing'

export interface OverlayHandlers {
  onAutoRotate: (enabled: boolean) => void
  onReset: () => void
  onShot: () => void
  onStyle: (id: string) => void
  onSubPalette: (id: string) => void
  onMallet: (id: MalletId) => void
  onAutoTap: (enabled: boolean) => boolean
  onAutoTapSpeed: (id: AutoTapSpeedId) => void
  onLocale?: (locale: LocaleId) => void
  onDrawerChange?: (open: boolean) => void
  allowCustomBlessingInput?: boolean
}

export interface OverlayApi {
  setMerit: (count: number, options?: { silent?: boolean }) => void
  spawnBlessing: (x: number, y: number) => void
  hideLoader: () => void
  syncStyle: (styleId: string, subPaletteId: string) => void
  syncMallet: (malletId: MalletId) => void
  syncAutoTap: (enabled: boolean) => void
  openDrawer: (sheet?: SheetId) => void
  closeDrawer: () => void
  enterImmersive: () => void
  exitImmersive: () => void
  getBlessing: () => string
  hydratePersist: (blessing: string, speed: AutoTapSpeedId) => void
  setChromeVisible: (visible: boolean) => void
  refreshLocale: () => void
  showDemoTap: () => void
}

const FLOAT_LIFE_MS = 4200
const MAX_FLOATS = 10

export function bindOverlay(handlers: OverlayHandlers): OverlayApi {
  const merit = document.querySelector<HTMLElement>('#merit')
  const meritCount = document.querySelector<HTMLElement>('#merit-count')
  const blessingLayer = document.querySelector<HTMLElement>('#blessing-layer')
  const autoBtn = document.querySelector<HTMLButtonElement>('#btn-autorotate')
  const resetBtn = document.querySelector<HTMLButtonElement>('#btn-reset')
  const immersiveBtn = document.querySelector<HTMLButtonElement>('#btn-immersive')
  const immersiveRestoreBtn = document.querySelector<HTMLButtonElement>('#btn-immersive-restore')
  const loader = document.querySelector<HTMLElement>('#loader')
  const appearanceBtn = document.querySelector<HTMLButtonElement>('#btn-sheet-appearance')
  const blessingBtn = document.querySelector<HTMLButtonElement>('#btn-sheet-blessing')
  const autoTapDot = document.querySelector<HTMLElement>('#dock-autotap-dot')
  const pillSwatch = document.querySelector<HTMLElement>('#pill-swatch')
  const pillLabel = document.querySelector<HTMLElement>('#pill-label')
  const styleCards = document.querySelector<HTMLElement>('#style-cards')
  const paletteGroup = document.querySelector<HTMLElement>('#palette-switcher')
  const malletGroup = document.querySelector<HTMLElement>('#mallet-switcher')
  const appearanceSheet = document.querySelector<HTMLElement>('#sheet-appearance')
  const blessingSheet = document.querySelector<HTMLElement>('#sheet-blessing')
  const backdrop = document.querySelector<HTMLElement>('#sheet-backdrop')
  const blessingPresets = document.querySelector<HTMLElement>('#blessing-presets')
  const blessingField = document.querySelector<HTMLElement>('.blessing-field')
  const blessingInput = document.querySelector<HTMLInputElement>('#blessing-input')
  const autoTapPanel = document.querySelector<HTMLElement>('#autotap-panel')
  const autoTapStatus = document.querySelector<HTMLElement>('#autotap-status')
  const autoTapToggle = document.querySelector<HTMLButtonElement>('#autotap-toggle')
  const autoTapSpeeds = document.querySelector<HTMLElement>('#autotap-speeds')
  const localeBtn = document.querySelector<HTMLButtonElement>('#btn-locale')
  const toast = document.querySelector<HTMLElement>('#toast')
  const demoTap = document.querySelector<HTMLElement>('#demo-tap')

  if (
    !merit ||
    !meritCount ||
    !blessingLayer ||
    !autoBtn ||
    !resetBtn ||
    !immersiveBtn ||
    !immersiveRestoreBtn ||
    !loader ||
    !appearanceBtn ||
    !blessingBtn ||
    !autoTapDot ||
    !pillSwatch ||
    !pillLabel ||
    !styleCards ||
    !paletteGroup ||
    !malletGroup ||
    !appearanceSheet ||
    !blessingSheet ||
    !backdrop ||
    !blessingPresets ||
    !blessingInput ||
    !autoTapPanel ||
    !autoTapStatus ||
    !autoTapToggle ||
    !autoTapSpeeds ||
    !localeBtn ||
    !toast ||
    !demoTap
  ) {
    throw new Error('Overlay markup is incomplete')
  }

  const sheets: Record<SheetId, HTMLElement> = {
    appearance: appearanceSheet,
    blessing: blessingSheet,
  }
  const sheetButtons: Record<SheetId, HTMLButtonElement> = {
    appearance: appearanceBtn,
    blessing: blessingBtn,
  }

  let autoRotate = false
  let activeSheet: SheetId | null = null
  let immersive = false
  let meritValue = 0
  let autoTapOn = false
  let autoTapSpeed: AutoTapSpeedId = 'zen'
  let blessingText = DEFAULT_BLESSING
  let currentStyleId = DEFAULT_STYLE_ID
  let currentPaletteId = getArtStyleInfo(DEFAULT_STYLE_ID).defaultSubPalette
  let currentMalletId: MalletId = DEFAULT_MALLET_ID
  const allowCustomBlessingInput = handlers.allowCustomBlessingInput !== false

  const styleName = (id: string) => t(`ui.styles.${id}.name`, getArtStyleInfo(id).name)
  const paletteName = (styleId: string, paletteId: string) => {
    const style = getArtStyleInfo(styleId)
    const palette = style.subPalettes.find((item) => item.id === paletteId)
    return t(`ui.styles.${styleId}.palettes.${paletteId}`, palette?.name ?? paletteId)
  }
  const malletName = (id: MalletId) => {
    const info = listMallets().find((item) => item.id === id)
    return t(`ui.mallets.${id}.name`, info?.name ?? id)
  }
  const malletDesc = (id: MalletId) => {
    const info = listMallets().find((item) => item.id === id)
    return t(`ui.mallets.${id}.description`, info?.description ?? '')
  }
  const blessingLabel = (preset: string) => t(`ui.blessings.${preset}`, preset)
  const isBlessingPreset = (text: string) => (BLESSING_PRESETS as readonly string[]).includes(text)
  const displayBlessing = (text: string) => (isBlessingPreset(text) ? blessingLabel(text) : text)
  const canonicalBlessing = (raw: string) => {
    const trimmed = raw.trim()
    for (const preset of BLESSING_PRESETS) {
      if (trimmed === preset || trimmed === blessingLabel(preset)) {
        return preset
      }
    }
    return raw
  }

  const syncLocalizedStaticLabels = () => {
    const isEn = getActiveLocale() === 'en'
    const map: Array<[string, string, string]> = [
      ['#dock-appearance-label', '外观', 'Style'],
      ['#dock-blessing-label', '祈福', 'Bless'],
      ['#sheet-appearance-title', '外观', 'Appearance'],
      ['#sheet-blessing-title', '祈福与挂机', 'Blessing & Auto'],
      ['#sheet-blessing-subtitle', '自定义漂浮文案 · 连敲节奏', 'Floating text · Auto-tap'],
      ['#tab-styles', '风格配色', 'Styles'],
      ['#tab-mallets', '木棒', 'Mallets'],
      ['#tab-view', '视角与语言', 'View & Lang'],
      ['#label-autorotate', '自动旋转', 'Auto-rotate'],
      ['#label-reset', '重置视角', 'Reset view'],
      ['#label-locale-kicker', '界面语言', 'Language'],
    ]
    for (const [selector, zh, en] of map) {
      const el = document.querySelector<HTMLElement>(selector)
      if (el) {
        el.textContent = isEn ? en : zh
      }
    }
  }

  const syncLocaleToggle = () => {
    const locale = getActiveLocale()
    localeBtn.setAttribute('aria-pressed', String(locale === 'en'))
    for (const option of localeBtn.querySelectorAll<HTMLElement>('.locale-option')) {
      option.classList.toggle('is-active', option.dataset.locale === locale)
    }
    syncLocalizedStaticLabels()
  }

  let toastTimer = 0
  let floatSerial = 0

  const showToast = (message: string) => {
    toast.textContent = message
    toast.hidden = false
    toast.classList.add('is-visible')
    window.clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => {
      toast.classList.remove('is-visible')
      window.setTimeout(() => {
        if (!toast.classList.contains('is-visible')) {
          toast.hidden = true
        }
      }, 220)
    }, 2200)
  }

  const applyTheme = (theme: StyleUiTheme, tone: 'light' | 'dark') => {
    const root = document.documentElement
    root.dataset.uiTone = tone
    root.style.setProperty('--ink', theme.ink)
    root.style.setProperty('--ink-soft', theme.inkSoft)
    root.style.setProperty('--gold', theme.gold)
    root.style.setProperty('--panel', theme.panel)
    root.style.setProperty('--panel-border', theme.panelBorder)
    root.style.setProperty('--chip', theme.chip)
    root.style.setProperty('--chip-active-bg', theme.chipActiveBg)
    root.style.setProperty('--chip-active-fg', theme.chipActiveFg)
    root.style.setProperty('--page', theme.pageBackground)
    root.style.setProperty('--merit-pop', theme.meritPop)
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme.pageBackground)
  }

  const setActiveSheet = (next: SheetId | null) => {
    if (next && immersive) {
      setImmersive(false)
    }
    const wasOpen = activeSheet !== null
    activeSheet = next

    for (const id of ['appearance', 'blessing'] as const) {
      const sheet = sheets[id]
      const btn = sheetButtons[id]
      const isOpen = next === id
      btn.setAttribute('aria-expanded', String(isOpen))
      sheet.setAttribute('aria-hidden', String(!isOpen))
      if (isOpen) {
        sheet.hidden = false
        requestAnimationFrame(() => {
          sheet.classList.add('is-open')
        })
      } else {
        sheet.classList.remove('is-open')
        window.setTimeout(() => {
          if (activeSheet !== id) {
            sheet.hidden = true
          }
        }, 280)
      }
    }

    const nowOpen = next !== null
    if (nowOpen) {
      backdrop.hidden = false
      requestAnimationFrame(() => backdrop.classList.add('is-open'))
    } else {
      backdrop.classList.remove('is-open')
      window.setTimeout(() => {
        if (activeSheet === null) {
          backdrop.hidden = true
        }
      }, 240)
    }

    document.body.classList.toggle('drawer-open', nowOpen)
    if (wasOpen !== nowOpen) {
      handlers.onDrawerChange?.(nowOpen)
    }
  }

  const setImmersive = (enabled: boolean) => {
    if (enabled && activeSheet !== null) {
      setActiveSheet(null)
    }
    immersive = enabled
    document.body.classList.toggle('is-immersive', enabled)
    immersiveBtn.setAttribute('aria-pressed', String(enabled))
    immersiveRestoreBtn.setAttribute('aria-hidden', String(!enabled))
    immersiveRestoreBtn.tabIndex = enabled ? 0 : -1
  }

  // Appearance sheet segmented tabs
  const tabs = Array.from(appearanceSheet.querySelectorAll<HTMLButtonElement>('.sheet-tab'))
  const panels = Array.from(appearanceSheet.querySelectorAll<HTMLElement>('.tab-panel'))
  const setAppearanceTab = (tabId: string) => {
    for (const tab of tabs) {
      const active = tab.dataset.tab === tabId
      tab.classList.toggle('is-active', active)
      tab.setAttribute('aria-selected', String(active))
    }
    for (const panel of panels) {
      const active = panel.dataset.panel === tabId
      panel.hidden = !active
      panel.classList.toggle('is-active', active)
    }
  }
  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      if (tab.dataset.tab) {
        setAppearanceTab(tab.dataset.tab)
      }
    })
  }

  // Drag down to close bottom sheets, or left to close landscape side sheets.
  for (const id of ['appearance', 'blessing'] as const) {
    const sheet = sheets[id]
    const handle = sheet.querySelector<HTMLElement>(`[data-sheet-handle="${id}"]`)
    const closeBtn = sheet.querySelector<HTMLButtonElement>(`[data-sheet-close="${id}"]`)
    closeBtn?.addEventListener('click', () => setActiveSheet(null))

    if (handle) {
      let dragStartX = 0
      let dragStartY = 0
      let dragDelta = 0
      let dragAxis: 'horizontal' | 'vertical' = 'vertical'
      handle.addEventListener('pointerdown', (event) => {
        dragAxis = window.matchMedia('(orientation: landscape) and (max-height: 700px)').matches
          ? 'horizontal'
          : 'vertical'
        dragStartX = event.clientX
        dragStartY = event.clientY
        dragDelta = 0
        handle.setPointerCapture(event.pointerId)
      })
      handle.addEventListener('pointermove', (event) => {
        if (!handle.hasPointerCapture(event.pointerId)) {
          return
        }
        dragDelta =
          dragAxis === 'horizontal'
            ? Math.max(0, dragStartX - event.clientX)
            : Math.max(0, event.clientY - dragStartY)
        sheet.style.transform =
          dragAxis === 'horizontal'
            ? `translateX(${-dragDelta}px)`
            : `translate(-50%, ${dragDelta}px)`
      })
      const endDrag = (event: PointerEvent) => {
        if (!handle.hasPointerCapture(event.pointerId)) {
          return
        }
        handle.releasePointerCapture(event.pointerId)
        sheet.style.transform = ''
        if (dragDelta > 64) {
          setActiveSheet(null)
        }
        dragDelta = 0
      }
      handle.addEventListener('pointerup', endDrag)
      handle.addEventListener('pointercancel', endDrag)
    }
  }

  const renderSwatch = (host: HTMLElement, colors: readonly string[]) => {
    host.textContent = ''
    for (const color of colors.slice(0, 4)) {
      const dot = document.createElement('span')
      dot.className = 'swatch-dot'
      dot.style.background = color
      host.append(dot)
    }
  }

  const renderPalettes = (styleId: string, subPaletteId: string) => {
    const style = getArtStyleInfo(styleId)
    paletteGroup.textContent = ''
    for (const palette of style.subPalettes) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'chip palette'
      button.dataset.palette = palette.id
      button.classList.toggle('is-active', palette.id === subPaletteId)
      const dots = document.createElement('span')
      dots.className = 'chip-dots'
      const colors = palette.colors ?? [palette.swatch]
      for (const color of colors) {
        const swatch = document.createElement('span')
        swatch.className = 'swatch'
        swatch.style.background = color
        dots.append(swatch)
      }
      button.append(dots, document.createTextNode(paletteName(styleId, palette.id)))
      button.addEventListener('click', () => {
        handlers.onSubPalette(palette.id)
      })
      paletteGroup.append(button)
    }
  }

  const syncBlessingUi = () => {
    blessingInput.value =
      blessingText === DEFAULT_BLESSING && blessingInput.dataset.cleared === '1'
        ? ''
        : displayBlessing(blessingText)
    for (const chip of blessingPresets.querySelectorAll<HTMLButtonElement>('.chip.blessing')) {
      chip.classList.toggle('is-active', chip.dataset.blessing === blessingText)
    }
  }

  const presetOnlyBlessing = (raw: string) => {
    const canonical = canonicalBlessing(raw)
    return isBlessingPreset(canonical) ? canonical : DEFAULT_BLESSING
  }

  const setBlessing = (raw: string, persist = true) => {
    const clipped = clipBlessing(canonicalBlessing(raw))
    blessingText = allowCustomBlessingInput ? normalizeBlessing(clipped) : presetOnlyBlessing(clipped)
    if (persist) {
      saveBlessing(blessingText)
    }
    blessingInput.dataset.cleared = clipped.trim() === '' ? '1' : '0'
    if (document.activeElement !== blessingInput) {
      blessingInput.value = clipped.trim() === '' ? '' : displayBlessing(blessingText)
    } else if (blessingCharCount(blessingInput.value) > BLESSING_MAX_CHARS) {
      blessingInput.value = clipped
    }
    for (const chip of blessingPresets.querySelectorAll<HTMLButtonElement>('.chip.blessing')) {
      chip.classList.toggle('is-active', chip.dataset.blessing === blessingText)
    }
  }

  for (const preset of BLESSING_PRESETS) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'chip blessing'
    button.dataset.blessing = preset
    button.textContent = blessingLabel(preset)
    button.addEventListener('click', () => {
      blessingInput.dataset.cleared = '0'
      blessingInput.value = blessingLabel(preset)
      setBlessing(preset)
    })
    blessingPresets.append(button)
  }

  blessingInput.maxLength = BLESSING_MAX_CHARS * 2
  blessingInput.placeholder = displayBlessing(DEFAULT_BLESSING)
  blessingInput.value = displayBlessing(blessingText)
  if (!allowCustomBlessingInput) {
    blessingField?.setAttribute('hidden', '')
    blessingInput.disabled = true
    blessingInput.tabIndex = -1
  } else {
    blessingInput.addEventListener('input', () => {
      const clipped = clipBlessing(blessingInput.value)
      if (clipped !== blessingInput.value) {
        blessingInput.value = clipped
      }
      setBlessing(clipped)
    })
    blessingInput.addEventListener('blur', () => {
      if (blessingInput.value.trim() === '') {
        blessingInput.dataset.cleared = '1'
        setBlessing('')
        blessingInput.value = ''
      } else {
        blessingInput.value = displayBlessing(blessingText)
      }
    })
  }

  for (const speed of AUTOTAP_SPEEDS) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'chip autotap-speed'
    button.dataset.speed = speed.id
    button.textContent = t(`ui.autoTapSpeed.${speed.id}`, speed.name)
    button.addEventListener('click', () => {
      if (meritValue < AUTOTAP_UNLOCK_MERIT) {
        showToast(
          t('ui.autoTapLockedToast', '连敲挂机将在功德超过 99 后解锁（当前 {n}/100）').replace(
            '{n}',
            String(meritValue),
          ),
        )
        return
      }
      autoTapSpeed = speed.id
      handlers.onAutoTapSpeed(speed.id)
      syncAutoTapUi()
    })
    autoTapSpeeds.append(button)
  }

  const unlocked = () => meritValue >= AUTOTAP_UNLOCK_MERIT

  const syncAutoTapUi = () => {
    const open = unlocked()
    const active = open && autoTapOn
    autoTapPanel.classList.toggle('is-locked', !open)
    autoTapPanel.classList.toggle('is-active', active)
    autoTapToggle.disabled = false
    autoTapToggle.setAttribute('aria-pressed', String(active))
    autoTapToggle.textContent = open
      ? autoTapOn
        ? t('ui.autoTapOn', '连敲挂机 · 开')
        : t('ui.autoTapOff', '连敲挂机 · 关')
      : t('ui.autoTapLocked', '连敲挂机 · 未解锁')
    autoTapStatus.textContent = open
      ? autoTapOn
        ? t('ui.autoTapRunning', '连敲中，按所选节奏自动敲击')
        : t('ui.autoTapReady', '已解锁，可开启连敲挂机')
      : t('ui.autoTapLockedStatus', '功德 > 99 解锁 ({n}/100)').replace('{n}', String(meritValue))
    autoTapDot.hidden = !active
    for (const chip of autoTapSpeeds.querySelectorAll<HTMLButtonElement>('.chip.autotap-speed')) {
      chip.classList.toggle('is-active', chip.dataset.speed === autoTapSpeed)
      chip.toggleAttribute('disabled', !open)
    }
  }

  const requestAutoTap = (enabled: boolean) => {
    if (!unlocked()) {
      showToast(
        t('ui.autoTapLockedToast', '连敲挂机将在功德超过 99 后解锁（当前 {n}/100）').replace(
          '{n}',
          String(meritValue),
        ),
      )
      syncAutoTapUi()
      return
    }
    autoTapOn = handlers.onAutoTap(enabled)
    syncAutoTapUi()
  }

  autoTapToggle.addEventListener('click', () => {
    requestAutoTap(!autoTapOn)
  })

  const renderMallets = () => {
    malletGroup.textContent = ''
    for (const mallet of listMallets()) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'chip mallet'
      button.dataset.mallet = mallet.id
      button.textContent = malletName(mallet.id)
      button.title = malletDesc(mallet.id)
      button.addEventListener('click', () => {
        handlers.onMallet(mallet.id)
      })
      malletGroup.append(button)
    }
    syncMallet(currentMalletId)
  }

  const syncMallet = (malletId: MalletId) => {
    currentMalletId = malletId
    for (const chip of malletGroup.querySelectorAll<HTMLButtonElement>('.chip.mallet')) {
      chip.classList.toggle('is-active', chip.dataset.mallet === malletId)
    }
  }

  const renderStyleCards = () => {
    styleCards.textContent = ''
    for (const style of listArtStyles()) {
      const card = document.createElement('button')
      card.type = 'button'
      card.className = 'style-card'
      card.dataset.style = style.id
      card.setAttribute('role', 'option')
      const strip = document.createElement('span')
      strip.className = 'style-strip'
      const colors = style.paletteStrip ?? style.subPalettes.map((item) => item.swatch)
      for (const color of colors.slice(0, 4)) {
        const band = document.createElement('span')
        band.style.background = color
        strip.append(band)
      }
      const name = document.createElement('span')
      name.className = 'style-card-name'
      name.textContent = styleName(style.id)
      const tag = document.createElement('span')
      tag.className = 'style-card-tag'
      tag.textContent = t(
        `ui.styles.${style.id}.vibe`,
        style.vibeTag ?? style.description.slice(0, 6),
      )
      card.append(strip, name, tag)
      card.title = t(`ui.styles.${style.id}.description`, style.description)
      card.addEventListener('click', () => {
        handlers.onStyle(style.id)
      })
      styleCards.append(card)
    }
  }

  renderMallets()
  syncBlessingUi()
  syncAutoTapUi()
  renderStyleCards()

  appearanceBtn.addEventListener('click', () => {
    setActiveSheet(activeSheet === 'appearance' ? null : 'appearance')
  })
  blessingBtn.addEventListener('click', () => {
    setActiveSheet(activeSheet === 'blessing' ? null : 'blessing')
  })
  backdrop.addEventListener('click', () => setActiveSheet(null))

  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') {
      return
    }
    if (activeSheet !== null) {
      setActiveSheet(null)
      return
    }
    if (immersive) {
      setImmersive(false)
    }
  })

  const cameraButtons = document.querySelectorAll<HTMLButtonElement>('.shot-control')
  cameraButtons.forEach((button) => button.addEventListener('click', handlers.onShot))
  autoBtn.addEventListener('click', () => {
    if (isTemple(currentStyleId)) {
      handlers.onShot()
      return
    }
    autoRotate = !autoRotate
    autoBtn.setAttribute('aria-pressed', String(autoRotate))
    handlers.onAutoRotate(autoRotate)
  })

  resetBtn.addEventListener('click', () => {
    handlers.onReset()
  })

  immersiveBtn.addEventListener('click', () => {
    setImmersive(true)
  })
  immersiveRestoreBtn.addEventListener('click', () => {
    setImmersive(false)
  })
  localeBtn.addEventListener('click', () => {
    handlers.onLocale?.(getActiveLocale() === 'en' ? 'zh-CN' : 'en')
  })
  syncLocaleToggle()

  const syncStyle = (styleId: string, subPaletteId: string) => {
    currentStyleId = styleId
    currentPaletteId = subPaletteId
    const style = getArtStyleInfo(styleId)
    const palette =
      style.subPalettes.find((item) => item.id === subPaletteId) ??
      style.subPalettes.find((item) => item.id === style.defaultSubPalette) ??
      style.subPalettes[0]
    const presentation = resolveStylePresentation(style, palette.id)
    applyTheme(presentation.theme, presentation.tone)
    document.documentElement.dataset.style = styleId
    const shotLabel = getActiveLocale() === 'en' ? 'Switch camera' : '切换机位'
    cameraButtons.forEach((button) => {
      button.title = shotLabel
      button.setAttribute('aria-label', shotLabel)
    })
    const autoLabel = style.view.seated ? shotLabel : t('ui.autoRotate', '自动旋转')
    autoBtn.querySelector('#label-autorotate')!.textContent = autoLabel
    autoBtn.setAttribute('aria-label', autoLabel)
    if (style.view.seated) autoBtn.removeAttribute('aria-pressed')
    else autoBtn.setAttribute('aria-pressed', String(autoRotate))
    const hint = document.querySelector<HTMLElement>('.hud-hint')
    if (hint && document.body.dataset.tapOnly !== '1') {
      hint.textContent = style.view.seated
        ? t('ui.seatedHint', '横滑换机位 · 长按蓄力')
        : t('ui.hint', '拖动 360° 旋转 · 轻点敲击')
    }
    pillLabel.textContent = `${styleName(style.id)} · ${paletteName(style.id, palette.id)}`
    renderSwatch(pillSwatch, style.paletteStrip ?? palette.colors ?? [palette.swatch])
    for (const card of styleCards.querySelectorAll<HTMLButtonElement>('.style-card')) {
      const active = card.dataset.style === styleId
      card.classList.toggle('is-active', active)
      card.setAttribute('aria-selected', String(active))
    }
    renderPalettes(styleId, palette.id)
  }

  syncStyle(DEFAULT_STYLE_ID, getArtStyleInfo(DEFAULT_STYLE_ID).defaultSubPalette)

  const spawnBlessing = (x: number, y: number) => {
    if (isTemple(currentStyleId) && immersive) return
    while (blessingLayer.childElementCount >= MAX_FLOATS) {
      blessingLayer.firstElementChild?.remove()
    }
    floatSerial += 1
    const node = document.createElement('div')
    node.className = 'blessing-float'
    node.textContent = displayBlessing(blessingText)
    const lanes = [-118, 104, -62, 78, -148, 42, 132, -28]
    const lane = lanes[(floatSerial - 1) % lanes.length]
    const jitterX = lane + (Math.random() - 0.5) * 14
    const jitterY = -((floatSerial - 1) % 3) * 16 + (Math.random() - 0.5) * 8
    const minX = 56
    const maxX = window.innerWidth - 56
    node.style.left = `${Math.min(maxX, Math.max(minX, x + jitterX))}px`
    node.style.top = `${Math.max(72, y + jitterY)}px`
    node.style.setProperty(
      '--drift',
      `${((floatSerial % 2 === 0 ? 1 : -1) * (12 + Math.random() * 14)).toFixed(1)}px`,
    )
    blessingLayer.append(node)
    const remove = () => node.remove()
    node.addEventListener('animationend', remove, { once: true })
    window.setTimeout(remove, FLOAT_LIFE_MS)
  }

  return {
    setMerit: (count, options) => {
      const previous = meritValue
      meritValue = count
      meritCount.textContent = String(count)
      if (count > 0) {
        merit.classList.add('is-live')
      }
      if (!options?.silent) {
        merit.classList.add('is-pulse')
        window.setTimeout(() => merit.classList.remove('is-pulse'), 180)
      }
      if (!options?.silent && previous < AUTOTAP_UNLOCK_MERIT && count >= AUTOTAP_UNLOCK_MERIT) {
        showToast(t('ui.autoTapUnlocked', '✨ 已解锁「连敲挂机」'))
      }
      if (count < AUTOTAP_UNLOCK_MERIT && autoTapOn) {
        autoTapOn = false
      }
      syncAutoTapUi()
    },
    spawnBlessing,
    hideLoader: () => {
      loader.classList.add('is-done')
    },
    syncStyle,
    syncMallet,
    syncAutoTap: (enabled) => {
      autoTapOn = enabled
      syncAutoTapUi()
    },
    openDrawer: (sheet = 'appearance') => setActiveSheet(sheet),
    closeDrawer: () => setActiveSheet(null),
    enterImmersive: () => setImmersive(true),
    exitImmersive: () => setImmersive(false),
    getBlessing: () => blessingText,
    hydratePersist: (blessing, speed) => {
      blessingText = allowCustomBlessingInput
        ? blessing
        : isBlessingPreset(blessing)
          ? blessing
          : DEFAULT_BLESSING
      autoTapSpeed = speed
      blessingInput.placeholder = t('ui.meritPop', displayBlessing(DEFAULT_BLESSING))
      syncBlessingUi()
      syncAutoTapUi()
    },
    setChromeVisible: (visible) => {
      document.body.classList.toggle('chrome-hidden', !visible)
      if (!visible) {
        setActiveSheet(null)
        setImmersive(false)
      }
    },
    refreshLocale: () => {
      renderStyleCards()
      renderMallets()
      for (const chip of blessingPresets.querySelectorAll<HTMLButtonElement>('.chip.blessing')) {
        const preset = chip.dataset.blessing
        if (preset) {
          chip.textContent = blessingLabel(preset)
        }
      }
      for (const chip of autoTapSpeeds.querySelectorAll<HTMLButtonElement>('.chip.autotap-speed')) {
        const id = chip.dataset.speed
        const speed = AUTOTAP_SPEEDS.find((item) => item.id === id)
        if (speed) {
          chip.textContent = t(`ui.autoTapSpeed.${speed.id}`, speed.name)
        }
      }
      blessingInput.placeholder = t('ui.meritPop', displayBlessing(DEFAULT_BLESSING))
      if (document.activeElement !== blessingInput) {
        syncBlessingUi()
      }
      syncStyle(currentStyleId, currentPaletteId)
      syncAutoTapUi()
      syncLocaleToggle()
    },
    showDemoTap: () => {
      demoTap.hidden = false
      demoTap.classList.remove('is-on')
      void demoTap.offsetWidth
      demoTap.classList.add('is-on')
      window.setTimeout(() => {
        demoTap.classList.remove('is-on')
        demoTap.hidden = true
      }, 280)
    },
  }
}
