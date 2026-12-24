import { audioEngine } from '../audio/AudioEngine'
import type { Mission } from '../data/levels'
import type { ThermoState } from './physics'

export type NinjaOrbKind = 'letter' | 'bomb' | 'freeze' | 'star'

interface FlyingOrb {
  id: string
  kind: NinjaOrbKind
  label: string
  x: number
  y: number
  vx: number
  vy: number
  r: number
  angle: number
  spin: number
  sliced: boolean
  isNextHint: boolean
}

interface SlicedHalf {
  label: string
  kind: NinjaOrbKind
  x: number
  y: number
  vx: number
  vy: number
  r: number
  cutAngle: number
  rot: number
  spin: number
  side: 1 | -1
  colorTop: string
  colorMid: string
  rim: string
  alpha: number
}

interface SlashMark {
  x: number
  y: number
  angle: number
  len: number
  color: string
  life: number
  maxLife: number
}

interface BladePoint {
  x: number
  y: number
  age: number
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
  gravity: number
}

interface HomingSpark {
  x: number
  y: number
  tx: number
  ty: number
  color: string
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

interface QueuedSpawn {
  delay: number
  kind: NinjaOrbKind
  label: string
  xFrac: number
  isNextHint: boolean
}

export interface NinjaCallbacks {
  onProgressChange: (capturedTokens: string[], thermo: ThermoState, slowMoSec: number) => void
  onBonusPoints: (pts: number, timeDeltaSec?: number) => void
  onShortCircuit: (timePenaltySec: number) => void
  onMissionComplete: (mission: Mission, pointsAwarded: number, timeBonusSec: number) => void
}

const GRAVITY = 560

function segmentIntersectsCircle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  r: number
): boolean {
  const dx = x2 - x1
  const dy = y2 - y1
  const lenSq = dx * dx + dy * dy
  if (lenSq < 0.0001) {
    return Math.hypot(cx - x1, cy - y1) <= r
  }
  const t = Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / lenSq))
  const px = x1 + t * dx
  const py = y1 + t * dy
  return Math.hypot(cx - px, cy - py) <= r
}

export class NinjaPhysicsEngine {
  private width = 390
  private height = 780
  private topInset = 178

  private mission: Mission | null = null
  private captured: string[] = []
  private thermo: ThermoState = 'neutral'
  private combo = 1
  private paused = false
  private locked = false

  private orbs: FlyingOrb[] = []
  private halves: SlicedHalf[] = []
  private slashes: SlashMark[] = []
  private blade: BladePoint[] = []
  private particles: Particle[] = []
  private homings: HomingSpark[] = []
  private floats: FloatingText[] = []
  private spawnQueue: QueuedSpawn[] = []

  private pointerId: number | null = null
  private prevX = 0
  private prevY = 0
  private pointerDownX = 0
  private pointerDownY = 0
  private pointerDownTime = 0
  private lastWhooshTime = 0

  // Multi-slice tracking within a single continuous swipe
  private swipeHits = 0
  private swipeLastHitTime = 0

  // Timers & effects
  private waveTimer = 0.25
  private waveIndex = 0
  private slowMoRemaining = 0
  private lastReportedSlowMo = -1
  private shakeTime = 0
  private shakeMag = 0
  private flashColor: string | null = null
  private flashAlpha = 0
  private elapsed = 0
  private callbacks: NinjaCallbacks

  constructor(callbacks: NinjaCallbacks) {
    this.callbacks = callbacks
  }

  public setViewport(width: number, height: number, topInset: number): void {
    this.width = Math.max(280, width)
    this.height = Math.max(420, height)
    this.topInset = Math.max(120, Math.min(topInset, this.height * 0.42))
  }

  public setCombo(combo: number): void {
    this.combo = Math.max(1, combo)
  }

  public setPaused(paused: boolean): void {
    this.paused = paused
  }

  public loadMission(mission: Mission): void {
    this.mission = mission
    this.captured = []
    this.thermo = 'neutral'
    this.locked = false
    this.orbs = []
    this.spawnQueue = []
    this.waveTimer = 0.18
    this.waveIndex = 0
    this.swipeHits = 0
    this.callbacks.onProgressChange([], 'neutral', Math.ceil(this.slowMoRemaining))
  }

  private computeThermo(len: number): ThermoState {
    if (!this.mission || len === 0) return 'neutral'
    const total = this.mission.tokens.length
    if (len >= total) return 'ignited'
    if (total - len === 1) return 'hot'
    return 'warm'
  }

