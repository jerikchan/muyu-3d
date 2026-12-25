export class MuyuSound {
  private context: AudioContext | null = null
  private unlocked = false

  unlock(): void {
    if (this.unlocked) {
      return
    }
    const context = this.ensureContext()
    if (context.state === 'suspended') {
      void context.resume()
    }
    this.unlocked = true
  }

  play(): void {
    this.unlock()
    const context = this.ensureContext()
    const now = context.currentTime

    const noise = context.createBufferSource()
    noise.buffer = this.createNoiseBuffer(context)
    const noiseFilter = context.createBiquadFilter()
    noiseFilter.type = 'bandpass'
    noiseFilter.frequency.value = 980
    noiseFilter.Q.value = 1.4
    const noiseGain = context.createGain()
    noiseGain.gain.setValueAtTime(0.0001, now)
    noiseGain.gain.exponentialRampToValueAtTime(0.55, now + 0.004)
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07)
    noise.connect(noiseFilter)
    noiseFilter.connect(noiseGain)
    noiseGain.connect(context.destination)
    noise.start(now)
    noise.stop(now + 0.08)

    this.tone(context, now, 196, 0.22, 0.16, 0.0)
    this.tone(context, now, 392, 0.1, 0.11, 0.004)
    this.tone(context, now, 612, 0.05, 0.07, 0.002)
  }

  private tone(
    context: AudioContext,
    now: number,
    frequency: number,
    peak: number,
    decay: number,
    delay: number,
  ): void {
    const osc = context.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(frequency, now + delay)
    osc.frequency.exponentialRampToValueAtTime(frequency * 0.72, now + delay + decay)

    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, now + delay)
    gain.gain.exponentialRampToValueAtTime(peak, now + delay + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + decay)

    osc.connect(gain)
    gain.connect(context.destination)
    osc.start(now + delay)
    osc.stop(now + delay + decay + 0.02)
  }

  private createNoiseBuffer(context: AudioContext): AudioBuffer {
    const length = Math.floor(context.sampleRate * 0.08)
    const buffer = context.createBuffer(1, length, context.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length)
    }
    return buffer
  }

  private ensureContext(): AudioContext {
    if (!this.context) {
      this.context = new AudioContext()
    }
    return this.context
  }
}
