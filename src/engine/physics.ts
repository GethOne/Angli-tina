import { audioEngine } from '../audio/AudioEngine'
import type { Mission } from '../data/levels'

export type ThermoState = 'neutral' | 'warm' | 'hot' | 'ignited' | 'short'

export interface Bubble {
  id: string
  label: string
  x: number
  y: number
  vx: number
  vy: number
  r: number
  phase: number
  scale: number
  scaleVel: number
  redFlash: number
  greenFlash: number
  flickTrail: number
  popping: boolean
  popProgress: number
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  alpha: number
  decay: number
  color: string
  glow?: boolean
}

interface Shockwave {
  x: number
  y: number
  r: number
  maxR: number
  alpha: number
  color: string
}

interface LightningArc {
  x1: number
  y1: number
  x2: number
  y2: number
  points: Array<{ x: number; y: number }>
  life: number
  maxLife: number
}

interface FloatingText {
  x: number
  y: number
  vy: number
  text: string
  subtext?: string
  color: string
  scale: number
  life: number
  maxLife: number
}

interface AmbientStar {
  x: number
  y: number
  r: number
  alpha: number
  twinkleSpeed: number
  phase: number
}

export interface EngineCallbacks {
  onChainChange: (capturedTokens: string[], thermo: ThermoState) => void
  onShortCircuit: () => void
  onMissionComplete: (mission: Mission, pointsAwarded: number, timeBonusSec: number) => void
}

type DragMode = 'none' | 'beam' | 'drag-bubble'

export class IgnitionPhysicsEngine {
  private width = 390
  private height = 780
  private topInset = 175
  private bottomInset = 24

  private mission: Mission | null = null
  private bubbles: Bubble[] = []
  private chainIds: string[] = []
  private thermo: ThermoState = 'neutral'
  private combo = 1
  private paused = false
  private locked = false

  private particles: Particle[] = []
  private shockwaves: Shockwave[] = []
  private arcs: LightningArc[] = []
  private floats: FloatingText[] = []
  private stars: AmbientStar[] = []

  // Pointer & gesture state
  private pointerId: number | null = null
  private pointerX = 0
  private pointerY = 0
  private pointerDownX = 0
  private pointerDownY = 0
  private pointerDownTime = 0
  private pointerVx = 0
  private pointerVy = 0
  private lastPointerX = 0
  private lastPointerY = 0
  private lastPointerTime = 0
  private dragMode: DragMode = 'none'
  private activeBubbleId: string | null = null
  private tentativeStartId: string | null = null

