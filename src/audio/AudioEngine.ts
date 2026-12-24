/**
 * Syntetizované zvukové efekty (Web Audio API), mluvená angličtina (Web Speech API)
 * a jemná haptická odezva pro mobilní zařízení (navigator.vibrate).
 */
class AudioEngineImpl {
  private ctx: AudioContext | null = null
  private muted = false
  private englishVoice: SpeechSynthesisVoice | null = null

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.pickVoice()
      window.speechSynthesis.onvoiceschanged = () => this.pickVoice()
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    if (!this.ctx) {
      this.ctx = new AudioCtx()
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  private pickVoice(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const voices = window.speechSynthesis.getVoices()
    this.englishVoice =
      voices.find((v) => v.lang === 'en-GB' && /google|natural|samantha|daniel|female/i.test(v.name)) ||
      voices.find((v) => v.lang === 'en-US' && /google|natural|samantha|aria/i.test(v.name)) ||
      voices.find((v) => v.lang.startsWith('en-GB')) ||
      voices.find((v) => v.lang.startsWith('en-US')) ||
      voices.find((v) => v.lang.startsWith('en')) ||
      null
  }

  public unlock(): void {
    this.ensureContext()
  }

  public setMuted(muted: boolean): void {
    this.muted = muted
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }

  public isMuted(): boolean {
    return this.muted
  }

  private vibrate(pattern: number | number[]): void {
    if (this.muted) return
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern)
      } catch {
        // Haptika není podporována nebo je zakázaná prohlížečem
      }
    }
  }

  /** Bublinové "pop" s rostoucí pentatonickou výškou podle délky řetězce */
  public playBubbleLink(stepIndex: number): void {
    this.vibrate(12)
    const ctx = this.ensureContext()
    if (!ctx) return

    const scale = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5]
    const freq = scale[Math.min(stepIndex, scale.length - 1)]
    const now = ctx.currentTime

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq * 0.78, now)
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.065)
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.14)

    gain.gain.setValueAtTime(0.001, now)
    gain.gain.linearRampToValueAtTime(0.18, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2)

    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.22)
  }

  /** Prskání / žár pro stav "PŘIHOŘÍVÁ! 🔥" */
  public playSizzle(): void {
    this.vibrate([16, 30, 22])
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    // 1. Krátké prasknutí filtrovaného šumu
    const len = Math.floor(ctx.sampleRate * 0.24)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 1.4)
      data[i] = (Math.random() * 2 - 1) * env * (Math.random() > 0.72 ? 1 : 0.32)
    }

    const noise = ctx.createBufferSource()
    noise.buffer = buf
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(2200, now)
    filter.frequency.exponentialRampToValueAtTime(4200, now + 0.22)
    filter.Q.value = 1.6

    const nGain = ctx.createGain()
    nGain.gain.setValueAtTime(0.16, now)
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24)

    noise.connect(filter).connect(nGain).connect(ctx.destination)
    noise.start(now)

    // 2. Teplý stoupající harmonický tón
    const osc = ctx.createOscillator()
    const oGain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(523.25, now)
    osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.18)
    oGain.gain.setValueAtTime(0.001, now)
    oGain.gain.linearRampToValueAtTime(0.11, now + 0.02)
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24)
    osc.connect(oGain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.25)
  }

  /** Zelená + zlatá exploze "HOŘÍ! ✨" */
  public playIgnition(): void {
    this.vibrate([24, 35, 34, 30, 58])
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    // Basový ráz exploze
    const sub = ctx.createOscillator()
    const subGain = ctx.createGain()
    sub.type = 'sine'
    sub.frequency.setValueAtTime(170, now)
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.26)
    subGain.gain.setValueAtTime(0.24, now)
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28)
    sub.connect(subGain).connect(ctx.destination)
    sub.start(now)
    sub.stop(now + 0.3)

    // Zářivý durový rozklad (C5 - E5 - G5 - C6)
    const chord = [523.25, 659.25, 783.99, 1046.5]
    chord.forEach((freq, idx) => {
      const t = now + idx * 0.048
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = idx === chord.length - 1 ? 'sine' : 'triangle'
      osc.frequency.setValueAtTime(freq, t)
      gain.gain.setValueAtTime(0.001, t)
      gain.gain.linearRampToValueAtTime(0.14, t + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.44)
    })
  }

  /** Elektrický zkrat "ZKRAT ⚡" */
  public playShortCircuit(): void {
    this.vibrate([38, 42, 48])
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const mod = ctx.createOscillator()
    const modGain = ctx.createGain()
    const gain = ctx.createGain()

    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(195, now)
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.22)

    mod.type = 'square'
    mod.frequency.setValueAtTime(52, now)
    modGain.gain.setValueAtTime(95, now)

    gain.gain.setValueAtTime(0.001, now)
    gain.gain.linearRampToValueAtTime(0.17, now + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24)

    mod.connect(modGain).connect(osc.frequency)
    osc.connect(gain).connect(ctx.destination)

    osc.start(now)
    mod.start(now)
    osc.stop(now + 0.25)
    mod.stop(now + 0.25)
  }

  /** Švihnutí nepotřebné bubliny stranou */
  public playFlick(): void {
    this.vibrate(8)
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(280, now)
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.09)
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.linearRampToValueAtTime(0.07, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.11)
  }

  /** Zpětný krok v řetězci */
  public playUndo(): void {
    this.vibrate(8)
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(420, now)
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.09)
    gain.gain.setValueAtTime(0.08, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.11)
  }

  /** Konec kola */
  public playGameOver(): void {
    this.vibrate([40, 50, 80])
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    const notes = [440, 392, 329.63]
    notes.forEach((f, i) => {
      const t = now + i * 0.11
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(f, t)
      gain.gain.setValueAtTime(0.001, t)
      gain.gain.linearRampToValueAtTime(0.11, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.3)
    })
  }

  /** Švih katanou při rychlém tahu prstem */
  public playKatanaWhoosh(intensity = 1): void {
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    const dur = 0.13
    const len = Math.floor(ctx.sampleRate * dur)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) {
      const t = i / len
      data[i] = (Math.random() * 2 - 1) * Math.sin(t * Math.PI)
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(650 + intensity * 350, now)
    filter.frequency.exponentialRampToValueAtTime(2400 + intensity * 600, now + dur)
    filter.Q.value = 2.2
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.08 * Math.min(1.4, intensity), now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur)
    src.connect(filter).connect(gain).connect(ctx.destination)
    src.start(now)
  }

  /** Rozseknutí správného písmene (křupavý řez + vzestupný tón) */
  public playSliceHit(stepIndex: number): void {
    this.vibrate(15)
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    const scale = [440, 493.88, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66]
    const freq = scale[Math.min(stepIndex, scale.length - 1)]

    // Šťavnatý "slash" tón
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq * 1.45, now)
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.09)
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.linearRampToValueAtTime(0.2, now + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.24)

    // Křišťálový odlesk
    const hi = ctx.createOscillator()
    const hiGain = ctx.createGain()
    hi.type = 'sine'
    hi.frequency.setValueAtTime(freq * 2, now)
    hiGain.gain.setValueAtTime(0.09, now)
    hiGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14)
    hi.connect(hiGain).connect(ctx.destination)
    hi.start(now)
    hi.stop(now + 0.16)
  }

  /** Bonus za rozseknutí více správných písmen jedním tahem */
  public playMultiSlice(): void {
    this.vibrate([18, 24, 30])
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    ;[783.99, 1046.5, 1318.5].forEach((f, i) => {
      const t = now + i * 0.04
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(f, t)
      gain.gain.setValueAtTime(0.001, t)
      gain.gain.linearRampToValueAtTime(0.14, t + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.34)
    })
  }

  /** Mrazák (Slow-Mo krystal) */
  public playFreeze(): void {
    this.vibrate([20, 25, 20])
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    ;[1318.5, 1174.66, 987.77, 1567.98].forEach((f, i) => {
      const t = now + i * 0.055
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(f, t)
      gain.gain.setValueAtTime(0.001, t)
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.4)
    })
  }

  /** Výbuch Zkrat-bomby */
  public playBombHit(): void {
    this.vibrate([65, 45, 75])
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    const sub = ctx.createOscillator()
    const subGain = ctx.createGain()
    sub.type = 'sawtooth'
    sub.frequency.setValueAtTime(140, now)
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.38)
    subGain.gain.setValueAtTime(0.24, now)
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4)
    sub.connect(subGain).connect(ctx.destination)
    sub.start(now)
    sub.stop(now + 0.42)
  }

  /** Přečtení složeného anglického slova nebo věty přes Web Speech API */
  public speak(text: string): void {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    try {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = this.englishVoice?.lang || 'en-GB'
      if (this.englishVoice) utterance.voice = this.englishVoice
      utterance.rate = 0.93
      utterance.pitch = 1.0
      window.speechSynthesis.speak(utterance)
    } catch {
      // SpeechSynthesis není dostupná
    }
  }
}

export const audioEngine = new AudioEngineImpl()