  private queueWave(): void {
    if (!this.mission || this.locked) return
    this.waveIndex += 1
    const neededIdx = this.captured.length
    const neededLetter = this.mission.tokens[neededIdx]
    const nextAfter = this.mission.tokens[neededIdx + 1]
    if (!neededLetter) return

    const items: Array<{ kind: NinjaOrbKind; label: string; isNextHint: boolean }> = []

    // 1. Vždy zajisti, aby letělo další potřebné písmeno (pokud už zrovna neletí nahoru)
    const hasNeededRising = this.orbs.some(
      (o) => !o.sliced && o.kind === 'letter' && o.label === neededLetter && o.y < this.height - 40
    )
    if (!hasNeededRising) {
      items.push({ kind: 'letter', label: neededLetter, isNextHint: true })
    }

    // 2. Často přidej i přespříští písmeno pro možnost epického DOUBLE SLICE jedním tahem!
    if (nextAfter && Math.random() < 0.72) {
      items.push({ kind: 'letter', label: nextAfter, isNextHint: false })
    }

    // 3. Rozptylující písmena (1-2 ks)
    const distractorCount = this.orbs.length > 4 ? 1 : 2
    for (let i = 0; i < distractorCount; i++) {
      const pool = this.mission.distractors.filter((d) => d !== neededLetter)
      const pick = pool[Math.floor(Math.random() * pool.length)] || 'X'
      items.push({ kind: 'letter', label: pick, isNextHint: false })
    }

    // 4. Překvapení: speciální orby (Mrazák ❄️, Zlatá hvězda ⭐, Zkrat-bomba 💣)
    if (this.waveIndex >= 2) {
      const roll = Math.random()
      if (roll < 0.16 && this.slowMoRemaining <= 0.5) {
        items.push({ kind: 'freeze', label: '❄️', isNextHint: false })
      } else if (roll >= 0.16 && roll < 0.27 && this.mission.tokens.length - neededIdx >= 2) {
        items.push({ kind: 'star', label: '⭐', isNextHint: false })
      } else if (roll >= 0.27 && roll < 0.48) {
        items.push({ kind: 'bomb', label: '💣', isNextHint: false })
      }
    }

    // Rozmísti pozice x pěkně přes obrazovku bez tlačenice
    const count = items.length
    const baseFracs = items.map((_, i) => (i + 0.5) / count)
    // Při double-slice setupu nech správné pořadí zleva doprava, jinak náhodně promíchej
    const keepLeftToRight = items.length >= 2 && items[0].isNextHint && items[1].label === nextAfter
    if (!keepLeftToRight) {
      for (let i = baseFracs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[baseFracs[i], baseFracs[j]] = [baseFracs[j], baseFracs[i]]
      }
    }

    items.forEach((item, idx) => {
      const clampedFrac = Math.max(0.14, Math.min(0.86, baseFracs[idx] + (Math.random() - 0.5) * 0.08))
      this.spawnQueue.push({
        delay: idx * (keepLeftToRight ? 0.11 : 0.17),
        kind: item.kind,
        label: item.label,
        xFrac: clampedFrac,
        isNextHint: item.isNextHint,
      })
    })
  }

