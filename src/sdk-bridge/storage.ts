// TapTap feed saves are restored from window.name feedStore. localStorage is only a standalone fallback.
const HOST_SAVE_MARKER = 'feedStore'
const memory = new Map<string, string>()

export function hostSaveMarker(): string {
  return HOST_SAVE_MARKER
}

export function memoryGet(key: string): string | null {
  return memory.has(key) ? (memory.get(key) ?? null) : null
}

export function memorySet(key: string, value: string): void {
  memory.set(key, value)
}

export function safeLocalGet(key: string): string | null {
  if (key === hostSaveMarker()) {
    return null
  }
  try {
    const value = window.localStorage.getItem(key)
    if (value !== null) {
      memory.set(key, value)
      return value
    }
  } catch {
    // Sandboxed iframes throw when touching localStorage.
  }
  return memoryGet(key)
}

export function safeLocalSet(key: string, value: string): boolean {
  memorySet(key, value)
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch {
    return true
  }
}

export function stringifyStore(state: Record<string, string>): Record<string, string> {
  const next: Record<string, string> = {}
  for (const [key, value] of Object.entries(state)) {
    next[key] = String(value)
  }
  return next
}
