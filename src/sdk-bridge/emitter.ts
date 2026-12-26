export interface Emitter<T> {
  on(cb: (value: T) => void): void
  emit(value: T): void
}

export function createEmitter<T = void>(): Emitter<T> {
  const listeners = new Set<(value: T) => void>()
  return {
    on(cb) {
      listeners.add(cb)
    },
    emit(value) {
      for (const listener of listeners) {
        listener(value)
      }
    },
  }
}