  private launchOrb(spec: QueuedSpawn): void {
    const scaleFactor = Math.max(0.86, Math.min(1.16, this.width / 400))
    const r = Math.round((spec.kind === 'bomb' ? 35 : 37) * scaleFactor)
    const x = Math.max(r + 18, Math.min(this.width - r - 18, spec.xFrac * this.width))
    const spawnY = this.height + r + 10

    const availH = Math.max(220, this.height - this.topInset - 60)
    const apexY = this.topInset + 52 + Math.random() * (availH * 0.34)
    const riseH = Math.max(180, spawnY - apexY)
    const vy = -Math.sqrt(2 * GRAVITY * riseH)

    // Mírný náklon směrem ke středu obrazovky, ať nikdy nevyletí mimo boky
    const centerBias = (this.width * 0.5 - x) * (0.28 + Math.random() * 0.25)
    const vx = centerBias + (Math.random() - 0.5) * 70

    this.orbs.push({
      id: `no-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: spec.kind,
      label: spec.label,
      x,
      y: spawnY,
      vx,
      vy,
      r,
      angle: (Math.random() - 0.5) * 0.35,
      spin: (Math.random() - 0.5) * 1.4,
      sliced: false,
      isNextHint: spec.isNextHint,
    })
  }

  // ---------- Pointer / Touch Katana Slicing ----------

  public handlePointerDown(pointerId: number, x: number, y: number): void {
    if (this.paused) return
    audioEngine.unlock()
    this.pointerId = pointerId
    this.prevX = x
    this.prevY = y
    this.pointerDownX = x
    this.pointerDownY = y
    this.pointerDownTime = performance.now()
    this.swipeHits = 0
    this.blade = [{ x, y, age: 0 }]
  }

  public handlePointerMove(pointerId: number, x: number, y: number): void {
    if (this.pointerId !== pointerId || this.paused) return
    const dist = Math.hypot(x - this.prevX, y - this.prevY)
    if (dist < 2) return

    this.blade.push({ x, y, age: 0 })
    if (this.blade.length > 22) this.blade.shift()

    // Zvuk švihu katanou při svižném pohybu
    const now = performance.now()
    if (dist > 22 && now - this.lastWhooshTime > 220) {
      this.lastWhooshTime = now
      audioEngine.playKatanaWhoosh(Math.min(1.4, dist / 28))
    }

    this.checkSliceSegment(this.prevX, this.prevY, x, y)
    this.prevX = x
    this.prevY = y
  }

  public handlePointerUp(pointerId: number): void {
    if (this.pointerId !== pointerId) return

    // Rychlé klepnutí na letící bublinu udělá okamžitý krátký švih katanou
    const elapsedMs = performance.now() - this.pointerDownTime
    const dist = Math.hypot(this.prevX - this.pointerDownX, this.prevY - this.pointerDownY)
    if (!this.paused && !this.locked && elapsedMs < 220 && dist < 14) {
      const ang = -Math.PI * 0.22
      const sx1 = this.prevX - Math.cos(ang) * 34
      const sy1 = this.prevY - Math.sin(ang) * 34
      const sx2 = this.prevX + Math.cos(ang) * 34
      const sy2 = this.prevY + Math.sin(ang) * 34
      this.blade.push({ x: sx1, y: sy1, age: 0.04 }, { x: sx2, y: sy2, age: 0 })
      this.checkSliceSegment(sx1, sy1, sx2, sy2)
    }

    this.pointerId = null
    this.swipeHits = 0
  }

  private checkSliceSegment(x1: number, y1: number, x2: number, y2: number): void {
    if (this.locked || !this.mission) return

    const cutAngle = Math.atan2(y2 - y1, x2 - x1)
    // Seřaď zasažené orby podle vzdálenosti od začátku řezu (x1,y1), aby DOUBLE SLICE vyhodnotil správné pořadí!
    const hits = this.orbs
      .filter((o) => !o.sliced && segmentIntersectsCircle(x1, y1, x2, y2, o.x, o.y, o.r + 10))
      .sort((a, b) => Math.hypot(a.x - x1, a.y - y1) - Math.hypot(b.x - x1, b.y - y1))

    for (const orb of hits) {
      if (this.locked) break
      this.sliceOrb(orb, cutAngle)
    }
  }

  private sliceOrb(orb: FlyingOrb, cutAngle: number): void {
    if (!this.mission || orb.sliced) return
    orb.sliced = true

    if (orb.kind === 'bomb') {
      this.handleBombSliced(orb)
      return
    }
    if (orb.kind === 'freeze') {
      this.handleFreezeSliced(orb, cutAngle)
      return
    }
    if (orb.kind === 'star') {
      this.handleStarSliced(orb, cutAngle)
      return
    }

    // Standardní písmenová bublina
    const expected = this.mission.tokens[this.captured.length]
    if (orb.label === expected) {
      this.handleCorrectLetter(orb, cutAngle)
    } else {
      this.handleWrongLetter(orb, cutAngle)
    }
  }

  private handleCorrectLetter(orb: FlyingOrb, cutAngle: number): void {
    if (!this.mission) return
    const prevThermo = this.thermo
    this.captured.push(orb.label)
    const nextThermo = this.computeThermo(this.captured.length)
    this.thermo = nextThermo

    // Skutečné rozpůlení koule podél úhlu řezu!
    const palette =
      nextThermo === 'ignited'
        ? { top: 'rgba(110, 231, 183, 0.78)', mid: 'rgba(16, 185, 129, 0.65)', rim: '#fef08a', spark: '#34d399' }
        : nextThermo === 'hot'
          ? { top: 'rgba(253, 186, 116, 0.75)', mid: 'rgba(234, 88, 12, 0.64)', rim: '#fed7aa', spark: '#fb923c' }
          : { top: 'rgba(254, 240, 138, 0.72)', mid: 'rgba(217, 119, 6, 0.58)', rim: '#fde047', spark: '#facc15' }

    this.spawnSlicedHalves(orb, cutAngle, palette.top, palette.mid, palette.rim)
    this.slashes.push({ x: orb.x, y: orb.y, angle: cutAngle, len: orb.r * 3.1, color: palette.rim, life: 0, maxLife: 0.22 })
    this.emitParticles(orb.x, orb.y, 18, palette.spark, 230, 260)
    this.emitParticles(orb.x, orb.y, 8, '#ffffff', 160, 120)

    // Letící světelná jiskra vzhůru do HUD slotu
    this.homings.push({
      x: orb.x,
      y: orb.y,
      tx: this.width * 0.5,
      ty: Math.max(96, this.topInset - 36),
      color: palette.spark,
      life: 0,
      maxLife: 0.36,
    })

    // Multi-slice combo bonus (více správných písmen jedním švihem!)
    const now = performance.now()
    if (now - this.swipeLastHitTime < 340) {
      this.swipeHits += 1
    } else {
      this.swipeHits = 1
    }
    this.swipeLastHitTime = now

    if (this.swipeHits >= 2 && nextThermo !== 'ignited') {
      const bonus = this.swipeHits * 45
      audioEngine.playMultiSlice()
      this.callbacks.onBonusPoints(bonus, 0)
      this.floats.push({
        x: orb.x,
        y: Math.max(this.topInset + 36, orb.y - 34),
        vy: -48,
        text: this.swipeHits === 2 ? 'DOUBLE SLICE! ⚔️' : 'TRIPLE SLICE! 🔥',
        subtext: `+${bonus} PTS`,
        color: '#fde047',
        scale: 1.18,
        life: 0,
        maxLife: 1.0,
      })
    } else if (nextThermo === 'hot' && prevThermo !== 'hot') {
      audioEngine.playSizzle()
      this.floats.push({
        x: orb.x,
        y: Math.max(this.topInset + 36, orb.y - 28),
        vy: -40,
        text: 'PŘIHOŘÍVÁ! 🔥',
        subtext: 'Poslední písmeno!',
        color: '#fb923c',
        scale: 1.15,
        life: 0,
        maxLife: 1.0,
      })
    } else if (nextThermo !== 'ignited') {
      audioEngine.playSliceHit(this.captured.length - 1)
      this.floats.push({
        x: orb.x,
        y: orb.y - 16,
        vy: -44,
        text: `${orb.label} ✓`,
        color: '#fde047',
        scale: 0.96,
        life: 0,
        maxLife: 0.58,
      })
    }

    this.callbacks.onProgressChange(this.captured.slice(), this.thermo, Math.ceil(this.slowMoRemaining))

    if (nextThermo === 'ignited') {
      this.triggerWordIgnition(orb.x, orb.y)
    } else {
      // Hned po zásahu zkrať čekání, pokud další písmeno ještě není ve vzduchu
      const nextLetter = this.mission.tokens[this.captured.length]
      const nextAirborne = this.orbs.some((o) => !o.sliced && o.kind === 'letter' && o.label === nextLetter)
      if (!nextAirborne) {
        this.waveTimer = Math.min(this.waveTimer, 0.24)
      }
    }
  }

  private handleWrongLetter(orb: FlyingOrb, cutAngle: number): void {
    audioEngine.playShortCircuit()
    this.spawnSlicedHalves(orb, cutAngle, 'rgba(248, 113, 113, 0.72)', 'rgba(220, 38, 38, 0.65)', '#fecaca')
    this.slashes.push({ x: orb.x, y: orb.y, angle: cutAngle, len: orb.r * 2.8, color: '#ef4444', life: 0, maxLife: 0.24 })
    this.emitParticles(orb.x, orb.y, 18, '#ef4444', 220, 240)
    this.shakeTime = 0.22
    this.shakeMag = 7
    this.flashColor = '#ef4444'
    this.flashAlpha = 0.22
    this.swipeHits = 0

    this.floats.push({
      x: orb.x,
      y: Math.max(this.topInset + 30, orb.y - 22),
      vy: -38,
      text: 'ZKRAT ⚡',
      subtext: '-2s TIME',
      color: '#f87171',
      scale: 1.05,
      life: 0,
      maxLife: 0.82,
    })

    this.callbacks.onShortCircuit(2)
  }

  private handleBombSliced(orb: FlyingOrb): void {
    audioEngine.playBombHit()
    this.emitParticles(orb.x, orb.y, 40, '#ef4444', 320, 220)
    this.emitParticles(orb.x, orb.y, 24, '#fb923c', 260, 180)
    this.shakeTime = 0.36
    this.shakeMag = 12
    this.flashColor = '#dc2626'
    this.flashAlpha = 0.38
    this.swipeHits = 0

    this.floats.push({
      x: orb.x,
      y: Math.max(this.topInset + 40, orb.y - 20),
      vy: -30,
      text: 'BOOM! 💣',
      subtext: '-5s TIME · COMBO RESET',
      color: '#fca5a5',
      scale: 1.24,
      life: 0,
      maxLife: 1.1,
    })

    this.callbacks.onShortCircuit(5)
  }

  private handleFreezeSliced(orb: FlyingOrb, cutAngle: number): void {
    audioEngine.playFreeze()
    this.slowMoRemaining = 4.2
    this.spawnSlicedHalves(orb, cutAngle, 'rgba(186, 230, 253, 0.85)', 'rgba(56, 189, 248, 0.65)', '#e0f2fe')
    this.slashes.push({ x: orb.x, y: orb.y, angle: cutAngle, len: orb.r * 3.2, color: '#bae6fd', life: 0, maxLife: 0.28 })
    this.emitParticles(orb.x, orb.y, 28, '#7dd3fc', 240, 90)
    this.flashColor = '#38bdf8'
    this.flashAlpha = 0.22

    this.floats.push({
      x: orb.x,
      y: Math.max(this.topInset + 40, orb.y - 24),
      vy: -34,
      text: 'SLOW-MO! ❄️',
      subtext: 'Zpomalený čas na 4s',
      color: '#7dd3fc',
      scale: 1.18,
      life: 0,
      maxLife: 1.1,
    })

    this.callbacks.onProgressChange(this.captured.slice(), this.thermo, Math.ceil(this.slowMoRemaining))
  }

  private handleStarSliced(orb: FlyingOrb, cutAngle: number): void {
    if (!this.mission) return
    audioEngine.playMultiSlice()
    this.spawnSlicedHalves(orb, cutAngle, 'rgba(254, 249, 195, 0.9)', 'rgba(234, 179, 8, 0.72)', '#fef08a')
    this.emitParticles(orb.x, orb.y, 32, '#fde047', 280, 120)
    this.flashColor = '#facc15'
    this.flashAlpha = 0.2

    const expected = this.mission.tokens[this.captured.length]
    this.callbacks.onBonusPoints(80, 1)

    this.floats.push({
      x: orb.x,
      y: Math.max(this.topInset + 40, orb.y - 24),
      vy: -38,
      text: `ZLATÝ ŘEZ! ⭐ +80`,
      subtext: expected ? `Auto-písmeno „${expected}“ · +1s` : '+1s TIME',
      color: '#fde047',
      scale: 1.16,
      life: 0,
      maxLife: 1.1,
    })

    // Automaticky odemkne další potřebné písmeno!
    if (expected) {
      const airborneMatch = this.orbs.find((o) => !o.sliced && o.kind === 'letter' && o.label === expected)
      if (airborneMatch) {
        airborneMatch.sliced = true
        this.spawnSlicedHalves(
          airborneMatch,
          -0.4,
          'rgba(254, 240, 138, 0.8)',
          'rgba(234, 179, 8, 0.65)',
          '#fef08a'
        )
      }
      this.captured.push(expected)
      this.thermo = this.computeThermo(this.captured.length)
      this.callbacks.onProgressChange(this.captured.slice(), this.thermo, Math.ceil(this.slowMoRemaining))
      if (this.thermo === 'ignited') {
        this.triggerWordIgnition(orb.x, orb.y)
      }
    }
  }

  private triggerWordIgnition(cx: number, cy: number): void {
    if (!this.mission) return
    this.locked = true
    const doneMission = this.mission
    audioEngine.playIgnition()
    setTimeout(() => audioEngine.speak(doneMission.speakText), 130)

    const pts = Math.round(180 * (1 + (this.combo - 1) * 0.25))
    const timeBonus = 3

    // Rozprskni všechny zbývající letící bubliny na zlaté jiskry
    for (const o of this.orbs) {
      if (!o.sliced) {
        o.sliced = true
        this.emitParticles(o.x, o.y, 10, '#38bdf8', 150, 120)
      }
    }

    this.emitParticles(cx, cy, 42, '#34d399', 320, 160)
    this.emitParticles(cx, cy, 38, '#fde047', 340, 140)
    this.shakeTime = 0.26
    this.shakeMag = 8
    this.flashColor = '#34d399'
    this.flashAlpha = 0.24

    const safeY = Math.max(this.topInset + 70, Math.min(this.height - 130, cy))
    this.floats.push({
      x: this.width * 0.5,
      y: safeY - 18,
      vy: -32,
      text: `HOŘÍ! ✨ ${doneMission.tokens.join('')}`,
      subtext: `+${pts} PTS  ·  +${timeBonus}s TIME`,
      color: '#34d399',
      scale: 1.28,
      life: 0,
      maxLife: 1.3,
    })

    this.callbacks.onMissionComplete(doneMission, pts, timeBonus)
  }

  private spawnSlicedHalves(
    orb: FlyingOrb,
    cutAngle: number,
    colorTop: string,
    colorMid: string,
    rim: string
  ): void {
    const nx = -Math.sin(cutAngle)
    const ny = Math.cos(cutAngle)
    const splitSpeed = 125

    ;([-1, 1] as const).forEach((side) => {
      this.halves.push({
        label: orb.label,
        kind: orb.kind,
        x: orb.x + nx * side * 7,
        y: orb.y + ny * side * 7,
        vx: orb.vx * 0.65 + nx * side * splitSpeed,
        vy: Math.min(orb.vy * 0.5, -70) + ny * side * splitSpeed * 0.5,
        r: orb.r,
        cutAngle,
        rot: 0,
        spin: side * (3.2 + Math.random() * 2.2),
        side,
        colorTop,
        colorMid,
        rim,
        alpha: 1,
      })
    })
  }

  private emitParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    speed: number,
    gravity: number
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2
      const sp = (0.25 + Math.random() * 0.75) * speed
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 40,
        r: 2 + Math.random() * 3.4,
        alpha: 1,
        decay: 1.15 + Math.random() * 1.1,
        color,
        gravity,
      })
    }
  }

  // ---------- 60fps Update ----------

  public update(dtRaw: number): void {
    const dt = Math.min(0.033, Math.max(0.001, dtRaw))
    this.elapsed += dt

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt)
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.4)

    if (this.paused) return

    // Bullet-time Slow-Mo (od mrazáku ❄️ nebo dramatický apex posledního písmene!)
    if (this.slowMoRemaining > 0) {
      this.slowMoRemaining = Math.max(0, this.slowMoRemaining - dt)
      const ceilSlow = Math.ceil(this.slowMoRemaining)
      if (ceilSlow !== this.lastReportedSlowMo) {
        this.lastReportedSlowMo = ceilSlow
        this.callbacks.onProgressChange(this.captured.slice(), this.thermo, ceilSlow)
      }
    }

    let timeScale = this.slowMoRemaining > 0 ? 0.44 : 1
    if (timeScale === 1 && this.thermo === 'hot' && !this.locked && this.mission) {
      const lastLetter = this.mission.tokens[this.captured.length]
      const finalNearApex = this.orbs.some(
        (o) => !o.sliced && o.kind === 'letter' && o.label === lastLetter && Math.abs(o.vy) < 165 && o.y < this.height * 0.65
      )
      if (finalNearApex) timeScale = 0.62
    }

    const simDt = dt * timeScale

    // Wave spawner
    if (!this.locked && this.mission) {
      this.waveTimer -= dt
      if (this.waveTimer <= 0 && this.spawnQueue.length === 0) {
        this.queueWave()
        this.waveTimer = this.slowMoRemaining > 0 ? 1.85 : 1.42
      }

      for (let i = this.spawnQueue.length - 1; i >= 0; i--) {
        this.spawnQueue[i].delay -= dt
        if (this.spawnQueue[i].delay <= 0) {
          const item = this.spawnQueue.splice(i, 1)[0]
          this.launchOrb(item)
        }
      }
    }

    // Fyzika letících koulí
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i]
      if (o.sliced) {
        this.orbs.splice(i, 1)
        continue
      }
      o.vy += GRAVITY * simDt
      o.x += o.vx * simDt
      o.y += o.vy * simDt
      o.angle += o.spin * simDt

      // Měkký odraz od bočních stěn, ať písmeno nikdy nezmizí za okrajem
      if (o.x - o.r < 10) {
        o.x = 10 + o.r
        o.vx = Math.abs(o.vx) * 0.85
      } else if (o.x + o.r > this.width - 10) {
        o.x = this.width - 10 - o.r
        o.vx = -Math.abs(o.vx) * 0.85
      }

      // Prskající jiskry u bomby nebo u posledního horkého písmene
      if (o.kind === 'bomb' && Math.random() < 0.35) {
        this.particles.push({
          x: o.x + (Math.random() - 0.5) * 16,
          y: o.y - o.r * 0.85,
          vx: (Math.random() - 0.5) * 60,
          vy: -55 - Math.random() * 55,
          r: 2.1,
          alpha: 0.95,
          decay: 2.2,
          color: Math.random() > 0.4 ? '#fb923c' : '#ef4444',
          gravity: 120,
        })
      } else if (this.thermo === 'hot' && o.isNextHint && Math.random() < 0.42) {
        this.particles.push({
          x: o.x + (Math.random() - 0.5) * o.r,
          y: o.y + (Math.random() - 0.5) * o.r,
          vx: (Math.random() - 0.5) * 40,
          vy: -40 - Math.random() * 50,
          r: 2.2,
          alpha: 0.9,
          decay: 1.8,
          color: Math.random() > 0.45 ? '#fb923c' : '#fde047',
          gravity: 60,
        })
      }

      // Spadla mimo spodní okraj
      if (o.y > this.height + o.r + 60 && o.vy > 0) {
        this.orbs.splice(i, 1)
      }
    }

    // Rozpůlené poloviny koulí
    for (let i = this.halves.length - 1; i >= 0; i--) {
      const h = this.halves[i]
      h.vy += GRAVITY * 1.08 * simDt
      h.x += h.vx * simDt
      h.y += h.vy * simDt
      h.rot += h.spin * simDt
      h.alpha -= dt * 1.15
      if (h.alpha <= 0 || h.y > this.height + 120) this.halves.splice(i, 1)
    }

    // Stárnutí stopy katany
    for (let i = this.blade.length - 1; i >= 0; i--) {
      this.blade[i].age += dt
      if (this.blade[i].age > 0.16) this.blade.splice(i, 1)
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life += dt
      if (this.slashes[i].life >= this.slashes[i].maxLife) this.slashes.splice(i, 1)
    }

    for (let i = this.homings.length - 1; i >= 0; i--) {
      const hs = this.homings[i]
      hs.life += dt
      if (hs.life >= hs.maxLife) this.homings.splice(i, 1)
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.vy += p.gravity * simDt
      p.x += p.vx * simDt
      p.y += p.vy * simDt
      p.alpha -= p.decay * dt
      if (p.alpha <= 0) this.particles.splice(i, 1)
    }

    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i]
      f.life += dt
      f.y += f.vy * dt
      f.vy *= Math.pow(0.35, dt)
      if (f.life >= f.maxLife) this.floats.splice(i, 1)
    }
  }

  // ---------- 60fps Canvas Render ----------

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save()

    if (this.shakeTime > 0) {
      const mag = this.shakeMag * (this.shakeTime / 0.3)
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2)
    }

    // 1. Hluboké tmavě modré pozadí
    const bg = ctx.createLinearGradient(0, 0, 0, this.height)
    bg.addColorStop(0, '#0a0f1e')
    bg.addColorStop(0.55, '#0e172e')
    bg.addColorStop(1, '#111827')
    ctx.fillStyle = bg
    ctx.fillRect(-16, -16, this.width + 32, this.height + 32)

    // Termodynamická / mrazivá aura v pozadí
    const auraColor =
      this.slowMoRemaining > 0
        ? 'rgba(56, 189, 248, 0.16)'
        : this.thermo === 'hot'
          ? 'rgba(249, 115, 22, 0.16)'
          : this.thermo === 'ignited'
            ? 'rgba(52, 211, 153, 0.18)'
            : 'rgba(14, 165, 233, 0.08)'
    const aura = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.55,
      30,
      this.width * 0.5,
      this.height * 0.55,
      Math.max(this.width, this.height) * 0.58
    )
    aura.addColorStop(0, auraColor)
    aura.addColorStop(1, 'rgba(10, 15, 30, 0)')
    ctx.fillStyle = aura
    ctx.fillRect(0, 0, this.width, this.height)

    // Ledový rámeček při Slow-Mo ❄️
    if (this.slowMoRemaining > 0) {
      ctx.save()
      const frostAlpha = Math.min(0.45, this.slowMoRemaining * 0.2)
      ctx.strokeStyle = `rgba(125, 211, 252, ${frostAlpha})`
      ctx.lineWidth = 10
      ctx.strokeRect(5, 5, this.width - 10, this.height - 10)
      ctx.restore()
    }

    // 2. Rozpůlené poloviny koulí
    for (const h of this.halves) {
      this.renderHalf(ctx, h)
    }

    // 3. Letící koule
    for (const o of this.orbs) {
      this.renderOrb(ctx, o)
    }

    // 4. Bleskové stopy řezu přes rozpůlenou kouli
    for (const s of this.slashes) {
      const a = Math.max(0, 1 - s.life / s.maxLife)
      ctx.save()
      ctx.translate(s.x, s.y)
      ctx.rotate(s.angle)
      ctx.globalAlpha = a
      ctx.strokeStyle = s.color
      ctx.shadowColor = s.color
      ctx.shadowBlur = 16
      ctx.lineWidth = 5 * a
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(-s.len * 0.5, 0)
      ctx.lineTo(s.len * 0.5, 0)
      ctx.stroke()

      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2 * a
      ctx.shadowBlur = 0
      ctx.stroke()
      ctx.restore()
    }

    // 5. Světelné jiskry letící nahoru do HUD slotů
    for (const hs of this.homings) {
      const t = hs.life / hs.maxLife
      const ease = 1 - Math.pow(1 - t, 3)
      const cx = hs.x + (hs.tx - hs.x) * ease
      const cy = hs.y + (hs.ty - hs.y) * ease - Math.sin(t * Math.PI) * 32
      ctx.save()
      ctx.fillStyle = hs.color
      ctx.shadowColor = hs.color
      ctx.shadowBlur = 14
      ctx.globalAlpha = 1 - t * 0.4
      ctx.beginPath()
      ctx.arc(cx, cy, 5.5 * (1 - t * 0.45), 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // 6. Částice (plasma šťáva & jiskry)
    for (const p of this.particles) {
      ctx.save()
      ctx.globalAlpha = Math.max(0, p.alpha)
      ctx.fillStyle = p.color
      ctx.shadowColor = p.color
      ctx.shadowBlur = 8
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // 7. Svítící čepel katany (zužující se plazmová stopa prstu)
    this.renderBlade(ctx)

    // 8. Plovoucí hlášky (DOUBLE SLICE!, PŘIHOŘÍVÁ!, HOŘÍ!, SLOW-MO!)
    for (const f of this.floats) {
      const t = f.life / f.maxLife
      const alpha = t < 0.14 ? t / 0.14 : Math.max(0, 1 - (t - 0.14) / 0.86)
      const pop = t < 0.16 ? 0.78 + (t / 0.16) * 0.28 : 1.05 - (t - 0.16) * 0.08
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.translate(f.x, f.y)
      ctx.scale(f.scale * pop, f.scale * pop)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '800 22px "Space Grotesk", "Plus Jakarta Sans", sans-serif'
      ctx.shadowColor = 'rgba(2, 6, 23, 0.88)'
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

    // 9. Krátký barevný záblesk při bombě / zmrazení / explozi
    if (this.flashColor && this.flashAlpha > 0.01) {
      ctx.fillStyle = this.flashColor
      ctx.globalAlpha = this.flashAlpha
      ctx.fillRect(0, 0, this.width, this.height)
    }

    ctx.restore()
  }

  private renderBlade(ctx: CanvasRenderingContext2D): void {
    if (this.blade.length < 2) return
    const bladeColor =
      this.slowMoRemaining > 0
        ? '#7dd3fc'
        : this.thermo === 'hot'
          ? '#fb923c'
          : this.thermo === 'warm'
            ? '#fde047'
            : '#38bdf8'

    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    for (let i = 1; i < this.blade.length; i++) {
      const p0 = this.blade[i - 1]
      const p1 = this.blade[i]
      const lifeRatio = Math.max(0, 1 - p1.age / 0.16)
      const progress = i / this.blade.length
      const w = Math.max(1.5, 11 * progress * lifeRatio)

      ctx.strokeStyle = bladeColor
      ctx.globalAlpha = lifeRatio * 0.72
      ctx.lineWidth = w + 4
      ctx.shadowColor = bladeColor
      ctx.shadowBlur = 16
      ctx.beginPath()
      ctx.moveTo(p0.x, p0.y)
      ctx.lineTo(p1.x, p1.y)
      ctx.stroke()

      ctx.strokeStyle = '#ffffff'
      ctx.globalAlpha = lifeRatio * 0.96
      ctx.lineWidth = Math.max(1, w * 0.42)
      ctx.shadowBlur = 0
      ctx.stroke()
    }
    ctx.restore()
  }

  private renderOrb(ctx: CanvasRenderingContext2D, o: FlyingOrb): void {
    ctx.save()
    ctx.translate(o.x, o.y)

    if (o.kind === 'bomb') {
      const pulse = 1 + Math.sin(this.elapsed * 14) * 0.06
      ctx.scale(pulse, pulse)
      ctx.rotate(o.angle)

      // Rudá výstražná aura
      ctx.shadowColor = 'rgba(239, 68, 68, 0.85)'
      ctx.shadowBlur = 22

      // Ostny bomby
      ctx.fillStyle = '#7f1d1d'
      ctx.strokeStyle = '#f87171'
      ctx.lineWidth = 1.6
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        ctx.beginPath()
        ctx.moveTo(Math.cos(a - 0.18) * (o.r * 0.84), Math.sin(a - 0.18) * (o.r * 0.84))
        ctx.lineTo(Math.cos(a) * (o.r * 1.15), Math.sin(a) * (o.r * 1.15))
        ctx.lineTo(Math.cos(a + 0.18) * (o.r * 0.84), Math.sin(a + 0.18) * (o.r * 0.84))
        ctx.closePath()
        ctx.fill()
      }

      const grad = ctx.createRadialGradient(-o.r * 0.3, -o.r * 0.3, 4, 0, 0, o.r)
      grad.addColorStop(0, '#991b1b')
      grad.addColorStop(0.55, '#450a0a')
      grad.addColorStop(1, '#180505')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(0, 0, o.r * 0.92, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
      ctx.strokeStyle = '#ef4444'
      ctx.lineWidth = 2.4
      ctx.stroke()

      ctx.rotate(-o.angle)
      ctx.font = '28px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('💣', 0, 2)
      ctx.restore()
      return
    }

    let coreTop = 'rgba(56, 189, 248, 0.42)'
    let coreMid = 'rgba(14, 116, 144, 0.38)'
    let coreEdge = 'rgba(15, 23, 42, 0.72)'
    let rim = 'rgba(125, 211, 252, 0.85)'
    let glow = 'rgba(56, 189, 248, 0.42)'

    if (o.kind === 'freeze') {
      coreTop = 'rgba(224, 242, 254, 0.75)'
      coreMid = 'rgba(56, 189, 248, 0.55)'
      coreEdge = 'rgba(7, 89, 133, 0.78)'
      rim = '#e0f2fe'
      glow = 'rgba(125, 211, 252, 0.9)'
    } else if (o.kind === 'star') {
      coreTop = 'rgba(254, 249, 195, 0.82)'
      coreMid = 'rgba(234, 179, 8, 0.62)'
      coreEdge = 'rgba(133, 77, 14, 0.78)'
      rim = '#fef08a'
      glow = 'rgba(250, 204, 21, 0.92)'
    } else if (this.thermo === 'hot' && o.isNextHint) {
      // Jemný horký záblesk na okraji posledního písmene během "PŘIHOŘÍVÁ!"
      coreTop = 'rgba(253, 186, 116, 0.52)'
      coreMid = 'rgba(234, 88, 12, 0.46)'
      coreEdge = 'rgba(124, 45, 18, 0.72)'
      rim = 'rgba(254, 215, 170, 0.94)'
      glow = 'rgba(249, 115, 22, 0.78)'
    }

    ctx.shadowColor = glow
    ctx.shadowBlur = o.kind !== 'letter' ? 24 : 15

    const grad = ctx.createRadialGradient(-o.r * 0.32, -o.r * 0.34, o.r * 0.08, 0, 0, o.r)
    grad.addColorStop(0, coreTop)
    grad.addColorStop(0.58, coreMid)
    grad.addColorStop(1, coreEdge)

    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(0, 0, o.r, 0, Math.PI * 2)
    ctx.fill()

    ctx.shadowBlur = 0
    ctx.strokeStyle = rim
    ctx.lineWidth = o.kind !== 'letter' ? 2.5 : 2
    ctx.stroke()

    // Skleněný odlesk
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)'
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(0, 0, o.r * 0.76, Math.PI * 1.12, Math.PI * 1.46)
    ctx.stroke()

    // Lehké naklonění písmene podle rotace, ale vždy perfektně čitelné
    ctx.rotate(Math.sin(o.angle) * 0.28)
    ctx.fillStyle = '#ffffff'
    ctx.font =
      o.kind === 'letter'
        ? `800 ${Math.round(o.r * 0.92)}px "Plus Jakarta Sans", system-ui, sans-serif`
        : `${Math.round(o.r * 0.84)}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = 'rgba(2, 6, 23, 0.75)'
    ctx.shadowBlur = 6
    ctx.fillText(o.label, 0, 2)

    ctx.restore()
  }

  private renderHalf(ctx: CanvasRenderingContext2D, h: SlicedHalf): void {
    ctx.save()
    ctx.globalAlpha = Math.max(0, h.alpha)
    ctx.translate(h.x, h.y)
    ctx.rotate(h.cutAngle + h.rot)

    // Nakresli přesnou polovinu koule (horní nebo spodní půlkruh)
    ctx.beginPath()
    if (h.side === 1) {
      ctx.arc(0, 0, h.r, 0, Math.PI, false)
    } else {
      ctx.arc(0, 0, h.r, Math.PI, Math.PI * 2, false)
    }
    ctx.closePath()

    const grad = ctx.createRadialGradient(-h.r * 0.25, -h.r * 0.25, 4, 0, 0, h.r)
    grad.addColorStop(0, h.colorTop)
    grad.addColorStop(1, h.colorMid)
    ctx.fillStyle = grad
    ctx.fill()

    ctx.strokeStyle = h.rim
    ctx.lineWidth = 2.2
    ctx.stroke()

    // Rozseknuté písmeno uvnitř půlkruhu (clip)
    ctx.clip()
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
    ctx.font =
      h.kind === 'letter'
        ? `800 ${Math.round(h.r * 0.9)}px "Plus Jakarta Sans", system-ui, sans-serif`
        : `${Math.round(h.r * 0.8)}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(h.label, 0, 1)

    ctx.restore()
  }
}
