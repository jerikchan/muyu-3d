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

export interface OverlayHandlers {
  onAutoRotate: (enabled: boolean) => void
  onReset: () => void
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
  openDrawer: () => void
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
  const immersiveDrawerBtn = document.querySelector<HTMLButtonElement>('#btn-immersive-drawer')
  const immersiveRestoreBtn = document.querySelector<HTMLButtonElement>('#btn-immersive-restore')
  const loader = document.querySelector<HTMLElement>('#loader')
  const pill = document.querySelector<HTMLButtonElement>('#style-pill')
  const pillSwatch = document.querySelector<HTMLElement>('#pill-swatch')
  const pillLabel = document.querySelector<HTMLElement>('#pill-label')
  const styleCards = document.querySelector<HTMLElement>('#style-cards')
  const paletteGroup = document.querySelector<HTMLElement>('#palette-switcher')
  const malletGroup = document.querySelector<HTMLElement>('#mallet-switcher')
  const drawer = document.querySelector<HTMLElement>('#style-drawer')
  const backdrop = document.querySelector<HTMLElement>('#style-drawer-backdrop')
  const closeBtn = document.querySelector<HTMLButtonElement>('#drawer-close')
  const handle = document.querySelector<HTMLElement>('#drawer-handle')
  const blessingPresets = document.querySelector<HTMLElement>('#blessing-presets')
  const blessingField = document.querySelector<HTMLElement>('.blessing-field')
  const blessingInput = document.querySelector<HTMLInputElement>('#blessing-input')
  const autoTapPanel = document.querySelector<HTMLElement>('#autotap-panel')
  const autoTapStatus = document.querySelector<HTMLElement>('#autotap-status')
  const autoTapToggle = document.querySelector<HTMLButtonElement>('#autotap-toggle')
  const autoTapSpeeds = document.querySelector<HTMLElement>('#autotap-speeds')
  const autoTapQuick = document.querySelector<HTMLButtonElement>('#autotap-quick')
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
    !immersiveDrawerBtn ||
    !immersiveRestoreBtn ||
    !loader ||
    !pill ||
    !pillSwatch ||
    !pillLabel ||
    !styleCards ||
    !paletteGroup ||
    !malletGroup ||
    !drawer ||
    !backdrop ||
    !closeBtn ||
    !handle ||
    !blessingPresets ||
    !blessingInput ||
    !autoTapPanel ||
    !autoTapStatus ||
    !autoTapToggle ||
    !autoTapSpeeds ||
    !autoTapQuick ||
    !localeBtn ||
    !toast ||
    !demoTap
  ) {
    throw new Error('Overlay markup is incomplete')
  }

  let autoRotate = false
  let drawerOpen = false
  let immersive = false
  let dragStartY = 0
  let dragDelta = 0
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
  const isBlessingPreset = (text: string) =>
    (BLESSING_PRESETS as readonly string[]).includes(text)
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
  const syncLocaleToggle = () => {
    const locale = getActiveLocale()
    localeBtn.setAttribute('aria-pressed', String(locale === 'en'))
    for (const option of localeBtn.querySelectorAll<HTMLElement>('.locale-option')) {
      option.classList.toggle('is-active', option.dataset.locale === locale)
    }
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
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.pageBackground)
  }

  const setImmersive = (enabled: boolean) => {
    if (enabled && drawerOpen) {
      setDrawerOpen(false)
    }
    immersive = enabled
    document.body.classList.toggle('is-immersive', enabled)
    immersiveBtn.setAttribute('aria-pressed', String(enabled))
    immersiveRestoreBtn.setAttribute('aria-hidden', String(!enabled))
    immersiveRestoreBtn.tabIndex = enabled ? 0 : -1
  }

  const setDrawerOpen = (open: boolean) => {
    if (open && immersive) {
      setImmersive(false)
    }
    drawerOpen = open
    pill.setAttribute('aria-expanded', String(open))
    drawer.hidden = false
    backdrop.hidden = false
    drawer.setAttribute('aria-hidden', String(!open))
    if (open) {
      requestAnimationFrame(() => {
        drawer.classList.add('is-open')
        backdrop.classList.add('is-open')
        scrollActiveCard()
      })
    } else {
      drawer.classList.remove('is-open')
      backdrop.classList.remove('is-open')
      window.setTimeout(() => {
        if (!drawerOpen) {
          drawer.hidden = true
          backdrop.hidden = true
        }
      }, 280)
    }
    document.body.classList.toggle('drawer-open', open)
    handlers.onDrawerChange?.(open)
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
    blessingInput.value = blessingText === DEFAULT_BLESSING && blessingInput.dataset.cleared === '1'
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
        showToast(t('ui.autoTapLockedToast', '连敲挂机将在功德超过 99 后解锁（当前 {n}/100）').replace('{n}', String(meritValue)))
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
    autoTapPanel.classList.toggle('is-locked', !open)
    autoTapPanel.classList.toggle('is-active', open && autoTapOn)
    autoTapToggle.disabled = false
    autoTapToggle.setAttribute('aria-pressed', String(open && autoTapOn))
    autoTapToggle.textContent = open ? (autoTapOn ? t('ui.autoTapOn', '连敲挂机 · 开') : t('ui.autoTapOff', '连敲挂机 · 关')) : t('ui.autoTapLocked', '连敲挂机 · 未解锁')
    autoTapStatus.textContent = open
      ? autoTapOn
        ? t('ui.autoTapRunning', '连敲中，按所选节奏自动敲击木鱼')
        : t('ui.autoTapReady', '已解锁，可开启连敲挂机')
      : t('ui.autoTapLockedStatus', '连敲挂机 · 功德 > 99 解锁 (当前 {n}/100)').replace('{n}', String(meritValue))
    autoTapQuick.hidden = !open
    autoTapQuick.setAttribute('aria-pressed', String(open && autoTapOn))
    autoTapQuick.textContent = autoTapOn ? t('ui.autoTapQuickOn', '连敲 · 开') : t('ui.autoTapQuickOff', '连敲 · 关')
    autoTapQuick.classList.toggle('is-on', open && autoTapOn)
    for (const chip of autoTapSpeeds.querySelectorAll<HTMLButtonElement>('.chip.autotap-speed')) {
      chip.classList.toggle('is-active', chip.dataset.speed === autoTapSpeed)
      chip.toggleAttribute('disabled', !open)
    }
  }

  const requestAutoTap = (enabled: boolean) => {
    if (!unlocked()) {
      showToast(t('ui.autoTapLockedToast', '连敲挂机将在功德超过 99 后解锁（当前 {n}/100）').replace('{n}', String(meritValue)))
      syncAutoTapUi()
      return
    }
    autoTapOn = handlers.onAutoTap(enabled)
    syncAutoTapUi()
  }

  autoTapToggle.addEventListener('click', () => {
    requestAutoTap(!autoTapOn)
  })
  autoTapQuick.addEventListener('click', () => {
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
      tag.textContent = t(`ui.styles.${style.id}.vibe`, style.vibeTag ?? style.description.slice(0, 6))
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

  pill.addEventListener('click', () => {
    setDrawerOpen(!drawerOpen)
  })
  closeBtn.addEventListener('click', () => setDrawerOpen(false))
  backdrop.addEventListener('click', () => setDrawerOpen(false))
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') {
      return
    }
    if (drawerOpen) {
      setDrawerOpen(false)
      return
    }
    if (immersive) {
      setImmersive(false)
    }
  })

  handle.addEventListener('pointerdown', (event) => {
    dragStartY = event.clientY
    dragDelta = 0
    handle.setPointerCapture(event.pointerId)
  })
  handle.addEventListener('pointermove', (event) => {
    if (!handle.hasPointerCapture(event.pointerId)) {
      return
    }
    dragDelta = Math.max(0, event.clientY - dragStartY)
    drawer.style.transform = `translateY(${dragDelta}px)`
  })
  const endDrag = (event: PointerEvent) => {
    if (!handle.hasPointerCapture(event.pointerId)) {
      return
    }
    handle.releasePointerCapture(event.pointerId)
    drawer.style.transform = ''
    if (dragDelta > 72) {
      setDrawerOpen(false)
    }
    dragDelta = 0
  }
  handle.addEventListener('pointerup', endDrag)
  handle.addEventListener('pointercancel', endDrag)

  autoBtn.addEventListener('click', () => {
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
  immersiveDrawerBtn.addEventListener('click', () => {
    setImmersive(true)
  })
  immersiveRestoreBtn.addEventListener('click', () => {
    setImmersive(false)
  })
  localeBtn.addEventListener('click', () => {
    handlers.onLocale?.(getActiveLocale() === 'en' ? 'zh-CN' : 'en')
  })
  syncLocaleToggle()

  const scrollActiveCard = () => {
    const active = styleCards.querySelector<HTMLElement>('.style-card.is-active')
    if (!active) {
      return
    }
    const top = active.offsetTop - styleCards.offsetTop
    const bottom = top + active.offsetHeight
    if (top < styleCards.scrollTop) {
      styleCards.scrollTop = Math.max(0, top - 8)
    } else if (bottom > styleCards.scrollTop + styleCards.clientHeight) {
      styleCards.scrollTop = bottom - styleCards.clientHeight + 8
    }
  }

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
    pillLabel.textContent = `${styleName(style.id)} · ${paletteName(style.id, palette.id)}`
    renderSwatch(pillSwatch, style.paletteStrip ?? palette.colors ?? [palette.swatch])
    for (const card of styleCards.querySelectorAll<HTMLButtonElement>('.style-card')) {
      const active = card.dataset.style === styleId
      card.classList.toggle('is-active', active)
      card.setAttribute('aria-selected', String(active))
      if (active && drawerOpen) {
        scrollActiveCard()
      }
    }
    renderPalettes(styleId, palette.id)
  }

  syncStyle(DEFAULT_STYLE_ID, getArtStyleInfo(DEFAULT_STYLE_ID).defaultSubPalette)

  const spawnBlessing = (x: number, y: number) => {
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
    node.style.setProperty('--drift', `${((floatSerial % 2 === 0 ? 1 : -1) * (12 + Math.random() * 14)).toFixed(1)}px`)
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
    openDrawer: () => setDrawerOpen(true),
    closeDrawer: () => setDrawerOpen(false),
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
        setDrawerOpen(false)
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