  // Cooldowns & timers
  private shortCooldownUntil = 0
  private sparkTimer = 0
  private shakeTime = 0
  private shakeIntensity = 0
  private elapsed = 0
  private callbacks: EngineCallbacks

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks
    this.initStars()
  }

  private initStars(): void {
    this.stars = []
    for (let i = 0; i < 42; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        r: 0.7 + Math.random() * 1.4,
        alpha: 0.14 + Math.random() * 0.32,
        twinkleSpeed: 0.6 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
      })
    }
  }

  public setViewport(width: number, height: number, topInset: number): void {
    this.width = Math.max(280, width)
    this.height = Math.max(420, height)
    this.topInset = Math.max(120, Math.min(topInset, this.height * 0.42))
    // Keep existing bubbles comfortably inside resized bounds
    for (const b of this.bubbles) {
      b.x = Math.max(b.r + 12, Math.min(this.width - b.r - 12, b.x))
      b.y = Math.max(this.topInset + b.r + 8, Math.min(this.height - this.bottomInset - b.r, b.y))
    }
  }

  public setCombo(combo: number): void {
    this.combo = Math.max(1, combo)
  }

  public setPaused(paused: boolean): void {
    this.paused = paused
  }

  public clearChain(): void {
    if (this.chainIds.length === 0 || this.locked) return
    this.chainIds = []
    this.tentativeStartId = null
    this.thermo = 'neutral'
    audioEngine.playUndo()
    this.callbacks.onChainChange([], 'neutral')
  }

  public loadMission(mission: Mission): void {
    this.mission = mission
    this.chainIds = []
    this.tentativeStartId = null
    this.activeBubbleId = null
    this.dragMode = 'none'
    this.pointerId = null
    this.thermo = 'neutral'
    this.locked = false
    this.bubbles = []

    const allLabels = [...mission.tokens, ...mission.distractors]
    // Shuffle spawn order
    for (let i = allLabels.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[allLabels[i], allLabels[j]] = [allLabels[j], allLabels[i]]
    }

    const scaleFactor = Math.max(0.84, Math.min(1.14, this.width / 410))
    const playW = this.width - 28
    const playTop = this.topInset + 14
    const playBottom = this.height - this.bottomInset - 14
    const playH = Math.max(180, playBottom - playTop)

    allLabels.forEach((label, idx) => {
      const baseR =
        mission.mode === 'letters'
          ? 34
          : Math.min(50, Math.max(35, 25 + label.length * 3.1))
      const r = Math.round(baseR * scaleFactor)

      // Try finding a non-overlapping spot
      let x = 14 + r + Math.random() * Math.max(20, playW - r * 2)
      let y = playTop + r + Math.random() * Math.max(20, playH - r * 2)

      for (let attempt = 0; attempt < 50; attempt++) {
        const cx = 14 + r + Math.random() * Math.max(20, playW - r * 2)
        const cy = playTop + r + Math.random() * Math.max(20, playH - r * 2)
        const overlaps = this.bubbles.some((other) => {
          const dx = cx - other.x
          const dy = cy - other.y
          return Math.hypot(dx, dy) < r + other.r + 22
        })
        if (!overlaps) {
          x = cx
          y = cy
          break
        }
      }

      const angle = Math.random() * Math.PI * 2
      const speed = 26 + Math.random() * 24

      this.bubbles.push({
        id: `b-${idx}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r,
        phase: Math.random() * Math.PI * 2,
        scale: 0.58,
        scaleVel: 3.4,
        redFlash: 0,
        greenFlash: 0,
        flickTrail: 0,
        popping: false,
        popProgress: 0,
      })
    })

    this.callbacks.onChainChange([], 'neutral')
  }

  private getBubble(id: string | null): Bubble | undefined {
    if (!id) return undefined
    return this.bubbles.find((b) => b.id === id)
  }

  private findBubbleAt(x: number, y: number, extraRadius = 12): Bubble | undefined {
    let best: Bubble | undefined
    let bestDist = Infinity
    for (const b of this.bubbles) {
      if (b.popping) continue
      const d = Math.hypot(x - b.x, y - b.y)
      if (d <= b.r + extraRadius && d < bestDist) {
        best = b
        bestDist = d
      }
    }
    return best
  }

  private computeThermoForChainLen(len: number): ThermoState {
    if (!this.mission || len === 0) return 'neutral'
    const total = this.mission.tokens.length
    if (len >= total) return 'ignited'
    const remaining = total - len
    if (remaining === 1 || (total >= 6 && remaining === 2)) return 'hot'
    return 'warm'
  }

  private tryAppendBubble(target: Bubble, sourceBubble?: Bubble): 'linked' | 'short' | 'ignored' {
    if (!this.mission || this.locked || target.popping) return 'ignored'
    if (this.chainIds.includes(target.id)) return 'ignored'

    const expected = this.mission.tokens[this.chainIds.length]
    if (target.label === expected) {
      const prevThermo = this.thermo
      this.chainIds.push(target.id)
      this.tentativeStartId = null
      target.scaleVel = 5.4

      const nextThermo = this.computeThermoForChainLen(this.chainIds.length)
      this.thermo = nextThermo

      // Small burst of warm sparks on link
      const sparkColor =
        nextThermo === 'ignited' ? '#fde047' : nextThermo === 'hot' ? '#fb923c' : '#facc15'
      this.emitParticles(target.x, target.y, nextThermo === 'hot' ? 16 : 9, sparkColor, 130)

      if (nextThermo === 'ignited') {
        this.triggerIgnition()
      } else if (nextThermo === 'hot' && prevThermo !== 'hot') {
        audioEngine.playSizzle()
        const center = this.getChainCentroid()
        this.floats.push({
          x: center.x,
          y: Math.max(this.topInset + 36, center.y - 54),
          vy: -36,
          text: 'PŘIHOŘÍVÁ! 🔥',
          color: '#fb923c',
          scale: 1.15,
          life: 0,
          maxLife: 1.05,
        })
      } else {
        audioEngine.playBubbleLink(this.chainIds.length - 1)
      }

      const captured = this.chainIds
        .map((id) => this.getBubble(id)?.label)
        .filter((s): s is string => Boolean(s))
      this.callbacks.onChainChange(captured, this.thermo)
      return 'linked'
    }

    // Wrong connection -> ZKRAT ⚡
    const now = performance.now()
    if (now < this.shortCooldownUntil) return 'ignored'
    this.shortCooldownUntil = now + 380

    const anchor = sourceBubble || this.getBubble(this.chainIds[this.chainIds.length - 1])
    this.triggerShortCircuit(anchor, target)
    return 'short'
  }

  private triggerShortCircuit(a: Bubble | undefined, b: Bubble): void {
    audioEngine.playShortCircuit()
    b.redFlash = 1
    b.scaleVel = -2.2

    const x2 = b.x
    const y2 = b.y
    let x1 = x2 - 20
    let y1 = y2 - 20

    if (a && a.id !== b.id) {
      a.redFlash = 1
      a.scaleVel = -3.2
      x1 = a.x
      y1 = a.y

      // Strong physical repulsive bounce
      const dx = x2 - x1
      const dy = y2 - y1
      const dist = Math.hypot(dx, dy) || 1
      const nx = dx / dist
      const ny = dy / dist
      const impulse = 290
      b.vx += nx * impulse
      b.vy += ny * impulse
      a.vx -= nx * (impulse * 0.48)
      a.vy -= ny * (impulse * 0.48)

      this.arcs.push(this.createLightningArc(x1, y1, x2, y2))
      const mx = (x1 + x2) / 2
      const my = (y1 + y2) / 2
      this.emitParticles(mx, my, 18, '#ef4444', 180)
      this.emitParticles(mx, my, 8, '#fca5a5', 130)
      this.floats.push({
        x: mx,
        y: my - 22,
        vy: -42,
        text: 'ZKRAT ⚡',
        color: '#f87171',
        scale: 1.08,
        life: 0,
        maxLife: 0.78,
      })
    } else {
      // Single wrong tap when chain is empty
      const angle = Math.random() * Math.PI * 2
      b.vx += Math.cos(angle) * 210
      b.vy += Math.sin(angle) * 210
      this.emitParticles(b.x, b.y, 14, '#ef4444', 150)
      this.floats.push({
        x: b.x,
        y: b.y - b.r - 10,
        vy: -38,
        text: 'ZKRAT ⚡',
        color: '#f87171',
        scale: 1.0,
        life: 0,
        maxLife: 0.72,
      })
    }

    this.shakeTime = 0.22
    this.shakeIntensity = 6.5
    this.callbacks.onShortCircuit()
  }

  private triggerIgnition(): void {
    if (!this.mission) return
    this.locked = true
    this.dragMode = 'none'
    this.pointerId = null

    audioEngine.playIgnition()
    const mission = this.mission
    // Read the completed English phrase/word aloud naturally
    setTimeout(() => audioEngine.speak(mission.speakText), 140)

    const points = Math.round(150 * (1 + (this.combo - 1) * 0.25))
    const timeBonus = 2
    const center = this.getChainCentroid()

    for (const id of this.chainIds) {
      const b = this.getBubble(id)
      if (!b) continue
      b.greenFlash = 1
      b.popping = true
      b.popProgress = 0
      this.emitParticles(b.x, b.y, 24, '#34d399', 260)
      this.emitParticles(b.x, b.y, 20, '#fde047', 290)
      this.shockwaves.push({
        x: b.x,
        y: b.y,
        r: b.r * 0.7,
        maxR: b.r * 2.8,
        alpha: 0.9,
        color: '#fde047',
      })
    }

    this.shockwaves.push({
      x: center.x,
      y: center.y,
      r: 22,
      maxR: Math.min(this.width, this.height) * 0.45,
      alpha: 0.95,
      color: '#34d399',
    })

    const safeY = Math.max(this.topInset + 54, Math.min(this.height - 120, center.y))
    this.floats.push({
      x: center.x,
      y: safeY - 26,
      vy: -34,
      text: 'HOŘÍ! ✨',
      subtext: `+${points} PTS  ·  +${timeBonus}s TIME`,
      color: '#34d399',
      scale: 1.32,
      life: 0,
      maxLife: 1.25,
    })

    this.shakeTime = 0.26
    this.shakeIntensity = 7.5
    this.callbacks.onMissionComplete(mission, points, timeBonus)
  }

  private createLightningArc(x1: number, y1: number, x2: number, y2: number): LightningArc {
    const segments = 7
    const points: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }]
    const dx = x2 - x1
    const dy = y2 - y1
    const len = Math.hypot(dx, dy) || 1
    const px = -dy / len
    const py = dx / len

    for (let i = 1; i < segments; i++) {
      const t = i / segments
      const jitter = (Math.random() - 0.5) * 28
      points.push({
        x: x1 + dx * t + px * jitter,
        y: y1 + dy * t + py * jitter,
      })
    }
    points.push({ x: x2, y: y2 })
    return { x1, y1, x2, y2, points, life: 0, maxLife: 0.34 }
  }

  private emitParticles(x: number, y: number, count: number, color: string, speed: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2
      const sp = (0.28 + Math.random() * 0.72) * speed
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * sp,
        vy: Math.sin(angle) * sp,
        r: 1.8 + Math.random() * 3.4,
        alpha: 1,
        decay: 1.1 + Math.random() * 1.2,
        color,
        glow: true,
      })
    }
  }

  private getChainCentroid(): { x: number; y: number } {
    let sx = 0
    let sy = 0
    let count = 0
    for (const id of this.chainIds) {
      const b = this.getBubble(id)
      if (b) {
        sx += b.x
        sy += b.y
        count++
      }
    }
    if (count === 0) return { x: this.width / 2, y: this.height / 2 }
    return { x: sx / count, y: sy / count }
  }

  // ---------- Pointer / Touch Handlers (One-hand friendly) ----------

  public handlePointerDown(pointerId: number, x: number, y: number): void {
    if (this.paused || this.locked || !this.mission) return
    audioEngine.unlock()

    const hit = this.findBubbleAt(x, y, 14)
    if (!hit) return

    this.pointerId = pointerId
    this.pointerX = x
    this.pointerY = y
    this.pointerDownX = x
    this.pointerDownY = y
    this.lastPointerX = x
    this.lastPointerY = y
    const now = performance.now()
    this.pointerDownTime = now
    this.lastPointerTime = now
    this.pointerVx = 0
    this.pointerVy = 0
    this.activeBubbleId = hit.id
    hit.scaleVel = 3.2

    const tailId = this.chainIds[this.chainIds.length - 1]
    if (this.chainIds.length > 0 && hit.id === tailId) {
      // Continue extending energy beam from current chain tail
      this.dragMode = 'beam'
      return
    }

    if (this.chainIds.length === 0) {
      // If user touched the valid first bubble, begin glowing warm beam right away
      if (hit.label === this.mission.tokens[0]) {
        this.tryAppendBubble(hit)
        this.dragMode = 'beam'
        return
      }
      // Otherwise let user drag/flick it, OR if dragged into another bubble trigger ZKRAT
      this.tentativeStartId = hit.id
      this.dragMode = 'drag-bubble'
      return
    }

    if (!this.chainIds.includes(hit.id)) {
      // Chain exists and user grabbed an unlinked bubble: can drag it to merge, tap to link, or flick it away!
      this.dragMode = 'drag-bubble'
    }
  }

  public handlePointerMove(pointerId: number, x: number, y: number): void {
    if (this.pointerId !== pointerId || this.paused || this.locked || !this.mission) return

    const now = performance.now()
    const dt = Math.max(0.004, (now - this.lastPointerTime) / 1000)
    const vx = (x - this.lastPointerX) / dt
    const vy = (y - this.lastPointerY) / dt
    this.pointerVx = this.pointerVx * 0.55 + vx * 0.45
    this.pointerVy = this.pointerVy * 0.55 + vy * 0.45
    this.lastPointerX = x
    this.lastPointerY = y
    this.lastPointerTime = now
    this.pointerX = x
    this.pointerY = y

    if (this.dragMode === 'beam' && this.chainIds.length > 0) {
      // Backtrack check: dragging back onto the second-to-last bubble removes tail
      if (this.chainIds.length >= 2) {
        const prev = this.getBubble(this.chainIds[this.chainIds.length - 2])
        if (prev && Math.hypot(x - prev.x, y - prev.y) <= prev.r * 0.85) {
          this.chainIds.pop()
          this.thermo = this.computeThermoForChainLen(this.chainIds.length)
          audioEngine.playUndo()
          const captured = this.chainIds
            .map((id) => this.getBubble(id)?.label)
            .filter((s): s is string => Boolean(s))
          this.callbacks.onChainChange(captured, this.thermo)
          return
        }
      }

      // Check collision with any unlinked bubble
      const target = this.findBubbleAt(x, y, 10)
      if (target && !this.chainIds.includes(target.id)) {
        const tail = this.getBubble(this.chainIds[this.chainIds.length - 1])
        this.tryAppendBubble(target, tail)
      }
      return
    }

    if (this.dragMode === 'drag-bubble' && this.activeBubbleId) {
      const dragged = this.getBubble(this.activeBubbleId)
      if (!dragged || dragged.popping) return

      // Check if dragged bubble collides with another bubble
      for (const other of this.bubbles) {
        if (other.id === dragged.id || other.popping) continue
        const dist = Math.hypot(dragged.x - other.x, dragged.y - other.y)
        if (dist <= dragged.r + other.r + 6) {
          // Case 1: Active chain exists and player dragged an unlinked bubble onto the chain
          if (this.chainIds.length > 0 && this.chainIds.includes(other.id)) {
            const res = this.tryAppendBubble(dragged, other)
            if (res === 'linked') {
              this.dragMode = 'beam'
              this.activeBubbleId = dragged.id
            } else if (res === 'short') {
              this.dragMode = 'none'
              this.pointerId = null
              this.activeBubbleId = null
            }
            return
          }

          // Case 2: Chain empty and player dragged tentative wrong start bubble into another bubble -> ZKRAT ⚡
          if (this.chainIds.length === 0 && this.tentativeStartId === dragged.id) {
            const nowMs = performance.now()
            if (nowMs >= this.shortCooldownUntil) {
              this.shortCooldownUntil = nowMs + 380
              this.triggerShortCircuit(dragged, other)
              this.tentativeStartId = null
              this.dragMode = 'none'
              this.pointerId = null
              this.activeBubbleId = null
            }
            return
          }
        }
      }
    }
  }

  public handlePointerUp(pointerId: number): void {
    if (this.pointerId !== pointerId) return

    const now = performance.now()
    const elapsedMs = now - this.pointerDownTime
    const moveDist = Math.hypot(this.pointerX - this.pointerDownX, this.pointerY - this.pointerDownY)
    const speed = Math.hypot(this.pointerVx, this.pointerVy)
    const active = this.getBubble(this.activeBubbleId)

    // Quick tap gesture (accessible one-hand tap-to-link or tap-tail-to-undo)
    if (!this.locked && elapsedMs < 240 && moveDist < 16 && active && !active.popping) {
      if (this.dragMode === 'drag-bubble') {
        // User tapped an unlinked bubble
        if (this.chainIds.length > 0) {
          this.tryAppendBubble(active)
        } else {
          // Tapped a wrong first bubble -> instant red ZKRAT feedback
          this.triggerShortCircuit(undefined, active)
        }
      } else if (this.dragMode === 'beam' && this.chainIds.length > 1 && active.id === this.chainIds[this.chainIds.length - 1]) {
        // Quick tap on tail of multi-bubble chain lets player pop last link if desired
        this.chainIds.pop()
        this.thermo = this.computeThermoForChainLen(this.chainIds.length)
        audioEngine.playUndo()
        const captured = this.chainIds
          .map((id) => this.getBubble(id)?.label)
          .filter((s): s is string => Boolean(s))
        this.callbacks.onChainChange(captured, this.thermo)
      }
    } else if (!this.locked && this.dragMode === 'drag-bubble' && active && !active.popping && speed > 320) {
      // Flick gesture: launch unwanted bubble out of the way!
      const cap = 720
      const ratio = Math.min(1, cap / speed)
      active.vx = this.pointerVx * ratio
      active.vy = this.pointerVy * ratio
      active.flickTrail = 0.45
      audioEngine.playFlick()
      this.emitParticles(active.x, active.y, 7, '#38bdf8', 90)
    }

    this.pointerId = null
    this.dragMode = 'none'
    this.activeBubbleId = null
    this.tentativeStartId = null
  }

  // ---------- 60fps Update Step ----------

  public update(dtRaw: number): void {
    const dt = Math.min(0.033, Math.max(0.001, dtRaw))
    this.elapsed += dt

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt)
    }

    if (this.paused) return

    const playTop = this.topInset + 8
    const playBottom = this.height - this.bottomInset

    // 1. Update bubbles
    for (const b of this.bubbles) {
      b.phase += dt * 1.8

      // Elastic scale spring
      const targetScale = b.popping ? 1.38 : 1
      const force = (targetScale - b.scale) * 28
      b.scaleVel = (b.scaleVel + force * dt) * Math.pow(0.08, dt)
      b.scale = b.popping
        ? Math.max(0.2, b.scale + b.scaleVel * dt)
        : Math.max(0.78, Math.min(1.18, b.scale + b.scaleVel * dt))

      if (b.redFlash > 0) b.redFlash = Math.max(0, b.redFlash - dt * 2.8)
      if (b.greenFlash > 0) b.greenFlash = Math.max(0, b.greenFlash - dt * 1.4)
      if (b.flickTrail > 0) b.flickTrail = Math.max(0, b.flickTrail - dt)

      if (b.popping) {
        b.popProgress = Math.min(1, b.popProgress + dt * 2.2)
        continue
      }

      // If directly dragged by pointer
      if (this.dragMode === 'drag-bubble' && this.activeBubbleId === b.id && this.pointerId !== null) {
        const dx = this.pointerX - b.x
        const dy = this.pointerY - b.y
        b.vx = dx * 16
        b.vy = dy * 16
      } else {
        // Gentle magnetic pull toward pointer while aiming beam
        if (this.dragMode === 'beam' && this.pointerId !== null && !this.chainIds.includes(b.id)) {
          const dx = this.pointerX - b.x
          const dy = this.pointerY - b.y
          const dist = Math.hypot(dx, dy)
          if (dist < b.r + 58 && dist > 6) {
            const pull = (1 - dist / (b.r + 58)) * 220
            b.vx += (dx / dist) * pull * dt
            b.vy += (dy / dist) * pull * dt
          }
        }

        // Gentle zero-G buoyancy drift
        b.vx += Math.cos(b.phase * 0.7) * 10 * dt
        b.vy += Math.sin(b.phase * 0.9) * 10 * dt

        // Soft velocity damping toward calm floating speed
        const speed = Math.hypot(b.vx, b.vy)
        if (speed > 64) {
          const drag = Math.pow(0.24, dt)
          b.vx *= drag
          b.vy *= drag
        } else if (speed < 18) {
          const ang = b.phase
          b.vx += Math.cos(ang) * 16 * dt
          b.vy += Math.sin(ang) * 16 * dt
        }
      }

      b.x += b.vx * dt
      b.y += b.vy * dt

      // Wall bounce
      const margin = 10
      if (b.x - b.r < margin) {
        b.x = margin + b.r
        b.vx = Math.abs(b.vx) * 0.82
      } else if (b.x + b.r > this.width - margin) {
        b.x = this.width - margin - b.r
        b.vx = -Math.abs(b.vx) * 0.82
      }

      if (b.y - b.r < playTop) {
        b.y = playTop + b.r
        b.vy = Math.abs(b.vy) * 0.82
      } else if (b.y + b.r > playBottom) {
        b.y = playBottom - b.r
        b.vy = -Math.abs(b.vy) * 0.82
      }
    }

    // 2. Bonded chain magnetic springs (keeps chained bubbles floating together nicely)
    for (let i = 0; i < this.chainIds.length - 1; i++) {
      const a = this.getBubble(this.chainIds[i])
      const b = this.getBubble(this.chainIds[i + 1])
      if (!a || !b || a.popping || b.popping) continue
      const dx = b.x - a.x
      const dy = b.y - a.y
      const dist = Math.hypot(dx, dy) || 1
      const rest = a.r + b.r + 16
      const diff = dist - rest
      if (Math.abs(diff) > 1) {
        const k = diff > 0 ? 5.2 : 3.4
        const fx = (dx / dist) * diff * k
        const fy = (dy / dist) * diff * k
        a.vx += fx * dt * 5
        a.vy += fy * dt * 5
        b.vx -= fx * dt * 5
        b.vy -= fy * dt * 5
      }
    }

    // 3. Elastic circle-circle collisions
    for (let i = 0; i < this.bubbles.length; i++) {
      const a = this.bubbles[i]
      if (a.popping) continue
      for (let j = i + 1; j < this.bubbles.length; j++) {
        const b = this.bubbles[j]
        if (b.popping) continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const dist = Math.hypot(dx, dy)
        const minDist = a.r + b.r + 4
        if (dist < minDist && dist > 0.001) {
          const nx = dx / dist
          const ny = dy / dist
          const overlap = (minDist - dist) * 0.5
          a.x -= nx * overlap
          a.y -= ny * overlap
          b.x += nx * overlap
          b.y += ny * overlap

          const rvx = b.vx - a.vx
          const rvy = b.vy - a.vy
          const velAlongNormal = rvx * nx + rvy * ny
          if (velAlongNormal < 0) {
            const restitution = 0.84
            const mA = a.r * a.r
            const mB = b.r * b.r
            const imp = (-(1 + restitution) * velAlongNormal) / (1 / mA + 1 / mB)
            a.vx -= (imp / mA) * nx
            a.vy -= (imp / mA) * ny
            b.vx += (imp / mB) * nx
            b.vy += (imp / mB) * ny
          }
        }
      }
    }

    // 4. Continuous thermal spark emission for "warm" and "hot" ("PŘIHOŘÍVÁ!") states
    if (!this.locked && (this.thermo === 'hot' || this.thermo === 'warm')) {
      this.sparkTimer += dt
      const interval = this.thermo === 'hot' ? 0.055 : 0.22
      if (this.sparkTimer >= interval) {
        this.sparkTimer = 0
        const id = this.chainIds[Math.floor(Math.random() * this.chainIds.length)]
        const b = this.getBubble(id)
        if (b && !b.popping) {
          const ang = Math.random() * Math.PI * 2
          const sx = b.x + Math.cos(ang) * (b.r * 0.82)
          const sy = b.y + Math.sin(ang) * (b.r * 0.82)
          this.particles.push({
            x: sx,
            y: sy,
            vx: (Math.random() - 0.5) * 65,
            vy: -45 - Math.random() * 85,
            r: this.thermo === 'hot' ? 2 + Math.random() * 2.6 : 1.6 + Math.random() * 1.4,
            alpha: 0.95,
            decay: 1.5,
            color: this.thermo === 'hot' ? (Math.random() > 0.4 ? '#fb923c' : '#fde047') : '#fde047',
            glow: true,
          })
        }
      }
    }

    // 5. Update particles, shockwaves, lightning arcs, and floating texts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vx *= Math.pow(0.28, dt)
      p.vy *= Math.pow(0.28, dt)
      p.alpha -= p.decay * dt
      if (p.alpha <= 0) this.particles.splice(i, 1)
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i]
      s.r += (s.maxR - s.r) * Math.min(1, dt * 8.5)
      s.alpha -= dt * 2.2
      if (s.alpha <= 0) this.shockwaves.splice(i, 1)
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i]
      a.life += dt
      if (a.life >= a.maxLife) this.arcs.splice(i, 1)
    }

    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i]
      f.life += dt
      f.y += f.vy * dt
      f.vy *= Math.pow(0.35, dt)
      if (f.life >= f.maxLife) this.floats.splice(i, 1)
    }
  }

  // ---------- 60fps Canvas Renderer ----------

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save()

    // Subtle screen micro-shake on ignition or short-circuit
    if (this.shakeTime > 0) {
      const mag = this.shakeIntensity * (this.shakeTime / 0.25)
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2)
    }

    // 1. Deep dark navy cosmic gradient background
    const bg = ctx.createLinearGradient(0, 0, 0, this.height)
    bg.addColorStop(0, '#0a0f1e')
    bg.addColorStop(0.55, '#0d152a')
    bg.addColorStop(1, '#111827')
    ctx.fillStyle = bg
    ctx.fillRect(-12, -12, this.width + 24, this.height + 24)

    // Soft ambient radial depth glow (cyan/navy, reacts softly to thermal heat!)
    const heatTint =
      this.thermo === 'hot'
        ? 'rgba(249, 115, 22, 0.14)'
        : this.thermo === 'ignited'
          ? 'rgba(52, 211, 153, 0.16)'
          : this.thermo === 'warm'
            ? 'rgba(250, 204, 21, 0.08)'
            : 'rgba(14, 165, 233, 0.09)'
    const aura = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.54,
      20,
      this.width * 0.5,
      this.height * 0.54,
      Math.max(this.width, this.height) * 0.55
    )
    aura.addColorStop(0, heatTint)
    aura.addColorStop(1, 'rgba(10, 15, 30, 0)')
    ctx.fillStyle = aura
    ctx.fillRect(0, 0, this.width, this.height)

    // Subtle twinkling stars
    for (const s of this.stars) {
      const tw = 0.55 + 0.45 * Math.sin(this.elapsed * s.twinkleSpeed + s.phase)
      ctx.fillStyle = `rgba(226, 232, 240, ${s.alpha * tw})`
      ctx.beginPath()
      ctx.arc(s.x * this.width, s.y * this.height, s.r, 0, Math.PI * 2)
      ctx.fill()
    }

    // 2. Shockwaves
    for (const sw of this.shockwaves) {
      ctx.save()
      ctx.strokeStyle = sw.color
      ctx.globalAlpha = Math.max(0, sw.alpha)
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    // 3. Energy chain beams between linked bubbles
    this.renderChainBeams(ctx)

    // 4. Active pointer tether beam
    if (this.dragMode === 'beam' && this.pointerId !== null && this.chainIds.length > 0 && !this.locked) {
      const tail = this.getBubble(this.chainIds[this.chainIds.length - 1])
      if (tail) {
        this.drawPlasmaSegment(
          ctx,
          tail.x,
          tail.y,
          this.pointerX,
          this.pointerY,
          this.thermo === 'hot' ? '#fb923c' : '#facc15',
          true
        )
      }
    }

    // 5. Bubbles (neutral first, chained on top so active cluster pops!)
    const unchained = this.bubbles.filter((b) => !this.chainIds.includes(b.id))
    const chained = this.chainIds
      .map((id) => this.getBubble(id))
      .filter((b): b is Bubble => Boolean(b))

    for (const b of unchained) this.renderBubble(ctx, b, -1)
    chained.forEach((b, idx) => this.renderBubble(ctx, b, idx))

    // 6. Persistent pulsing "PŘIHOŘÍVÁ! 🔥" indicator above hot cluster
    if (this.thermo === 'hot' && !this.locked && chained.length > 0) {
      const center = this.getChainCentroid()
      let minY = center.y
      for (const b of chained) minY = Math.min(minY, b.y - b.r)
      const badgeY = Math.max(this.topInset + 22, minY - 22)
      const pulse = 1 + Math.sin(this.elapsed * 9) * 0.06

      ctx.save()
      ctx.translate(center.x, badgeY)
      ctx.scale(pulse, pulse)
      ctx.font = '800 13px "Space Grotesk", "Plus Jakarta Sans", sans-serif'
      const label = 'PŘIHOŘÍVÁ! 🔥'
      const tw = ctx.measureText(label).width
      const pw = tw + 22
      const ph = 26

      ctx.fillStyle = 'rgba(234, 88, 12, 0.92)'
      ctx.shadowColor = 'rgba(249, 115, 22, 0.75)'
      ctx.shadowBlur = 16
      ctx.beginPath()
      ctx.roundRect(-pw / 2, -ph / 2, pw, ph, 13)
      ctx.fill()

      ctx.shadowBlur = 0
      ctx.strokeStyle = 'rgba(254, 215, 170, 0.8)'
      ctx.lineWidth = 1.2
      ctx.stroke()

      ctx.fillStyle = '#fff7ed'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(label, 0, 0.5)
      ctx.restore()
    }

    // 7. Short-circuit red lightning bolts
    for (const arc of this.arcs) {
      const alpha = Math.max(0, 1 - arc.life / arc.maxLife)
      ctx.save()
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'

      // Outer crimson glow
      ctx.strokeStyle = `rgba(239, 68, 68, ${alpha * 0.85})`
      ctx.lineWidth = 9
      ctx.shadowColor = '#ef4444'
      ctx.shadowBlur = 18
      ctx.beginPath()
      arc.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y)
        else ctx.lineTo(pt.x + (Math.random() - 0.5) * 4, pt.y + (Math.random() - 0.5) * 4)
      })
      ctx.stroke()

      // White-hot core
      ctx.strokeStyle = `rgba(254, 226, 226, ${alpha})`
      ctx.lineWidth = 2.6
      ctx.shadowBlur = 0
      ctx.stroke()
      ctx.restore()
    }

    // 8. Particles
    for (const p of this.particles) {
      ctx.save()
      ctx.globalAlpha = Math.max(0, p.alpha)
      if (p.glow) {
        ctx.shadowColor = p.color
        ctx.shadowBlur = 10
      }
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // 9. Floating text popups
    for (const f of this.floats) {
      const t = f.life / f.maxLife
      const alpha = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 0.85)
      const pop = t < 0.18 ? 0.78 + (t / 0.18) * 0.28 : 1.06 - (t - 0.18) * 0.08

      ctx.save()
      ctx.globalAlpha = alpha
      ctx.translate(f.x, f.y)
      ctx.scale(f.scale * pop, f.scale * pop)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      ctx.font = '800 22px "Space Grotesk", "Plus Jakarta Sans", sans-serif'
      ctx.shadowColor = 'rgba(2, 6, 23, 0.85)'
      ctx.shadowBlur = 12
      ctx.fillStyle = f.color
      ctx.fillText(f.text, 0, 0)

      if (f.subtext) {
        ctx.font = '700 13px "Plus Jakarta Sans", sans-serif'
        ctx.fillStyle = '#fef08a'
        ctx.fillText(f.subtext, 0, 24)
      }
      ctx.restore()
    }

    ctx.restore()
  }

  private renderChainBeams(ctx: CanvasRenderingContext2D): void {
    if (this.chainIds.length < 2) return
    const beamColor =
      this.thermo === 'ignited' ? '#34d399' : this.thermo === 'hot' ? '#fb923c' : '#facc15'

    for (let i = 0; i < this.chainIds.length - 1; i++) {
      const a = this.getBubble(this.chainIds[i])
      const b = this.getBubble(this.chainIds[i + 1])
      if (!a || !b || (a.popping && a.popProgress > 0.7)) continue
      this.drawPlasmaSegment(ctx, a.x, a.y, b.x, b.y, beamColor, false)
    }
  }

  private drawPlasmaSegment(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    dashed: boolean
  ): void {
    ctx.save()
    ctx.lineCap = 'round'
    if (dashed) {
      ctx.setLineDash([8, 7])
      ctx.lineDashOffset = -this.elapsed * 65
    }

    // Wide neon glow
    ctx.strokeStyle = color
    ctx.globalAlpha = dashed ? 0.45 : 0.65
    ctx.lineWidth = dashed ? 8 : 11
    ctx.shadowColor = color
    ctx.shadowBlur = 18
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()

    // Crisp bright center filament
    ctx.globalAlpha = 0.95
    ctx.strokeStyle = '#fffbeb'
    ctx.lineWidth = dashed ? 2.4 : 3.2
    ctx.shadowBlur = 0
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()

    // Traveling plasma pulse bead along bonded link
    if (!dashed) {
      const t = (this.elapsed * 1.6) % 1
      const bx = x1 + (x2 - x1) * t
      const by = y1 + (y2 - y1) * t
      ctx.fillStyle = '#ffffff'
      ctx.shadowColor = color
      ctx.shadowBlur = 10
      ctx.beginPath()
      ctx.arc(bx, by, 3.6, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  private renderBubble(ctx: CanvasRenderingContext2D, b: Bubble, chainIdx: number): void {
    if (b.popping && b.popProgress >= 1) return

    const inChain = chainIdx >= 0
    const alpha = b.popping ? Math.max(0, 1 - b.popProgress) : 1
    const pulse =
      inChain && !b.popping
        ? 1 + Math.sin(this.elapsed * (this.thermo === 'hot' ? 11 : 6) + b.phase) * (this.thermo === 'hot' ? 0.05 : 0.03)
        : 1
    const r = b.r * b.scale * pulse

    // Pick palette according to thermodynamics state
    let coreTop = 'rgba(56, 189, 248, 0.34)'
    let coreMid = 'rgba(14, 116, 144, 0.32)'
    let coreEdge = 'rgba(15, 23, 42, 0.68)'
    let rim = 'rgba(125, 211, 252, 0.78)'
    let glow = 'rgba(56, 189, 248, 0.35)'
    let textColor = '#f8fafc'

    if (b.redFlash > 0.05) {
      coreTop = 'rgba(248, 113, 113, 0.68)'
      coreMid = 'rgba(220, 38, 38, 0.56)'
      coreEdge = 'rgba(127, 29, 29, 0.78)'
      rim = 'rgba(254, 202, 202, 0.96)'
      glow = 'rgba(239, 68, 68, 0.85)'
    } else if (b.greenFlash > 0.05 || (inChain && this.thermo === 'ignited')) {
      coreTop = 'rgba(110, 231, 183, 0.72)'
      coreMid = 'rgba(16, 185, 129, 0.58)'
      coreEdge = 'rgba(6, 78, 59, 0.72)'
      rim = 'rgba(254, 240, 138, 0.98)'
      glow = 'rgba(52, 211, 153, 0.88)'
    } else if (inChain && this.thermo === 'hot') {
      coreTop = 'rgba(253, 186, 116, 0.64)'
      coreMid = 'rgba(234, 88, 12, 0.56)'
      coreEdge = 'rgba(124, 45, 18, 0.74)'
      rim = 'rgba(254, 215, 170, 0.96)'
      glow = 'rgba(249, 115, 22, 0.82)'
      textColor = '#fff7ed'
    } else if (inChain && this.thermo === 'warm') {
      coreTop = 'rgba(254, 240, 138, 0.56)'
      coreMid = 'rgba(217, 119, 6, 0.48)'
      coreEdge = 'rgba(120, 53, 15, 0.72)'
      rim = 'rgba(253, 224, 71, 0.95)'
      glow = 'rgba(250, 204, 21, 0.65)'
      textColor = '#fffbeb'
    }

    ctx.save()
    ctx.globalAlpha = alpha

    // Kinetic trail glow if recently flicked
    if (b.flickTrail > 0) {
      ctx.save()
      ctx.strokeStyle = `rgba(56, 189, 248, ${b.flickTrail * 0.9})`
      ctx.lineWidth = r * 0.7
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(b.x, b.y)
      ctx.lineTo(b.x - b.vx * 0.06, b.y - b.vy * 0.06)
      ctx.stroke()
      ctx.restore()
    }

    // Outer ambient glow
    ctx.shadowColor = glow
    ctx.shadowBlur = inChain || b.redFlash > 0.05 ? 24 : 14

    // Glass sphere radial fill
    const grad = ctx.createRadialGradient(
      b.x - r * 0.32,
      b.y - r * 0.34,
      r * 0.08,
      b.x,
      b.y,
      r
    )
    grad.addColorStop(0, coreTop)
    grad.addColorStop(0.58, coreMid)
    grad.addColorStop(1, coreEdge)

    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2)
    ctx.fill()

    // Crisp rim stroke
    ctx.shadowBlur = 0
    ctx.strokeStyle = rim
    ctx.lineWidth = inChain ? 2.6 : 1.75
    ctx.stroke()

    // Inner glass reflection arc (top-left specular highlight)
    ctx.save()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)'
    ctx.lineWidth = Math.max(2, r * 0.08)
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(b.x, b.y, r * 0.78, Math.PI * 1.12, Math.PI * 1.46)
    ctx.stroke()

    // Secondary specular dot
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
    ctx.beginPath()
    ctx.arc(b.x - r * 0.42, b.y - r * 0.44, Math.max(2.2, r * 0.09), 0, Math.PI * 2)
    ctx.fill()

    // Bottom caustic bounce light
    ctx.strokeStyle = inChain ? 'rgba(254, 240, 138, 0.35)' : 'rgba(125, 211, 252, 0.25)'
    ctx.lineWidth = Math.max(1.5, r * 0.05)
    ctx.beginPath()
    ctx.arc(b.x, b.y, r * 0.82, Math.PI * 0.16, Math.PI * 0.42)
    ctx.stroke()
    ctx.restore()

    // Order index mini-badge when chained (e.g., 1, 2, 3...)
    if (inChain && !b.popping) {
      const bx = b.x + r * 0.66
      const by = b.y - r * 0.66
      ctx.save()
      ctx.fillStyle = this.thermo === 'hot' ? '#ea580c' : '#ca8a04'
      ctx.strokeStyle = '#fffbeb'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(bx, by, 10, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      ctx.font = '800 11px "Space Grotesk", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(chainIdx + 1), bx, by + 0.5)
      ctx.restore()
    }

    // Centered bold bubble text (auto-fitted cleanly inside orb)
    const maxTextWidth = r * 1.62
    let fontSize = b.label.length === 1 ? Math.round(r * 0.88) : Math.round(r * 0.48)
    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`
    const measured = ctx.measureText(b.label).width
    if (measured > maxTextWidth && measured > 0) {
      fontSize = Math.max(11, Math.floor(fontSize * (maxTextWidth / measured)))
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`
    }

    ctx.fillStyle = textColor
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = 'rgba(2, 6, 23, 0.72)'
    ctx.shadowBlur = 6
    ctx.fillText(b.label, b.x, b.y + 1)

    ctx.restore()
  }
}
