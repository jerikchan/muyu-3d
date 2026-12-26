import { DEFAULT_MALLET_ID, listMallets, type MalletId } from '../muyu/mallets'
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
  onDrawerChange?: (open: boolean) => void
}

export function bindOverlay(handlers: OverlayHandlers): {
  setMerit: (count: number) => void
  hideLoader: () => void
  syncStyle: (styleId: string, subPaletteId: string) => void
  syncMallet: (malletId: MalletId) => void
  openDrawer: () => void
  closeDrawer: () => void
  enterImmersive: () => void
  exitImmersive: () => void
} {
  const merit = document.querySelector<HTMLElement>('#merit')
  const meritCount = document.querySelector<HTMLElement>('#merit-count')
  const meritPop = document.querySelector<HTMLElement>('#merit-pop')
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

  if (
    !merit ||
    !meritCount ||
    !meritPop ||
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
    !handle
  ) {
    throw new Error('Overlay markup is incomplete')
  }

  let autoRotate = false
  let drawerOpen = false
  let immersive = false
  let dragStartY = 0
  let dragDelta = 0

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
    if (enabled) {
      meritPop.hidden = true
    }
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
    host.replaceChildren()
    for (const color of colors.slice(0, 4)) {
      const dot = document.createElement('span')
      dot.className = 'swatch-dot'
      dot.style.background = color
      host.append(dot)
    }
  }

  const renderPalettes = (styleId: string, subPaletteId: string) => {
    const style = getArtStyleInfo(styleId)
    paletteGroup.replaceChildren()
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
      button.append(dots, document.createTextNode(palette.name))
      button.addEventListener('click', () => {
        handlers.onSubPalette(palette.id)
      })
      paletteGroup.append(button)
    }
  }

  for (const mallet of listMallets()) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'chip mallet'
    button.dataset.mallet = mallet.id
    button.textContent = mallet.name
    button.title = mallet.description
    button.addEventListener('click', () => {
      handlers.onMallet(mallet.id)
    })
    malletGroup.append(button)
  }

  const syncMallet = (malletId: MalletId) => {
    for (const chip of malletGroup.querySelectorAll<HTMLButtonElement>('.chip.mallet')) {
      chip.classList.toggle('is-active', chip.dataset.mallet === malletId)
    }
  }

  syncMallet(DEFAULT_MALLET_ID)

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
    name.textContent = style.name
    const tag = document.createElement('span')
    tag.className = 'style-card-tag'
    tag.textContent = style.vibeTag ?? style.description.slice(0, 6)
    card.append(strip, name, tag)
    card.title = style.description
    card.addEventListener('click', () => {
      handlers.onStyle(style.id)
    })
    styleCards.append(card)
  }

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

  const syncStyle = (styleId: string, subPaletteId: string) => {
    const style = getArtStyleInfo(styleId)
    const palette =
      style.subPalettes.find((item) => item.id === subPaletteId) ??
      style.subPalettes.find((item) => item.id === style.defaultSubPalette) ??
      style.subPalettes[0]
    const presentation = resolveStylePresentation(style, palette.id)
    applyTheme(presentation.theme, presentation.tone)
    pillLabel.textContent = `${style.name} · ${palette.name}`
    renderSwatch(pillSwatch, style.paletteStrip ?? palette.colors ?? [palette.swatch])
    for (const card of styleCards.querySelectorAll<HTMLButtonElement>('.style-card')) {
      const active = card.dataset.style === styleId
      card.classList.toggle('is-active', active)
      card.setAttribute('aria-selected', String(active))
    }
    renderPalettes(styleId, palette.id)
  }

  syncStyle(DEFAULT_STYLE_ID, getArtStyleInfo(DEFAULT_STYLE_ID).defaultSubPalette)

  return {
    setMerit: (count) => {
      meritCount.textContent = String(count)
      merit.classList.add('is-live', 'is-pulse')
      window.setTimeout(() => merit.classList.remove('is-pulse'), 180)

      if (immersive) {
        meritPop.hidden = true
        return
      }

      meritPop.hidden = true
      void meritPop.offsetWidth
      meritPop.hidden = false
      window.setTimeout(() => {
        meritPop.hidden = true
      }, 900)
    },
    hideLoader: () => {
      loader.classList.add('is-done')
    },
    syncStyle,
    syncMallet,
    openDrawer: () => setDrawerOpen(true),
    closeDrawer: () => setDrawerOpen(false),
    enterImmersive: () => setImmersive(true),
    exitImmersive: () => setImmersive(false),
  }
}
