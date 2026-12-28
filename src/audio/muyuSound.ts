export class MuyuSound {
  private context: AudioContext | null = null
  private unlocked = false
  private muted = false

  unlock(): void {
    const context = this.ensureContext()
    if (!this.muted && context.state === 'suspended') {
      void context.resume()
    }
    this.unlocked = true
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    if (!this.context) {
      return
    }
    if (muted) {
      void this.context.suspend()
    } else if (this.unlocked) {
      void this.context.resume()
    }
  }

  pause(): void {
    if (this.context && this.context.state === 'running') {
      void this.context.suspend()
    }
  }

  resume(): void {
    if (!this.muted && this.context && this.context.state === 'suspended') {
      void this.context.resume()
    }
  }

  getHeartbeat(): 'none' | 'suspended' | 'running' {
    if (!this.context) {
      return 'none'
    }
    if (this.muted || this.context.state !== 'running') {
      return 'suspended'
    }
    return 'running'
  }

  private hallInput: GainNode | null = null

  // Generate one short stereo room impulse on the first temple strike.
  // Other themes keep their original dry signal.
  private hall(context: AudioContext): GainNode {
    if (this.hallInput) return this.hallInput
    const input = context.createGain()
    input.connect(context.destination)
    const reverb = context.createConvolver()
    const impulse = context.createBuffer(
      2,
      Math.floor(context.sampleRate * 1.4),
      context.sampleRate,
    )
    for (let channel = 0; channel < impulse.numberOfChannels; channel++) {
      const data = impulse.getChannelData(channel)
      for (let i = Math.floor(0.027 * context.sampleRate); i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp((-5.2 * i) / context.sampleRate)
      }
    }
    reverb.buffer = impulse
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 2900
    const wet = context.createGain()
    wet.gain.value = 0.42
    input.connect(reverb).connect(filter).connect(wet).connect(context.destination)
    this.hallInput = input
    return input
  }

  play(inTemple = false, strength = 1, edge = 0): void {
    if (this.muted) {
      return
    }
    this.unlock()
    const context = this.ensureContext()
    if (context.state !== 'running') {
      return
    }
    const output = inTemple ? this.hall(context) : context.destination
    const now = context.currentTime

    const noise = context.createBufferSource()
    noise.buffer = this.createNoiseBuffer(context)
    const noiseFilter = context.createBiquadFilter()
    noiseFilter.type = 'bandpass'
    noiseFilter.frequency.value = 980 + edge * 390
    noiseFilter.Q.value = 1.4
    const noiseGain = context.createGain()
    noiseGain.gain.setValueAtTime(0.0001, now)
    noiseGain.gain.exponentialRampToValueAtTime(0.55 * strength, now + 0.004)
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07)
    noise.connect(noiseFilter)
    noiseFilter.connect(noiseGain)
    noiseGain.connect(output)
    noise.start(now)
    noise.stop(now + 0.08)

    this.tone(context, output, now, 196, 0.22 * strength, 0.16, 0.0)
    this.tone(context, output, now, 392, 0.1 * strength, 0.11, 0.004)
    this.tone(context, output, now, 612, (0.05 + edge * 0.045) * strength, 0.07, 0.002)
  }

  private tone(
    context: AudioContext,
    output: AudioNode,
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
    gain.connect(output)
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
