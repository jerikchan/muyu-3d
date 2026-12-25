import { DEFAULT_STYLE_ID, getArtStyleInfo, listArtStyles, type StyleUiTheme } from '../styles'

export interface OverlayHandlers {
  onAutoRotate: (enabled: boolean) => void
  onReset: () => void
  onStyle: (id: string) => void
  onSubPalette: (id: string) => void
}

export function bindOverlay(handlers: OverlayHandlers): {
  setMerit: (count: number) => void
  hideLoader: () => void
  syncStyle: (styleId: string, subPaletteId: string) => void
} {
  const merit = document.querySelector<HTMLElement>('#merit')
  const meritCount = document.querySelector<HTMLElement>('#merit-count')
  const meritPop = document.querySelector<HTMLElement>('#merit-pop')
  const autoBtn = document.querySelector<HTMLButtonElement>('#btn-autorotate')
  const resetBtn = document.querySelector<HTMLButtonElement>('#btn-reset')
  const loader = document.querySelector<HTMLElement>('#loader')
  const styleGroup = document.querySelector<HTMLElement>('#style-switcher')
  const paletteGroup = document.querySelector<HTMLElement>('#palette-switcher')

  if (!merit || !meritCount || !meritPop || !autoBtn || !resetBtn || !loader || !styleGroup || !paletteGroup) {
    throw new Error('Overlay markup is incomplete')
  }

  let autoRotate = false
  let activeStyle = DEFAULT_STYLE_ID

  const applyTheme = (theme: StyleUiTheme) => {
    const root = document.documentElement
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

  const renderPalettes = (styleId: string, subPaletteId: string) => {
    const style = getArtStyleInfo(styleId)
    paletteGroup.replaceChildren()
    for (const palette of style.subPalettes) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'chip palette'
      button.dataset.palette = palette.id
      button.classList.toggle('is-active', palette.id === subPaletteId)
      const swatch = document.createElement('span')
      swatch.className = 'swatch'
      swatch.style.background = palette.swatch
      button.append(swatch, document.createTextNode(palette.name))
      button.addEventListener('click', () => {
        handlers.onSubPalette(palette.id)
      })
      paletteGroup.append(button)
    }
  }

  for (const style of listArtStyles()) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'chip style'
    button.dataset.style = style.id
    button.textContent = style.name
    button.title = style.description
    button.addEventListener('click', () => {
      handlers.onStyle(style.id)
    })
    styleGroup.append(button)
  }

  autoBtn.addEventListener('click', () => {
    autoRotate = !autoRotate
    autoBtn.setAttribute('aria-pressed', String(autoRotate))
    handlers.onAutoRotate(autoRotate)
  })

  resetBtn.addEventListener('click', () => {
    handlers.onReset()
  })

  const syncStyle = (styleId: string, subPaletteId: string) => {
    activeStyle = styleId
    const style = getArtStyleInfo(styleId)
    applyTheme(style.uiTheme)
    for (const button of styleGroup.querySelectorAll<HTMLButtonElement>('.style')) {
      button.classList.toggle('is-active', button.dataset.style === styleId)
    }
    renderPalettes(activeStyle, subPaletteId)
  }

  syncStyle(DEFAULT_STYLE_ID, getArtStyleInfo(DEFAULT_STYLE_ID).defaultSubPalette)

  return {
    setMerit: (count) => {
      meritCount.textContent = String(count)
      merit.classList.add('is-live', 'is-pulse')
      window.setTimeout(() => merit.classList.remove('is-pulse'), 180)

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
  }
}
