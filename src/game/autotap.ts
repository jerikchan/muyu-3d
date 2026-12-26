import { autoTapIntervalMs, type AutoTapSpeedId } from './persist'

export class AutoTapLoop {
  private timer: number | null = null
  private enabled = false
  private paused = false
  private speed: AutoTapSpeedId = 'zen'
  private readonly strike: () => void

  constructor(strike: () => void) {
    this.strike = strike
  }

  isEnabled(): boolean {
    return this.enabled
  }

  getSpeed(): AutoTapSpeedId {
    return this.speed
  }

  setSpeed(id: AutoTapSpeedId): void {
    this.speed = id
    if (this.enabled && !this.paused) {
      this.restart()
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled
    if (enabled && !this.paused) {
      this.restart()
    } else {
      this.clear()
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused
    if (paused) {
      this.clear()
      return
    }
    if (this.enabled) {
      this.restart()
    }
  }

  dispose(): void {
    this.enabled = false
    this.clear()
  }

  private restart(): void {
    this.clear()
    this.timer = window.setTimeout(() => {
      this.timer = null
      if (!this.enabled || this.paused) {
        return
      }
      this.strike()
      this.restart()
    }, autoTapIntervalMs(this.speed))
  }

  private clear(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer)
      this.timer = null
    }
  }
}
