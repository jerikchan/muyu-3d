export function installFeedGuards(): void {
  const block = (event: Event) => {
    const target = event.target
    if (target instanceof HTMLElement && target.closest('input, textarea, [contenteditable="true"]')) {
      return
    }
    event.preventDefault()
  }
  document.addEventListener('selectstart', block)
  document.addEventListener('contextmenu', block)
  document.addEventListener('dragstart', block)
  document.addEventListener(
    'gesturestart',
    block as EventListener,
    { passive: false },
  )
  document.addEventListener(
    'touchmove',
    (event) => {
      if (event.touches.length > 1) {
        event.preventDefault()
      }
    },
    { passive: false },
  )
}

export function applySafeAreaVars(safe: {
  top: number
  right: number
  bottom: number
  left: number
}): void {
  const root = document.documentElement
  root.style.setProperty('--safe-top', `${Math.max(0, safe.top)}px`)
  root.style.setProperty('--safe-right', `${Math.max(0, safe.right)}px`)
  root.style.setProperty('--safe-bottom', `${Math.max(0, safe.bottom)}px`)
  root.style.setProperty('--safe-left', `${Math.max(0, safe.left)}px`)
}
