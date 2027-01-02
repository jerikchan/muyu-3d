import { emptySafeArea, type SafeArea } from './types'

export function readCssSafeArea(): SafeArea {
  if (typeof document === 'undefined' || !document.body) {
    return emptySafeArea()
  }
  const probe = document.createElement('div')
  probe.style.cssText =
    'position:absolute;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'
  document.body.append(probe)
  const style = getComputedStyle(probe)
  const safe = {
    top: Number.parseFloat(style.paddingTop) || 0,
    right: Number.parseFloat(style.paddingRight) || 0,
    bottom: Number.parseFloat(style.paddingBottom) || 0,
    left: Number.parseFloat(style.paddingLeft) || 0,
  }
  probe.remove()
  return safe
}

export interface SafeAreaRect {
  top?: number
  right?: number
  bottom?: number
  left?: number
  width?: number
  height?: number
}

export function insetsFromSafeAreaRect(
  area: SafeAreaRect | undefined,
  width: number,
  height: number,
  fallback: SafeArea,
): SafeArea {
  if (!area) {
    return fallback
  }
  const top = Number(area.top)
  const left = Number(area.left)
  const right = Number(area.right)
  const bottom = Number(area.bottom)
  const safe = emptySafeArea()
  safe.top = Number.isFinite(top) ? Math.max(0, top) : fallback.top
  safe.left = Number.isFinite(left) ? Math.max(0, left) : fallback.left
  if (Number.isFinite(right) && width > 0) {
    safe.right = right > width / 2 ? Math.max(0, width - right) : Math.max(0, right)
  } else {
    safe.right = fallback.right
  }
  if (Number.isFinite(bottom) && height > 0) {
    safe.bottom = bottom > height / 2 ? Math.max(0, height - bottom) : Math.max(0, bottom)
  } else {
    safe.bottom = fallback.bottom
  }
  return safe
}

export function foldCapsuleTop(safe: SafeArea, capsuleBottom: number | undefined): SafeArea {
  if (!Number.isFinite(capsuleBottom)) {
    return safe
  }
  return {
    ...safe,
    top: Math.max(safe.top, Number(capsuleBottom) || 0),
  }
}
